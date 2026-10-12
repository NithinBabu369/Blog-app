import json

from django.test import TestCase
from django.contrib.auth.models import User
from django.urls import reverse

from .models import Category, Comment, Post


class CreateCategoryTests(TestCase):

	def setUp(self):
		self.admin = User.objects.create_superuser(
			username='blog-admin',
			email='blog-admin@example.com',
			password='Strong-Admin-Pass_872!'
		)
		self.client.force_login(self.admin)

	def test_admin_category_is_available_to_create_post_page(self):
		add_category_url = reverse('admin:blog_category_add')
		response = self.client.post(
			add_category_url,
			{
				'name': 'Technology',
				'_save': 'Save',
			}
		)

		self.assertRedirects(
			response,
			reverse('admin:blog_category_changelist')
		)
		category = Category.objects.get(name='Technology')

		self.assertEqual(self.client.get('/create-post.html').status_code, 200)
		category_response = self.client.get('/api/categories/')

		self.assertEqual(category_response.status_code, 200)
		self.assertIn(
			{'id': category.pk, 'name': 'Technology'},
			category_response.json()
		)


class AuthApiTests(TestCase):

	def test_register_creates_and_logs_in_user(self):
		response = self.client.post(
			'/api/register/',
			{
				'username': 'new-reader',
				'password': 'N0tCommon-Random!579',
			}
		)

		self.assertEqual(response.status_code, 200)
		self.assertTrue(
			User.objects.filter(username='new-reader').exists()
		)
		self.assertIn('_auth_user_id', self.client.session)

	def test_login_authenticates_existing_user(self):
		User.objects.create_user(
			username='existing-reader',
			password='N0tCommon-Random!579'
		)

		response = self.client.post(
			'/api/login/',
			{
				'username': 'existing-reader',
				'password': 'N0tCommon-Random!579',
			}
		)

		self.assertEqual(response.status_code, 200)
		self.assertIn('_auth_user_id', self.client.session)

	def test_login_rejects_invalid_credentials(self):
		response = self.client.post(
			'/api/login/',
			{
				'username': 'missing-user',
				'password': 'wrong-password',
			}
		)

		self.assertEqual(response.status_code, 400)
		self.assertEqual(
			response.json()['error'],
			'Invalid username or password'
		)


class BlogWorkflowTests(TestCase):

	def setUp(self):
		self.user = User.objects.create_user(
			username='writer',
			password='Strong-Test-Pass_872!'
		)
		self.category = Category.objects.create(name='Programming')
		self.post = Post.objects.create(
			title='Learning Django',
			content='A web framework.',
			author=self.user,
			category=self.category
		)

	def test_public_pages_and_read_api_work_anonymously(self):
		self.assertEqual(self.client.get('/').status_code, 200)
		self.assertEqual(self.client.get('/login.html').status_code, 200)
		self.assertEqual(self.client.get('/register.html').status_code, 200)
		self.assertEqual(self.client.get('/post.html?id=1').status_code, 200)
		self.assertEqual(self.client.get('/api/posts/').status_code, 200)
		self.assertEqual(self.client.get('/api/categories/').status_code, 200)
		self.assertEqual(self.client.get('/api/comments/').status_code, 200)
		self.assertEqual(
			self.client.get(f'/api/posts/{self.post.pk}/').status_code,
			200
		)

	def test_anonymous_user_cannot_write(self):
		self.assertEqual(self.client.get('/create-post.html').status_code, 200)
		self.assertEqual(self.client.get(f'/edit-post.html?id={self.post.pk}').status_code, 200)

		post_response = self.client.post(
			'/api/posts/',
			data=json.dumps({
				'title': 'Anonymous post',
				'content': 'Not allowed',
				'category_id': self.category.pk,
			}),
			content_type='application/json'
		)
		comment_response = self.client.post(
			'/api/comments/',
			data=json.dumps(
				{'post': self.post.pk, 'content': 'Anonymous comment'}
			),
			content_type='application/json'
		)
		category_response = self.client.post(
			'/api/categories/',
			data=json.dumps({'name': 'Blocked'}),
			content_type='application/json'
		)

		self.assertEqual(post_response.status_code, 403)
		self.assertEqual(comment_response.status_code, 403)
		self.assertEqual(category_response.status_code, 403)
		self.assertEqual(
			self.client.delete(f'/api/posts/{self.post.pk}/').status_code,
			403
		)

	def test_authenticated_user_can_create_edit_delete_and_comment(self):
		self.client.force_login(self.user)

		create_response = self.client.post(
			'/api/posts/',
			data=json.dumps({
				'title': 'Created over API',
				'content': 'Post body',
				'category_id': self.category.pk,
			}),
			content_type='application/json'
		)
		self.assertEqual(create_response.status_code, 201, create_response.data)
		created_post_id = create_response.data['id']

		edit_response = self.client.put(
			f'/api/posts/{created_post_id}/',
			data=json.dumps({
				'title': 'Updated title',
				'content': 'Updated body',
				'category_id': self.category.pk,
			}),
			content_type='application/json'
		)
		self.assertEqual(edit_response.status_code, 200, edit_response.data)
		self.assertEqual(edit_response.data['title'], 'Updated title')

		comment_response = self.client.post(
			'/api/comments/',
			data=json.dumps({
				'post': created_post_id,
				'content': 'A signed-in comment',
			}),
			content_type='application/json'
		)
		self.assertEqual(comment_response.status_code, 201, comment_response.data)
		self.assertTrue(
			Comment.objects.filter(post_id=created_post_id).exists()
		)

		delete_response = self.client.delete(
			f'/api/posts/{created_post_id}/'
		)
		self.assertEqual(delete_response.status_code, 204)
		self.assertFalse(Post.objects.filter(pk=created_post_id).exists())

	def test_authenticated_non_author_cannot_edit_or_delete_post(self):
		other_user = User.objects.create_user(
			username='another-writer',
			password='Another-Strong-Pass_872!'
		)
		self.client.force_login(other_user)

		edit_response = self.client.put(
			f'/api/posts/{self.post.pk}/',
			data=json.dumps({
				'title': 'Unauthorized edit',
				'content': self.post.content,
				'category_id': self.category.pk,
			}),
			content_type='application/json'
		)
		delete_response = self.client.delete(
			f'/api/posts/{self.post.pk}/'
		)

		self.assertEqual(edit_response.status_code, 403)
		self.assertEqual(delete_response.status_code, 403)
		self.assertTrue(Post.objects.filter(pk=self.post.pk).exists())

	def test_logout_ends_session_and_restores_read_only_access(self):
		self.client.force_login(self.user)
		logout_response = self.client.post('/api/logout/')

		self.assertEqual(logout_response.status_code, 200)
		self.assertEqual(self.client.get('/api/posts/').status_code, 200)
		self.assertEqual(
			self.client.post(
				'/api/comments/',
				data=json.dumps(
					{'post': self.post.pk, 'content': 'After logout'}
				),
				content_type='application/json'
			).status_code,
			403
		)
