from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APITestCase

from .models import Resume
from .services.resume_parser import parse_resume


def _make_text_pdf():
    pdf_objects = [
        b'<< /Type /Catalog /Pages 2 0 R >>',
        b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] '
        b'/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ]
    text = (
        'BT /F1 12 Tf 72 720 Td '
        '(Morgan Lee) Tj 0 -18 Td '
        '(morgan@example.com) Tj 0 -18 Td '
        '(Professional Experience) Tj 0 -18 Td '
        '(Built a React application with JavaScript and Python.) Tj 0 -18 Td '
        '(Managed delivery of three releases.) Tj 0 -18 Td '
        '(Education) Tj 0 -18 Td '
        '(Bachelor of Science, Computer Science) Tj ET'
    ).encode('ascii')
    pdf_objects.append(
        b'<< /Length ' + str(len(text)).encode('ascii') + b' >>\nstream\n' + text + b'\nendstream'
    )

    pdf = bytearray(b'%PDF-1.4\n')
    offsets = [0]
    for number, body in enumerate(pdf_objects, start=1):
        offsets.append(len(pdf))
        pdf.extend(f'{number} 0 obj\n'.encode('ascii'))
        pdf.extend(body + b'\nendobj\n')

    xref_offset = len(pdf)
    pdf.extend(f'xref\n0 {len(offsets)}\n0000000000 65535 f \n'.encode('ascii'))
    for offset in offsets[1:]:
        pdf.extend(f'{offset:010d} 00000 n \n'.encode('ascii'))
    pdf.extend(
        f'trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\n'
        f'startxref\n{xref_offset}\n%%EOF\n'.encode('ascii')
    )
    return bytes(pdf)


class ResumeParserTests(SimpleTestCase):
    @patch('resumes.services.resume_parser.PdfReader')
    def test_pdf_extraction_preserves_sections_and_avoids_partial_skill_matches(self, pdf_reader):
        pdf_reader.return_value.pages = [Mock(extract_text=Mock(return_value=(
            'Morgan Lee\n'
            'morgan@example.com\n'
            'Professional Experience\n'
            'Built a React application with JavaScript and Python.\n'
            'Managed delivery of three releases.\n'
            'Education\n'
            'Bachelor of Science, Computer Science'
        )))]

        result = parse_resume(Path('candidate.pdf'))

        self.assertEqual(result['headline'], 'Morgan Lee')
        self.assertIn('Professional Experience', result['parsed_text'])
        self.assertIn('Built a React application', result['experience'])
        self.assertIn('Bachelor of Science, Computer Science', result['education'])
        self.assertIn('javascript', result['skills'])
        self.assertNotIn('java', result['skills'])
        self.assertEqual(result['contact_info'], 'Email: morgan@example.com')

    @patch('resumes.services.resume_parser.PdfReader')
    def test_pdf_without_extractable_text_reports_ocr_requirement(self, pdf_reader):
        pdf_reader.return_value.pages = [Mock(extract_text=Mock(return_value=''))]

        with self.assertRaisesMessage(ValueError, 'Scanned PDFs need OCR'):
            parse_resume(Path('scanned.pdf'))


class ResumeAccessTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username='owner', password='Uncommon-Phrase-451!')
        self.other_user = User.objects.create_user(username='other', password='Uncommon-Phrase-452!')
        Resume.objects.create(
            user=self.owner,
            name='Owner resume',
            resume='resumes/owner.pdf',
        )

    def test_resume_endpoints_require_authentication(self):
        upload_response = self.client.post('/api/v1/resumes/upload-resume/')
        latest_response = self.client.get('/api/v1/resumes/latest/')

        self.assertEqual(upload_response.status_code, 401)
        self.assertEqual(latest_response.status_code, 401)

    def test_latest_resume_is_scoped_to_authenticated_user(self):
        self.client.force_authenticate(user=self.other_user)

        response = self.client.get('/api/v1/resumes/latest/')

        self.assertEqual(response.status_code, 404)

    def test_upload_saves_pdf_and_returns_extracted_fields(self):
        with TemporaryDirectory() as media_root:
            with override_settings(MEDIA_ROOT=media_root):
                self.client.force_authenticate(user=self.owner)
                uploaded_file = SimpleUploadedFile(
                    'morgan-resume.pdf',
                    _make_text_pdf(),
                    content_type='application/pdf',
                )

                response = self.client.post(
                    '/api/v1/resumes/upload-resume/',
                    {'name': 'Morgan Lee', 'resume': uploaded_file},
                    format='multipart',
                )

                self.assertEqual(response.status_code, 201, response.data)
                self.assertEqual(response.data['data']['headline'], 'Morgan Lee')
                self.assertIn('python', response.data['data']['skills'])
                self.assertIn('morgan@example.com', response.data['data']['contact_info'])
                self.assertTrue(Resume.objects.filter(user=self.owner).exists())

                latest_response = self.client.get('/api/v1/resumes/latest/')

                self.assertEqual(latest_response.status_code, 200)
                self.assertEqual(latest_response.data['headline'], 'Morgan Lee')

    def test_upload_rejects_pdf_extension_with_non_pdf_contents(self):
        self.client.force_authenticate(user=self.owner)
        uploaded_file = SimpleUploadedFile(
            'not-a-resume.pdf',
            b'This is not a PDF',
            content_type='application/pdf',
        )

        response = self.client.post(
            '/api/v1/resumes/upload-resume/',
            {'name': 'Invalid document', 'resume': uploaded_file},
            format='multipart',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('file contents do not match', str(response.data).lower())

    def test_upload_rejects_files_over_five_megabytes(self):
        self.client.force_authenticate(user=self.owner)
        uploaded_file = SimpleUploadedFile(
            'oversized-resume.pdf',
            b'%PDF-1.4' + b'0' * (5 * 1024 * 1024),
            content_type='application/pdf',
        )

        response = self.client.post(
            '/api/v1/resumes/upload-resume/',
            {'name': 'Oversized resume', 'resume': uploaded_file},
            format='multipart',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('5 MB', str(response.data))
        self.assertFalse(Resume.objects.filter(name='Oversized resume').exists())
