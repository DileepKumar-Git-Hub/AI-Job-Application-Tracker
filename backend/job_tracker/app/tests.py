from unittest.mock import patch

from django.test import SimpleTestCase, override_settings
from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from app.services.ai_service import AIConfigurationError, generative_ai_response


class AIServiceTests(SimpleTestCase):
    @override_settings(GEMINI_API_KEY='test-key')
    @patch('app.services.ai_service.genai.Client')
    def test_ai_response_uses_gemini_and_conversation_history(self, mock_client):
        client = mock_client.return_value.__enter__.return_value
        client.interactions.create.return_value.output_text = 'Add measurable results.'

        result = generative_ai_response(
            'Review my resume',
            history=[{'role': 'user', 'text': 'I am a developer.'}],
        )

        self.assertEqual(result, 'Add measurable results.')
        mock_client.assert_called_once_with(api_key='test-key')
        request = client.interactions.create.call_args.kwargs
        self.assertEqual(request['model'], 'gemini-4-hydrogen')
        self.assertIn('Candidate: I am a developer.', request['input'])
        self.assertIn('Candidate: Review my resume', request['input'])

    @override_settings(GEMINI_API_KEY='')
    def test_ai_response_requires_api_key(self):
        with self.assertRaises(AIConfigurationError):
            generative_ai_response('Help me prepare')


class ChatbotAccessTests(APITestCase):
    def test_chatbot_requires_authentication(self):
        response = self.client.post(
            '/api/v1/app/chatbot/',
            {'message': 'Hello'},
            format='json',
        )

        self.assertEqual(response.status_code, 401)

    def test_chatbot_rejects_non_text_message(self):
        user = User.objects.create_user(username='candidate', password='Uncommon-Phrase-451!')
        self.client.force_authenticate(user=user)

        response = self.client.post(
            '/api/v1/app/chatbot/',
            {'message': {'unexpected': 'object'}},
            format='json',
        )

        self.assertEqual(response.status_code, 400)

    @patch('app.views.generative_ai_response', return_value='Try adding measurable outcomes.')
    def test_chatbot_returns_ai_response(self, generate_response):
        user = User.objects.create_user(username='career-candidate', password='Uncommon-Phrase-451!')
        self.client.force_authenticate(user=user)

        response = self.client.post(
            '/api/v1/app/chatbot/',
            {'message': 'Review my resume', 'history': []},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {'reply': 'Try adding measurable outcomes.'})
        generate_response.assert_called_once_with('Review my resume', history=[])

    @patch(
        'app.views.generative_ai_response',
        side_effect=AIConfigurationError('AI is not configured. Set GEMINI_API_KEY on the backend.'),
    )
    def test_chatbot_reports_missing_ai_configuration(self, _generate_response):
        user = User.objects.create_user(username='ai-candidate', password='Uncommon-Phrase-451!')
        self.client.force_authenticate(user=user)

        response = self.client.post(
            '/api/v1/app/chatbot/',
            {'message': 'Help me prepare'},
            format='json',
        )

        self.assertEqual(response.status_code, 503)
        self.assertIn('GEMINI_API_KEY', response.data['detail'])

    @patch('app.views.generative_ai_response', side_effect=RuntimeError('provider unavailable'))
    def test_chatbot_reports_provider_failure_without_leaking_provider_error(self, _generate_response):
        user = User.objects.create_user(username='provider-failure-user', password='Uncommon-Phrase-451!')
        self.client.force_authenticate(user=user)

        with self.assertLogs('app.views', level='ERROR') as captured:
            response = self.client.post(
                '/api/v1/app/chatbot/',
                {'message': 'Help me prepare'},
                format='json',
            )

        self.assertEqual(response.status_code, 502)
        self.assertEqual(
            response.data,
            {'detail': 'The AI service is temporarily unavailable. Please try again shortly.'},
        )
        self.assertIn('provider unavailable', captured.output[0])

    def test_chatbot_rejects_invalid_history(self):
        user = User.objects.create_user(username='invalid-history-user', password='Uncommon-Phrase-451!')
        self.client.force_authenticate(user=user)

        response = self.client.post(
            '/api/v1/app/chatbot/',
            {'message': 'Help me prepare', 'history': [{'role': 'system', 'text': 'invalid'}]},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['detail'], 'Conversation history contains invalid messages.')
