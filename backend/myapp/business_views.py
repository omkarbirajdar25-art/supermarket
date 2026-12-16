from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.db import DatabaseError, transaction
from django.db.models import Count, F, Sum
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import permissions, serializers, status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (Cart, CartItem, Category, Coupon, Customer, DeliveryAddress, InventoryTransaction,
                     Order, OrderItem, Product, Supplier, UserProfile)
from .serializers import (AddressSerializer, CartItemSerializer, CategorySerializer, CustomerSerializer,
                          InventoryTransactionSerializer, LoginSerializer, ProductSerializer,
                          RegisterSerializer, SupplierSerializer)

User = get_user_model()


class AuthThrottle(AnonRateThrottle):
    scope = 'auth'


def is_store_admin(user):
    return bool(user and user.is_authenticated and (user.is_staff or getattr(getattr(user, 'profile', None), 'role', '') == UserProfile.ADMIN))


class IsStoreAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_store_admin(request.user)


def ensure_customer(user):
    UserProfile.objects.get_or_create(user=user, defaults={'role': UserProfile.CUSTOMER})
    return Customer.objects.get_or_create(user=user)[0]


def token_payload(user):
    refresh = RefreshToken.for_user(user)
    profile, _ = UserProfile.objects.get_or_create(user=user, defaults={'role': UserProfile.ADMIN if user.is_staff else UserProfile.CUSTOMER})
    return {'accessToken': str(refresh.access_token), 'refreshToken': str(refresh),
            'access': str(refresh.access_token), 'refresh': str(refresh),
            'user': {'id': user.pk, 'name': user.get_full_name() or user.email or user.username,
                     'email': user.email, 'role': profile.role}}


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        incoming = RegisterSerializer(data=request.data)
        incoming.is_valid(raise_exception=True)
        data = incoming.validated_data
        email = data['email'].strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            return Response({'email': ['An account with this email already exists.']}, status=status.HTTP_409_CONFLICT)
        try:
            validate_password(data['password'])
        except ValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})
        try:
            with transaction.atomic():
                base = email.split('@', 1)[0][:140] or 'customer'
                username, i = base, 1
                while User.objects.filter(username=username).exists():
                    username = f'{base[:130]}-{i}'
                    i += 1
                first, _, last = data['name'].strip().partition(' ')
                user = User.objects.create_user(username=username, email=email, password=data['password'], first_name=first, last_name=last)
                UserProfile.objects.create(user=user, role=UserProfile.CUSTOMER)
                Customer.objects.create(user=user)
        except DatabaseError:
            return Response({'detail': 'Registration could not be saved. Please retry.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(token_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        incoming = LoginSerializer(data=request.data)
        incoming.is_valid(raise_exception=True)
        data = incoming.validated_data
        user_record = User.objects.filter(email__iexact=data['email'].strip()).first()
        user = authenticate(request, username=user_record.username if user_record else data['email'], password=data['password'])
        if not user or not user.is_active:
            return Response({'detail': 'Email or password is incorrect.'}, status=status.HTTP_401_UNAUTHORIZED)
        requested_role = data.get('role', 'admin' if user.is_staff else 'customer')
        profile, _ = UserProfile.objects.get_or_create(user=user, defaults={'role': UserProfile.ADMIN if user.is_staff else UserProfile.CUSTOMER})
        if requested_role == 'admin' and not is_store_admin(user):
            return Response({'detail': 'This account does not have store administrator access.'}, status=status.HTTP_403_FORBIDDEN)
        if requested_role == 'customer' and is_store_admin(user):
            return Response({'detail': 'Use the store team sign-in for this account.'}, status=status.HTTP_403_FORBIDDEN)
        if profile.role == UserProfile.CUSTOMER:
            ensure_customer(user)
        return Response(token_payload(user))


class ForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        if not email:
            raise serializers.ValidationError({'email': 'Enter an email address.'})
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f'{settings.FRONTEND_URL}/reset-password/{uid}/{token}'
            send_mail('Reset your SuperMart password', f'Use this link to reset your password: {link}\nIf you did not request this, ignore this message.', settings.DEFAULT_FROM_EMAIL, [email], fail_silently=False)
        return Response({'message': 'If an account exists for that email, password reset instructions have been sent.'})


class ResetPasswordView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request, uid, token):
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(uid)))
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            user = None
        if not user or not default_token_generator.check_token(user, token):
            return Response({'detail': 'This password reset link is invalid or expired.'}, status=status.HTTP_400_BAD_REQUEST)
        password = request.data.get('password', '')
        try:
            validate_password(password, user=user)
        except ValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})
        user.set_password(password)
        user.save(update_fields=['password'])
        return Response({'message': 'Password updated. You can now sign in.'})


