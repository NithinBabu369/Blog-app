import json
from unittest.mock import patch
from django.contrib.staticfiles.storage import staticfiles_storage

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.contrib.auth.models import User
from django.urls import reverse

from .models import Category, Comment, Post, UserProfile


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

	def test_registered_email_can_be_used_to_sign_in(self):
		self.client.post(
			'/api/register/',
			{
				'username': 'email-writer',
				'email': 'writer@example.com',
				'password': 'N0tCommon-Random!579',
			}
		)
		self.client.post('/api/logout/')

		response = self.client.post(
			'/api/login/',
			{
				'username': 'writer@example.com',
				'password': 'N0tCommon-Random!579',
			}
		)

		self.assertEqual(response.status_code, 200)
		self.assertIn('_auth_user_id', self.client.session)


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
		self.assertContains(self.client.get('/reader.html'), 'No manuscript selected')
		self.assertEqual(
			self.client.get(f'/api/posts/{self.post.pk}/').status_code,
			200
		)

	def test_scriptspace_pages_and_assets_are_served_by_django(self):
		for page in ('/', '/home.html', '/reader.html', '/write.html', '/auth.html'):
			response = self.client.get(page)
			self.assertEqual(response.status_code, 200, page)
			self.assertContains(
				response,
				staticfiles_storage.url("blog/scriptspace/css/scriptspace.css")
			)

		dashboard_response = self.client.get('/dashboard.html')
		self.assertEqual(dashboard_response.status_code, 302)
		self.assertEqual(
			dashboard_response.url,
			'/auth.html?next=/dashboard.html'
		)

		self.client.force_login(self.user)
		self.assertEqual(self.client.get('/dashboard.html').status_code, 200)

	@patch('blog.views.requests.post')
	def test_ocr_proxy_forwards_image_files_to_fastapi(self, mock_post):
		mock_post.return_value.status_code = 200
		mock_post.return_value.json.return_value = {
			'message': 'OCR processing completed',
			'combined_text': 'Extracted manuscript text',
		}
		uploads = [
			SimpleUploadedFile('page-1.png', b'image-one', content_type='image/png'),
			SimpleUploadedFile('page-2.png', b'image-two', content_type='image/png'),
		]

		response = self.client.post('/api/ocr/', {'files': uploads})

		self.assertEqual(response.status_code, 200)
		self.assertEqual(response.json()['combined_text'], 'Extracted manuscript text')
		self.assertEqual(
			[item[0] for item in mock_post.call_args.kwargs['files']],
			['files', 'files']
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

	def test_header_logout_form_ends_session_and_redirects_home(self):
		self.client.force_login(self.user)
		home = self.client.get('/')
		self.assertContains(home, 'aria-label="Log out"')
		response = self.client.post('/logout/')
		self.assertRedirects(response, '/')
		self.assertNotIn('_auth_user_id', self.client.session)


class ScriptSpaceFeatureTests(TestCase):

	def setUp(self):
		self.user = User.objects.create_user(
			username='feature-writer',
			password='Strong-Feature-Pass_872!'
		)
		self.category = Category.objects.create(name='Screenplay')
		self.post = Post.objects.create(
			title='Published manuscript',
			content='Published text',
			author=self.user,
			category=self.category,
			format=Post.Format.SCREENPLAY
		)

	def test_drafts_are_private_and_excluded_from_public_posts(self):
		self.client.force_login(self.user)
		response = self.client.post(
			'/api/drafts/',
			data=json.dumps({
				'title': 'Private manuscript',
				'content': 'Private text',
				'category_id': self.category.pk,
				'format': Post.Format.STORY,
			}),
			content_type='application/json'
		)
		self.assertEqual(response.status_code, 201, response.data)
		draft_id = response.data['id']
		self.assertTrue(Post.objects.get(pk=draft_id).is_draft)
		self.assertEqual(self.client.get(f'/reader.html?id={draft_id}').status_code, 404)
		self.assertNotIn(draft_id, [post['id'] for post in self.client.get('/api/posts/').json()])
		self.assertEqual(len(self.client.get('/api/drafts/').json()), 1)

		other_user = User.objects.create_user(username='other-writer', password='Strong-Other-Pass_872!')
		other_client = Client()
		other_client.force_login(other_user)
		self.assertEqual(other_client.get('/api/drafts/').json(), [])
		self.assertEqual(other_client.get(f'/api/drafts/{draft_id}/').status_code, 404)

	def test_profile_updates_account_and_professional_contact_fields(self):
		self.client.force_login(self.user)
		response = self.client.post('/profile/', {
			'first_name': 'Avery',
			'last_name': 'Writer',
			'email': 'avery@example.com',
			'professional_title': 'Screenwriter',
			'bio': 'Writes character-driven stories.',
			'phone': '+1 555 0100',
			'contact_email': 'contact@example.com',
			'website': 'https://example.com',
		})
		self.assertRedirects(response, '/profile/')
		self.user.refresh_from_db()
		self.assertEqual(self.user.first_name, 'Avery')
		self.assertEqual(self.user.profile.professional_title, 'Screenwriter')
		self.assertEqual(self.user.profile.phone, '+1 555 0100')

	def test_recent_annotations_are_searchable_and_scoped_to_owned_posts(self):
		Comment.objects.create(post=self.post, author=self.user, content='Needle in the scene')
		other_user = User.objects.create_user(username='different-writer', password='Strong-Other-Pass_872!')
		other_post = Post.objects.create(
			title='Other manuscript',
			content='Other text',
			author=other_user,
			category=self.category,
		)
		Comment.objects.create(post=other_post, author=self.user, content='Needle outside this archive')
		self.client.force_login(self.user)
		response = self.client.get('/reviews/?q=Needle')
		self.assertEqual(response.status_code, 200)
		self.assertContains(response, 'Published manuscript')
		self.assertNotContains(response, 'Other manuscript')
		self.assertEqual(response.context['annotation_count'], 1)

	def test_dashboard_metrics_and_reader_views_use_database_values(self):
		self.client.force_login(self.user)
		Post.objects.create(
			title='Private draft',
			content='Draft text',
			author=self.user,
			category=self.category,
			is_draft=True,
		)
		self.client.get(f'/reader.html?id={self.post.pk}')
		self.client.get(f'/reader.html?id={self.post.pk}')
		self.post.refresh_from_db()
		self.assertEqual(self.post.view_count, 1)
		response = self.client.get('/dashboard.html')
		self.assertEqual(response.context['published_count'], 1)
		self.assertEqual(response.context['draft_count'], 1)
		self.assertContains(response, 'Private Drafts')

	def test_selected_format_is_stored_and_used_by_home_cards(self):
		story_category = Category.objects.create(name='Short Story')
		study_category = Category.objects.create(name='Study')
		self.client.force_login(self.user)
		response = self.client.post(
			'/api/posts/',
			data=json.dumps({
				'title': 'A short story',
				'content': 'Story content',
				'category_id': study_category.pk,
				'format': Post.Format.STORY,
			}),
			content_type='application/json'
		)
		self.assertEqual(response.status_code, 201, response.data)
		self.assertEqual(response.data['format'], Post.Format.STORY)
		self.assertEqual(response.data['category']['name'], 'Short Story')
		self.assertEqual(
			Post.objects.get(pk=response.data['id']).category_id,
			story_category.pk
		)
		home = self.client.get('/')
		self.assertContains(home, 'data-format="story"')
		self.assertContains(home, 'A short story')
		self.assertContains(home, 'data-category="screenplay"')
		self.assertContains(home, 'data-category="story"')
		self.assertContains(home, 'data-category="treatment"')
		self.assertContains(home, 'id="posts-sort"')
		self.assertContains(home, 'Most discussed')

	def test_reader_renders_only_the_selected_post_and_real_comments(self):
		Comment.objects.create(
			post=self.post,
			author=self.user,
			content='A real note attached to this manuscript.',
		)
		response = self.client.get(f'/reader.html?id={self.post.pk}')
		self.assertEqual(response.status_code, 200)
		self.assertContains(response, 'Published manuscript')
		self.assertContains(response, 'Published text')
		self.assertContains(response, 'A real note attached to this manuscript.')
		self.assertContains(response, 'id="comment-count">1</span> comment')
		self.assertNotContains(response, 'The Obsidian Frequency')
		self.assertNotContains(response, 'Maya Lin')
		self.assertNotContains(response, 'FADE IN:')

	def test_reader_contact_action_uses_authors_whatsapp_number(self):
		UserProfile.objects.create(user=self.user, phone='+1 (555) 123-4567')
		response = self.client.get(f'/reader.html?id={self.post.pk}')
		self.assertContains(response, 'href="https://wa.me/15551234567"')
		self.assertContains(response, 'WhatsApp Author')

	def test_comment_api_and_thread_show_author_photo_and_timestamp(self):
		UserProfile.objects.create(user=self.user, photo='profile_photos/writer.png')
		comment = Comment.objects.create(
			post=self.post,
			author=self.user,
			content='A comment with author identity.',
		)
		api_comment = self.client.get('/api/comments/').json()[0]
		self.assertEqual(api_comment['author_photo_url'], '/media/profile_photos/writer.png')

		reader = self.client.get(f'/reader.html?id={self.post.pk}')
		self.assertContains(reader, 'src="/media/profile_photos/writer.png"')
		self.assertContains(reader, 'datetime="{}"'.format(comment.created_at.isoformat()))

	def test_authenticated_reader_can_reply_to_a_comment(self):
		self.client.force_login(self.user)
		parent = Comment.objects.create(
			post=self.post,
			author=self.user,
			content='Original comment',
		)
		response = self.client.post(
			'/api/comments/',
			data=json.dumps({
				'post': self.post.pk,
				'parent': parent.pk,
				'content': 'A threaded reply',
			}),
			content_type='application/json'
		)
		self.assertEqual(response.status_code, 201, response.data)
		reply = Comment.objects.get(pk=response.data['id'])
		self.assertEqual(reply.parent_id, parent.pk)
		self.assertEqual(response.data['parent'], parent.pk)

		reader = self.client.get(f'/reader.html?id={self.post.pk}')
		self.assertContains(reader, 'Original comment')
		self.assertContains(reader, 'A threaded reply')
		self.assertContains(reader, 'data-comment-id="{}"'.format(parent.pk))
		self.assertContains(reader, 'reply-form')

	def test_reply_cannot_reference_a_comment_from_another_post(self):
		self.client.force_login(self.user)
		parent = Comment.objects.create(
			post=self.post,
			author=self.user,
			content='Parent comment',
		)
		other_post = Post.objects.create(
			title='Another post',
			content='Other content',
			author=self.user,
			category=self.category,
		)
		response = self.client.post(
			'/api/comments/',
			data=json.dumps({
				'post': other_post.pk,
				'parent': parent.pk,
				'content': 'Cross-post reply',
			}),
			content_type='application/json'
		)
		self.assertEqual(response.status_code, 400)

	def test_page_header_uses_saved_profile_name_and_photo(self):
		self.user.first_name = 'Avery'
		self.user.last_name = 'Writer'
		self.user.save()
		UserProfile.objects.create(
			user=self.user,
			photo='profile_photos/avery.png'
		)
		self.client.force_login(self.user)
		response = self.client.get('/')
		self.assertContains(response, 'Avery Writer')
		self.assertContains(response, '/media/profile_photos/avery.png')
		self.assertNotContains(response, '@curator')
