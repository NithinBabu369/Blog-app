from rest_framework import serializers

from .models import (
    Post,
    Category,
    Comment
)


class CategorySerializer(serializers.ModelSerializer):

    class Meta:
        model = Category

        fields = [
            'id',
            'name'
        ]


class PostSerializer(serializers.ModelSerializer):

    author = serializers.StringRelatedField()
    category = CategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(),
        source='category',
        write_only=True
    )

    class Meta:
        model = Post

        fields = [
            'id',
            'title',
            'content',
            'author',
            'category',
            'category_id',
            'created_at'
        ]


class CommentSerializer(serializers.ModelSerializer):

    author = serializers.StringRelatedField()

    class Meta:
        model = Comment

        fields = [
            'id',
            'post',
            'author',
            'content',
            'created_at'
        ]