class SupplierViewSet(viewsets.ModelViewSet):
    serializer_class = SupplierSerializer
    permission_classes = [IsStoreAdmin]
    queryset = Supplier.objects.all().order_by('name')
    def get_queryset(self):
        qs = super().get_queryset()
        search = self.request.query_params.get('search', '').strip()
        return qs.filter(name__icontains=search) if search else qs


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    queryset = Category.objects.annotate(product_count=Count('products')).order_by('name')
    def get_permissions(self):
        return [permissions.AllowAny()] if self.action in ('list', 'retrieve') else [IsStoreAdmin()]
    def get_queryset(self):
        qs = super().get_queryset()
        search = self.request.query_params.get('search', '').strip()
        return qs.filter(name__icontains=search) if search else qs


class InventoryView(APIView):
    permission_classes = [IsStoreAdmin]

    def get(self, request):
        return Response(ProductSerializer(Product.objects.all(), many=True, context={'request': request}).data)

    def post(self, request):
        product_id = request.data.get('productId', request.data.get('product'))
        try:
            quantity = int(request.data.get('quantity'))
            direction = str(request.data.get('direction', request.data.get('type', 'in'))).upper()
            product_id = int(product_id)
        except (TypeError, ValueError):
            raise serializers.ValidationError({'detail': 'Product and whole-number quantity are required.'})
        if quantity < 1 or direction not in ('IN', 'OUT', 'ADJUSTMENT'):
            raise serializers.ValidationError({'detail': 'Use a positive quantity and type IN, OUT, or ADJUSTMENT.'})
        try:
            with transaction.atomic():
                product = Product.objects.select_for_update().get(pk=product_id)
                if direction == 'IN':
                    new_quantity = product.quantity + quantity
                elif direction == 'OUT':
                    new_quantity = product.quantity - quantity
                else:
                    # ADJUSTMENT records the physical count as the new stock level.
                    new_quantity = quantity
                if new_quantity < 0:
                    return Response({'detail': f'Only {product.quantity} units of {product.name} remain.'}, status=status.HTTP_409_CONFLICT)
                product.quantity = new_quantity
                product.save(update_fields=['quantity', 'updated_at'])
                entry = InventoryTransaction.objects.create(product=product, transaction_type=direction, quantity=quantity,
                    user=request.user, remarks=str(request.data.get('note', request.data.get('remarks', '')))[:255])
        except Product.DoesNotExist:
            return Response({'detail': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'transaction': InventoryTransactionSerializer(entry).data,
                         'product': ProductSerializer(product, context={'request': request}).data}, status=status.HTTP_201_CREATED)


class InventoryTransactionsView(APIView):
    permission_classes = [IsStoreAdmin]
    def get(self, request):
        qs = InventoryTransaction.objects.select_related('product', 'user')
        product = request.query_params.get('product')
        if product: qs = qs.filter(product_id=product)
        start, end = request.query_params.get('from'), request.query_params.get('to')
        if start: qs = qs.filter(transaction_date__date__gte=start)
        if end: qs = qs.filter(transaction_date__date__lte=end)
        return Response(InventoryTransactionSerializer(qs[:500], many=True).data)


class LowStockView(APIView):
    permission_classes = [IsStoreAdmin]
    def get(self, request):
        return Response(ProductSerializer(Product.objects.filter(quantity__lte=F('minimum_stock')), many=True, context={'request': request}).data)


