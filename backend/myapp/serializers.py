from rest_framework import serializers
from .models import (CartItem, Category, Customer, DeliveryAddress, InventoryTransaction, Order,
                     Product, Supplier, UserProfile, WishlistItem)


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
    purchasePrice = serializers.DecimalField(source='purchase_price', max_digits=10, decimal_places=2, required=False)
    minimumStock = serializers.IntegerField(source='minimum_stock', required=False)
    expiryDate = serializers.DateField(source='expiry_date', required=False, allow_null=True)
    supplierId = serializers.PrimaryKeyRelatedField(source='supplier', queryset=Supplier.objects.all(), required=False, allow_null=True)

    class Meta:
        model = Product
        fields = ('id', 'name', 'brand', 'category', 'unit', 'description', 'highlights', 'image', 'imageUrl', 'originalPrice', 'price', 'quantity', 'rating',
                  'reviewCount', 'soldCount', 'isRecommended', 'isTrending', 'purchasePrice', 'minimumStock', 'expiryDate', 'supplierId')

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError('Price cannot be negative.')
        return value

    def validate_quantity(self, value):
        if value < 0:
            raise serializers.ValidationError('Quantity cannot be negative.')
        return value

    def validate_purchase_price(self, value):
        if value < 0: raise serializers.ValidationError('Purchase price cannot be negative.')
        return value

    def create(self, validated_data):
        name = validated_data.get('category', '').strip()
        if name:
            category, _ = Category.objects.get_or_create(name=name)
            validated_data['category_record'] = category
        return super().create(validated_data)

    def update(self, instance, validated_data):
        name = validated_data.get('category', instance.category).strip()
        if name:
            category, _ = Category.objects.get_or_create(name=name)
            validated_data['category_record'] = category
        return super().update(instance, validated_data)


class RegisterSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8, max_length=128)
    role = serializers.ChoiceField(choices=['customer'], required=False)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    role = serializers.ChoiceField(choices=['admin', 'customer'], required=False)


class SupplierSerializer(serializers.ModelSerializer):
    contact = serializers.CharField(source='contact_person', required=False, allow_blank=True)
    class Meta:
        model = Supplier
        fields = ('id', 'name', 'category', 'contact', 'contact_person', 'email', 'phone', 'address', 'status', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')


class CategorySerializer(serializers.ModelSerializer):
    count = serializers.SerializerMethodField()
    class Meta:
        model = Category
        fields = ('id', 'name', 'slug', 'description', 'is_active', 'count', 'created_at')
        read_only_fields = ('id', 'slug', 'created_at')
    def get_count(self, obj): return obj.products.count() or Product.objects.filter(category__iexact=obj.name).count()


class InventoryTransactionSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source='product.name', read_only=True)
    direction = serializers.SerializerMethodField()
    dateValue = serializers.DateTimeField(source='transaction_date', read_only=True)
    date = serializers.DateTimeField(source='transaction_date', read_only=True)
    note = serializers.CharField(source='remarks', read_only=True)
    class Meta:
        model = InventoryTransaction
        fields = ('id', 'product', 'name', 'transaction_type', 'direction', 'quantity', 'transaction_date', 'dateValue', 'date', 'remarks', 'note', 'user')
        read_only_fields = fields
    def get_direction(self, obj): return 'in' if obj.transaction_type == InventoryTransaction.IN else 'out'


class CustomerSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source='user_id', read_only=True)
    name = serializers.SerializerMethodField()
    email = serializers.EmailField(source='user.email', read_only=True)
    createdAt = serializers.DateTimeField(source='created_at', read_only=True)
    class Meta:
        model = Customer
        fields = ('id', 'name', 'email', 'phone', 'createdAt')
    def get_name(self, obj): return obj.user.get_full_name() or obj.user.email or obj.user.username


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryAddress
        fields = ('id', 'label', 'recipient_name', 'phone', 'address', 'is_default', 'created_at')
        read_only_fields = ('id', 'created_at')


class CartItemSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source='product_id')
    name = serializers.CharField(source='product.name', read_only=True)
    price = serializers.DecimalField(source='product.price', max_digits=10, decimal_places=2, read_only=True)
    class Meta:
        model = CartItem
        fields = ('id', 'name', 'price', 'quantity')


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
