from django.shortcuts import (
    render,
    redirect,
    get_object_or_404
)

from django.contrib.auth.decorators import (
    login_required
)
from django.contrib import messages

from .models import Post, Category
from .forms import (
    PostForm,
    CommentForm
)
from .permissions import IsAuthorOrReadOnly


from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError

from rest_framework import viewsets

from django.contrib.auth.models import User
from django.contrib.auth import authenticate, login, logout
from django.http import JsonResponse
from rest_framework.permissions import (
    IsAuthenticatedOrReadOnly
)
from django.views.decorators.csrf import ensure_csrf_cookie



import requests

from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework import status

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

    return render(
        request,
        'blog/scriptspace/home.html'
    )


@ensure_csrf_cookie
def scriptspace_write(request):
    return render(request, 'blog/scriptspace/write.html')


@ensure_csrf_cookie
def scriptspace_reader(request):
    return render(request, 'blog/scriptspace/reader.html')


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

    posts = Post.objects.filter(
        author=request.user
    ).order_by('-created_at')

    return render(
        request,
        'blog/scriptspace/dashboard.html',
        {
            'posts': posts,
            'total_posts': posts.count(),
        }
    )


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

from .models import (
    Post,
    Category,
    Comment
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

    queryset = Post.objects.all()

    serializer_class = PostSerializer

    permission_classes = [
        IsAuthorOrReadOnly
    ]

    def perform_create(self, serializer):

        serializer.save(
            author=self.request.user
        )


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

    queryset = Comment.objects.all()

    serializer_class = CommentSerializer

    permission_classes = [
        IsAuthorOrReadOnly
    ]

    def perform_create(self, serializer):

        serializer.save(
            author=self.request.user
        )

