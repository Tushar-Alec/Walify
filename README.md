# Wallify

**Wallify** is a clean, modern, community-driven wallpaper sharing application. It empowers creators to easily upload and categorize their work while allowing users to discover, save, rate, and engage with content in a seamless, ad-free environment.

## Key Features

- **User Profiles & Social Graph:** Customizable profiles, user bios, avatars, and a robust Follow/Following system to keep up with favorite creators.
- **Content Discovery & Categorization:** Wallpapers are organized by categories with a dynamic frontend grid.
- **Engagement:** Users can Save wallpapers to their personal collection, drop Comments, and leave 1-to-5 star Ratings.
- **Seamless Uploading:** Drag-and-drop or select file uploads with automatic thumbnail generation.
- **Secure Authentication:** Single-click Google OAuth 2.0 login integration.
- **Download System:** Direct, high-quality downloads of the full-resolution assets.

## Tech Stack

### Frontend
- **HTML5/CSS3:** Vanilla web technologies with modern styling (CSS Variables, Flexbox, CSS Grid).
- **Vanilla JavaScript (ES6+):** Modular scripts handling API fetching, modal states, UI rendering, and file uploads.
- **Authentication:** Google Identity Services SDK.

### Backend
- **Framework:** Python / Django (Recently migrated from Node.js/Express).
- **API Architecture:** RESTful endpoints returning structured JSON.
- **Data Persistence:** File-based lightweight storage (`data.json`, `users.json`, `comments.json`, `ratings.json`). No heavy relational database required for current scale, allowing ultra-fast local read/writes.
- **Storage:** Local FileSystem storage for image assets (separated into `preview` and `full` resolutions).

## Getting Started

### Prerequisites
- Python 3.x
- Django

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   pip install django
   ```
3. Create a `.env` file in the root directory and add your Google Client ID:
   ```env
   GOOGLE_CLIENT_ID=your_google_client_id_here
   ```
4. Run the development server:
   ```bash
   python manage.py runserver
   ```
5. Open `http://localhost:8000` (or the port specified by Django) in your browser.
