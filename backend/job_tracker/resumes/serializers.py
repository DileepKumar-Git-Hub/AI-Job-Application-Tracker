from rest_framework import serializers
from .models import Resume
from .services.resume_parser import parse_resume
import logging


logger = logging.getLogger(__name__)


class ResumeSerializer(serializers.ModelSerializer):
    MAX_UPLOAD_SIZE = 5 * 1024 * 1024

    class Meta:
        model = Resume
        fields = [
            'id',
            'name',
            'resume',
            'uploaded_at',
            'parsed_text',
            'headline',
            'summary',
            'skills',
            'experience',
            'education',
            'contact_info',
        ]
        read_only_fields = [
            'id',
            'parsed_text',
            'headline',
            'summary',
            'skills',
            'experience',
            'education',
            'contact_info',
            'uploaded_at',
        ]

    def validate_resume(self, uploaded_file):
        extension = uploaded_file.name.rsplit('.', 1)[-1].lower()
        if extension not in {'pdf', 'docx'}:
            raise serializers.ValidationError('Only PDF and DOCX files are allowed.')
        if uploaded_file.size > self.MAX_UPLOAD_SIZE:
            raise serializers.ValidationError('The resume must be 5 MB or smaller.')
        signature = uploaded_file.read(4)
        uploaded_file.seek(0)
        valid_signature = (
            signature.startswith(b'%PDF')
            if extension == 'pdf'
            else signature.startswith(b'PK\x03\x04')
        )
        if not valid_signature:
            raise serializers.ValidationError('The file contents do not match its extension.')
        return uploaded_file

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        resume_instance = super().create(validated_data)
        try:
            parsed_data = parse_resume(resume_instance.resume.path)
            for key, value in parsed_data.items():
                setattr(resume_instance, key, value)
            resume_instance.save()
        except Exception as exc:
            logger.exception('Unable to parse uploaded resume.')
            resume_instance.resume.delete(save=False)
            resume_instance.delete()
            message = (
                str(exc)
                if isinstance(exc, ValueError)
                else 'The file could not be read. Upload a valid, text-based PDF or DOCX file.'
            )
            raise serializers.ValidationError(
                {'resume': message}
            ) from exc
        return resume_instance