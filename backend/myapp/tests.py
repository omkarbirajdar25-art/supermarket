from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from .models import GoogleAccount, InventoryTransaction, Order, Product, UserProfile


@override_settings(GOOGLE_CLIENT_ID='test-client-id.apps.googleusercontent.com')
class AuthenticationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.claims = {'iss': 'https://accounts.google.com', 'aud': 'test-client-id.apps.googleusercontent.com',
                       'iat': 1700000000, 'exp': 2000000000, 'sub': 'google-sub-1',
                       'email': 'person@example.com', 'email_verified': True, 'name': 'Test Person',
                       'given_name': 'Test', 'family_name': 'Person'}

    @patch('myapp.views.id_token.verify_oauth2_token')
    def test_new_google_user_receives_jwt_and_profile(self, verify):
        verify.return_value = self.claims
        response = self.client.post('/api/auth/google/', {'credential': 'mock-id-token'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertTrue(GoogleAccount.objects.filter(subject='google-sub-1').exists())

    @patch('myapp.views.id_token.verify_oauth2_token')
    def test_existing_google_user_is_reused(self, verify):
        verify.return_value = self.claims
        first = self.client.post('/api/auth/google/', {'credential': 'token'}, format='json')
        second = self.client.post('/api/auth/google/', {'credential': 'token'}, format='json')
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(get_user_model().objects.count(), 1)

    @patch('myapp.views.id_token.verify_oauth2_token')
    def test_unverified_email_is_rejected(self, verify):
        verify.return_value = {**self.claims, 'email_verified': False}
        response = self.client.post('/api/auth/google/', {'credential': 'token'}, format='json')
        self.assertEqual(response.status_code, 401)
        self.assertEqual(get_user_model().objects.count(), 0)

    @patch('myapp.views.id_token.verify_oauth2_token')
    def test_invalid_token_is_rejected(self, verify):
        verify.side_effect = ValueError('invalid')
        response = self.client.post('/api/auth/google/', {'credential': 'bad'}, format='json')
        self.assertEqual(response.status_code, 401)

    @patch('myapp.views.id_token.verify_oauth2_token')
    def test_existing_email_is_not_auto_linked(self, verify):
        verify.return_value = self.claims
        get_user_model().objects.create_user(username='person', email='person@example.com', password='unusable')
        response = self.client.post('/api/auth/google/', {'credential': 'token'}, format='json')
        self.assertEqual(response.status_code, 409)
        self.assertEqual(GoogleAccount.objects.count(), 0)

    def test_protected_profile_requires_authentication(self):
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)

    def test_logout_blacklists_refresh_token(self):
        user = get_user_model().objects.create_user(username='logout-user')
        refresh = RefreshToken.for_user(user)
        self.client.force_authenticate(user=user)
        response = self.client.post('/api/auth/logout/', {'refresh': str(refresh)}, format='json')
        self.assertEqual(response.status_code, 200)
        refresh_response = self.client.post('/api/auth/token/refresh/', {'refresh': str(refresh)}, format='json')
        self.assertEqual(refresh_response.status_code, 401)


class StoreApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = get_user_model().objects.create_user(username='admin', password='StrongPass123!', is_staff=True)
        UserProfile.objects.create(user=self.admin, role=UserProfile.ADMIN)
        self.customer = get_user_model().objects.create_user(username='customer', email='shopper@example.com', password='StrongPass123!')
        UserProfile.objects.create(user=self.customer, role=UserProfile.CUSTOMER)
        self.product = Product.objects.create(name='Rice', category='Pantry', price='100.00', quantity=8, minimum_stock=3)

    def test_product_read_is_public_and_write_is_admin_only(self):
        self.assertEqual(self.client.get('/api/products/').status_code, 200)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post('/api/products/', {'name': 'Oil', 'category': 'Pantry', 'price': 80}, format='json').status_code, 403)
        self.client.force_authenticate(self.admin)
        created = self.client.post('/api/products/', {'name': 'Oil', 'category': 'Pantry', 'price': 80, 'quantity': 4}, format='json')
        self.assertEqual(created.status_code, 201)

    def test_stock_in_and_out_create_audit_rows_and_prevent_negative(self):
        self.client.force_authenticate(self.admin)
        result = self.client.post('/api/inventory/', {'productId': self.product.pk, 'quantity': 5, 'direction': 'in'}, format='json')
        self.assertEqual(result.status_code, 201)
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, 13)
        denied = self.client.post('/api/inventory/', {'productId': self.product.pk, 'quantity': 14, 'direction': 'out'}, format='json')
        self.assertEqual(denied.status_code, 409)
        self.assertEqual(InventoryTransaction.objects.count(), 1)

    def test_checkout_deducts_stock_and_customer_can_cancel_once(self):
        self.client.force_authenticate(self.customer)
        result = self.client.post('/api/orders/', {
            'customer': {'name': 'Shopper', 'phone': '1234567890', 'address': '1 Main Street'},
            'deliveryDate': '2027-01-01', 'slot': 'Morning', 'paymentMethod': 'cash_on_delivery',
            'items': [{'id': self.product.pk, 'quantity': 2}],
        }, format='json')
        self.assertEqual(result.status_code, 201, result.data)
        order_id = result.data['id']
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, 6)
        self.assertEqual(result.data['status'], 'Pending')
        cancelled = self.client.patch(f'/api/orders/{order_id}/', {'status': 'Cancelled'}, format='json')
        self.assertEqual(cancelled.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, 8)
        repeated = self.client.patch(f'/api/orders/{order_id}/', {'status': 'Cancelled'}, format='json')
        self.assertEqual(repeated.status_code, 409)
        self.assertEqual(self.product.quantity, 8)

    def test_customer_cart_persists_and_admin_can_manage_categories(self):
        self.client.force_authenticate(self.customer)
        saved = self.client.post('/api/cart/', {'id': self.product.pk, 'quantity': 2}, format='json')
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(self.client.get('/api/cart/').data[0]['quantity'], 2)
        self.assertEqual(self.client.get('/api/categories/').status_code, 200)
        denied = self.client.post('/api/categories/', {'name': 'Beverages'}, format='json')
        self.assertEqual(denied.status_code, 403)
        self.client.force_authenticate(self.admin)
        created = self.client.post('/api/categories/', {'name': 'Beverages'}, format='json')
        self.assertEqual(created.status_code, 201)
        category_id = created.data['id']
        self.assertEqual(self.client.patch(f'/api/categories/{category_id}/', {'description': 'Drinks'}, format='json').status_code, 200)
        self.assertEqual(self.client.delete(f'/api/categories/{category_id}/').status_code, 204)

    def test_supplier_management_and_dashboard_use_database_records(self):
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get('/api/dashboard/stats/').status_code, 403)
        self.client.force_authenticate(self.admin)
        supplier = self.client.post('/api/suppliers/', {
            'name': 'Local Foods', 'category': 'Pantry', 'contact': 'Alex', 'email': 'supplier@example.com', 'phone': '5551234567', 'status': 'Active',
        }, format='json')
        self.assertEqual(supplier.status_code, 201)
        response = self.client.get('/api/dashboard/stats/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['totalProducts'], 1)
        self.assertEqual(response.data['totalSuppliers'], 1)
        self.assertEqual(response.data['lowStockProducts'], 0)

    def test_customer_registration_and_login_issue_tokens(self):
        registered = self.client.post('/api/auth/register/', {
            'name': 'New Shopper', 'email': 'new@example.com', 'password': 'BetterPassword123!'
        }, format='json')
        self.assertEqual(registered.status_code, 201)
        self.assertIn('access', registered.data)
        login = self.client.post('/api/auth/login/', {
            'email': 'new@example.com', 'password': 'BetterPassword123!', 'role': 'customer'
        }, format='json')
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.data['user']['role'], 'CUSTOMER')
