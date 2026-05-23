from pathlib import Path
import os
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = 'django-insecure-change-this-in-production-wallify-key-123'

DEBUG = True

ALLOWED_HOSTS = ['*']

INSTALLED_APPS = [
    'django.contrib.staticfiles',
    'api',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.middleware.common.CommonMiddleware',
]

ROOT_URLCONF = 'core.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': False,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
            ],
        },
    },
]

WSGI_APPLICATION = 'core.wsgi.application'

# ── STATIC FILES (your CSS / JS) ──────────────────────────────
# In development Django serves these automatically when DEBUG=True
STATIC_URL = '/static/'
STATICFILES_DIRS = [BASE_DIR / 'static']

# ── MEDIA FILES (your category/ uploaded images) ──────────────
# category/ folder sits at project root, same as before
MEDIA_URL = '/category/'
MEDIA_ROOT = BASE_DIR / 'category'

# ── DATA FILES (users.json, data.json) ────────────────────────
# These also stay at project root, same as before
DATA_JSON_PATH  = BASE_DIR / 'data.json'
USERS_JSON_PATH = BASE_DIR / 'users.json'
COMMENTS_JSON_PATH = BASE_DIR / 'comments.json'
RATINGS_JSON_PATH = BASE_DIR / 'ratings.json'
CATEGORY_PATH   = BASE_DIR / 'category'

# ── GOOGLE OAUTH ───────────────────────────────────────────────
GOOGLE_CLIENT_ID = os.environ.get('GOOGLE_CLIENT_ID', 'YOUR_GOOGLE_CLIENT_ID')

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
