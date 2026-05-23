import json
import os
import re
import time
from datetime import datetime
from pathlib import Path

from django.conf import settings
from django.http import JsonResponse, HttpResponse
from django.shortcuts import render
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.core.files.storage import FileSystemStorage

try:
    from google.oauth2 import id_token
    from google.auth.transport import requests as google_requests
    GOOGLE_AUTH_AVAILABLE = True
except ImportError:
    GOOGLE_AUTH_AVAILABLE = False


# ─────────────────────────────────────────────
#  Helper: read / write users.json
# ─────────────────────────────────────────────

def read_users():
    path = settings.USERS_JSON_PATH
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except Exception:
        return {}


def write_users(data):
    try:
        with open(settings.USERS_JSON_PATH, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2)
    except Exception as e:
        print(f"Error writing users.json: {e}")
        raise


def read_comments():
    path = settings.COMMENTS_JSON_PATH
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except Exception:
        return {}


def write_comments(data):
    settings.COMMENTS_JSON_PATH.write_text(
        json.dumps(data, indent=2), encoding='utf-8'
    )


def read_ratings():
    path = settings.RATINGS_JSON_PATH
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except Exception:
        return {}


def write_ratings(data):
    settings.RATINGS_JSON_PATH.write_text(
        json.dumps(data, indent=2), encoding='utf-8'
    )


# ─────────────────────────────────────────────
#  Pages
# ─────────────────────────────────────────────

def index(request):
    return render(request, 'index.html')


def profile(request):
    return render(request, 'profile.html')


# ─────────────────────────────────────────────
#  Serve data.json  (script.js does fetch("/data.json"))
# ─────────────────────────────────────────────

def serve_data_json(request):
    path = settings.DATA_JSON_PATH
    if not path.exists():
        return JsonResponse({})
    data = json.loads(path.read_text(encoding='utf-8'))
    return JsonResponse(data)


# ─────────────────────────────────────────────
#  GET /api/data
#  Same logic as Node: scan category/ subfolders,
#  return only -preview files per category.
# ─────────────────────────────────────────────

def api_data(request):
    category_root = settings.CATEGORY_PATH
    result = {}

    if not category_root.exists():
        return JsonResponse(result)

    for folder in category_root.iterdir():
        if not folder.is_dir():
            continue
        files = [f.name for f in folder.iterdir() if '-preview' in f.name]
        result[folder.name.lower()] = files

    return JsonResponse(result)


# ─────────────────────────────────────────────
#  POST /upload
#  Exact same logic as Node multer route.
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def upload(request):
    category = request.POST.get('category', '') or 'default'
    if category == 'undefined':
        category = 'default'
    category = category.lower()

    description = request.POST.get('description', '')

    category_root = settings.CATEGORY_PATH
    category_root.mkdir(exist_ok=True)

    dest_dir = category_root / category
    dest_dir.mkdir(parents=True, exist_ok=True)

    upload_id = int(time.time() * 1000)  # millisecond timestamp, same as Date.now()

    saved_preview_name = None

    for field_name in ('preview', 'full'):
        file = request.FILES.get(field_name)
        if not file:
            continue

        ext = Path(file.name).suffix
        filename = f'{upload_id}-{field_name}{ext}'
        dest_path = dest_dir / filename

        with open(dest_path, 'wb') as f:
            for chunk in file.chunks():
                f.write(chunk)

        if field_name == 'preview':
            saved_preview_name = filename

    # ── update data.json ──
    data_path = settings.DATA_JSON_PATH
    if data_path.exists():
        try:
            data = json.loads(data_path.read_text(encoding='utf-8'))
        except Exception:
            data = {}
    else:
        data = {}

    if saved_preview_name:
        data[saved_preview_name] = {
            'category': category,
            'description': description,
        }

    data_path.write_text(json.dumps(data, indent=2), encoding='utf-8')

    return HttpResponse('Uploaded 🔥')


# ─────────────────────────────────────────────
#  POST /api/users/init
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def users_init(request):
    body = json.loads(request.body or '{}')
    username = body.get('username')
    if not username:
        return JsonResponse({'error': 'username required'}, status=400)

    users = read_users()
    if username not in users:
        users[username] = {'posted_images': [], 'saved_images': [], 'followers': [], 'following': []}
        write_users(users)

    return JsonResponse({'ok': True})


# ─────────────────────────────────────────────
#  GET /api/users/all  (returns entire users.json)
# ─────────────────────────────────────────────

def users_all(request):
    return JsonResponse(read_users())


# ─────────────────────────────────────────────
#  GET /api/users/<username>
# ─────────────────────────────────────────────

def users_get(request, username):
    users = read_users()
    user = users.get(username)
    if not user:
        return JsonResponse({'posted_images': [], 'saved_images': []})
    return JsonResponse(user)


