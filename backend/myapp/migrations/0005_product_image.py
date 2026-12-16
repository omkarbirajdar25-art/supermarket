from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('myapp', '0004_product_description_product_highlights_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='product',
            name='image',
            field=models.ImageField(blank=True, null=True, upload_to='products/'),
        ),
    ]
