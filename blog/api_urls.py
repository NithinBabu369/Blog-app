from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    PostViewSet,
    DraftViewSet,
    CategoryViewSet,
    CommentViewSet,
    register_api,
    login_api,
    logout_api,
)


router = DefaultRouter()

router.register(
    'posts',
    PostViewSet
)

router.register(
    'drafts',
    DraftViewSet,
    basename='draft'
)

router.register(
    'categories',
    CategoryViewSet
)

router.register(
    'comments',
    CommentViewSet
)


urlpatterns = [
    path('register/', register_api, name='register_api'),
    path('login/', login_api, name='login_api'),
    path('logout/', logout_api, name='logout_api'),
] + router.urls