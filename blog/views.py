from django.shortcuts import (
    render,
    redirect,
    get_object_or_404
)

from django.contrib.auth.decorators import (
    login_required
)
from django.contrib import messages

from .models import Post, Category, Comment, UserProfile
from .forms import (
    PostForm,
    CommentForm,
    ProfileAccountForm,
    UserProfileForm,
)
from rest_framework.permissions import (
    IsAuthenticatedOrReadOnly
)
from .permissions import IsAuthorOrReadOnly
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from rest_framework import viewsets
from django.contrib.auth.models import User
from django.contrib.auth import authenticate, login, logout
from django.http import JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_POST
import requests
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework import status
from datetime import timedelta
from math import ceil
import re
from django.db.models import Count, F, Prefetch, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

#views for frontend pages

@ensure_csrf_cookie
def frontend_create_post(request):

    return render(
        request,
        'create_post.html'
    )

@ensure_csrf_cookie
def frontend_edit_post(request):

    return render(
        request,
        'edit_post.html'
    )


@ensure_csrf_cookie
def frontend_home(request):
    today = timezone.localdate()
    first_day = today - timedelta(days=6)

    daily_counts = (
        Post.objects
        .filter(is_draft=False)
        .filter(created_at__date__gte=first_day, created_at__date__lte=today)
        .annotate(day=TruncDate('created_at'))
        .values('day')
        .annotate(total=Count('id'))
    )
    counts_by_day = {row['day']: row['total'] for row in daily_counts}
    counts = [
        counts_by_day.get(first_day + timedelta(days=offset), 0)
        for offset in range(7)
    ]

    peak = max(counts, default=0) or 1
    points = " ".join(
        f"{offset * 16},{36 - count / peak * 32:.1f}"
        for offset, count in enumerate(counts)
    )

    return render(request, 'blog/scriptspace/home.html', {
        'active_submissions': Post.objects.filter(is_draft=False).count(),
        'submission_sparkline': points,
        'sparkline_end_y': f"{36 - counts[-1] / peak * 32:.1f}",
        'posts': Post.objects.filter(is_draft=False).select_related(
            'author', 'category'
        ).annotate(comment_count=Count('comments')).order_by('-created_at'),
    })


@ensure_csrf_cookie
def scriptspace_write(request):
    return render(request, 'blog/scriptspace/write.html')


@ensure_csrf_cookie
def scriptspace_reader(request):
    post_id = request.GET.get('id')
    post = None
    if post_id and post_id.isdigit():
        post = get_object_or_404(
            Post.objects.filter(is_draft=False).select_related(
                'author', 'category'
            ),
            pk=int(post_id)
        )
        viewed_posts = request.session.get('viewed_posts', [])
        if post_id not in viewed_posts:
            Post.objects.filter(pk=post.pk).update(
                view_count=F('view_count') + 1
            )
            viewed_posts.append(post_id)
            request.session['viewed_posts'] = viewed_posts[-500:]
            post.refresh_from_db(fields=['view_count'])

    comments = (
        Comment.objects.filter(post=post, parent__isnull=True)
        .select_related('author')
        .prefetch_related(Prefetch(
            'replies',
            queryset=Comment.objects.select_related('author').order_by('created_at')
        ))
        .order_by('-created_at')
        if post else Comment.objects.none()
    )
    comment_count = Comment.objects.filter(post=post).count() if post else 0
    author_profile = (
        UserProfile.objects.filter(user=post.author).first()
        if post else None
    )
    whatsapp_number = (
        re.sub(r'\D', '', author_profile.phone)
        if author_profile and author_profile.phone else ''
    )
    word_count = len(post.content.split()) if post else 0
    return render(request, 'blog/scriptspace/reader.html', {
        'post': post,
        'comments': comments,
        'comment_count': comment_count,
        'author_profile': author_profile,
        'whatsapp_number': whatsapp_number,
        'read_time_minutes': max(1, ceil(word_count / 200)) if post else 0,
    })


@ensure_csrf_cookie
def scriptspace_auth(request):
    return render(request, 'blog/scriptspace/auth.html')
@ensure_csrf_cookie
def frontend_post(request):

    return render(
        request,
        'post.html'
    )
@ensure_csrf_cookie
def frontend_register(request):

    return render(
        request,
        'register.html'
    )

@ensure_csrf_cookie
def frontend_login(request):

    return render(
        request,
        'login.html'
    )
@ensure_csrf_cookie
def register_api(request):
    if request.method != 'POST':
        return JsonResponse(
            {'error': 'POST request required'},
            status=405
        )

    username = request.POST.get(
        'username', request.POST.get('name', '')
    ).strip()
    email = request.POST.get('email', '').strip()
    password = request.POST.get('password', '')

    if not username or not password:
        return JsonResponse(
            {'error': 'Username and password are required'},
            status=400
        )

    if User.objects.filter(username=username).exists():
        return JsonResponse(
            {'error': 'Username already exists'},
            status=400
        )

    try:
        validate_password(password, user=User(username=username))
    except ValidationError as error:
        return JsonResponse(
            {'error': ' '.join(error.messages)},
            status=400
        )

    user = User.objects.create_user(
        username=username,
        email=email,
        password=password
    )
    login(request, user)

    return JsonResponse({'message': 'Registration successful'})

