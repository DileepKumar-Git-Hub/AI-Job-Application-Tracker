from django.contrib.auth.models import User
from rest_framework.test import APITestCase


class RegistrationTests(APITestCase):
    def test_registration_hashes_password(self):
        response = self.client.post(
            '/api/v1/register/',
            {
                'username': 'candidate',
                'email': 'candidate@example.com',
                'password': 'Uncommon-Phrase-451!',
            },
        )

        self.assertEqual(response.status_code, 201)
        user = User.objects.get(username='candidate')
        self.assertTrue(user.check_password('Uncommon-Phrase-451!'))
        self.assertNotEqual(user.password, 'Uncommon-Phrase-451!')
        self.assertNotIn('password', response.data)
        user.refresh_from_db()
        self.assertTrue(user.is_active)

    def test_registration_can_login_immediately_without_email_verification(self):
        response = self.client.post(
            '/api/v1/register/',
            {
                'username': 'candidate',
                'email': 'candidate@example.com',
                'password': 'Uncommon-Phrase-451!',
            },
        )
        self.assertEqual(response.status_code, 201)
        login = self.client.post('/api/v1/token/', {
            'username': 'candidate',
            'password': 'Uncommon-Phrase-451!',
        })
        self.assertEqual(login.status_code, 200)
        self.assertIn('access', login.data)

    def test_login_accepts_email_and_token_authorizes_protected_endpoint(self):
        User.objects.create_user(
            username='email-login-user',
            email='candidate@example.com',
            password='Uncommon-Phrase-451!',
        )

        login = self.client.post('/api/v1/token/', {
            'username': 'CANDIDATE@example.com',
            'password': 'Uncommon-Phrase-451!',
        })

        self.assertEqual(login.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        protected = self.client.get('/api/v1/protected/')
        self.assertEqual(protected.status_code, 200)
        self.assertEqual(protected.data['status'], 'request was permitted')

    def test_login_rejects_invalid_password(self):
        User.objects.create_user(
            username='login-user',
            email='login@example.com',
            password='Uncommon-Phrase-451!',
        )

        response = self.client.post('/api/v1/token/', {
            'username': 'login-user',
            'password': 'incorrect-password',
        })

        self.assertEqual(response.status_code, 400)

    def test_registration_rejects_common_password(self):
        response = self.client.post(
            '/api/v1/register/',
            {
                'username': 'candidate',
                'email': 'candidate@example.com',
                'password': 'password',
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(username='candidate').exists())

    def test_protected_endpoint_requires_authentication(self):
        response = self.client.get('/api/v1/protected/')

        self.assertEqual(response.status_code, 401)
        self.assertIn('Content-Security-Policy', response)

    def test_password_change_requires_current_password(self):
        user = User.objects.create_user(
            username='password-user',
            email='password@example.com',
            password='Old-Uncommon-Phrase-451!',
        )
        login = self.client.post('/api/v1/token/', {
            'username': 'password-user',
            'password': 'Old-Uncommon-Phrase-451!',
        })
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")

        response = self.client.post('/api/v1/password/change/', {
            'current_password': 'wrong',
            'new_password': 'New-Uncommon-Phrase-452!',
        })
        self.assertEqual(response.status_code, 400)

    def test_password_change_with_valid_credentials_allows_new_password_login(self):
        user = User.objects.create_user(
            username='password-change-user',
            email='change@example.com',
            password='Old-Uncommon-Phrase-451!',
        )
        login = self.client.post('/api/v1/token/', {
            'username': 'password-change-user',
            'password': 'Old-Uncommon-Phrase-451!',
        })
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")

        response = self.client.post('/api/v1/password/change/', {
            'current_password': 'Old-Uncommon-Phrase-451!',
            'new_password': 'New-Uncommon-Phrase-452!',
        })

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['detail'], 'Password changed successfully.')
        new_password_login = self.client.post('/api/v1/token/', {
            'username': 'change@example.com',
            'password': 'New-Uncommon-Phrase-452!',
        })
        self.assertEqual(new_password_login.status_code, 200)
