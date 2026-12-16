import html
import json
import re
import time
from io import BytesIO
from pathlib import Path

import requests
from django.conf import settings
from django.core.management.base import BaseCommand
from PIL import Image, ImageOps

from myapp.models import Product


COMMONS_API = 'https://commons.wikimedia.org/w/api.php'
MAX_IMAGE_BYTES = 150 * 1024
BLOCKED_TITLE_TERMS = (
    'illustration', 'diagram', 'logo', 'map', 'drawing', 'painting', 'poster',
    'screenshot', 'vector', 'icon', 'graphic', 'cartoon', 'clipart', 'render',
    'ai-generated', 'book scan', 'advertisement',
)
STOP_WORDS = {
    'a', 'an', 'and', 'at', 'bar', 'bars', 'bowl', 'bunch', 'close', 'closeup',
    'background', 'bakery', 'brand', 'close', 'cooking', 'dairy', 'dish', 'food',
    'fresh', 'fruit', 'grains', 'in', 'logo', 'no', 'of', 'on', 'photo', 'plain',
    'product', 'simple', 'snack', 'snacks', 'vegetable', 'vegetables', 'with', 'whole',
    'block', 'bottle', 'cup', 'drink', 'fresh', 'leaves', 'powder', 'roasted', 'salted',
}


def webp_bytes(source):
    image = ImageOps.exif_transpose(source).convert('RGB')
    image.thumbnail((800, 800), Image.Resampling.LANCZOS)
    for width in (800, 720, 640, 560, 480, 400):
        current = image.copy()
        current.thumbnail((width, width), Image.Resampling.LANCZOS)
        for quality in (82, 76, 70, 64, 58, 52, 46):
            buffer = BytesIO()
            current.save(buffer, format='WEBP', quality=quality, method=6)
            payload = buffer.getvalue()
            if len(payload) <= MAX_IMAGE_BYTES:
                return payload
    raise ValueError('Photo could not be compressed below 150 KB.')


def readable_metadata(value):
    return html.unescape(re.sub(r'<[^>]+>', '', value or '')).strip()


def allowed_license(metadata):
    license_name = readable_metadata(metadata.get('LicenseShortName', {}).get('value', '')).casefold()
    license_url = metadata.get('LicenseUrl', {}).get('value', '').casefold()
    if any(term in license_name for term in ('noncommercial', 'non-commercial', 'no derivatives', 'noderivatives')):
        return False
    if re.search(r'(?:by[- ]nc|by[- ]nd|cc[- ]nc|cc[- ]nd)', license_name) or '/by-nc' in license_url or '/by-nd' in license_url:
        return False
    return any(term in license_name for term in ('public domain', 'no restrictions', 'cc0', 'cc by', 'cc-by', 'gfdl')) or 'creativecommons.org/publicdomain' in license_url or 'creativecommons.org/licenses/by' in license_url


def tokens(value):
    return {part for part in re.findall(r'[a-z0-9]+', value.casefold()) if len(part) > 2 and part not in STOP_WORDS}


