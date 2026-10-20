from .models import UserProfile


def scriptspace_identity(request):
    user = request.user
    if not user.is_authenticated:
        return {
            'profile_display_name': '',
            'profile_photo_url': None,
        }

    display_name = user.get_full_name().strip() or user.get_username()
    profile = UserProfile.objects.filter(user=user).only('photo').first()
    photo_url = profile.photo.url if profile and profile.photo else None
    return {
        'profile_display_name': display_name,
        'profile_photo_url': photo_url,
    }