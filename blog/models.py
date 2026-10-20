from django.db import models
from django.contrib.auth.models import User


class Category(models.Model):
    name = models.CharField(max_length=100)

    def __str__(self):
        return self.name


class Post(models.Model):
    class Format(models.TextChoices):
        SCREENPLAY = 'screenplay', 'Screenplay'
        STORY = 'story', 'Short Story'
        TREATMENT = 'treatment', 'Treatment'

    title = models.CharField(
        max_length=200
    )

    content = models.TextField()

    author = models.ForeignKey(
        User,
        on_delete=models.CASCADE
    )

    category = models.ForeignKey(
        Category,
        on_delete=models.CASCADE
    )

    format = models.CharField(
        max_length=20,
        choices=Format.choices,
        default=Format.SCREENPLAY
    )

    is_draft = models.BooleanField(default=False)

    view_count = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return self.title


class UserProfile(models.Model):
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='profile'
    )
    photo = models.ImageField(upload_to='profile_photos/', blank=True)
    professional_title = models.CharField(max_length=120, blank=True)
    bio = models.TextField(max_length=1000, blank=True)
    phone = models.CharField(max_length=40, blank=True)
    contact_email = models.EmailField(blank=True)
    website = models.URLField(blank=True)

    def __str__(self):
        return f'{self.user.username} profile'

class Comment(models.Model):

    parent = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        related_name='replies',
        null=True,
        blank=True
    )

    post = models.ForeignKey(
        Post,
        on_delete=models.CASCADE,
        related_name='comments'
    )

    author = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='comments'
    )

    content = models.TextField()

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return self.content[:50]

    @property
    def author_photo_url(self):
        try:
            photo = self.author.profile.photo
        except UserProfile.DoesNotExist:
            return ''
        return photo.url if photo else ''