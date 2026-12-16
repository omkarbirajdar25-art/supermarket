from django.contrib import admin
from .models import (Cart, CartItem, Category, Coupon, Customer, Department, DeliveryAddress,
                     GoogleAccount, InventoryTransaction, Order, OrderItem, Product, Student,
                     Supplier, UserProfile, WishlistItem)

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'price', 'quantity', 'minimum_stock', 'supplier', 'expiry_date', 'updated_at')
    list_filter = ('category', 'supplier', 'expiry_date')
    search_fields = ('name', 'brand', 'category')
    date_hierarchy = 'created_at'


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'contact_person', 'email', 'phone', 'status')
    list_filter = ('status', 'category')
    search_fields = ('name', 'contact_person', 'email', 'phone')


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'is_active', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('name', 'slug')


@admin.register(InventoryTransaction)
class InventoryTransactionAdmin(admin.ModelAdmin):
    list_display = ('product', 'transaction_type', 'quantity', 'transaction_date', 'user', 'remarks')
    list_filter = ('transaction_type', 'transaction_date')
    search_fields = ('product__name', 'remarks', 'user__email')
    date_hierarchy = 'transaction_date'
    readonly_fields = ('product', 'transaction_type', 'quantity', 'transaction_date', 'user', 'order')


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('order_number', 'user', 'total', 'status', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('order_number', 'user__email', 'recipient_name', 'phone')
    date_hierarchy = 'created_at'
    readonly_fields = ('order_number', 'user', 'subtotal', 'discount', 'delivery_fee', 'total', 'items', 'created_at')


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ('user', 'phone', 'created_at')
    search_fields = ('user__email', 'user__first_name', 'user__last_name', 'phone')
    date_hierarchy = 'created_at'


for model in (GoogleAccount, UserProfile, OrderItem, DeliveryAddress, Cart, CartItem, Coupon, WishlistItem, Department, Student):
    try:
        admin.site.register(model)
    except admin.sites.AlreadyRegistered:
        pass
