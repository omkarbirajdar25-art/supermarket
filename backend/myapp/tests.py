from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from .models import GoogleAccount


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
