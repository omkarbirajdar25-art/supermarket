from django.core.management.base import BaseCommand

from myapp.models import Product


CATALOG = {
    'Fruits': [
        ('Apples', '1 kg', 160, 129, 24), ('Bananas', '1 dozen', 72, 59, 35), ('Oranges', '1 kg', 110, 89, 18),
        ('Green Grapes', '500 g', 95, 79, 14), ('Pomegranate', '2 pieces', 140, 119, 12),
    ],
    'Vegetables': [
        ('Tomatoes', '1 kg', 48, 39, 30), ('Potatoes', '1 kg', 42, 35, 45), ('Onions', '1 kg', 55, 45, 38),
        ('Spinach', '1 bunch', 32, 25, 16), ('Green Capsicum', '500 g', 60, 49, 20),
    ],
    'Dairy': [
        ('Toned Milk', '1 L', 68, 62, 40), ('Plain Curd', '500 g', 48, 42, 25), ('Salted Butter', '100 g', 62, 55, 17),
        ('Paneer', '200 g', 105, 95, 13), ('Cheddar Cheese Slices', '200 g', 145, 129, 11),
    ],
    'Bakery': [
        ('Whole Wheat Bread', '400 g', 55, 45, 15), ('Burger Buns', '4 pieces', 48, 40, 12), ('Plain Croissant', '2 pieces', 75, 65, 9),
        ('Rusk Toast', '300 g', 82, 69, 18), ('Multigrain Bread', '400 g', 68, 58, 10),
    ],
    'Grocery': [
        ('Basmati Rice', '5 kg', 540, 449, 30), ('Wheat Flour', '5 kg', 310, 269, 26), ('Toor Dal', '1 kg', 190, 165, 23),
        ('Sunflower Cooking Oil', '1 L', 165, 149, 21), ('White Sugar', '1 kg', 54, 48, 32),
    ],
    'Snacks': [
        ('Salted Potato Chips', '150 g', 40, 35, 22), ('Roasted Peanuts', '200 g', 85, 72, 17), ('Oat Cookies', '250 g', 110, 95, 15),
        ('Masala Snack Mix', '180 g', 65, 55, 14), ('Dark Chocolate Bar', '80 g', 95, 82, 8),
    ],
    'Beverages': [
        ('Orange Fruit Drink', '1 L', 110, 95, 19), ('Green Tea Bags', '25 bags', 145, 125, 16), ('Ground Coffee', '100 g', 175, 155, 12),
        ('Sparkling Water', '750 ml', 55, 49, 21), ('Mango Juice', '1 L', 125, 109, 13),
    ],
    'Personal Care': [
        ('Herbal Hand Wash', '250 ml', 115, 99, 18), ('Daily Shampoo', '340 ml', 220, 189, 14), ('Bathing Soap', '3 x 100 g', 120, 99, 24),
        ('Soft Toothbrush', '1 piece', 55, 45, 20), ('Moisturizing Lotion', '200 ml', 190, 169, 9),
    ],
}


class Command(BaseCommand):
    help = 'Create or refresh 40 generic sample products for the local SuperMart storefront.'

    def handle(self, *args, **options):
        created = updated = 0
        for category, entries in CATALOG.items():
            for name, unit, mrp, price, stock in entries:
                brand = {
                    'Fruits': 'Farm Select', 'Vegetables': 'Green Basket', 'Dairy': 'Daily Fresh',
                    'Bakery': 'Oven & Grain', 'Grocery': 'Pantry House', 'Snacks': 'Good Bites',
                    'Beverages': 'Sip & Go', 'Personal Care': 'Everyday Care',
                }[category]
                defaults = {
                    'brand': brand, 'category': category, 'unit': unit,
                    'original_price': mrp, 'price': price, 'quantity': stock,
                    'rating': '4.50', 'review_count': 0, 'sold_count': 0,
                    'is_recommended': category in ('Fruits', 'Dairy', 'Grocery'),
                    'is_trending': category in ('Fruits', 'Snacks'),
                    'description': f'{name}, selected for everyday {category.lower()} shopping.',
                    'highlights': ['Quality checked', 'Everyday value', 'Packed for freshness'],
                    'image_url': '',
                }
                product, was_created = Product.objects.get_or_create(
                    name=name,
                    defaults=defaults,
                )
                created += int(was_created)
                if not was_created:
                    for field, value in defaults.items():
                        if field != 'quantity':
                            setattr(product, field, value)
                    product.save()
                    updated += 1
        self.stdout.write(self.style.SUCCESS(f'Storefront sample catalog ready: {created} created, {updated} refreshed.'))
