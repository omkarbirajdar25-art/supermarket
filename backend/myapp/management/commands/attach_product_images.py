import json
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from PIL import Image

from myapp.models import Product


SUPPORTED_EXTENSIONS = ('.webp', '.jpg', '.jpeg', '.png')


class Command(BaseCommand):
    help = 'Attach manually placed product photos from media/products by mapped filename.'

    def handle(self, *args, **options):
        mapping_path = Path(settings.BASE_DIR) / 'myapp' / 'data' / 'product_image_map.json'
        image_dir = Path(settings.MEDIA_ROOT) / 'products'
        image_dir.mkdir(parents=True, exist_ok=True)
        if not mapping_path.is_file():
            self.stderr.write(self.style.ERROR(f'Product mapping not found: {mapping_path}'))
            return

        mapping = json.loads(mapping_path.read_text(encoding='utf-8'))
        mapping = {name.casefold(): item['filename'] for name, item in mapping.items()}
        attached = missing = 0

        for product in Product.objects.all().order_by('name', 'id'):
            mapped_filename = mapping.get(product.name.casefold())
            if not mapped_filename:
                missing += 1
                self.stdout.write(self.style.WARNING(f'MISSING MAP  {product.name}'))
                continue

            stem = Path(mapped_filename).stem
            candidates = [image_dir / mapped_filename]
            candidates.extend(image_dir / f'{stem}{extension}' for extension in SUPPORTED_EXTENSIONS)
            source = next((candidate for candidate in candidates if candidate.is_file()), None)
            if source is None:
                if product.image and product.image.name.lower().endswith(SUPPORTED_EXTENSIONS) and product.image.storage.exists(product.image.name):
                    self.stdout.write(f'KEPT       {product.name} (no replacement file)')
                else:
                    missing += 1
                    self.stdout.write(self.style.WARNING(f'MISSING    {product.name} ({mapped_filename})'))
                continue

            if source.suffix.lower() not in SUPPORTED_EXTENSIONS:
                missing += 1
                self.stdout.write(self.style.WARNING(f'UNSUPPORTED {product.name} ({source.name})'))
                continue

            content = source.read_bytes()
            try:
                with Image.open(source) as photo:
                    photo.verify()
            except Exception:
                missing += 1
                self.stdout.write(self.style.WARNING(f'INVALID    {product.name} ({source.name} is not a readable photo)'))
                continue

            target_name = f'products/{source.name}'
            old_name = product.image.name if product.image else ''
            if product.image.storage.exists(target_name):
                product.image.storage.delete(target_name)
            product.image.save(source.name, ContentFile(content), save=True)
            if old_name and old_name != target_name and product.image.storage.exists(old_name):
                product.image.storage.delete(old_name)
            attached += 1
            self.stdout.write(self.style.SUCCESS(f'ATTACHED   {product.name} -> {target_name}'))

        self.stdout.write(self.style.SUCCESS(f'Finished: {attached} manually attached, {missing} missing.'))
