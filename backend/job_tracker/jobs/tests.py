from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from .models import AppliedJob, Job


class JobAuthorizationTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username='owner', password='Uncommon-Phrase-451!')
        self.other_user = User.objects.create_user(username='other', password='Uncommon-Phrase-452!')
        self.job = Job.objects.create(
            external_id='job-1',
            title='Engineer',
            company='Example',
            location='Remote',
            apply_url='https://example.com/jobs/1',
            source='Example',
        )
        AppliedJob.objects.create(user=self.owner, job=self.job)

    def test_user_job_data_is_private(self):
        self.client.force_authenticate(user=self.other_user)

        response = self.client.get('/api/v1/jobs/user/applied/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['jobs'], [])

    def test_bookmark_rejects_javascript_urls(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(
            '/api/v1/jobs/bookmark/',
            {
                'job_id': 'unsafe-job',
                'job_data': {
                    'title': 'Unsafe listing',
                    'apply_url': 'javascript:alert(1)',
                },
            },
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Job.objects.filter(external_id='unsafe-job').exists())
