# ScriptSpace Blog App

ScriptSpace is a Django-based blogging platform built for writers of stories, screenplays, and treatments. It combines manuscript publishing, drafting, category management, author profiles, nested comments, and Django REST Framework APIs with image-to-text OCR powered by FastAPI.

------------------------------------

## Features

- **Authentication & Profiles:** User registration, login, author dashboard, and profile management.
- **Manuscript Publishing:** Support for public and draft manuscripts across **story**, **screenplay**, and **treatment** formats.
- **Content Organization:** Post categorization, view count tracking, and nested comments/replies.
- **REST APIs:** Full suite of Django REST Framework endpoints for programmatic access.
- **Image-to-Text OCR:** FastAPI microservice powered by the OCR.Space API to extract text from uploaded handwritten or printed script pages.
- **OCR Testing UI:** Dedicated Streamlit interface for uploading, editing, and downloading extracted OCR text.
- **Production Ready:** SQLite for local development, PostgreSQL via `DATABASE_URL` in production, and static asset serving with WhiteNoise.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Django 6, Django REST Framework |
| **OCR Microservice** | FastAPI, OCR.Space API, Pillow |
| **OCR Frontend / Testing** | Streamlit |
| **Database** | SQLite (Local), PostgreSQL (Production) |
| **Deployment & Static Files** | Gunicorn, WhiteNoise, Render (`build.sh`) |

---

## Project Structure

```text
accounts/          # Account registration and authentication
blog/              # Blog models, views, templates, APIs, and static assets
config/            # Django project settings and URL configuration
fastapi_service/   # FastAPI OCR service and Streamlit interface
db.sqlite3         # Local SQLite database
build.sh           # Render build script
requirements.txt   # Python dependencies
```

---

## Local Setup

### 1. Create and Activate a Virtual Environment

```bash
python -m venv .venv
```

- **Windows:**
  ```bash
  .venv\Scripts\activate
  ```
- **macOS / Linux:**
  ```bash
  source .venv/bin/activate
  ```

### 2. Install Dependencies

```bash
python -m pip install -r requirements.txt
```

### 3. Apply Database Migrations

```bash
python manage.py migrate
```

### 4. Create an Administrator Account

```bash
python manage.py createsuperuser
```

### 5. Start the Django Development Server

```bash
python manage.py runserver
```

Django will be available at `http://127.0.0.1:8000/`.

---

## Environment Variables

Configure Django using the following optional environment variables:

| Variable | Description | Default |
| :--- | :--- | :--- |
| `SECRET_KEY` | Django cryptographic secret key | Local development key |
| `DEBUG` | Enable or disable Django debug mode | `False` |
| `ALLOWED_HOSTS` | Comma-separated list of allowed hostnames | Localhost and Render hosts |
| `DATABASE_URL` | PostgreSQL or SQLite database connection URL | Local `db.sqlite3` |

### Example `.env` Configuration

```env
SECRET_KEY=replace-with-a-secure-secret
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
DATABASE_URL=sqlite:///db.sqlite3
```

---

## OCR Service (FastAPI)

The FastAPI microservice integrates with the **OCR.Space API** to transcribe script pages.

### 1. Configure API Key

Create a `fastapi_service/.env` file:

```env
OCR_SPACE_API_KEY=your-ocr-space-api-key
```

### 2. Start the FastAPI Server

Run the service on port `8001`:

```bash
uvicorn fastapi_service.main:app --reload --port 8001
```

- **Interactive API Docs:** `http://127.0.0.1:8001/docs`
- **Health Check:** `http://127.0.0.1:8001/health`

### OCR Upload Limits & Formats

- **Batch Limit:** Maximum of 10 images per request
- **File Size Limit:** Maximum 5 MB per image
- **Supported Formats:** JPEG, PNG, WebP, TIFF, and BMP

---

## Streamlit OCR Interface

Once the FastAPI service is running, launch the Streamlit testing interface:

```bash
streamlit run fastapi_service/streamlit_app.py
```

Open `http://localhost:8501/` in your browser. The Streamlit app uploads images to `http://127.0.0.1:8001/ocr/`, displays extracted text, allows inline editing, and provides a `.txt` download button.

> **Note:** Django also exposes an OCR proxy endpoint at `POST /api/ocr/` that forwards uploaded files directly to the FastAPI service.

---

## Application Routes & API Reference

### Django Pages

| Page | Route |
| :--- | :--- |
| **Home** | `/` |
| **Reader** | `/reader.html?id=<post-id>` |
| **Write** | `/write.html` |
| **Authentication** | `/auth.html` |
| **Dashboard** | `/dashboard.html` |
| **Profile** | `/profile/` |
| **Reviews** | `/reviews/` |
| **Django Admin** | `/admin/` |

### REST API Endpoints

The base API prefix is `/api/`. Public users can read public posts and comments, while creating or modifying user-owned resources requires authentication and appropriate author permissions.

| Resource | Endpoint |
| :--- | :--- |
| **Posts** | `/api/posts/` |
| **Drafts** | `/api/drafts/` |
| **Categories** | `/api/categories/` |
| **Comments** | `/api/comments/` |
| **Register** | `/api/register/` |
| **Login** | `/api/login/` |
| **Logout** | `/api/logout/` |
| **OCR Proxy** | `/api/ocr/` |

---

## Running Tests

Execute the Django test suite with:

```bash
python manage.py test
```

---

## Production Deployment

The included build script installs dependencies, collects static files, and applies database migrations:

```bash
bash build.sh
```

Start the production server using Gunicorn:

```bash
gunicorn config.wsgi:application --bind 0.0.0.0:$PORT
```

### Production Checklist

- Set `DEBUG=False`.
- Provide a strong, unique `SECRET_KEY`.
- Configure `ALLOWED_HOSTS` with your production domain(s).
- Set `DATABASE_URL` to your production PostgreSQL database.
- Ensure the FastAPI OCR service is running and reachable locally on port `8001` by the Django OCR proxy.


### Running the application
-----------------------------------------------------------
Just run the bat file and visit  http://127.0.0.1:8000
___________________________________________________________
