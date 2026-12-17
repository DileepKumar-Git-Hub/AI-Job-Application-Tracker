from django.core.cache import cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from .services.job_services import get_all_jobs
from .models import Job, BookmarkedJob, AppliedJob
from rest_framework import serializers
from copy import deepcopy


class JobActionSerializer(serializers.Serializer):
    job_id = serializers.CharField(max_length=500)
    job_data = serializers.DictField(required=False)
    notes = serializers.CharField(max_length=5000, allow_blank=True, required=False)

    def validate_job_data(self, value):
        max_lengths = {
            'title': 255,
            'company': 255,
            'location': 255,
            'apply_url': 200,
            'source': 100,
            'salary': 100,
            'description': 10000,
        }
        for field, max_length in max_lengths.items():
            field_value = value.get(field, '')
            if not isinstance(field_value, str) or len(field_value) > max_length:
                raise serializers.ValidationError({field: f'Must be text with at most {max_length} characters.'})

        apply_url = value.get('apply_url', '')
        if apply_url:
            from urllib.parse import urlsplit

            parsed_url = urlsplit(apply_url)
            if (
                parsed_url.scheme not in {'http', 'https'}
                or not parsed_url.netloc
                or parsed_url.username
                or parsed_url.password
            ):
                raise serializers.ValidationError({'apply_url': 'Only HTTP and HTTPS links are allowed.'})

        for field in ('skills', 'tags'):
            items = value.get(field, [])
            if not isinstance(items, list) or len(items) > 50 or any(
                not isinstance(item, str) or len(item) > 100 for item in items
            ):
                raise serializers.ValidationError({field: 'Must be a list of at most 50 short text values.'})
        return value


class AppliedJobStatusSerializer(serializers.Serializer):
    job_id = serializers.CharField(max_length=500)
    status = serializers.ChoiceField(
        choices=[choice[0] for choice in AppliedJob._meta.get_field('status').choices],
    )


