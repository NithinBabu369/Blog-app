/**
 * ScriptSpace — Production Client Script
 * Complete unified JavaScript module for all pages
 */

(function () {
  'use strict';

  // Global Toast Manager
  window.ScriptSpace = window.ScriptSpace || {};

  window.ScriptSpace.showToast = function (message, duration = 3200) {
    let toast = document.getElementById('toast');
    let toastText = document.getElementById('toast-text');

    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'toast';
      toast.className =
        'fixed bottom-6 right-6 z-50 bg-[#303031] text-[#f2f0f1] px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 text-xs font-label font-medium transform translate-y-16 opacity-0 transition-all duration-300';
      toast.innerHTML = `
        <span class="material-symbols-outlined text-base text-[#d9e2ff]">check_circle</span>
        <span id="toast-text">${escapeHtml(message)}</span>
      `;
      document.body.appendChild(toast);
      toastText = document.getElementById('toast-text');
    } else if (toastText) {
      toastText.innerText = message;
    }

    toast.classList.remove('translate-y-16', 'opacity-0');
    toast.classList.add('translate-y-0', 'opacity-100');

    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => {
      toast.classList.remove('translate-y-0', 'opacity-100');
      toast.classList.add('translate-y-16', 'opacity-0');
    }, duration);
  };

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.innerText = text;
    return div.innerHTML;
  }

  function getCookie(name) {
    const prefix = `${name}=`;
    const cookie = document.cookie
      .split(';')
      .map((item) => item.trim())
      .find((item) => item.startsWith(prefix));
    return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : '';
  }

  function responseError(payload, fallback) {
    const detail = payload?.detail || payload?.error;
    return new Error(typeof detail === 'string' ? detail : fallback);
  }

  // -------------------------------------------------------------
  // 1. READER / POST DETAIL PAGE
  // -------------------------------------------------------------
  function initReader() {
    const progressBar = document.getElementById('read-progress');
    if (progressBar) {
      window.addEventListener('scroll', () => {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const scrolled = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
        progressBar.style.width = `${Math.min(100, Math.max(0, scrolled))}%`;
      });
    }

    const postId = new URLSearchParams(window.location.search).get('id');

    async function submitComment(textarea, parentId = null) {
      const content = textarea.value.trim();
      if (!content) {
        textarea.focus();
        return;
      }
      if (!postId) {
        window.ScriptSpace.showToast('Select a published manuscript before commenting.');
        return;
      }

      try {
        const payload = { post: Number(postId), content };
        if (parentId) payload.parent = Number(parentId);
        const response = await fetch('/api/comments/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken'),
          },
          body: JSON.stringify(payload),
        });
        const result = await response.json();
        if (!response.ok) {
          throw responseError(result, 'Sign in before posting a comment.');
        }
        textarea.value = '';
        await loadComments();
        window.ScriptSpace.showToast(parentId ? 'Your reply has been posted.' : 'Your comment has been posted.');
      } catch (error) {
        window.ScriptSpace.showToast(error.message);
      }
    }

    function createCommentElement(comment, repliesByParent, canReply) {
      const item = document.createElement('article');
      item.className = 'rounded-xl bg-surface-container-lowest p-5 sm:p-6';
      item.dataset.commentId = comment.id;

      const header = document.createElement('div');
      header.className = 'flex items-center gap-3';
      const avatar = comment.author_photo_url
        ? document.createElement('img')
        : document.createElement('span');
      avatar.className = 'h-9 w-9 shrink-0 rounded-full object-cover';
      if (comment.author_photo_url) {
        avatar.src = comment.author_photo_url;
        avatar.alt = `${comment.author} profile photo`;
      } else {
        avatar.classList.add('flex', 'items-center', 'justify-center', 'bg-surface-container-high', 'text-xs', 'font-label', 'font-semibold', 'text-on-surface');
        avatar.textContent = comment.author.trim().charAt(0).toUpperCase() || '?';
      }
      const authorDetails = document.createElement('div');
      const author = document.createElement('strong');
      author.className = 'block font-label text-sm font-semibold text-on-surface';
      author.textContent = comment.author;
      const date = document.createElement('time');
      date.className = 'mt-0.5 block text-[11px] font-label text-on-surface-variant';
      date.dateTime = comment.created_at;
      date.textContent = new Date(comment.created_at).toLocaleString();
      authorDetails.append(author, date);
      header.append(avatar, authorDetails);

      const body = document.createElement('p');
      body.className = 'mt-4 whitespace-pre-wrap text-sm font-body leading-relaxed text-on-surface';
      body.textContent = comment.content;
      item.append(header, body);

      if (canReply) {
        const replyToggle = document.createElement('button');
        replyToggle.className = 'reply-toggle mt-3 inline-flex items-center gap-1 text-xs font-label font-semibold text-primary hover:underline';
        replyToggle.type = 'button';
        replyToggle.setAttribute('aria-expanded', 'false');
        replyToggle.innerHTML = '<span class="material-symbols-outlined text-sm">reply</span>Reply';

        const replyForm = document.createElement('form');
        replyForm.className = 'reply-form mt-3 hidden space-y-2';
        const replyInput = document.createElement('textarea');
        replyInput.className = 'reply-input w-full resize-y rounded-lg bg-surface-container-low p-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20';
        replyInput.rows = 2;
        replyInput.maxLength = 5000;
        replyInput.placeholder = 'Write a reply...';
        replyInput.required = true;
        const actions = document.createElement('div');
        actions.className = 'flex justify-end gap-2';
        const cancel = document.createElement('button');
        cancel.className = 'reply-cancel rounded-lg px-3 py-1.5 text-xs font-label text-secondary hover:bg-surface-container-low';
        cancel.type = 'button';
        cancel.textContent = 'Cancel';
        const submit = document.createElement('button');
        submit.className = 'rounded-lg bg-primary px-3 py-1.5 text-xs font-label font-semibold text-white hover:opacity-90';
        submit.type = 'submit';
        submit.textContent = 'Reply';
        actions.append(cancel, submit);
        replyForm.append(replyInput, actions);

        replyToggle.addEventListener('click', () => {
          const isOpen = replyForm.classList.toggle('hidden') === false;
          replyToggle.setAttribute('aria-expanded', String(isOpen));
          if (isOpen) replyInput.focus();
        });
        cancel.addEventListener('click', () => {
          replyForm.classList.add('hidden');
          replyToggle.setAttribute('aria-expanded', 'false');
          replyInput.value = '';
        });
        replyForm.addEventListener('submit', (event) => {
          event.preventDefault();
          submitComment(replyInput, comment.id);
        });
        item.append(replyToggle, replyForm);
      }

      const replies = repliesByParent.get(Number(comment.id)) || [];
      if (replies.length) {
        const thread = document.createElement('div');
        thread.className = 'mt-4 space-y-3 border-l-2 border-surface-container-highest pl-3 sm:pl-5';
        replies.forEach((reply) => {
          thread.appendChild(createCommentElement(reply, repliesByParent, canReply));
        });
        item.appendChild(thread);
      }
      return item;
    }

    async function loadComments() {
      const container = document.getElementById('comments-container');
      if (!postId || !container) return;
      const response = await fetch('/api/comments/');
      const comments = await response.json();
      if (!response.ok || !Array.isArray(comments)) {
        throw responseError(comments, 'Could not load comments.');
      }
      const postComments = comments.filter((comment) => Number(comment.post) === Number(postId));
      container.replaceChildren();
      const count = document.getElementById('comment-count');
      if (count) count.textContent = String(postComments.length);
      if (!postComments.length) {
        const empty = document.createElement('p');
        empty.className = 'py-8 text-center text-sm text-secondary';
        empty.textContent = 'No comments yet. Start the discussion.';
        container.appendChild(empty);
      }
      const repliesByParent = new Map();
      postComments.forEach((comment) => {
        if (comment.parent === null) return;
        const parentId = Number(comment.parent);
        if (!repliesByParent.has(parentId)) repliesByParent.set(parentId, []);
        repliesByParent.get(parentId).push(comment);
      });
      repliesByParent.forEach((replies) => {
        replies.sort((left, right) => new Date(left.created_at) - new Date(right.created_at));
      });
      const canReply = container.dataset.canReply === 'true';
      postComments
        .filter((comment) => comment.parent === null)
        .sort((left, right) => new Date(right.created_at) - new Date(left.created_at))
        .forEach((comment) => {
          container.appendChild(createCommentElement(comment, repliesByParent, canReply));
        });
    }

    if (postId) loadComments().catch((error) => window.ScriptSpace.showToast(error.message));

    window.postNewComment = async function () {
      const textarea = document.getElementById('comment-input');
      if (!textarea) return;
      await submitComment(textarea);
    };

    window.copyExcerptLink = function () {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(window.location.href);
      }
      window.ScriptSpace.showToast('Manuscript link copied.');
    };
  }

  // -------------------------------------------------------------
  // 2. WRITE / MANUSCRIPT STUDIO PAGE
  // -------------------------------------------------------------
  function initWrite() {
    const formatButtons = document.querySelectorAll('.format-btn');
    const formatSelector = document.getElementById('format-selector');
    formatButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        formatButtons.forEach((b) => {
          b.classList.remove('bg-primary', 'text-white', 'shadow-sm');
          b.classList.add('bg-surface-container-highest', 'text-on-surface');
        });
        btn.classList.add('bg-primary', 'text-white', 'shadow-sm');
        btn.classList.remove('bg-surface-container-highest', 'text-on-surface');
        if (formatSelector) {
          formatSelector.dataset.selectedFormat = btn.dataset.format;
        }
        const editor = document.getElementById('editor-canvas');
        if (editor) editor.dataset.format = btn.dataset.format;
      });
    });

    const ocrToggleBtn = document.getElementById('toggle-ocr-drawer');
    const ocrDrawer = document.getElementById('ocr-drawer');
    const ocrChevron = document.getElementById('ocr-chevron');

    if (ocrToggleBtn && ocrDrawer) {
      ocrToggleBtn.addEventListener('click', () => {
        const isHidden = ocrDrawer.classList.contains('hidden');
        if (isHidden) {
          ocrDrawer.classList.remove('hidden');
          if (ocrChevron) ocrChevron.style.transform = 'rotate(180deg)';
        } else {
          ocrDrawer.classList.add('hidden');
          if (ocrChevron) ocrChevron.style.transform = 'rotate(0deg)';
        }
      });
    }

    const ocrFile = document.getElementById('ocr-file');
    const ocrUploadArea = ocrFile?.parentElement;
    const ocrSubmit = document.getElementById('ocr-submit');
    const ocrStatus = document.getElementById('ocr-status');
    if (ocrFile && ocrUploadArea && ocrSubmit && ocrStatus) {
      ocrUploadArea.addEventListener('click', (event) => {
        if (event.target !== ocrFile) ocrFile.click();
      });

      ocrFile.addEventListener('change', () => {
        const count = ocrFile.files.length;
        ocrStatus.textContent = count
          ? `${count} image${count === 1 ? '' : 's'} selected.`
          : '';
      });

      ocrSubmit.addEventListener('click', async () => {
        const files = Array.from(ocrFile.files || []);
        if (!files.length) {
          ocrStatus.textContent = 'Choose at least one image first.';
          return;
        }
        if (files.length > 10 || files.some((file) => !file.type.startsWith('image/'))) {
          ocrStatus.textContent = 'Choose up to 10 image files.';
          return;
        }
        if (files.some((file) => file.size > 5 * 1024 * 1024)) {
          ocrStatus.textContent = 'Each image must be 5 MB or smaller.';
          return;
        }

        const upload = new FormData();
        files.forEach((file) => upload.append('files', file));
        ocrSubmit.disabled = true;
        ocrStatus.textContent = 'Extracting text…';
        try {
          const response = await fetch('/api/ocr/', {
            method: 'POST',
            headers: { 'X-CSRFToken': getCookie('csrftoken') },
            body: upload,
          });
          const result = await response.json();
          if (!response.ok) {
            throw responseError(result, 'OCR could not process these images.');
          }
          if (editor) {
            editor.innerText = result.combined_text || '';
            editor.dispatchEvent(new Event('input', { bubbles: true }));
          }
          ocrStatus.textContent = result.combined_text
            ? `Text extracted from ${result.page_count} page${result.page_count === 1 ? '' : 's'}.`
            : 'No text was detected in these images.';
        } catch (error) {
          ocrStatus.textContent = error.message || 'OCR request failed.';
        } finally {
          ocrSubmit.disabled = false;
        }
      });
    }

    const fontCourier = document.getElementById('font-courier');
    const fontSerif = document.getElementById('font-serif');
    const editor = document.getElementById('editor-canvas');
    const titleInput = document.getElementById('manuscript-title');
    const params = new URLSearchParams(window.location.search);
    let postId = params.get('id');
    let isDraft = params.get('draft') === '1';

    function selectFormat(format) {
      const selected = Array.from(formatButtons).find((button) => button.dataset.format === format)
        || formatButtons[0];
      if (!selected) return;
      selected.click();
      if (editor) editor.dataset.format = selected.dataset.format;
    }

    if (postId) {
      const endpoint = isDraft ? '/api/drafts/' : '/api/posts/';
      fetch(`${endpoint}${encodeURIComponent(postId)}/`)
        .then(async (response) => {
          const post = await response.json();
          if (!response.ok) throw responseError(post, 'Could not load this manuscript.');
          if (titleInput) titleInput.value = post.title;
          if (editor) {
            editor.innerText = post.content;
            editor.dispatchEvent(new Event('input', { bubbles: true }));
          }
          selectFormat(post.format);
        })
        .catch((error) => window.ScriptSpace.showToast(error.message));
    } else {
      try {
        const draft = JSON.parse(localStorage.getItem('scriptspace-draft') || 'null');
        if (draft) {
          if (titleInput) titleInput.value = draft.title || '';
          if (editor) editor.innerText = draft.content || '';
          selectFormat(draft.format || 'screenplay');
        } else {
          if (titleInput) titleInput.value = '';
          if (editor) editor.innerText = '';
          selectFormat('screenplay');
        }
      } catch {
        localStorage.removeItem('scriptspace-draft');
        selectFormat('screenplay');
      }
    }

    if (fontCourier && fontSerif && editor) {
      fontCourier.addEventListener('click', () => {
        editor.style.fontFamily = "'Courier Prime', 'Courier New', Courier, monospace";
        fontCourier.classList.add('bg-[#ffffff]', 'text-[#1b1c1d]', 'shadow-xs');
        fontCourier.classList.remove('text-[#5a5f63]');
        fontSerif.classList.remove('bg-[#ffffff]', 'text-[#1b1c1d]', 'shadow-xs');
        fontSerif.classList.add('text-[#5a5f63]');
      });

      fontSerif.addEventListener('click', () => {
        editor.style.fontFamily = "'Noto Serif', Georgia, serif";
        fontSerif.classList.add('bg-[#ffffff]', 'text-[#1b1c1d]', 'shadow-xs');
        fontSerif.classList.remove('text-[#5a5f63]');
        fontCourier.classList.remove('bg-[#ffffff]', 'text-[#1b1c1d]', 'shadow-xs');
        fontCourier.classList.add('text-[#5a5f63]');
      });
    }

    const wordCountElem = document.getElementById('word-count');
    const readTimeElem = document.getElementById('read-time');
    const saveStatus = document.getElementById('save-status');

    if (editor) {
      const updateStats = () => {
        const text = editor.innerText || '';
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        if (wordCountElem) wordCountElem.textContent = `${words} words`;
        if (readTimeElem)
          readTimeElem.textContent = `~${Math.max(1, Math.ceil(words / 200))} min read`;

        if (saveStatus) {
          saveStatus.innerHTML =
            '<span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span><span>Saving changes...</span>';
          clearTimeout(window._saveTimer);
          window._saveTimer = setTimeout(() => {
            const now = new Date();
            const timeStr = now.toTimeString().split(' ')[0].substring(0, 5);
            saveStatus.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-600"></span><span>Draft synced ${timeStr}</span>`;
          }, 1200);
        }
      };

      editor.addEventListener('input', updateStats);
    }

    const toolbarButtons = document.querySelectorAll('.toolbar-btn');
    toolbarButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.getAttribute('data-tag');
        if (!editor) return;

        editor.focus();
        let snippet = '\n';
        if (tag === 'scene') snippet = '\nINT. LOCATION - DAY\n\n';
        else if (tag === 'action') snippet = '\nAction description enters here...\n\n';
        else if (tag === 'char') snippet = '\n                    CHARACTER NAME\n';
        else if (tag === 'dialogue') snippet = '     Spoken dialogue goes here.\n\n';
        else if (tag === 'parenthetical') snippet = '          (beat)\n';

        document.execCommand('insertText', false, snippet);
      });
    });

    const draftBtn = document.getElementById('draft-btn');
    if (draftBtn) {
      draftBtn.addEventListener('click', async () => {
        const title = titleInput?.value.trim();
        const content = editor?.innerText.trim();
        if (!title || !content) {
          window.ScriptSpace.showToast('Add a title and manuscript text before saving a draft.');
          return;
        }
        draftBtn.disabled = true;
        try {
          const format = editor?.dataset.format || 'screenplay';
          const payload = {
            title,
            content,
            format,
            is_draft: true,
          };
          const endpoint = postId
            ? `${isDraft ? '/api/drafts/' : '/api/posts/'}${encodeURIComponent(postId)}/`
            : '/api/drafts/';
          const response = await fetch(endpoint, {
            method: postId ? 'PATCH' : 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRFToken': getCookie('csrftoken'),
            },
            body: JSON.stringify(payload),
          });
          const draft = await response.json();
          if (!response.ok) throw responseError(draft, 'Could not save this draft. Sign in to continue.');
          postId = String(draft.id);
          isDraft = true;
          window.history.replaceState(null, '', `/write.html?id=${postId}&draft=1`);
          window.ScriptSpace.showToast('Draft saved to your private dashboard.');
        } catch (error) {
          window.ScriptSpace.showToast(error.message);
        } finally {
          draftBtn.disabled = false;
        }
      });
    }

    const previewBtn = document.getElementById('preview-btn');
    if (previewBtn) {
      previewBtn.addEventListener('click', () => {
        window.ScriptSpace.showToast('Rendering standard US Letter folio proof...');
      });
    }

    const publishBtn = document.getElementById('publish-btn');
    if (publishBtn) {
      publishBtn.addEventListener('click', async () => {
        const title = document.getElementById('manuscript-title')?.value.trim();
        const content = editor?.innerText.trim();
        if (!title || !content) {
          window.ScriptSpace.showToast('Add a title and manuscript text before publishing.');
          return;
        }

        const originalText = publishBtn.innerHTML;
        publishBtn.disabled = true;
        publishBtn.innerHTML =
          '<span class="material-symbols-outlined text-[18px] animate-spin">sync</span><span>Archiving...</span>';
        try {
          const format = editor?.dataset.format || 'screenplay';
          const payload = {
            title,
            content,
            format,
            is_draft: false,
          };
          const endpoint = postId
            ? `${isDraft ? '/api/drafts/' : '/api/posts/'}${encodeURIComponent(postId)}/`
            : '/api/posts/';
          const response = await fetch(endpoint, {
            method: postId ? 'PATCH' : 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRFToken': getCookie('csrftoken'),
            },
            body: JSON.stringify(payload),
          });
          const post = await response.json();
          if (!response.ok) {
            throw responseError(post, 'Sign in before publishing a manuscript.');
          }
          localStorage.removeItem('scriptspace-draft');
          window.location.href = `/reader.html?id=${post.id}`;
        } catch (error) {
          window.ScriptSpace.showToast(error.message || 'Could not publish this manuscript.');
          publishBtn.disabled = false;
          publishBtn.innerHTML = originalText;
        }
      });
    }
  }

  // -------------------------------------------------------------
  // 3. HOME / DISCOVERY PAGE
  // -------------------------------------------------------------
  function initHome() {
    const searchInput = document.getElementById('manuscript-search');
    const getArticles = () => document.querySelectorAll('#posts-grid article');
    const postsGrid = document.getElementById('posts-grid');
    const sortSelect = document.getElementById('posts-sort');
    let activeCategory = 'all';
    let activeSearch = '';
    let activeSort = 'newest';

    function filterPosts() {
      getArticles().forEach((article) => {
        const format = article.dataset.format;
        const matchesCategory = activeCategory === 'all'
          || (activeCategory === format);
        const matchesSearch = article.innerText.toLowerCase().includes(activeSearch);
        article.style.display = matchesCategory && matchesSearch ? '' : 'none';
      });
    }

    function sortPosts() {
      if (!postsGrid) return;
      const articles = Array.from(getArticles());
      articles.sort((left, right) => {
        if (activeSort === 'oldest') {
          return Number(left.dataset.createdAt) - Number(right.dataset.createdAt);
        }
        if (activeSort === 'popular') {
          return Number(right.dataset.views) - Number(left.dataset.views);
        }
        if (activeSort === 'discussed') {
          return Number(right.dataset.comments) - Number(left.dataset.comments);
        }
        return Number(right.dataset.createdAt) - Number(left.dataset.createdAt);
      });
      articles.forEach((article) => postsGrid.appendChild(article));
      filterPosts();
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        activeSearch = e.target.value.toLowerCase().trim();
        filterPosts();
      });
    }

    const filterButtons = document.querySelectorAll('.filter-btn[data-category]');
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterButtons.forEach((b) => {
          b.classList.remove('bg-surface-container-highest', 'text-on-surface', 'font-semibold', 'shadow-sm');
          b.classList.add('bg-surface-container-low', 'text-secondary');
        });
        btn.classList.add('bg-surface-container-highest', 'text-on-surface', 'font-semibold', 'shadow-sm');
        btn.classList.remove('bg-surface-container-low', 'text-secondary');

        activeCategory = btn.getAttribute('data-category');
        filterPosts();
      });
    });

    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        activeSort = sortSelect.value;
        sortPosts();
      });
    }
  }

  // -------------------------------------------------------------
  // 4. AUTH PAGE (SIGN IN & REGISTER)
  // -------------------------------------------------------------
  function initAuth() {
    window.switchAuthMode = function (mode) {
      const signinTab = document.getElementById('tab-signin');
      const signupTab = document.getElementById('tab-signup');
      const signinForm = document.getElementById('form-signin');
      const signupForm = document.getElementById('form-signup');

      if (!signinTab || !signupTab || !signinForm || !signupForm) return;

      if (mode === 'signin') {
        signinTab.className =
          'flex-1 py-2.5 text-xs md:text-sm font-label font-medium rounded-md transition-all duration-200 text-[#1b1c1d] bg-[#ffffff] shadow-sm flex items-center justify-center gap-1.5';
        signinTab.setAttribute('aria-selected', 'true');
        signupTab.className =
          'flex-1 py-2.5 text-xs md:text-sm font-label font-medium rounded-md transition-all duration-200 text-[#5a5f63] hover:text-[#1b1c1d] flex items-center justify-center gap-1.5';
        signupTab.setAttribute('aria-selected', 'false');

        signinForm.classList.remove('hidden');
        signupForm.classList.add('hidden');
      } else {
        signupTab.className =
          'flex-1 py-2.5 text-xs md:text-sm font-label font-medium rounded-md transition-all duration-200 text-[#1b1c1d] bg-[#ffffff] shadow-sm flex items-center justify-center gap-1.5';
        signupTab.setAttribute('aria-selected', 'true');
        signinTab.className =
          'flex-1 py-2.5 text-xs md:text-sm font-label font-medium rounded-md transition-all duration-200 text-[#5a5f63] hover:text-[#1b1c1d] flex items-center justify-center gap-1.5';
        signinTab.setAttribute('aria-selected', 'false');

        signupForm.classList.remove('hidden');
        signinForm.classList.add('hidden');
      }
    };

    window.togglePasswordVisibility = function (inputId, btn) {
      const input = document.getElementById(inputId);
      if (!input) return;
      if (input.type === 'password') {
        input.type = 'text';
        btn.textContent = 'Hide';
      } else {
        input.type = 'password';
        btn.textContent = 'Show';
      }
    };

    window.assessPasswordStrength = function (val) {
      const b1 = document.getElementById('bar-1');
      const b2 = document.getElementById('bar-2');
      const b3 = document.getElementById('bar-3');
      const b4 = document.getElementById('bar-4');
      const label = document.getElementById('strength-label');

      const bars = [b1, b2, b3, b4].filter(Boolean);
      bars.forEach((b) => {
        b.className = 'h-1 rounded-full bg-[#e9e8e9] transition-colors';
      });

      if (!label) return;
      if (!val || val.length === 0) {
        label.textContent = 'Security complexity: unmetered';
        return;
      }

      let score = 0;
      if (val.length >= 6) score++;
      if (val.length >= 10) score++;
      if (/[0-9]/.test(val)) score++;
      if (/[^A-Za-z0-9]/.test(val)) score++;

      if (score >= 1 && b1) {
        b1.className = 'h-1 rounded-full bg-[#6d5e00] transition-colors';
        label.textContent = 'Security complexity: draft quality';
      }
      if (score >= 2 && b2) {
        b2.className = 'h-1 rounded-full bg-[#6d5e00] transition-colors';
        label.textContent = 'Security complexity: manuscript grade';
      }
      if (score >= 3 && b3) {
        b3.className = 'h-1 rounded-full bg-[#094cb2] transition-colors';
        label.textContent = 'Security complexity: publication ready';
      }
      if (score >= 4 && b4) {
        b4.className = 'h-1 rounded-full bg-[#094cb2] transition-colors';
        label.textContent = 'Security complexity: archival grade';
      }
    };

    window.handleSignInSubmit = function (e) {
      if (e) e.preventDefault();
      const emailInput = document.getElementById('signin-email');
      const passwordInput = document.getElementById('signin-password');
      if (!emailInput || !passwordInput) {
        return;
      }
      const form = new FormData();
      form.append('username', emailInput.value.trim());
      form.append('password', passwordInput.value);
      fetch('/api/login/', {
        method: 'POST',
        headers: { 'X-CSRFToken': getCookie('csrftoken') },
        body: form,
      })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw responseError(result, 'Sign-in failed.');
          window.location.href = '/dashboard.html';
        })
        .catch((error) => window.ScriptSpace.showToast(error.message));
    };

    window.handleSignUpSubmit = function (e) {
      if (e) e.preventDefault();
      const form = new FormData();
      form.append('username', document.getElementById('signup-name')?.value.trim() || '');
      form.append('email', document.getElementById('signup-email')?.value.trim() || '');
      form.append('password', document.getElementById('signup-password')?.value || '');
      fetch('/api/register/', {
        method: 'POST',
        headers: { 'X-CSRFToken': getCookie('csrftoken') },
        body: form,
      })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw responseError(result, 'Account registration failed.');
          window.location.href = '/dashboard.html';
        })
        .catch((error) => window.ScriptSpace.showToast(error.message));
    };
  }

  // -------------------------------------------------------------
  // 5. DASHBOARD PAGE
  // -------------------------------------------------------------
  function initDashboard() {
    const tabs = document.querySelectorAll('.tab-btn');
    let activeFilter = 'all';

    function applyDashboardFilter() {
      document.querySelectorAll('.post-row').forEach((row) => {
        row.hidden = activeFilter !== 'all' && row.dataset.status !== activeFilter;
      });
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => {
          t.classList.remove('bg-surface-container-lowest', 'text-on-surface', 'shadow-xs');
          t.classList.add('text-secondary');
        });
        tab.classList.add('bg-surface-container-lowest', 'text-on-surface', 'shadow-xs');
        tab.classList.remove('text-secondary');

        activeFilter = tab.getAttribute('data-filter');
        applyDashboardFilter();
      });
    });

    async function loadDashboardPosts() {
      const body = document.getElementById('postsTableBody');
      if (!body) return;
      try {
        const [publishedResponse, draftsResponse] = await Promise.all([
          fetch('/api/posts/'),
          fetch('/api/drafts/'),
        ]);
        const [publishedPosts, drafts] = await Promise.all([
          publishedResponse.json(),
          draftsResponse.json(),
        ]);
        if (!publishedResponse.ok || !draftsResponse.ok
          || !Array.isArray(publishedPosts) || !Array.isArray(drafts)) return;
        const username = document.body.dataset.username;
        const ownPosts = [
          ...publishedPosts.filter((post) => post.author === username),
          ...drafts,
        ];
        body.replaceChildren();
        if (!ownPosts.length) {
          const row = document.createElement('tr');
          row.innerHTML = '<td class="py-8 px-6 text-center text-secondary" colspan="5">Your archive is empty. Start a manuscript to see it here.</td>';
          body.appendChild(row);
          return;
        }

        ownPosts.forEach((post) => {
          const isPostDraft = post.is_draft === true;
          const formatLabels = {
            screenplay: 'Screenplay',
            story: 'Short Story',
            treatment: 'Treatment',
          };
          const row = document.createElement('tr');
          row.className = 'post-row group hover:bg-surface-container-low/40 transition-colors';
          row.dataset.id = post.id;
          row.dataset.status = isPostDraft ? 'draft' : 'published';
          row.dataset.livePost = 'true';
          row.dataset.endpoint = `${isPostDraft ? '/api/drafts/' : '/api/posts/'}${encodeURIComponent(post.id)}/`;
          const writeUrl = `write.html?id=${encodeURIComponent(post.id)}${isPostDraft ? '&draft=1' : ''}`;
          const viewAction = isPostDraft
            ? ''
            : `<a class="p-2 text-secondary hover:text-primary" href="reader.html?id=${encodeURIComponent(post.id)}" title="View manuscript">View</a>`;
          row.innerHTML = `
            <td class="py-5 px-6"><div class="flex flex-col">
              <span class="font-headline text-base font-semibold text-on-surface">${escapeHtml(post.title)}</span>
              <span class="font-body text-xs text-secondary mt-0.5 line-clamp-1">${escapeHtml((post.content || '').slice(0, 140))}</span>
            </div></td>
            <td class="py-5 px-6"><span class="inline-flex px-2.5 py-1 rounded font-label text-xs bg-primary-fixed text-on-primary-fixed">${escapeHtml(formatLabels[post.format] || 'Manuscript')}</span></td>
            <td class="py-5 px-6 text-xs text-secondary">${isPostDraft ? 'Private draft' : `${Number(post.view_count) || 0} reads`}</td>
            <td class="py-5 px-6 text-xs text-secondary">${escapeHtml(new Date(post.created_at).toLocaleDateString())}</td>
            <td class="py-5 px-6 text-right"><div class="inline-flex items-center gap-1">
              ${viewAction}
              <a class="p-2 text-secondary hover:text-primary" href="${writeUrl}" title="Edit manuscript">Edit</a>
              <button class="delete-trigger p-2 text-secondary hover:text-red-600" data-title="${escapeHtml(post.title)}" title="Delete manuscript" type="button">Delete</button>
            </div></td>`;
          body.appendChild(row);
        });
        applyDashboardFilter();
        bindDeleteButtons();
      } catch {
        // Keep the sample rows visible if the API is unavailable.
      }
    }

    const deleteModal = document.getElementById('deleteModal');
    const deleteModalCard = document.getElementById('deleteModalCard');
    const deleteTargetTitle = document.getElementById('deleteTargetTitle');
    const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    let activeRowToDelete = null;

    function showDeleteModal(title, rowElement) {
      if (deleteTargetTitle) deleteTargetTitle.textContent = `"${title}"`;
      activeRowToDelete = rowElement;
      if (deleteModal) deleteModal.classList.remove('opacity-0', 'pointer-events-none');
      if (deleteModalCard) {
        deleteModalCard.classList.remove('scale-95');
        deleteModalCard.classList.add('scale-100');
      }
    }

    function hideDeleteModal() {
      if (deleteModal) deleteModal.classList.add('opacity-0', 'pointer-events-none');
      if (deleteModalCard) {
        deleteModalCard.classList.add('scale-95');
        deleteModalCard.classList.remove('scale-100');
      }
      activeRowToDelete = null;
    }

    function bindDeleteButtons() {
      document.querySelectorAll('.delete-trigger').forEach((btn) => {
        if (btn.dataset.bound) return;
        btn.dataset.bound = 'true';
        btn.addEventListener('click', () => {
          const row = btn.closest('.post-row');
          const title = btn.getAttribute('data-title') || 'this draft';
          showDeleteModal(title, row);
        });
      });
    }

    bindDeleteButtons();
    loadDashboardPosts();

    if (cancelDeleteBtn) cancelDeleteBtn.addEventListener('click', hideDeleteModal);
    if (deleteModal) {
      deleteModal.addEventListener('click', (e) => {
        if (e.target === deleteModal) hideDeleteModal();
      });
    }

    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', async () => {
        if (!activeRowToDelete || activeRowToDelete.dataset.livePost !== 'true') {
          hideDeleteModal();
          return;
        }
        confirmDeleteBtn.disabled = true;
        try {
          const response = await fetch(activeRowToDelete.dataset.endpoint, {
            method: 'DELETE',
            headers: { 'X-CSRFToken': getCookie('csrftoken') },
          });
          if (!response.ok) {
            const result = await response.json();
            throw responseError(result, 'Could not delete this manuscript.');
          }
          activeRowToDelete.remove();
          hideDeleteModal();
          window.ScriptSpace.showToast('Manuscript deleted.');
        } catch (error) {
          window.ScriptSpace.showToast(error.message);
        } finally {
          confirmDeleteBtn.disabled = false;
        }
      });
    }
  }

  // Auto-init based on present DOM elements
  document.addEventListener('DOMContentLoaded', () => {
    initReader();
    initWrite();
    initHome();
    initAuth();
    initDashboard();
  });
})();
