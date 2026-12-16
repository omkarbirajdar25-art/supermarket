from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (GoogleLoginView, LogoutView, MeView, TokenRefreshView,
                    CategoryListView, OrderDetailView, OrderListCreateView, ProductViewSet,
                    TokenVerifyView, WishlistView, database_health, health)

router = DefaultRouter()
router.register('products', ProductViewSet, basename='product')

urlpatterns = [
    path('', include(router.urls)),
    path('categories/', CategoryListView.as_view(), name='category-list'),
    path('orders/', OrderListCreateView.as_view(), name='order-list-create'),
    path('orders/<int:pk>/', OrderDetailView.as_view(), name='order-detail'),
    path('wishlist/', WishlistView.as_view(), name='wishlist'),
    path('auth/google/', GoogleLoginView.as_view(), name='google-login'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('auth/logout/', LogoutView.as_view(), name='logout'),
    path('auth/me/', MeView.as_view(), name='me'),
    path('auth/token/verify/', TokenVerifyView.as_view(), name='token-verify'),
    path('health/', health, name='health'),
    path('health/database/', database_health, name='database-health'),
]