@ensure_csrf_cookie
def login_api(request):

    if request.method == 'POST':

        username = request.POST.get('username', '').strip()
        if '@' in username:
            username = User.objects.filter(
                email__iexact=username
            ).values_list('username', flat=True).first() or username

        password = request.POST.get(
            'password'
        )

        user = authenticate(
            request,
            username=username,
            password=password
        )

        if user is not None:

            login(request, user)

            return JsonResponse({
                'message': 'Login successful'
            })

        return JsonResponse(
            {
                'error': 'Invalid username or password'
            },
            status=400
        )

    return JsonResponse(
        {
            'error': 'POST request required'
        },
        status=400
    )
@ensure_csrf_cookie
def logout_api(request):
    if request.method != 'POST':
        return JsonResponse(
            {'error': 'POST request required'},
            status=405
        )

    logout(request)
    return JsonResponse({'message': 'Logout successful'})


@require_POST
def frontend_logout(request):
    logout(request)
    return redirect('home')


# first views

def home(request):

    posts = Post.objects.order_by('-created_at')

    return render(
        request,
        'blog/home.html',
        {
            'blog_name': 'My Django Blog',
            'description': 'A blog built while learning Django',
            'posts': posts,
        }
    )


@login_required
def create_post(request):

    if request.method == 'POST':

        if 'create_category' in request.POST:
            category_name = request.POST.get(
                'category_name',
                ''
            ).strip()

            if category_name:
                category, created = Category.objects.get_or_create(
                    name=category_name
                )

                if created:
                    messages.success(
                        request,
                        f'Category "{category.name}" created.'
                    )
                else:
                    messages.info(
                        request,
                        f'Category "{category.name}" already exists.'
                    )
            else:
                messages.error(
                    request,
                    'Enter a name for the category.'
                )

            return redirect('create_post')

        form = PostForm(
            request.POST
        )

        if form.is_valid():

            post = form.save(
                commit=False
            )

            post.author = request.user

            post.save()

            return redirect(
                'post_detail',
                post_id=post.pk
            )

    else:

        form = PostForm()

    return render(
        request,
        'blog/create_post.html',
        {
            'form': form
        }
    )


def post_detail(request, post_id):

    post = get_object_or_404(
        Post,
        id=post_id
    )

    comments = post.comments.all()

    if request.method == 'POST' and not request.user.is_authenticated:
        return redirect('login')

    if request.method == 'POST':

        form = CommentForm(
            request.POST
        )

        if form.is_valid():

            comment = form.save(
                commit=False
            )

            comment.post = post

            comment.author = request.user

            comment.save()

            return redirect(
                'post_detail',
                post_id=post.pk
            )

    else:

        form = CommentForm()

    return render(
        request,
        'blog/post_detail.html',
        {
            'post': post,
            'comments': comments,
            'form': form,
        }
    )


@login_required(login_url='/auth.html')
def dashboard(request):
    posts = Post.objects.filter(author=request.user)
    published_posts = posts.filter(is_draft=False)
    drafts = posts.filter(is_draft=True)
    comments = Comment.objects.filter(post__author=request.user)
    total_reads = published_posts.aggregate(total=Sum('view_count'))['total'] or 0
    total_comments = comments.count()

    today = timezone.localdate()
    first_day = today - timedelta(days=29)
    daily_counts = (
        published_posts
        .filter(created_at__date__gte=first_day, created_at__date__lte=today)
        .annotate(day=TruncDate('created_at'))
        .values('day')
        .annotate(total=Count('id'))
    )
    counts_by_day = {row['day']: row['total'] for row in daily_counts}
    activity_counts = [
        counts_by_day.get(first_day + timedelta(days=offset), 0)
        for offset in range(30)
    ]
    peak = max(activity_counts, default=0) or 1
    activity_points = ' '.join(
        f'{offset * (600 / 29):.1f},{110 - count / peak * 100:.1f}'
        for offset, count in enumerate(activity_counts)
    )
    spotlight = published_posts.order_by('-view_count', '-created_at').first()

    return render(
        request,
        'blog/scriptspace/dashboard.html',
        {
            'published_count': published_posts.count(),
            'draft_count': drafts.count(),
            'total_reads': total_reads,
            'total_comments': total_comments,
            'activity_points': activity_points,
            'activity_peak': max(activity_counts, default=0),
            'spotlight': spotlight,
        }
    )


