from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required

from .models import Post
from .forms import PostForm


def home(request):

    posts = Post.objects.filter(
        status='published'
    ).order_by('-created_at')

    context = {
        'blog_name': 'My Django Blog',
        'description': 'A blog built while learning Django',
        'posts': posts,
    }

    return render(
        request,
        'blog/home.html',
        context
    )


def post_detail(request, slug):

    post = get_object_or_404(
        Post,
        slug=slug,
        status='published'
    )

    return render(
        request,
        'blog/post_detail.html',
        {'post': post}
    )

@login_required
def create_post(request):

    if request.method == 'POST':

        form = PostForm(request.POST)

        if form.is_valid():

            post = form.save(commit=False)

            post.author = request.user

            post.save()

            return redirect(
                'post_detail',
                slug=post.slug
            )

    else:

        form = PostForm()

    return render(
        request,
        'blog/create_post.html',
        {'form': form}
    )


@login_required
def dashboard(request):

    posts = Post.objects.filter(
        author=request.user
    ).order_by('-created_at')

    return render(
        request,
        'blog/dashboard.html',
        {'posts': posts}
    )