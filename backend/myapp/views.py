import logging
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import DatabaseError, IntegrityError, connection, models, transaction
from django.db.models import Q
from google.auth.transport import requests as google_requests
from google.auth.exceptions import GoogleAuthError, TransportError
from google.oauth2 import id_token
from rest_framework import permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework import viewsets
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import CartItem, Category, Customer, GoogleAccount, InventoryTransaction, Order, OrderItem, Product, UserProfile, WishlistItem
from .serializers import (CheckoutSerializer, GoogleLoginSerializer, LogoutSerializer, OrderSerializer,
                          ProductSerializer, RefreshSerializer, WishlistSerializer, CategorySerializer)

logger = logging.getLogger(__name__)
User = get_user_model()


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    pagination_class = None

    def get_queryset(self):
        queryset = Product.objects.all()
        params = self.request.query_params
        search = params.get('search', '').strip()
        if search:
            queryset = queryset.filter(Q(name__icontains=search) | Q(brand__icontains=search) | Q(category__icontains=search))
        for key, field in [('category', 'category__iexact'), ('brand', 'brand__iexact')]:
            if params.get(key): queryset = queryset.filter(**{field: params[key]})
        if params.get('min_price'): queryset = queryset.filter(price__gte=params['min_price'])
        if params.get('max_price'): queryset = queryset.filter(price__lte=params['max_price'])
        if params.get('in_stock', '').lower() in ('true', '1', 'yes'): queryset = queryset.filter(quantity__gt=0)
        if params.get('discount', '').lower() in ('true', '1', 'yes'):
            queryset = queryset.filter(original_price__gt=0).exclude(original_price__isnull=True)
        ordering = params.get('ordering', '')
        if ordering in ('price', '-price', 'name', '-name', '-created_at'):
            queryset = queryset.order_by(ordering, 'id')
        return queryset

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        paginator = PageNumberPagination()
        try: requested_size = int(request.query_params.get('page_size', 40))
        except (TypeError, ValueError): requested_size = 40
        paginator.page_size = min(max(requested_size, 1), 100)
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(self.get_serializer(page, many=True).data)

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.AllowAny()]
        from .business_views import IsStoreAdmin
        return [IsStoreAdmin()]


class CategoryListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        from django.utils.text import slugify
        counts = {row['category']: row['count'] for row in Product.objects.values('category').annotate(count=models.Count('id')).order_by('category')}
        categories = {item.name: {'name': item.name, 'slug': item.slug, 'count': counts.pop(item.name, 0)} for item in Category.objects.filter(is_active=True).order_by('name')}
        categories.update({name: {'name': name, 'slug': slugify(name), 'count': count} for name, count in counts.items()})
        return Response(list(categories.values()))

    def post(self, request):
        from .business_views import IsStoreAdmin
        if not IsStoreAdmin().has_permission(request, self):
            return Response({'detail': 'Administrator access is required.'}, status=status.HTTP_403_FORBIDDEN)
        serializer = CategorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class CategoryDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def _category(self, request, pk):
        from .business_views import IsStoreAdmin
        if request.method in ('PATCH', 'PUT', 'DELETE') and not IsStoreAdmin().has_permission(request, self):
            return None, Response({'detail': 'Administrator access is required.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            return Category.objects.get(pk=pk), None
        except Category.DoesNotExist:
            return None, Response({'detail': 'Category not found.'}, status=status.HTTP_404_NOT_FOUND)

    def get(self, request, pk):
        category, error = self._category(request, pk)
        return error or Response(CategorySerializer(category).data)

    def patch(self, request, pk):
        category, error = self._category(request, pk)
        if error: return error
        serializer = CategorySerializer(category, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def put(self, request, pk):
        category, error = self._category(request, pk)
        if error: return error
        serializer = CategorySerializer(category, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        category, error = self._category(request, pk)
        if error: return error
        category.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class OrderListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        queryset = Order.objects.all() if request.user.is_staff or getattr(getattr(request.user, 'profile', None), 'role', '') == UserProfile.ADMIN else Order.objects.filter(user=request.user)
        return Response(OrderSerializer(queryset, many=True).data)

    def post(self, request):
        incoming = CheckoutSerializer(data=request.data)
        incoming.is_valid(raise_exception=True)
        data = incoming.validated_data
        quantities = {}
        for item in data['items']:
            quantities[item['id']] = quantities.get(item['id'], 0) + item['quantity']
        try:
            with transaction.atomic():
                products = {product.pk: product for product in Product.objects.select_for_update().filter(pk__in=sorted(quantities)).order_by('pk')}
                if len(products) != len(quantities):
                    return Response({'detail': 'A product in your basket is no longer available.'}, status=status.HTTP_409_CONFLICT)
                lines, subtotal = [], Decimal('0.00')
                for product_id, quantity in quantities.items():
                    product = products[product_id]
                    if product.quantity < quantity:
                        return Response({'detail': f'Only {product.quantity} units of {product.name} remain.'}, status=status.HTTP_409_CONFLICT)
                    unit_price = Decimal(product.price)
                    subtotal += unit_price * quantity
                    lines.append({'id': product.pk, 'name': product.name, 'price': float(unit_price), 'quantity': quantity})
                code = data.get('couponCode', '').strip().upper()
                discount = Decimal('0.00')
                if code == 'SAVE10': discount = (subtotal * Decimal('0.10')).quantize(Decimal('0.01'))
                elif code == 'FRESH50' and subtotal >= 500: discount = Decimal('50.00')
                elif code: return Response({'detail': 'This coupon is invalid or its minimum spend has not been met.'}, status=status.HTTP_400_BAD_REQUEST)
                delivery = Decimal('0.00') if subtotal >= 499 else Decimal('40.00')
                total = max(Decimal('0.00'), subtotal - discount + delivery)
                for product_id, quantity in quantities.items():
                    Product.objects.filter(pk=product_id).update(quantity=products[product_id].quantity - quantity)
                customer = data['customer']
                order = Order.objects.create(
                    user=request.user, recipient_name=customer['name'].strip(), phone=customer['phone'].strip(),
                    address=customer['address'].strip(), delivery_date=data['deliveryDate'], slot=data['slot'],
                    payment_method='cash_on_delivery', coupon_code=code, subtotal=subtotal, discount=discount,
                    delivery_fee=delivery, total=total, items=lines,
                )
                for line in lines:
                    product = products[line['id']]
                    OrderItem.objects.create(order=order, product=product, product_name=line['name'], unit_price=product.price, quantity=line['quantity'])
                    InventoryTransaction.objects.create(product=product, transaction_type=InventoryTransaction.OUT,
                        quantity=line['quantity'], user=request.user, remarks=f'Order {order.order_number}', order=order)
                CartItem.objects.filter(cart__user=request.user, product_id__in=quantities).delete()
        except DatabaseError:
            logger.exception('Unable to place order')
            return Response({'detail': 'The order could not be saved. Please retry.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class OrderDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        is_admin = request.user.is_staff or getattr(getattr(request.user, 'profile', None), 'role', '') == UserProfile.ADMIN
        with transaction.atomic():
            try:
                order_query = Order.objects.select_for_update()
                order = order_query.get(pk=pk) if is_admin else order_query.get(pk=pk, user=request.user)
            except Order.DoesNotExist:
                return Response({'detail': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)
            next_status = request.data.get('status')
            allowed = dict(Order.STATUS_CHOICES)
            if not is_admin and next_status != 'Cancelled':
                return Response({'detail': 'Customers may only cancel an order.'}, status=status.HTTP_403_FORBIDDEN)
            if next_status not in allowed:
                return Response({'detail': 'Unsupported order status.'}, status=status.HTTP_400_BAD_REQUEST)
            if order.status in ('Cancelled', 'Delivered') or (not is_admin and order.status not in ('Pending', 'Confirmed')):
                return Response({'detail': 'This order can no longer be changed.'}, status=status.HTTP_409_CONFLICT)
            if next_status == 'Cancelled':
                if order.line_items.exists():
                    for line in order.line_items.select_related('product'):
                        Product.objects.filter(pk=line.product_id).update(quantity=models.F('quantity') + line.quantity)
                        InventoryTransaction.objects.create(product=line.product, transaction_type=InventoryTransaction.IN,
                            quantity=line.quantity, user=request.user, remarks=f'Cancellation {order.order_number}', order=order)
                else:
                    for line in order.items:
                        Product.objects.filter(pk=line['id']).update(quantity=models.F('quantity') + line['quantity'])
            order.status = next_status
            order.save(update_fields=['status'])
        return Response(OrderSerializer(order).data)


class WishlistView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response([item.product_id for item in WishlistItem.objects.filter(user=request.user).order_by('-created_at')])

    def post(self, request):
        try: product = Product.objects.get(pk=request.data.get('productId'))
        except (Product.DoesNotExist, ValueError, TypeError): return Response({'detail': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)
        item, _ = WishlistItem.objects.get_or_create(user=request.user, product=product)
        return Response(WishlistSerializer(item).data, status=status.HTTP_201_CREATED)

    def delete(self, request):
        WishlistItem.objects.filter(user=request.user, product_id=request.query_params.get('productId')).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AuthThrottle(AnonRateThrottle):
    scope = 'auth'


class GoogleLoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        serializer = GoogleLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not settings.GOOGLE_CLIENT_ID:
            return Response({'detail': 'Google login is not configured.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        try:
            claims = id_token.verify_oauth2_token(
                serializer.validated_data['credential'], google_requests.Request(), settings.GOOGLE_CLIENT_ID
            )
        except TransportError as exc:
            logger.warning('Google token verification is temporarily unavailable: %s', exc.__class__.__name__)
            return Response({'detail': 'Google token verification is temporarily unavailable. Please retry shortly.'},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except GoogleAuthError:
            raise AuthenticationFailed('Invalid or expired Google credential.')
        except ValueError:
            raise AuthenticationFailed('Invalid or expired Google credential.')
        if claims.get('iss') not in ('accounts.google.com', 'https://accounts.google.com'):
            raise AuthenticationFailed('Invalid Google token issuer.')
        if not claims.get('iat') or not claims.get('exp'):
            raise AuthenticationFailed('Google token is missing required timestamps.')
        if claims.get('email_verified') is not True:
            raise AuthenticationFailed('A verified Google email is required.')
        subject, email = claims.get('sub'), claims.get('email', '').strip().lower()
        if not subject or not email:
            raise AuthenticationFailed('Google token is missing account identifiers.')

        try:
            with transaction.atomic():
                account = GoogleAccount.objects.select_related('user').filter(subject=subject).first()
                if account:
                    user = account.user
                    account.email = email
                    account.email_verified = True
                    account.full_name = claims.get('name', '')[:255]
                    account.given_name = claims.get('given_name', '')[:150]
                    account.family_name = claims.get('family_name', '')[:150]
                    account.picture_url = claims.get('picture', '')[:2048]
                    account.save(update_fields=['email', 'email_verified', 'full_name', 'given_name', 'family_name', 'picture_url'])
                else:
                    if User.objects.filter(email__iexact=email).exists():
                        return Response({'detail': 'An account with this email already exists. Sign in to that account and link Google through a verified account recovery flow.'}, status=status.HTTP_409_CONFLICT)
                    base = email.split('@', 1)[0][:135] or 'google-user'
                    username, suffix = base, 1
                    while User.objects.filter(username=username).exists():
                        username = f'{base[:130]}-{suffix}'
                        suffix += 1
                    user = User.objects.create_user(
                        username=username, email=email,
                        first_name=claims.get('given_name', '')[:150],
                        last_name=claims.get('family_name', '')[:150],
                    )
                    GoogleAccount.objects.create(
                        user=user, subject=subject, email=email, email_verified=True,
                        full_name=claims.get('name', '')[:255], given_name=claims.get('given_name', '')[:150],
                        family_name=claims.get('family_name', '')[:150], picture_url=claims.get('picture', '')[:2048],
                    )
                UserProfile.objects.get_or_create(user=user, defaults={'role': UserProfile.CUSTOMER})
                Customer.objects.get_or_create(user=user)
        except IntegrityError:
            # Concurrent first logins may race on the unique subject/email constraints.
            account = GoogleAccount.objects.select_related('user').filter(subject=subject).first()
            if not account:
                return Response({'detail': 'This account could not be created safely. Please retry.'}, status=status.HTTP_409_CONFLICT)
            user = account.user

        refresh = RefreshToken.for_user(user)
        UserProfile.objects.get_or_create(user=user, defaults={'role': UserProfile.CUSTOMER})
        Customer.objects.get_or_create(user=user)
        return Response({
            'access': str(refresh.access_token), 'refresh': str(refresh),
            'accessToken': str(refresh.access_token), 'refreshToken': str(refresh),
            'user': {'id': user.pk, 'email': user.email, 'name': claims.get('name', ''), 'role': UserProfile.CUSTOMER},
        }, status=status.HTTP_200_OK)


class TokenRefreshView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        serializer = RefreshSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            refresh = RefreshToken(serializer.validated_data['refresh'])
            data = {'access': str(refresh.access_token)}
            if settings.SIMPLE_JWT.get('ROTATE_REFRESH_TOKENS', False):
                refresh.blacklist()
                refresh.set_jti()
                refresh.set_exp()
                refresh.set_iat()
                refresh.outstand()
                data['refresh'] = str(refresh)
            return Response(data)
        except TokenError:
            return Response({'detail': 'Invalid, expired, or revoked refresh token.'}, status=status.HTTP_401_UNAUTHORIZED)


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            token = RefreshToken(serializer.validated_data['refresh'])
            if str(token['user_id']) != str(request.user.pk):
                return Response({'detail': 'Refresh token does not belong to this user.'}, status=status.HTTP_403_FORBIDDEN)
            token.blacklist()
        except TokenError:
            return Response({'detail': 'Invalid or already revoked refresh token.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'detail': 'Logged out.'}, status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        account = getattr(request.user, 'google_account', None)
        profile, _ = UserProfile.objects.get_or_create(user=request.user, defaults={'role': UserProfile.ADMIN if request.user.is_staff else UserProfile.CUSTOMER})
        return Response({'id': request.user.pk, 'email': request.user.email,
                         'name': account.full_name if account else request.user.get_full_name(),
                         'firstName': request.user.first_name, 'lastName': request.user.last_name,
                         'phone': getattr(getattr(request.user, 'customer_record', None), 'phone', ''), 'role': profile.role})

    def patch(self, request):
        user = request.user
        if 'firstName' in request.data: user.first_name = str(request.data['firstName']).strip()[:150]
        if 'lastName' in request.data: user.last_name = str(request.data['lastName']).strip()[:150]
        user.save(update_fields=['first_name', 'last_name'])
        if 'phone' in request.data:
            customer, _ = Customer.objects.get_or_create(user=user)
            customer.phone = str(request.data['phone']).strip()[:30]
            customer.save(update_fields=['phone', 'updated_at'])
        return self.get(request)


class TokenVerifyView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        from rest_framework_simplejwt.serializers import TokenVerifySerializer
        serializer = TokenVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response({'valid': True})


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def health(request):
    return Response({'status': 'ok'})


@api_view(['GET'])
@permission_classes([permissions.IsAdminUser])
def database_health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
        return Response({'status': 'ok', 'database': 'available'})
    except DatabaseError:
        logger.exception('Database health check failed')
        return Response({'status': 'error', 'database': 'unavailable'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
