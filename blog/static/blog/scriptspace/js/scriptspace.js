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
    if (postId) {
      fetch(`/api/posts/${encodeURIComponent(postId)}/`)
        .then(async (response) => {
          const post = await response.json();
          if (!response.ok) throw responseError(post, 'Could not load this manuscript.');
          const title = document.getElementById('reader-title');
          const author = document.getElementById('reader-author');
          const content = document.getElementById('reader-content');
          if (title) title.textContent = post.title;
          if (author) author.textContent = post.author;
          if (content) content.textContent = post.content;
          document.title = `${post.title} | ScriptSpace`;
        })
        .catch((error) => window.ScriptSpace.showToast(error.message));
    }

    async function loadComments() {
      const container = document.getElementById('comments-container');
      if (!postId || !container) return;
      const response = await fetch('/api/comments/');
      const comments = await response.json();
      if (!response.ok || !Array.isArray(comments)) {
        throw responseError(comments, 'Could not load comments.');
      }
      container.replaceChildren();
      comments
        .filter((comment) => Number(comment.post) === Number(postId))
        .forEach((comment) => {
          const item = document.createElement('article');
          item.className = 'bg-surface-container-lowest rounded-xl p-6';
          const author = document.createElement('strong');
          author.className = 'font-label text-sm font-semibold text-on-surface';
          author.textContent = comment.author;
          const body = document.createElement('p');
          body.className = 'mt-4 text-sm font-body text-on-surface leading-relaxed';
          body.textContent = comment.content;
          const date = document.createElement('small');
          date.className = 'mt-3 block text-xs font-label text-secondary';
          date.textContent = new Date(comment.created_at).toLocaleString();
          item.append(author, body, date);
          container.appendChild(item);
        });
    }

    if (postId) loadComments().catch((error) => window.ScriptSpace.showToast(error.message));

    let isBookmarked = false;
    window.toggleBookmark = function () {
      isBookmarked = !isBookmarked;
      const icon = document.getElementById('bookmark-icon');
      const label = document.getElementById('bookmark-label');
      if (icon) {
        icon.innerText = isBookmarked ? 'bookmark' : 'bookmark_border';
        if (isBookmarked) {
          icon.classList.add('text-[#094cb2]');
        } else {
          icon.classList.remove('text-[#094cb2]');
        }
      }
      if (label) {
        label.innerText = isBookmarked ? 'Saved' : 'Bookmark';
      }
      window.ScriptSpace.showToast(
        isBookmarked
          ? 'Screenplay saved to your private ScriptSpace library.'
          : 'Removed from your library.'
      );
    };

    window.openContactModal = function () {
      const modal = document.getElementById('contact-modal');
      const card = document.getElementById('modal-card');
      if (!modal) return;
      modal.classList.remove('hidden');
      setTimeout(() => {
        modal.classList.remove('opacity-0');
        if (card) {
          card.classList.remove('scale-95');
          card.classList.add('scale-100');
        }
      }, 10);
    };

    window.closeContactModal = function () {
      const modal = document.getElementById('contact-modal');
      const card = document.getElementById('modal-card');
      if (!modal) return;
      modal.classList.add('opacity-0');
      if (card) {
        card.classList.remove('scale-100');
        card.classList.add('scale-95');
      }
      setTimeout(() => {
        modal.classList.add('hidden');
      }, 200);
    };

    window.handleContactSubmit = function (e) {
      if (e) e.preventDefault();
      window.closeContactModal();
      window.ScriptSpace.showToast(
        "Inquiry dispatched directly to Maya Lin's verified representation."
      );
    };

    window.postNewComment = async function () {
      const textarea = document.getElementById('comment-input');
      if (!textarea) return;
      const content = textarea.value.trim();
      if (!content) {
        textarea.focus();
        return;
      }

      if (postId) {
        try {
          const response = await fetch('/api/comments/', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRFToken': getCookie('csrftoken'),
            },
            body: JSON.stringify({ post: Number(postId), content }),
          });
          const result = await response.json();
          if (!response.ok) {
            throw responseError(result, 'Sign in before posting a comment.');
          }
          textarea.value = '';
          await loadComments();
          window.ScriptSpace.showToast('Your comment has been posted.');
        } catch (error) {
          window.ScriptSpace.showToast(error.message);
        }
        return;
      }

      const container = document.getElementById('comments-container');
      if (container) {
        const newComment = document.createElement('div');
        newComment.className =
          'bg-surface-container-lowest rounded-xl p-6 transition-all border-l-2 border-[#094cb2] animate-fade-in mb-6';
        newComment.innerHTML = `
          <div class="flex items-start justify-between gap-4">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-full bg-[#094cb2] flex items-center justify-center text-white font-headline font-semibold text-xs">
                C
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-label text-sm font-semibold text-on-surface">Curator</span>
                  <span class="bg-[#d9e2ff] text-[#094cb2] px-2 py-0.5 rounded text-[10px] font-label uppercase font-medium">Just Now</span>
                </div>
                <span class="text-[11px] font-label text-secondary">Archived Reader</span>
              </div>
            </div>
          </div>
          <p class="mt-4 text-sm font-body text-on-surface leading-relaxed">${escapeHtml(content)}</p>
          <div class="mt-4 flex items-center gap-4 text-xs font-label text-secondary">
            <button class="flex items-center gap-1 hover:text-[#094cb2] transition-colors" onclick="this.querySelector('span:last-child').innerText = parseInt(this.querySelector('span:last-child').innerText || '0') + 1">
              <span class="material-symbols-outlined text-sm">thumb_up</span>
              <span>1</span>
            </button>
            <span class="text-[#6d5e00] text-[11px]">Note published</span>
          </div>
        `;
        container.prepend(newComment);
      }

      textarea.value = '';
      window.ScriptSpace.showToast('Your note has been posted to the peer review discussion.');
    };

    window.copyExcerptLink = function () {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(window.location.href);
      }
      window.ScriptSpace.showToast("Link to 'The Obsidian Frequency' copied to clipboard.");
    };

    window.downloadPdfPrompt = function () {
      window.ScriptSpace.showToast('Generating standardized industry WGA PDF preview proof...');
    };

    window.openFullDraftNotification = function () {
      window.openContactModal();
    };
  }

  // -------------------------------------------------------------
  // 2. WRITE / MANUSCRIPT STUDIO PAGE
  // -------------------------------------------------------------
  function initWrite() {
    const formatButtons = document.querySelectorAll('.format-btn');
    formatButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        formatButtons.forEach((b) => {
          b.classList.remove('bg-[#094cb2]', 'text-white', 'shadow-sm');
          b.classList.add('bg-[#e3e2e3]', 'text-[#1b1c1d]');
        });
        btn.classList.add('bg-[#094cb2]', 'text-white', 'shadow-sm');
        btn.classList.remove('bg-[#e3e2e3]', 'text-[#1b1c1d]');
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
    const postId = new URLSearchParams(window.location.search).get('id');

    if (postId) {
      fetch(`/api/posts/${encodeURIComponent(postId)}/`)
        .then(async (response) => {
          const post = await response.json();
          if (!response.ok) throw responseError(post, 'Could not load this manuscript.');
          if (titleInput) titleInput.value = post.title;
          if (editor) {
            editor.innerText = post.content;
            editor.dataset.categoryId = post.category.id;
            editor.dispatchEvent(new Event('input', { bubbles: true }));
          }
        })
        .catch((error) => window.ScriptSpace.showToast(error.message));
    } else {
      try {
        const draft = JSON.parse(localStorage.getItem('scriptspace-draft') || 'null');
        if (draft) {
          if (titleInput) titleInput.value = draft.title || '';
          if (editor) editor.innerText = draft.content || '';
        } else {
          if (titleInput) titleInput.value = '';
          if (editor) editor.innerText = '';
        }
      } catch {
        localStorage.removeItem('scriptspace-draft');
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
      draftBtn.addEventListener('click', () => {
        localStorage.setItem('scriptspace-draft', JSON.stringify({
          title: document.getElementById('manuscript-title')?.value || '',
          content: editor?.innerText || '',
        }));
        window.ScriptSpace.showToast('Draft saved on this device.');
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
          const categoriesResponse = await fetch('/api/categories/');
          const categories = await categoriesResponse.json();
          if (!categoriesResponse.ok) {
            throw responseError(categories, 'Could not load manuscript categories.');
          }

          let category = categories[0];
          if (!category) {
            const categoryResponse = await fetch('/api/categories/', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken'),
              },
              body: JSON.stringify({ name: 'Manuscripts' }),
            });
            category = await categoryResponse.json();
            if (!categoryResponse.ok) {
              throw responseError(category, 'Sign in before publishing a manuscript.');
            }
          }

          const postId = new URLSearchParams(window.location.search).get('id');
          const endpoint = postId ? `/api/posts/${postId}/` : '/api/posts/';
          const response = await fetch(endpoint, {
            method: postId ? 'PUT' : 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRFToken': getCookie('csrftoken'),
            },
            body: JSON.stringify({ title, content, category_id: category.id }),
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

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const q = e.target.value.toLowerCase().trim();
        getArticles().forEach((art) => {
          const text = art.innerText.toLowerCase();
          art.style.display = text.includes(q) ? '' : 'none';
        });
      });
    }

    const filterButtons = document.querySelectorAll('.filter-btn[data-category]');
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterButtons.forEach((b) => {
          b.classList.remove('bg-[#e3e2e3]', 'text-[#1b1c1d]', 'font-semibold', 'shadow-sm');
          b.classList.add('bg-[#f5f3f4]', 'text-[#5a5f63]');
        });
        btn.classList.add('bg-[#e3e2e3]', 'text-[#1b1c1d]', 'font-semibold', 'shadow-sm');
        btn.classList.remove('bg-[#f5f3f4]', 'text-[#5a5f63]');

        const category = btn.getAttribute('data-category');
        getArticles().forEach((art) => {
          if (category === 'all') {
            art.style.display = '';
          } else if (category === 'scripts') {
            const hasTag =
              art.innerText.includes('Screenplay') || art.innerText.includes('Pilot Script');
            art.style.display = hasTag ? '' : 'none';
          } else if (category === 'stories') {
            const hasTag = art.innerText.includes('Short Story');
            art.style.display = hasTag ? '' : 'none';
          } else if (category === 'drafts') {
            const hasTag = art.innerText.includes('Draft Excerpt');
            art.style.display = hasTag ? '' : 'none';
          }
        });
      });
    });

    async function loadPosts() {
      const container = document.getElementById('posts-grid');
      if (!container) return;
      try {
        const response = await fetch('/api/posts/');
        const posts = await response.json();
        if (!response.ok || !Array.isArray(posts)) return;
        container.replaceChildren();
        if (!posts.length) {
          const empty = document.createElement('p');
          empty.className = 'col-span-full py-12 text-center text-sm text-secondary';
          empty.textContent = 'No manuscripts have been published yet.';
          container.appendChild(empty);
          return;
        }

        posts.forEach((post) => {
          const article = document.createElement('article');
          const category = escapeHtml(post.category?.name || 'Manuscript');
          const title = escapeHtml(post.title);
          const content = escapeHtml((post.content || '').slice(0, 220));
          const author = escapeHtml(post.author || 'Writer');
          const postUrl = `reader.html?id=${encodeURIComponent(post.id)}`;
          article.className = 'group flex flex-col justify-between bg-surface-container-lowest rounded-xl p-7 shadow-[0_2px_16px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 transition-all duration-300';
          article.innerHTML = `
            <div>
              <span class="inline-flex px-2.5 py-1 rounded bg-surface-container text-primary font-label text-xs font-medium">${category}</span>
              <a class="block group-hover:text-primary transition-colors text-decoration-none mt-5" href="${postUrl}">
                <h2 class="font-headline text-2xl font-bold text-on-surface mb-3">${title}</h2>
              </a>
              <p class="font-body text-sm text-secondary leading-relaxed mb-6">${content}</p>
            </div>
            <div class="flex items-center justify-between pt-4 border-t border-surface-container">
              <span class="font-label text-xs text-on-surface">${author}</span>
              <a class="font-label text-xs text-primary hover:underline" href="${postUrl}">Read manuscript</a>
            </div>`;
          container.appendChild(article);
        });
      } catch {
        // Keep the sample cards visible if the API is unavailable.
      }
    }

    loadPosts();

    const loadMoreBtn = document.getElementById('load-more-btn');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', function () {
        this.innerHTML =
          '<span class="material-symbols-outlined animate-spin text-[18px]">progress_activity</span><span>Retrieving Archive...</span>';
        this.disabled = true;
        setTimeout(() => {
          this.innerHTML =
            '<span class="material-symbols-outlined text-[18px]">check</span><span>All Curations Loaded</span>';
          this.classList.add('opacity-75');
          window.ScriptSpace.showToast('148 indexed entries loaded.');
        }, 800);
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

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => {
          t.classList.remove('bg-[#ffffff]', 'text-[#1b1c1d]', 'shadow-xs');
          t.classList.add('text-[#5a5f63]');
        });
        tab.classList.add('bg-[#ffffff]', 'text-[#1b1c1d]', 'shadow-xs');
        tab.classList.remove('text-[#5a5f63]');

        const filter = tab.getAttribute('data-filter');
        document.querySelectorAll('.post-row').forEach((row) => {
          const status = row.getAttribute('data-status');
          if (filter === 'all' || status === filter) {
            row.style.display = '';
          } else {
            row.style.display = 'none';
          }
        });
      });
    });

    async function loadDashboardPosts() {
      const body = document.getElementById('postsTableBody');
      if (!body) return;
      try {
        const response = await fetch('/api/posts/');
        const posts = await response.json();
        if (!response.ok || !Array.isArray(posts)) return;
        const username = document.body.dataset.username;
        const ownPosts = posts.filter((post) => post.author === username);
        body.replaceChildren();
        if (!ownPosts.length) {
          const row = document.createElement('tr');
          row.innerHTML = '<td class="py-8 px-6 text-center text-secondary" colspan="5">You have not published any manuscripts yet.</td>';
          body.appendChild(row);
          return;
        }

        ownPosts.forEach((post) => {
          const row = document.createElement('tr');
          row.className = 'post-row group hover:bg-surface-container-low/40 transition-colors';
          row.dataset.id = post.id;
          row.dataset.status = 'published';
          row.dataset.livePost = 'true';
          row.innerHTML = `
            <td class="py-5 px-6"><div class="flex flex-col">
              <span class="font-headline text-base font-semibold text-on-surface">${escapeHtml(post.title)}</span>
              <span class="font-body text-xs text-secondary mt-0.5 line-clamp-1">${escapeHtml((post.content || '').slice(0, 140))}</span>
            </div></td>
            <td class="py-5 px-6"><span class="inline-flex px-2.5 py-1 rounded font-label text-xs bg-primary-fixed text-on-primary-fixed">${escapeHtml(post.category?.name || 'Manuscript')}</span></td>
            <td class="py-5 px-6 text-xs text-secondary">Published</td>
            <td class="py-5 px-6 text-xs text-secondary">${escapeHtml(new Date(post.created_at).toLocaleDateString())}</td>
            <td class="py-5 px-6 text-right"><div class="inline-flex items-center gap-1">
              <a class="p-2 text-secondary hover:text-primary" href="reader.html?id=${encodeURIComponent(post.id)}" title="View manuscript">View</a>
              <a class="p-2 text-secondary hover:text-primary" href="write.html?id=${encodeURIComponent(post.id)}" title="Edit manuscript">Edit</a>
              <button class="delete-trigger p-2 text-secondary hover:text-red-600" data-title="${escapeHtml(post.title)}" title="Delete manuscript" type="button">Delete</button>
            </div></td>`;
          body.appendChild(row);
        });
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
          const response = await fetch(`/api/posts/${activeRowToDelete.dataset.id}/`, {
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
