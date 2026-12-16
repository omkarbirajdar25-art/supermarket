from rest_framework import serializers
from .models import Order, Product, WishlistItem


class GoogleLoginSerializer(serializers.Serializer):
    credential = serializers.CharField(trim_whitespace=True, max_length=10000)


class RefreshSerializer(serializers.Serializer):
    refresh = serializers.CharField(trim_whitespace=True)


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(trim_whitespace=True)


class ProductSerializer(serializers.ModelSerializer):
    reviewCount = serializers.IntegerField(source='review_count', required=False)
    soldCount = serializers.IntegerField(source='sold_count', required=False)
    isRecommended = serializers.BooleanField(source='is_recommended', required=False)
    isTrending = serializers.BooleanField(source='is_trending', required=False)
    price = serializers.FloatField()
    originalPrice = serializers.FloatField(source='original_price', required=False, allow_null=True)
    rating = serializers.FloatField(required=False, allow_null=True)
    image = serializers.ImageField(required=False, allow_null=True)
    imageUrl = serializers.URLField(source='image_url', required=False, allow_blank=True)

    class Meta:
        model = Product
        fields = ('id', 'name', 'brand', 'category', 'unit', 'description', 'highlights', 'image', 'imageUrl', 'originalPrice', 'price', 'quantity', 'rating',
                  'reviewCount', 'soldCount', 'isRecommended', 'isTrending')

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError('Price cannot be negative.')
        return value

    def validate_quantity(self, value):
        if value < 0:
            raise serializers.ValidationError('Quantity cannot be negative.')
        return value


class WishlistSerializer(serializers.ModelSerializer):
    productId = serializers.IntegerField(source='product_id')

    class Meta:
        model = WishlistItem
        fields = ('id', 'productId', 'created_at')


class OrderSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source='recipient_name')
    deliveryDate = serializers.DateField(source='delivery_date')
    paymentMethod = serializers.CharField(source='payment_method')
    couponCode = serializers.CharField(source='coupon_code', allow_blank=True)
    delivery = serializers.FloatField(source='delivery_fee')
    date = serializers.DateTimeField(source='created_at', read_only=True)

    class Meta:
        model = Order
        fields = ('id', 'name', 'phone', 'address', 'deliveryDate', 'slot', 'paymentMethod', 'couponCode',
                  'subtotal', 'discount', 'delivery', 'total', 'items', 'status', 'date')
        read_only_fields = ('id', 'subtotal', 'discount', 'delivery', 'total', 'status', 'date')


class CheckoutSerializer(serializers.Serializer):
    customer = serializers.DictField()
    deliveryDate = serializers.DateField()
    slot = serializers.CharField(max_length=80)
    paymentMethod = serializers.ChoiceField(choices=['cash_on_delivery'])
    couponCode = serializers.CharField(required=False, allow_blank=True, max_length=40)
    items = serializers.ListField(child=serializers.DictField(), allow_empty=False, max_length=100)

    def validate_customer(self, value):
        if not value.get('name') or not value.get('phone') or not value.get('address'):
            raise serializers.ValidationError('Name, phone and delivery address are required.')
        return value

    def validate_items(self, items):
        normalized = []
        for item in items:
            try:
                product_id, quantity = int(item['id']), int(item['quantity'])
            except (KeyError, TypeError, ValueError):
                raise serializers.ValidationError('Each item must include a product id and quantity.')
            if quantity < 1:
                raise serializers.ValidationError('Item quantities must be positive whole numbers.')
            normalized.append({'id': product_id, 'quantity': quantity})
        return normalized
