/* ═══════════════════════════════════════════════
   WALLIFY — AUTH.JS
   Google Sign-In helpers + login modal logic
═══════════════════════════════════════════════ */

/* ─── Storage helpers ─── */
function getAuthUser() {
  try {
    const raw = localStorage.getItem('wallify_user');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function setAuthUser(user) {
  localStorage.setItem('wallify_user', JSON.stringify(user));
}

function clearAuthUser() {
  localStorage.removeItem('wallify_user');
}

/* ─── Header UI ─── */
function updateHeaderProfileUI() {
  const user = getAuthUser();
  const loginBtn  = document.getElementById('loginHeaderBtn');
  const profilePic = document.getElementById('headerProfilePic');

  if (!loginBtn || !profilePic) return;

  if (user) {
    loginBtn.classList.add('hidden');
    profilePic.classList.remove('hidden');
    profilePic.src = user.picture || '';
    profilePic.title = user.name || 'Profile';
  } else {
    loginBtn.classList.remove('hidden');
    profilePic.classList.add('hidden');
  }
}

/* ─── Login Modal ─── */
function openLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) modal.classList.remove('hidden');
}

function closeLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) modal.classList.add('hidden');
}

/* ─── Logout ─── */
function logoutUser() {
  clearAuthUser();
  if (window.google && google.accounts && google.accounts.id) {
    google.accounts.id.disableAutoSelect();
  }
  window.location.href = '/';
}

/* ─── Google Identity Services callback ─── */
async function handleGoogleCredential(response) {
  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: response.credential }),
    });

    const data = await res.json();

    if (!res.ok || !data.ok) {
      console.error('Auth failed:', data.error);
      alert('Authentication failed: ' + (data.error || 'Unknown error'));
      return;
    }

    const user = {
      name:    data.user.name,
      email:   data.user.email,
      picture: data.user.picture,
      sub:     data.user.sub,
      username: data.user.username,
    };

    setAuthUser(user);
    closeLoginModal();
    updateHeaderProfileUI();

    if (typeof initProfilePage === 'function') {
      initProfilePage(user);
    }
  } catch (err) {
    console.error('Auth error:', err);
    alert('Authentication error: ' + err.message);
  }
}

/* ─── Init Google button ─── */
async function initGoogleSignIn() {
  if (!window.google || !google.accounts) return;

  try {
    const res = await fetch('/api/auth/config');
    const data = await res.json();
    const clientId = data.google_client_id;

    if (!clientId || clientId === 'YOUR_GOOGLE_CLIENT_ID') {
      console.error('Google Client ID not configured');
      alert('Google Client ID not configured. Please set GOOGLE_CLIENT_ID environment variable.');
      return;
    }

    google.accounts.id.initialize({
      client_id: clientId,
      callback: handleGoogleCredential,
      auto_select: true,
    });

    const btnEl = document.getElementById('googleLoginBtn');
    if (btnEl) {
      google.accounts.id.renderButton(btnEl, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: 'signin_with',
        logo_alignment: 'left',
      });
    }

    if (!getAuthUser()) {
      google.accounts.id.prompt();
    }
  } catch (err) {
    console.error('Failed to initialize Google Sign-In:', err);
  }
}

/* ─── Bind modal close & login button ─── */
document.addEventListener('DOMContentLoaded', () => {
  updateHeaderProfileUI();

  const closeBtn = document.getElementById('loginModalClose');
  if (closeBtn) closeBtn.onclick = closeLoginModal;

  const loginBtn = document.getElementById('loginHeaderBtn');
  if (loginBtn) loginBtn.onclick = openLoginModal;

  if (typeof google !== 'undefined' && google.accounts) {
    initGoogleSignIn();
  } else {
    window.onGoogleLibraryLoad = initGoogleSignIn;
  }
});