# ─────────────────────────────────────────────
#  POST /api/users/record-upload
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def users_record_upload(request):
    body = json.loads(request.body or '{}')
    username = body.get('username')
    category = body.get('category')

    if not username or not category:
        return JsonResponse({'error': 'missing fields'}, status=400)

    cat = category.lower()
    cat_dir = settings.CATEGORY_PATH / cat

    if not cat_dir.exists():
        return JsonResponse({'error': 'category folder not found'}, status=404)

    # find newest -preview file — same logic as Node
    previews = []
    for f in cat_dir.iterdir():
        if '-preview' in f.name:
            previews.append((f.name, f.stat().st_mtime))

    if not previews:
        return JsonResponse({'error': 'no preview file found'}, status=404)

    previews.sort(key=lambda x: x[1], reverse=True)
    preview_name = previews[0][0]

    users = read_users()
    if username not in users:
        users[username] = {'posted_images': [], 'saved_images': []}

    if preview_name not in users[username]['posted_images']:
        users[username]['posted_images'].append(preview_name)
        write_users(users)

    return JsonResponse({'ok': True, 'previewName': preview_name})


# ─────────────────────────────────────────────
#  POST /api/users/toggle-save
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def users_toggle_save(request):
    body = json.loads(request.body or '{}')
    username = body.get('username')
    img_name = body.get('imgName')

    if not username or not img_name:
        return JsonResponse({'error': 'missing fields'}, status=400)

    users = read_users()
    if username not in users:
        users[username] = {'posted_images': [], 'saved_images': []}

    arr = users[username]['saved_images']

    if img_name in arr:
        arr.remove(img_name)
        is_saved = False
    else:
        arr.append(img_name)
        is_saved = True

    write_users(users)
    return JsonResponse({'saved': is_saved})


# ─────────────────────────────────────────────
#  POST /api/users/follow
#  Follow a user
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def users_follow(request):
    body = json.loads(request.body or '{}')
    follower = body.get('follower')
    following = body.get('following')

    print(f"DEBUG: Follow request - follower: {follower}, following: {following}")

    if not follower or not following:
        return JsonResponse({'error': 'follower and following required'}, status=400)

    if follower == following:
        return JsonResponse({'error': 'cannot follow yourself'}, status=400)

    users = read_users()
    print(f"DEBUG: Users before follow: {users.get(follower, {}).get('following', [])} follows, {users.get(following, {}).get('followers', [])} followers")
    
    if follower not in users or following not in users:
        return JsonResponse({'error': 'user not found'}, status=404)

    # Add to following list of follower
    if 'following' not in users[follower]:
        users[follower]['following'] = []
    if following not in users[follower]['following']:
        users[follower]['following'].append(following)
        print(f"DEBUG: Added {following} to {follower}'s following list")
    
    # Add to followers list of following
    if 'followers' not in users[following]:
        users[following]['followers'] = []
    if follower not in users[following]['followers']:
        users[following]['followers'].append(follower)
        print(f"DEBUG: Added {follower} to {following}'s followers list")

    print(f"DEBUG: Users after follow: {users.get(follower, {}).get('following', [])} follows, {users.get(following, {}).get('followers', [])} followers")
    
    write_users(users)
    
    # Write debug info to a file
    try:
        with open(settings.BASE_DIR / 'debug_follow.log', 'a') as f:
            f.write(f"Follow: {follower} -> {following}\n")
            f.write(f"Following list: {users[follower].get('following', [])}\n")
            f.write(f"Followers list: {users[following].get('followers', [])}\n\n")
    except Exception as e:
        pass
    
    return JsonResponse({'ok': True, 'followers': users[following]['followers'], 'following': users[follower]['following']})


# ─────────────────────────────────────────────
#  POST /api/test-write
#  Test file writing
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def test_write(request):
    try:
        test_file = settings.BASE_DIR / 'test_write.txt'
        test_file.write_text(f"Test write at {datetime.now().isoformat()}\n", encoding='utf-8')
        return JsonResponse({'ok': True, 'message': 'Write successful'})
    except Exception as e:
        return JsonResponse({'ok': False, 'error': str(e)}, status=500)


# ─────────────────────────────────────────────
#  POST /api/users/unfollow
#  Unfollow a user
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def users_unfollow(request):
    body = json.loads(request.body or '{}')
    follower = body.get('follower')
    following = body.get('following')

    if not follower or not following:
        return JsonResponse({'error': 'follower and following required'}, status=400)

    users = read_users()
    
    if follower not in users or following not in users:
        return JsonResponse({'error': 'user not found'}, status=404)

    # Remove from following list of follower
    if following in users[follower].get('following', []):
        users[follower]['following'].remove(following)
    
    # Remove from followers list of following
    if follower in users[following].get('followers', []):
        users[following]['followers'].remove(follower)

    write_users(users)
    return JsonResponse({'ok': True})


# ─────────────────────────────────────────────
#  POST /api/comments/add
#  Add a comment to a wallpaper
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def comments_add(request):
    body = json.loads(request.body or '{}')
    username = body.get('username')
    image_name = body.get('image_name')
    text = body.get('text')

    if not username or not image_name or not text:
        return JsonResponse({'error': 'username, image_name, and text required'}, status=400)

    comments = read_comments()
    
    if image_name not in comments:
        comments[image_name] = []
    
    comment = {
        'id': int(time.time() * 1000),
        'username': username,
        'text': text,
        'timestamp': int(time.time())
    }
    
    comments[image_name].append(comment)
    write_comments(comments)
    
    return JsonResponse({'ok': True, 'comment': comment})


