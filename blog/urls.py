from django.urls import path
from . import views
from .views import ocr_proxy


urlpatterns = [
    path('', views.frontend_home, name='home'),
    path('home.html', views.frontend_home, name='scriptspace_home'),
    path('reader.html', views.scriptspace_reader, name='scriptspace_reader'),
    path('write.html', views.scriptspace_write, name='scriptspace_write'),
    path('auth.html', views.scriptspace_auth, name='scriptspace_auth'),
    path('dashboard.html', views.dashboard, name='scriptspace_dashboard'),
    path('profile/', views.profile, name='profile'),
    path('reviews/', views.reviews, name='reviews'),
    path('logout/', views.frontend_logout, name='scriptspace_logout'),
    path('posts/<int:post_id>/', views.post_detail, name='post_detail'),
    path('create/', views.create_post, name='create_post'),
    path('dashboard/', views.dashboard, name='dashboard'),
    path('posts/<int:post_id>/edit/', views.edit_post, name='edit_post'),
    path('posts/<int:post_id>/delete/', views.delete_post, name='delete_post'),
    path('post.html', views.frontend_post, name='frontend_post'),
    path(
    'create-post.html',
    views.frontend_create_post,
    name='frontend_create_post'
),

path(
    'edit-post.html',
    views.frontend_edit_post,
    name='frontend_edit_post'
),

    path('register.html', views.frontend_register, name='frontend_register'),
    path('login.html', views.frontend_login, name='frontend_login'),
    
    path("api/ocr/", ocr_proxy, name="ocr_proxy"),
]