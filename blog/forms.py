from django import forms
from django.utils.text import slugify
from .models import Post


class PostForm(forms.ModelForm):

    class Meta:
        model = Post
        fields = [
            'title',
            'content',
            'status',
        ]

    def save(self, commit=True):

        post = super().save(commit=False)

        post.slug = slugify(post.title)

        if commit:
            post.save()

        return post