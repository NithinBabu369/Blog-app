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
    format = serializers.ChoiceField(choices=Post.Format.choices, required=False)
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(),
        source='category',
        write_only=True,
        required=False
    )

    def validate(self, attrs):
        format_value = attrs.get(
            'format',
            self.instance.format if self.instance else Post.Format.SCREENPLAY
        )
        category_names = {
            Post.Format.SCREENPLAY: 'Screenplay',
            Post.Format.STORY: 'Short Story',
            Post.Format.TREATMENT: 'Treatment',
        }
        category, _ = Category.objects.get_or_create(
            name=category_names[format_value]
        )
        attrs['category'] = category
        return attrs

    class Meta:
        model = Post

        fields = [
            'id',
            'title',
            'content',
            'author',
            'category',
            'category_id',
            'format',
            'is_draft',
            'view_count',
            'created_at'
        ]

        read_only_fields = ['view_count']


class CommentSerializer(serializers.ModelSerializer):

    author = serializers.StringRelatedField()
    author_photo_url = serializers.SerializerMethodField()
    parent = serializers.PrimaryKeyRelatedField(
        queryset=Comment.objects.all(),
        required=False,
        allow_null=True
    )

    def validate_post(self, post):
        if post.is_draft:
            raise serializers.ValidationError('Annotations are not available on private drafts.')
        return post

    def get_author_photo_url(self, comment):
        return comment.author_photo_url

    def validate(self, attrs):
        post = attrs.get('post', self.instance.post if self.instance else None)
        parent = attrs.get('parent', self.instance.parent if self.instance else None)
        if parent and post and parent.post_id != post.pk:
            raise serializers.ValidationError({
                'parent': 'A reply must belong to the same manuscript as its parent.'
            })

        ancestor = parent
        while ancestor:
            if self.instance and ancestor.pk == self.instance.pk:
                raise serializers.ValidationError({
                    'parent': 'A comment cannot be a reply to itself or its descendants.'
                })
            ancestor = ancestor.parent
        return attrs

    class Meta:
        model = Comment

        fields = [
            'id',
            'post',
            'parent',
            'author',
            'author_photo_url',
            'content',
            'created_at'
        ]