@login_required(login_url='/auth.html')
def profile(request):
    profile_record, _ = UserProfile.objects.get_or_create(user=request.user)
    if request.method == 'POST':
        account_form = ProfileAccountForm(request.POST, instance=request.user)
        profile_form = UserProfileForm(
            request.POST,
            request.FILES,
            instance=profile_record
        )
        if account_form.is_valid() and profile_form.is_valid():
            account_form.save()
            profile_form.save()
            messages.success(request, 'Your profile has been updated.')
            return redirect('profile')
    else:
        account_form = ProfileAccountForm(instance=request.user)
        profile_form = UserProfileForm(instance=profile_record)

    return render(request, 'blog/scriptspace/profile.html', {
        'account_form': account_form,
        'profile_form': profile_form,
        'profile_record': profile_record,
    })


@login_required(login_url='/auth.html')
def reviews(request):
    query = request.GET.get('q', '').strip()
    annotations = Comment.objects.filter(
        post__author=request.user
    ).select_related('post', 'author').order_by('-created_at')
    if query:
        annotations = annotations.filter(
            Q(post__title__icontains=query)
            | Q(content__icontains=query)
            | Q(author__username__icontains=query)
        )

    groups = {}
    for annotation in annotations:
        post = annotation.post
        if post.pk not in groups:
            groups[post.pk] = {
                'post': post,
                'latest_annotation': annotation.created_at,
                'annotations': [],
            }
        groups[post.pk]['annotations'].append(annotation)

    return render(request, 'blog/scriptspace/reviews.html', {
        'annotation_groups': list(groups.values()),
        'query': query,
        'annotation_count': annotations.count(),
    })


@login_required
def edit_post(request, post_id):

    post = get_object_or_404(
        Post,
        pk=post_id,
        author=request.user
    )

    if request.method == 'POST':
        form = PostForm(
            request.POST,
            instance=post
        )

        if form.is_valid():
            form.save()
            return redirect(
                'post_detail',
                post_id=post.pk
            )
    else:
        form = PostForm(instance=post)

    return render(
        request,
        'blog/edit_post.html',
        {
            'form': form,
            'post': post,
        }
    )


@login_required
def delete_post(request, post_id):

    post = get_object_or_404(
        Post,
        pk=post_id,
        author=request.user
    )

    if request.method == 'POST':
        post.delete()
        return redirect('dashboard')

    return render(
        request,
        'blog/delete_post.html',
        {'post': post}
    )

#serializers

from .serializers import (
    PostSerializer,
    CategorySerializer,
    CommentSerializer
)

#fastapi endpoint

@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser])
def ocr_proxy(request):
    uploaded_files = request.FILES.getlist("files")

    if not uploaded_files:
        return Response(
            {"detail": "Please upload at least one image."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    files_for_fastapi = []

    for uploaded_file in uploaded_files:
        files_for_fastapi.append(
            (
                "files",
                (
                    uploaded_file.name,
                    uploaded_file.read(),
                    uploaded_file.content_type or "application/octet-stream",
                ),
            )
        )

    try:
        response = requests.post(
            "http://127.0.0.1:8001/ocr/",
            files=files_for_fastapi,
            timeout=180,
        )

        try:
            result = response.json()
        except ValueError:
            result = {"detail": "The OCR service returned an invalid response."}

        return Response(
            result,
            status=response.status_code,
        )

    except requests.RequestException:
        return Response(
            {"detail": "Could not connect to the FastAPI OCR service."},
            status=status.HTTP_502_BAD_GATEWAY,
        )



#views using modelviewset for api endpoints

class PostViewSet(viewsets.ModelViewSet):

    queryset = Post.objects.filter(is_draft=False)

    serializer_class = PostSerializer

    permission_classes = [
        IsAuthorOrReadOnly
    ]

    def perform_create(self, serializer):

        serializer.save(
            author=self.request.user,
            is_draft=False
        )


class DraftViewSet(viewsets.ModelViewSet):
    serializer_class = PostSerializer
    permission_classes = [IsAuthorOrReadOnly]

    def get_queryset(self):
        if not self.request.user.is_authenticated:
            return Post.objects.none()
        return Post.objects.filter(author=self.request.user, is_draft=True)

    def perform_create(self, serializer):
        serializer.save(author=self.request.user, is_draft=True)


class CategoryViewSet(viewsets.ModelViewSet):

    queryset = Category.objects.all()

    serializer_class = CategorySerializer

    permission_classes = [
        IsAuthenticatedOrReadOnly
    ]

from rest_framework.permissions import (
    IsAuthenticatedOrReadOnly
)


class CommentViewSet(viewsets.ModelViewSet):

    queryset = Comment.objects.filter(
        post__is_draft=False
    ).order_by('-created_at')

    serializer_class = CommentSerializer

    permission_classes = [
        IsAuthorOrReadOnly
    ]

    def perform_create(self, serializer):

        serializer.save(
            author=self.request.user
        )

