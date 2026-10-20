from django import forms
from django.contrib.auth.models import User

from .models import Post, Comment, UserProfile


class PostForm(forms.ModelForm):

    class Meta:

        model = Post

        fields = [
            'title',
            'content',
            'category',
        ]


class CommentForm(forms.ModelForm):

    class Meta:

        model = Comment

        fields = [
            'content',
        ]

        widgets = {
            'content': forms.Textarea(
                attrs={
                    'placeholder':
                        'Write a comment...',
                    'rows': 4,
                }
            )
        }


class ProfileAccountForm(forms.ModelForm):

    class Meta:
        model = User
        fields = ['first_name', 'last_name', 'email']

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for field in self.fields.values():
            field.widget.attrs['class'] = (
                'w-full rounded-lg border border-outline-variant bg-white '
                'px-3 py-2.5 text-sm text-on-surface focus:outline-none '
                'focus:ring-2 focus:ring-primary/20'
            )


class UserProfileForm(forms.ModelForm):
    phone = forms.CharField(
        required=False,
        help_text='Include your country code for WhatsApp, e.g. +14155552671.'
    )

    class Meta:
        model = UserProfile
        fields = [
            'photo',
            'professional_title',
            'bio',
            'phone',
            'contact_email',
            'website',
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for name, field in self.fields.items():
            field.widget.attrs['class'] = (
                'block w-full rounded-lg border border-outline-variant '
                'bg-white px-3 py-2.5 text-sm text-on-surface '
                'focus:outline-none focus:ring-2 focus:ring-primary/20'
            )
            if name == 'photo':
                field.widget.attrs['accept'] = 'image/*'