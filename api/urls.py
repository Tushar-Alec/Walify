from django.urls import path
from . import views

urlpatterns = [
    # ── Pages ──────────────────────────────────────────────────
    path('',               views.index,   name='index'),
    path('profile.html',   views.profile, name='profile'),  # keep .html so your JS redirects work

    # ── API: same paths your JS fetch() calls ──────────────────
    path('api/data',                  views.api_data,           name='api_data'),
    path('upload',                    views.upload,              name='upload'),
    path('api/users/all',             views.users_all,           name='users_all'),
    path('api/users/init',            views.users_init,          name='users_init'),
    path('api/users/record-upload',   views.users_record_upload, name='users_record_upload'),
    path('api/users/toggle-save',     views.users_toggle_save,   name='users_toggle_save'),
    path('api/users/follow',          views.users_follow,        name='users_follow'),
    path('api/users/unfollow',        views.users_unfollow,      name='users_unfollow'),
    path('api/users/<str:username>',  views.users_get,           name='users_get'),
    path('api/test-write',            views.test_write,          name='test_write'),

    # ── Comments ───────────────────────────────────────────────
    path('api/comments/add',          views.comments_add,        name='comments_add'),
    path('api/comments/<str:image_name>', views.comments_get,    name='comments_get'),
    path('api/comments/delete',       views.comments_delete,     name='comments_delete'),

    # ── Ratings ───────────────────────────────────────────────
    path('api/ratings/add',           views.ratings_add,         name='ratings_add'),
    path('api/ratings/<str:image_name>', views.ratings_get,     name='ratings_get'),
    path('api/ratings/<str:image_name>/<str:username>', views.ratings_user_get, name='ratings_user_get'),

    # ── Auth ───────────────────────────────────────────────────
    path('api/auth/config',           views.auth_config,         name='auth_config'),
    path('api/auth/google',           views.auth_google,         name='auth_google'),

    # ── data.json — your script.js fetches /data.json directly ─
    path('data.json',                 views.serve_data_json,     name='data_json'),
]