class CustomerListView(APIView):
    permission_classes = [IsStoreAdmin]
    def get(self, request):
        qs = Customer.objects.select_related('user').order_by('-created_at')
        search = request.query_params.get('search', '').strip()
        if search: qs = qs.filter(user__email__icontains=search) | qs.filter(user__first_name__icontains=search)
        return Response(CustomerSerializer(qs[:500], many=True).data)


class CartView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        return Response(CartItemSerializer(cart.items.select_related('product'), many=True).data)
    def post(self, request):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        product_id = request.data.get('id', request.data.get('productId'))
        try:
            product = Product.objects.get(pk=product_id)
            qty = int(request.data.get('quantity', 1))
        except (Product.DoesNotExist, TypeError, ValueError):
            return Response({'detail': 'Product or quantity is invalid.'}, status=status.HTTP_400_BAD_REQUEST)
        if qty < 1 or product.quantity < qty: return Response({'detail': 'Requested quantity is not available.'}, status=status.HTTP_409_CONFLICT)
        item, _ = CartItem.objects.get_or_create(cart=cart, product=product, defaults={'quantity': qty})
        if item.quantity != qty:
            item.quantity = qty
            item.save(update_fields=['quantity'])
        return Response(CartItemSerializer(item).data, status=status.HTTP_200_OK)
    def patch(self, request):
        product_id = request.data.get('id', request.data.get('productId'))
        try: item = CartItem.objects.select_related('product').get(cart__user=request.user, product_id=product_id)
        except CartItem.DoesNotExist: return Response({'detail': 'Cart item not found.'}, status=status.HTTP_404_NOT_FOUND)
        qty = int(request.data.get('quantity', 0))
        if qty <= 0: item.delete(); return Response(status=status.HTTP_204_NO_CONTENT)
        if qty > item.product.quantity: return Response({'detail': 'Requested quantity is not available.'}, status=status.HTTP_409_CONFLICT)
        item.quantity = qty; item.save(update_fields=['quantity'])
        return Response(CartItemSerializer(item).data)
    def delete(self, request):
        items = CartItem.objects.filter(cart__user=request.user)
        product_id = request.query_params.get('id')
        if product_id:
            items = items.filter(product_id=product_id)
        items.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AddressListView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        customer = ensure_customer(request.user)
        return Response(AddressSerializer(customer.addresses.all(), many=True).data)
    def post(self, request):
        customer = ensure_customer(request.user)
        incoming = AddressSerializer(data=request.data); incoming.is_valid(raise_exception=True)
        address = incoming.save(customer=customer)
        return Response(AddressSerializer(address).data, status=status.HTTP_201_CREATED)


class DashboardStatsView(APIView):
    permission_classes = [IsStoreAdmin]
    def get(self, request):
        low = Product.objects.filter(quantity__lte=F('minimum_stock'))
        return Response({'totalProducts': Product.objects.count(), 'totalInventoryQuantity': Product.objects.aggregate(total=Sum('quantity'))['total'] or 0,
            'totalSuppliers': Supplier.objects.count(), 'totalCustomers': Customer.objects.count(), 'totalOrders': Order.objects.count(),
            'lowStockProducts': low.count(), 'outOfStockProducts': Product.objects.filter(quantity=0).count(),
            'recentTransactions': InventoryTransactionSerializer(InventoryTransaction.objects.select_related('product')[:10], many=True).data,
            'recentOrders': list(Order.objects.order_by('-created_at').values('id', 'total', 'status', 'created_at')[:10])})


@api_view(['GET'])
@permission_classes([IsStoreAdmin])
def sales_report(request):
    since = timezone.now() - timedelta(days=90)
    orders = Order.objects.exclude(status='Cancelled').filter(created_at__gte=since)
    return Response({'totalSales': orders.aggregate(total=Sum('total'))['total'] or Decimal('0.00'),
        'orders': list(orders.values('id', 'total', 'status', 'created_at').order_by('-created_at')[:500])})


@api_view(['GET'])
@permission_classes([IsStoreAdmin])
def inventory_report(request):
    return Response(list(Product.objects.values('id', 'name', 'category', 'quantity', 'minimum_stock', 'purchase_price', 'price').order_by('name')))