class Command(BaseCommand):
    help = 'Fetch real, reusable product photos from Wikimedia Commons and attach them to matching products.'

    def add_arguments(self, parser):
        parser.add_argument('--force', action='store_true', help='Replace existing product photos.')
        parser.add_argument('--delay', type=float, default=0.5, help='Seconds between Commons API searches.')

    def search_candidates(self, session, query):
        search_terms = ' '.join(word for word in re.findall(r'[a-z0-9]+', query.casefold()) if word not in STOP_WORDS)[:160]
        params = {
            'action': 'query',
            'list': 'search',
            'srsearch': search_terms,
            'srnamespace': 6,
            'srlimit': 12,
            'format': 'json',
        }
        data = None
        for attempt in range(4):
            response = session.get(COMMONS_API, params=params, timeout=(10, 30))
            if response.status_code == 429:
                retry_after = response.headers.get('Retry-After', '')
                wait = min(float(retry_after), 20) if retry_after.isdigit() else (2, 5, 12, 20)[attempt]
                self.stdout.write(self.style.WARNING(f'Commons rate limit reached; waiting {wait:g} seconds.'))
                time.sleep(wait)
                continue
            response.raise_for_status()
            data = response.json()
            error = data.get('error', {}).get('info', '')
            if error and ('busy' in error.casefold() or 'rate limit' in error.casefold()):
                wait = (2, 5, 12, 20)[attempt]
                self.stdout.write(self.style.WARNING(f'Commons search is busy; waiting {wait:g} seconds.'))
                time.sleep(wait)
                data = None
                continue
            if error:
                raise requests.RequestException(error)
            break
        if data is None:
            raise requests.RequestException('Commons search remained busy after retries.')

        search_results = data.get('query', {}).get('search', [])
        if not search_results:
            return []

        info_params = {
            'action': 'query',
            'titles': '|'.join(result['title'] for result in search_results),
            'prop': 'imageinfo',
            'iiprop': 'url|extmetadata|size|mime',
            'iiurlwidth': 800,
            'format': 'json',
        }
        info_data = None
        for attempt in range(4):
            response = session.get(COMMONS_API, params=info_params, timeout=(10, 30))
            if response.status_code == 429:
                retry_after = response.headers.get('Retry-After', '')
                try:
                    wait = min(float(retry_after), 20) if retry_after else (2, 5, 12, 20)[attempt]
                except ValueError:
                    wait = (2, 5, 12, 20)[attempt]
                self.stdout.write(self.style.WARNING(f'Commons rate limit reached; waiting {wait:g} seconds.'))
                time.sleep(wait)
                continue
            response.raise_for_status()
            info_data = response.json()
            if info_data.get('error'):
                error = info_data['error'].get('info', 'Commons image metadata search failed.')
                if 'busy' in error.casefold() or 'rate limit' in error.casefold():
                    wait = (2, 5, 12, 20)[attempt]
                    self.stdout.write(self.style.WARNING(f'Commons metadata is busy; waiting {wait:g} seconds.'))
                    time.sleep(wait)
                    info_data = None
                    continue
                raise requests.RequestException(error)
            break
        if info_data is None:
            raise requests.RequestException('Commons image metadata remained busy after retries.')

        terms = tokens(search_terms)
        candidates = []
        for page in info_data.get('query', {}).get('pages', {}).values():
            image_info = (page.get('imageinfo') or [{}])[0]
            title = page.get('title', '')
            if image_info.get('mime') not in ('image/jpeg', 'image/png', 'image/webp'):
                continue
            if not allowed_license(image_info.get('extmetadata', {})):
                continue
            if any(term in title.casefold() for term in BLOCKED_TITLE_TERMS):
                continue
            title_terms = tokens(title)
            score = len(terms & title_terms)
            if not score:
                continue
            candidates.append((score, -abs((image_info.get('width', 800) / max(image_info.get('height', 600), 1)) - (4 / 3)), title.casefold(), page, image_info))
        candidates.sort(key=lambda item: (-item[0], -item[1], item[2]))
        return [(page, image_info) for _, _, _, page, image_info in candidates]

    def write_credits(self, image_dir, credits):
        metadata_path = image_dir / '.commons_photo_credits.json'
        metadata_path.write_text(json.dumps(credits, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
        credits_lines = ['# Product photo credits', '', 'Photos were retrieved from Wikimedia Commons. Each listed source page contains the photo license and author details.', '']
        for filename, item in sorted(credits.items()):
            credits_lines.extend([
                f"## {item['product']} — `{filename}`",
                f"- Photographer/author: {item['photographer']}",
                f"- Source photo: {item['photo_url']}",
                f"- License: [{item['license']}]({item['license_url']})" if item['license_url'] else f"- License: {item['license']}",
                '',
            ])
        (image_dir / 'CREDITS.md').write_text('\n'.join(credits_lines), encoding='utf-8')

    def download_photo(self, session, image_info):
        image_url = image_info.get('thumburl') or image_info.get('url')
        if not image_url:
            raise ValueError('Commons search result has no image URL.')
        response = session.get(image_url, timeout=(10, 45))
        response.raise_for_status()
        with Image.open(BytesIO(response.content)) as source:
            return webp_bytes(source)

    def handle(self, *args, **options):
        mapping_path = Path(settings.BASE_DIR) / 'myapp' / 'data' / 'product_image_map.json'
        image_dir = Path(settings.MEDIA_ROOT) / 'products'
        image_dir.mkdir(parents=True, exist_ok=True)
        mapping = json.loads(mapping_path.read_text(encoding='utf-8'))
        products = {product.name.casefold(): product for product in Product.objects.all()}
        session = requests.Session()
        session.headers.update({'User-Agent': 'SupermarketInventoryPhotoFetcher/1.0 (local project; Wikimedia Commons API)'})
        metadata_path = image_dir / '.commons_photo_credits.json'
        credits = json.loads(metadata_path.read_text(encoding='utf-8')) if metadata_path.is_file() else {}
        manifest_path = image_dir / 'product_photo_manifest.json'
        manifest = json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.is_file() else {}
        attached = skipped = 0
        missing = []

        for index, (product_name, item) in enumerate(mapping.items()):
            filename = Path(item['filename']).with_suffix('.webp').name
            target = image_dir / filename
            product = products.get(product_name.casefold())
            if product and product.image and product.image.storage.exists(product.image.name) and not options['force'] and not target.is_file():
                try:
                    with product.image.storage.open(product.image.name, 'rb') as existing_file:
                        with Image.open(existing_file) as existing_photo:
                            payload = webp_bytes(existing_photo)
                    target.write_bytes(payload)
                    old_name = product.image.name
                    product.image.name = f'products/{filename}'
                    product.save(update_fields=['image'])
                    if old_name != product.image.name and product.image.storage.exists(old_name):
                        product.image.storage.delete(old_name)
                except (OSError, ValueError):
                    pass
            if target.is_file() and not options['force']:
                if product and product.image.name != f'products/{filename}':
                    old_name = product.image.name
                    product.image.name = f'products/{filename}'
                    product.save(update_fields=['image'])
                    if old_name and old_name != product.image.name and product.image.storage.exists(old_name):
                        product.image.storage.delete(old_name)
                skipped += 1
                manifest[product_name] = filename
                manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
                self.stdout.write(f'SKIPPED    {product_name} (photo already downloaded)')
                continue
            if product and product.image and product.image.storage.exists(product.image.name) and not options['force']:
                skipped += 1
                manifest[product_name] = Path(product.image.name).name
                manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
                self.stdout.write(f'SKIPPED    {product_name} (photo already attached)')
                continue

            try:
                candidates = self.search_candidates(session, item['query'])
                selected = None
                payload = None
                for page, image_info in candidates:
                    try:
                        candidate_payload = self.download_photo(session, image_info)
                    except (requests.RequestException, OSError, ValueError):
                        continue
                    selected, payload = (page, image_info), candidate_payload
                    break
                if not selected:
                    missing.append(product_name)
                    self.stdout.write(self.style.WARNING(f'MISSING    {product_name} (no matching free-license photo found)'))
                else:
                    page, image_info = selected
                    if target.exists():
                        target.unlink()
                    target.write_bytes(payload)
                    if product:
                        old_name = product.image.name if product.image else ''
                        product.image.name = f'products/{filename}'
                        product.save(update_fields=['image'])
                        if old_name and old_name != product.image.name and product.image.storage.exists(old_name):
                            product.image.storage.delete(old_name)
                    metadata = image_info.get('extmetadata', {})
                    credits[filename] = {
                        'product': product_name,
                        'photographer': readable_metadata(metadata.get('Artist', {}).get('value', '')) or 'Not credited on source page',
                        'photo_url': image_info.get('descriptionurl', ''),
                        'license': readable_metadata(metadata.get('LicenseShortName', {}).get('value', '')),
                        'license_url': metadata.get('LicenseUrl', {}).get('value', ''),
                    }
                    manifest[product_name] = filename
                    attached += 1
                    self.stdout.write(self.style.SUCCESS(f'FETCHED    {product_name} -> {filename}'))
                    self.write_credits(image_dir, credits)
                    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
            except (requests.RequestException, OSError, ValueError, KeyError) as error:
                missing.append(product_name)
                self.stderr.write(self.style.WARNING(f'MISSING    {product_name} ({error})'))

            if index < len(mapping) - 1 and options['delay'] > 0:
                time.sleep(options['delay'])

        self.write_credits(image_dir, credits)
        manifest = {name: filename for name, filename in manifest.items() if (image_dir / filename).is_file()}
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')

        self.stdout.write(self.style.SUCCESS(f'Photo summary: {attached} fetched, {skipped} already present, {len(missing)} missing.'))
        if missing:
            self.stdout.write(self.style.WARNING('Missing products: ' + ', '.join(missing)))