# ─────────────────────────────────────────────
#  GET /api/comments/<image_name>
#  Get all comments for a wallpaper
# ─────────────────────────────────────────────

def comments_get(request, image_name):
    comments = read_comments()
    image_comments = comments.get(image_name, [])
    return JsonResponse({'comments': image_comments})


# ─────────────────────────────────────────────
#  POST /api/comments/delete
#  Delete a comment
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def comments_delete(request):
    body = json.loads(request.body or '{}')
    image_name = body.get('image_name')
    comment_id = body.get('comment_id')
    username = body.get('username')

    if not image_name or not comment_id or not username:
        return JsonResponse({'error': 'image_name, comment_id, and username required'}, status=400)

    comments = read_comments()
    
    if image_name not in comments:
        return JsonResponse({'error': 'image not found'}, status=404)
    
    # Find and delete comment if user owns it
    for i, comment in enumerate(comments[image_name]):
        if comment['id'] == comment_id and comment['username'] == username:
            comments[image_name].pop(i)
            write_comments(comments)
            return JsonResponse({'ok': True})
    
    return JsonResponse({'error': 'comment not found or unauthorized'}, status=404)


# ─────────────────────────────────────────────
#  POST /api/ratings/add
#  Add or update a rating for a wallpaper
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def ratings_add(request):
    body = json.loads(request.body or '{}')
    username = body.get('username')
    image_name = body.get('image_name')
    rating = body.get('rating')

    if not username or not image_name or rating is None:
        return JsonResponse({'error': 'username, image_name, and rating required'}, status=400)

    if not isinstance(rating, int) or rating < 1 or rating > 5:
        return JsonResponse({'error': 'rating must be an integer between 1 and 5'}, status=400)

    ratings = read_ratings()
    
    if image_name not in ratings:
        ratings[image_name] = {}
    
    ratings[image_name][username] = rating
    write_ratings(ratings)
    
    # Calculate average rating
    all_ratings = list(ratings[image_name].values())
    avg_rating = sum(all_ratings) / len(all_ratings) if all_ratings else 0
    
    return JsonResponse({
        'ok': True,
        'rating': rating,
        'average': round(avg_rating, 1),
        'count': len(all_ratings)
    })


# ─────────────────────────────────────────────
#  GET /api/ratings/<image_name>
#  Get ratings for a wallpaper
# ─────────────────────────────────────────────

def ratings_get(request, image_name):
    ratings = read_ratings()
    image_ratings = ratings.get(image_name, {})
    
    all_ratings = list(image_ratings.values())
    avg_rating = sum(all_ratings) / len(all_ratings) if all_ratings else 0
    
    return JsonResponse({
        'ratings': image_ratings,
        'average': round(avg_rating, 1),
        'count': len(all_ratings)
    })


# ─────────────────────────────────────────────
#  GET /api/ratings/<image_name>/<username>
#  Get a specific user's rating for a wallpaper
# ─────────────────────────────────────────────

def ratings_user_get(request, image_name, username):
    ratings = read_ratings()
    image_ratings = ratings.get(image_name, {})
    user_rating = image_ratings.get(username)
    
    return JsonResponse({'rating': user_rating})


# ─────────────────────────────────────────────
#  GET /api/auth/config
#  Return Google Client ID for frontend
# ─────────────────────────────────────────────

def auth_config(request):
    return JsonResponse({
        'google_client_id': settings.GOOGLE_CLIENT_ID
    })


# ─────────────────────────────────────────────
#  POST /api/auth/google
#  Verify Google OAuth token and initialize user
# ─────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def auth_google(request):
    body = json.loads(request.body or '{}')
    credential = body.get('credential')

    if not credential:
        return JsonResponse({'error': 'credential required'}, status=400)

    if not GOOGLE_AUTH_AVAILABLE:
        return JsonResponse({'error': 'google-auth library not installed'}, status=500)

    try:
        # Verify the Google ID token
        idinfo = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID
        )

        # Get user info from verified token
        email = idinfo.get('email')
        name = idinfo.get('name')
        picture = idinfo.get('picture')
        sub = idinfo.get('sub')

        if not email or not name:
            return JsonResponse({'error': 'invalid token payload'}, status=400)

        # Generate username from name
        username = re.sub(r'\s+', '_', name)
        username = re.sub(r'[^a-zA-Z0-9_]', '', username)

        # Initialize user in users.json
        users = read_users()
        if username not in users:
            users[username] = {
                'posted_images': [],
                'saved_images': [],
                'followers': [],
                'following': [],
                'email': email,
                'picture': picture,
                'sub': sub
            }
            write_users(users)

        return JsonResponse({
            'ok': True,
            'user': {
                'name': name,
                'email': email,
                'picture': picture,
                'sub': sub,
                'username': username
            }
        })

    except Exception as e:
        return JsonResponse({'error': f'token verification failed: {str(e)}'}, status=400)
