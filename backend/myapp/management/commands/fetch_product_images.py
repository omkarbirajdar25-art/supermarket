import json
import os
import time
from io import BytesIO
from pathlib import Path

import requests
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from PIL import Image, ImageOps

from myapp.models import Product


PEXELS_SEARCH_URL = 'https://api.pexels.com/v1/search'
PEXELS_LICENSE_URL = 'https://www.pexels.com/license/'
MAX_IMAGE_BYTES = 150 * 1024
REAL_PHOTO_EXTENSIONS = ('.webp', '.jpg', '.jpeg', '.png')


def encode_webp(photo):
    photo = ImageOps.exif_transpose(photo).convert('RGB')
    photo.thumbnail((800, 800), Image.Resampling.LANCZOS)
    for width in (800, 720, 640, 560, 480, 400):
        current = photo.copy()
        current.thumbnail((width, width), Image.Resampling.LANCZOS)
        for quality in (82, 76, 70, 64, 58, 52, 46):
            buffer = BytesIO()
            current.save(buffer, format='WEBP', quality=quality, method=6)
            payload = buffer.getvalue()
            if len(payload) <= MAX_IMAGE_BYTES:
                return payload
    raise ValueError('Could not compress the selected photo below 150 KB.')


class Command(BaseCommand):
    help = 'Fetch real product photos from the official Pexels API and attach them to products.'

    def add_arguments(self, parser):
        parser.add_argument('--force', action='store_true', help='Replace existing product photos.')
        parser.add_argument('--delay', type=float, default=None, help='Seconds between Pexels searches (default 1.2).')

    def search_photo(self, session, query):
        params = {'query': query, 'per_page': 20, 'orientation': 'landscape'}
        for attempt in range(5):
            response = session.get(PEXELS_SEARCH_URL, params=params, timeout=(8, 30))
            if response.status_code == 429:
                retry_after = response.headers.get('Retry-After')
                wait_seconds = float(retry_after) if retry_after and retry_after.isdigit() else min(5 * (2 ** attempt), 60)
                self.stdout.write(self.style.WARNING(f'Pexels rate limit reached; waiting {wait_seconds:g} seconds.'))
                time.sleep(wait_seconds)
                continue
            response.raise_for_status()
            photos = response.json().get('photos', [])
            candidates = [photo for photo in photos if photo.get('width', 0) >= photo.get('height', 0) * 0.9]
            if not candidates:
                return None
            candidates.sort(key=lambda photo: (
                -(photo.get('width', 0) * photo.get('height', 0)),
                abs((photo.get('width', 1) / max(photo.get('height', 1), 1)) - (4 / 3)),
            ))
            return candidates[0]
        raise requests.HTTPError('Pexels kept rate limiting this request after five attempts.')

    def download_webp(self, session, photo):
        image_url = photo.get('src', {}).get('large') or photo.get('src', {}).get('original')
        if not image_url:
            raise ValueError('Pexels result did not include a downloadable photo URL.')
        response = session.get(image_url, timeout=(8, 45))
        response.raise_for_status()
        with Image.open(BytesIO(response.content)) as source:
            return encode_webp(source)

    def handle(self, *args, **options):
        mapping_path = Path(settings.BASE_DIR) / 'myapp' / 'data' / 'product_image_map.json'
        image_dir = Path(settings.MEDIA_ROOT) / 'products'
        image_dir.mkdir(parents=True, exist_ok=True)
        if not mapping_path.is_file():
            self.stderr.write(self.style.ERROR(f'Product mapping not found: {mapping_path}'))
            return
        mapping = json.loads(mapping_path.read_text(encoding='utf-8'))
        mapping = {name.casefold(): item for name, item in mapping.items()}
        products = list(Product.objects.all().order_by('name', 'id'))
        api_key = os.environ.get('PEXELS_API_KEY', '').strip()
        delay = options['delay'] if options['delay'] is not None else float(os.environ.get('PEXELS_REQUEST_DELAY_SECONDS', '1.2'))
        session = requests.Session()
        session.headers.update({'Authorization': api_key, 'User-Agent': 'SuperMart product photo importer'})
        credits_path = image_dir / 'CREDITS.md'
        metadata_path = image_dir / '.pexels_image_credits.json'
        credits = json.loads(metadata_path.read_text(encoding='utf-8')) if metadata_path.is_file() else {}
        fetched, skipped, missing = [], [], []

        if not api_key:
            for product in products:
                current_photo_exists = bool(
                    product.image
                    and product.image.name.lower().endswith(REAL_PHOTO_EXTENSIONS)
                    and product.image.storage.exists(product.image.name)
                )
                if current_photo_exists and not options['force']:
                    skipped.append(product.name)
                else:
                    missing.append(product.name)
                    self.stdout.write(self.style.WARNING(f'MISSING    {product.name} (set PEXELS_API_KEY in backend/.env)'))
            self.stdout.write(self.style.SUCCESS(f'Photo summary: 0 fetched, {len(skipped)} skipped, {len(missing)} missing.'))
            self.stdout.write(self.style.WARNING('Configure a Pexels API key before fetching photos.'))
            if missing:
                self.stdout.write(self.style.WARNING('Missing products: ' + ', '.join(missing)))
            return

        for index, product in enumerate(products):
            item = mapping.get(product.name.casefold())
            if not item:
                missing.append(product.name)
                self.stdout.write(self.style.WARNING(f'MISSING MAP  {product.name}'))
                continue
            current_photo_exists = bool(
                product.image
                and product.image.name.lower().endswith(REAL_PHOTO_EXTENSIONS)
                and product.image.storage.exists(product.image.name)
            )
            if current_photo_exists and not options['force']:
                skipped.append(product.name)
                self.stdout.write(f'SKIPPED    {product.name} (photo already attached; pass --force to replace)')
                continue
            if not api_key:
                missing.append(product.name)
                self.stdout.write(self.style.WARNING(f'MISSING    {product.name} (set PEXELS_API_KEY in backend/.env)'))
                continue

            try:
                photo = self.search_photo(session, item['query'])
                if not photo:
                    missing.append(product.name)
                    self.stdout.write(self.style.WARNING(f'MISSING    {product.name} (no Pexels result for: {item["query"]})'))
                else:
                    payload = self.download_webp(session, photo)
                    filename = item['filename']
                    target_name = f'products/{filename}'
                    old_name = product.image.name if product.image else ''
                    if product.image.storage.exists(target_name):
                        product.image.storage.delete(target_name)
                    product.image.save(filename, ContentFile(payload), save=True)
                    if old_name and old_name != target_name and product.image.storage.exists(old_name):
                        product.image.storage.delete(old_name)
                    credits[filename] = {
                        'product': product.name,
                        'photographer': photo.get('photographer', 'Unknown photographer'),
                        'photo_url': photo.get('url', ''),
                        'license': PEXELS_LICENSE_URL,
                    }
                    fetched.append(product.name)
                    self.stdout.write(self.style.SUCCESS(f'FETCHED    {product.name} -> {target_name}'))
            except (requests.RequestException, OSError, ValueError) as error:
                missing.append(product.name)
                self.stderr.write(self.style.WARNING(f'MISSING    {product.name} ({error})'))

            if index < len(products) - 1 and delay > 0:
                time.sleep(delay)

        if credits:
            metadata_path.write_text(json.dumps(credits, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
            lines = [
                '# Product photo credits', '',
                'Photos in this folder were retrieved through the official Pexels API. Each source page identifies its photographer.',
                f'Pexels license: {PEXELS_LICENSE_URL}', '',
            ]
            for filename, item in sorted(credits.items()):
                lines.extend([
                    f"## {item['product']} — `{filename}`",
                    f"- Photographer: {item['photographer']}",
                    f"- Photo page: {item['photo_url']}",
                    f"- License: {item['license']}", '',
                ])
            credits_path.write_text('\n'.join(lines), encoding='utf-8')

        self.stdout.write('')
        self.stdout.write(self.style.SUCCESS(f'Photo summary: {len(fetched)} fetched, {len(skipped)} skipped, {len(missing)} missing.'))
        if missing:
            self.stdout.write(self.style.WARNING('Missing products: ' + ', '.join(missing)))
