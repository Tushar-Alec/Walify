# Wallify — Django Setup Guide

## Folder structure you'll end up with

```
wallify_django/          ← project root (run all commands from here)
│
├── manage.py
├── requirements.txt
│
├── core/                ← Django project settings
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
│
├── api/                 ← All your API routes + page views
│   ├── views.py
│   └── urls.py
│
├── templates/           ← Your HTML files (index.html, profile.html)
│   ├── index.html
│   └── profile.html
│
├── static/              ← Your CSS + JS files (UNTOUCHED)
│   ├── css/
│   │   ├── style.css
│   │   ├── auth.css
│   │   └── profile.css
│   └── js/
│       ├── script.js
│       ├── auth.js
│       ├── upload.js
│       ├── save.js
│       └── profile.js
│
├── category/            ← Copy your existing category/ folder here
├── data.json            ← Copy your existing data.json here
└── users.json           ← Copy your existing users.json here
```

---

## Step 1 — Copy your data files into the Django project

From your old Node project, copy these into `wallify_django/`:

```
category/       →   wallify_django/category/
data.json       →   wallify_django/data.json
users.json      →   wallify_django/users.json
```

---

## Step 2 — Install Django

```bash
pip install django
```

---

## Step 3 — Run the server

```bash
cd wallify_django
python manage.py runserver 5000
```

That's it. Open http://localhost:5000 — everything works exactly as before.

---

## What changed vs your Node project

| Node (before)              | Django (now)                        |
|----------------------------|-------------------------------------|
| `server.js`                | `api/views.py`                      |
| `express.static("public")` | `static/` folder + Django serves it |
| `/category/` static route  | `MEDIA_URL` in settings.py          |
| `data.json` in public/     | `data.json` at project root         |
| `users.json` in public/    | `users.json` at project root        |
| All API routes unchanged   | Same paths, same logic, Python      |

## What did NOT change

- All your CSS files — zero edits
- All your JS files — zero edits  
- data.json and users.json format — zero edits
- category/ folder structure — zero edits
- All API endpoint paths (/api/data, /upload, etc.) — zero edits
- Your HTML structure — zero edits (only the CSS/JS link tags changed to use {% static %})
