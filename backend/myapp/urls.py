from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (GoogleLoginView, LogoutView, MeView, TokenRefreshView,
                    CategoryListView, OrderDetailView, OrderListCreateView, ProductViewSet,
                    CategoryDetailView, TokenVerifyView, WishlistView, database_health, health)
from .business_views import (AddressListView, CartView, CategoryViewSet, CustomerListView, DashboardStatsView,
                             ForgotPasswordView, InventoryTransactionsView, InventoryView, LoginView, LowStockView,
                             RegisterView, ResetPasswordView, SupplierViewSet, inventory_report, sales_report)

router = DefaultRouter()
router.register('products', ProductViewSet, basename='product')
router.register('categories/manage', CategoryViewSet, basename='category-manage')
router.register('suppliers', SupplierViewSet, basename='supplier')

urlpatterns = [
    path('', include(router.urls)),
    path('categories/', CategoryListView.as_view(), name='category-list'),
    path('categories/<int:pk>/', CategoryDetailView.as_view(), name='category-detail'),
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('auth/login/', LoginView.as_view(), name='auth-login'),
    path('auth/forgot-password/', ForgotPasswordView.as_view(), name='forgot-password'),
    path('auth/reset-password/<str:uid>/<str:token>/', ResetPasswordView.as_view(), name='reset-password'),
    path('orders/', OrderListCreateView.as_view(), name='order-list-create'),
    path('orders/<int:pk>/', OrderDetailView.as_view(), name='order-detail'),
    path('wishlist/', WishlistView.as_view(), name='wishlist'),
    path('cart/', CartView.as_view(), name='cart'),
    path('addresses/', AddressListView.as_view(), name='address-list'),
    path('inventory/', InventoryView.as_view(), name='inventory'),
    path('inventory/transactions/', InventoryTransactionsView.as_view(), name='inventory-transactions'),
    path('inventory/low-stock/', LowStockView.as_view(), name='inventory-low-stock'),
    path('customers/', CustomerListView.as_view(), name='customers'),
    path('dashboard/stats/', DashboardStatsView.as_view(), name='dashboard-stats'),
    path('reports/sales/', sales_report, name='sales-report'),
    path('reports/inventory/', inventory_report, name='inventory-report'),
    path('auth/google/', GoogleLoginView.as_view(), name='google-login'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('auth/logout/', LogoutView.as_view(), name='logout'),
    path('auth/me/', MeView.as_view(), name='me'),
    path('auth/profile/', MeView.as_view(), name='profile'),
    path('auth/token/verify/', TokenVerifyView.as_view(), name='token-verify'),
    path('health/', health, name='health'),
    path('health/database/', database_health, name='database-health'),
]