@api_view(['GET'])
@permission_classes([AllowAny])
def all_jobs(request):

    try:

        # -----------------------------
        # CACHE
        # -----------------------------

        cached_jobs = cache.get("all_jobs")

        if cached_jobs is not None:
            jobs = deepcopy(cached_jobs)

        else:

            jobs = get_all_jobs()

            cache.set(
                "all_jobs",
                deepcopy(jobs),
                timeout=60 * 30
            )

        # Add user-specific data (bookmarks, applied status)
        user_id = request.user.id if request.user.is_authenticated else None
        
        if user_id:
            bookmarked_job_ids = set(
                BookmarkedJob.objects.filter(user_id=user_id).values_list('job__external_id', flat=True)
            )
            applied_job_ids = set(
                AppliedJob.objects.filter(user_id=user_id).values_list('job__external_id', flat=True)
            )
            
            for job in jobs:
                job['is_bookmarked'] = job.get('id') in bookmarked_job_ids
                job['is_applied'] = job.get('id') in applied_job_ids
        else:
            for job in jobs:
                job['is_bookmarked'] = False
                job['is_applied'] = False

        # -----------------------------
        # SEARCH
        # -----------------------------

        query = request.GET.get("q", "").lower()
        if len(query) > 200:
            return Response({"detail": "Search text must be 200 characters or fewer."}, status=400)

        if query:
            jobs = [
                job for job in jobs
                if query in (job.get("title") or "").lower()
                or query in (job.get("company") or "").lower()
                or query in (job.get("description") or "").lower()
                or any(query in str(skill).lower() for skill in (job.get("skills") or []))
            ]

        # -----------------------------
        # LOCATION FILTER
        # -----------------------------

        location = request.GET.get("location", "").lower()

        if location:
            jobs = [
                job for job in jobs
                if location in (job.get("location") or "").lower()
            ]

        # -----------------------------
        # SOURCE FILTER
        # -----------------------------

        source = request.GET.get("source", "").lower()

        if source:
            jobs = [
                job for job in jobs
                if source == (job.get("source") or "").lower()
            ]

        # -----------------------------
        # SKILLS FILTER
        # -----------------------------

        skills = request.GET.get("skills", "").lower()

        if skills:
            skill_list = [s.strip() for s in skills.split(",")]
            jobs = [
                job for job in jobs
                if any(
                    any(skill in str(job_skill).lower() for skill in skill_list)
                    for job_skill in (job.get("skills") or [])
                )
            ]

        # Tag filter (backward compatible)
        tag = request.GET.get("tag", "").lower()

        if tag:
            jobs = [
                job for job in jobs
                if tag in [
                    t.lower()
                    for t in (job.get("tags") or [])
                ]
            ]

        # Only bookmarked
        only_bookmarked = request.GET.get("only_bookmarked", "false").lower() == "true"
        if only_bookmarked and user_id:
            jobs = [job for job in jobs if job.get('is_bookmarked', False)]

        # Only applied
        only_applied = request.GET.get("only_applied", "false").lower() == "true"
        if only_applied and user_id:
            jobs = [job for job in jobs if job.get('is_applied', False)]

        # -----------------------------
        # SORTING
        # -----------------------------

        sort_by = request.GET.get("sort_by", "recent")
        sort_order = request.GET.get("sort_order", "desc")

        if sort_by == "title":
            jobs.sort(key=lambda x: (x.get("title") or "").lower(), reverse=(sort_order == "desc"))
        elif sort_by == "company":
            jobs.sort(key=lambda x: (x.get("company") or "").lower(), reverse=(sort_order == "desc"))
        elif sort_by == "salary":
            # Sort by salary (handle "Not specified" cases)
            def get_salary_value(job):
                salary = job.get("salary", "Not specified")
                if salary == "Not specified":
                    return -1
                try:
                    return int(salary.replace(",", ""))
                except (ValueError, AttributeError):
                    return -1
            jobs.sort(key=get_salary_value, reverse=(sort_order == "desc"))
        else:  # recent (default)
            pass  # Already sorted by creation time

        # Total jobs count before pagination
        total_jobs = len(jobs)

        # -----------------------------
        # PAGINATION
        # -----------------------------

        page = int(
            request.GET.get("page", 1)
        )

        page_size = int(request.GET.get("page_size", 20))
        if page < 1 or page_size < 1 or page_size > 100:
            return Response({"detail": "Page must be positive and page_size must be between 1 and 100."}, status=400)

        start = (page - 1) * page_size
        end = start + page_size

        paginated_jobs = jobs[start:end]

        return Response({
            "success": True,
            "total_jobs": total_jobs,
            "page": page,
            "page_size": page_size,
            "total_pages": (total_jobs + page_size - 1) // page_size,
            "jobs": paginated_jobs
        })

    except (TypeError, ValueError):
        return Response({
            "success": False,
            "error": "Invalid pagination values."
        }, status=400)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def bookmark_job(request):
    """Toggle bookmark for a job"""
    serializer = JobActionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    validated_data = serializer.validated_data
    job_id = validated_data['job_id']
    job_data = validated_data.get('job_data')
    if job_data is None:
        raise serializers.ValidationError({'job_data': 'This field is required.'})
        
    job, _ = Job.objects.get_or_create(
        external_id=job_id,
        defaults={
            'title': job_data.get('title', ''),
            'company': job_data.get('company', ''),
            'location': job_data.get('location', ''),
            'apply_url': job_data.get('apply_url', ''),
            'source': job_data.get('source', ''),
            'description': job_data.get('description', ''),
            'skills': job_data.get('skills', []),
            'salary': job_data.get('salary', ''),
            'tags': job_data.get('tags', []),
        }
    )
        
    bookmark, bookmark_created = BookmarkedJob.objects.get_or_create(
        user=request.user,
        job=job
    )
        
    if not bookmark_created:
        bookmark.delete()
        return Response({
            'success': True,
            'is_bookmarked': False,
            'message': 'Bookmark removed'
        })

    return Response({
        'success': True,
        'is_bookmarked': True,
        'message': 'Job bookmarked'
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def apply_job(request):
    """Mark a job as applied"""
    serializer = JobActionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    validated_data = serializer.validated_data
    job_id = validated_data['job_id']
    job_data = validated_data.get('job_data')
    if job_data is None:
        raise serializers.ValidationError({'job_data': 'This field is required.'})
    notes = validated_data.get('notes', '')
        
    job, _ = Job.objects.get_or_create(
        external_id=job_id,
        defaults={
            'title': job_data.get('title', ''),
            'company': job_data.get('company', ''),
            'location': job_data.get('location', ''),
            'apply_url': job_data.get('apply_url', ''),
            'source': job_data.get('source', ''),
            'description': job_data.get('description', ''),
            'skills': job_data.get('skills', []),
            'salary': job_data.get('salary', ''),
            'tags': job_data.get('tags', []),
        }
    )
        
    applied, created = AppliedJob.objects.get_or_create(
        user=request.user,
        job=job,
        defaults={'notes': notes}
    )
        
    if not created:
        applied.notes = notes
        applied.save()
        
    return Response({
        'success': True,
        'is_applied': True,
        'message': 'Job marked as applied'
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_user_applied_jobs(request):
    """Get all jobs user has applied to"""
    applied_jobs = AppliedJob.objects.filter(user=request.user).select_related('job')

    jobs_data = []
    for applied in applied_jobs:
        job = applied.job
        jobs_data.append({
            'id': job.external_id,
            'title': job.title,
            'company': job.company,
            'location': job.location,
            'apply_url': job.apply_url,
            'source': job.source,
            'description': job.description,
            'skills': job.skills,
            'salary': job.salary,
            'tags': job.tags,
            'status': applied.status,
            'notes': applied.notes,
            'applied_at': applied.applied_at,
            'is_bookmarked': BookmarkedJob.objects.filter(user=request.user, job=job).exists(),
            'is_applied': True,
        })

    return Response({
        'success': True,
        'total': len(jobs_data),
        'jobs': jobs_data
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_user_bookmarked_jobs(request):
    """Get all bookmarked jobs"""
    bookmarked_jobs = BookmarkedJob.objects.filter(user=request.user).select_related('job')

    jobs_data = []
    for bookmark in bookmarked_jobs:
        job = bookmark.job
        jobs_data.append({
            'id': job.external_id,
            'title': job.title,
            'company': job.company,
            'location': job.location,
            'apply_url': job.apply_url,
            'source': job.source,
            'description': job.description,
            'skills': job.skills,
            'salary': job.salary,
            'tags': job.tags,
            'is_bookmarked': True,
            'is_applied': AppliedJob.objects.filter(user=request.user, job=job).exists(),
        })

    return Response({
        'success': True,
        'total': len(jobs_data),
        'jobs': jobs_data
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_applied_job_status(request):
    """Update the status of an applied job"""
    serializer = AppliedJobStatusSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    job_id = serializer.validated_data['job_id']
    status = serializer.validated_data['status']

    try:
        applied_job = AppliedJob.objects.get(user=request.user, job__external_id=job_id)
    except AppliedJob.DoesNotExist:
        return Response({'detail': 'Applied job not found.'}, status=404)
    applied_job.status = status
    applied_job.save()

    return Response({
        'success': True,
        'message': 'Status updated'
    })