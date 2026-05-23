/* ═══════════════════════════════════════════════
   WALLIFY — PROFILE.JS
═══════════════════════════════════════════════ */

document.addEventListener("DOMContentLoaded", () => {
  // Check if we're viewing someone else's profile
  const params   = new URLSearchParams(window.location.search);
  const viewUser = params.get('view'); // ?view=Jatin_Bhoir

  const loggedUser = getAuthUser ? getAuthUser() : null;
  const loggedUsername = loggedUser
    ? (loggedUser.username || loggedUser.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, ''))
    : null;

  if (viewUser && viewUser !== loggedUsername) {
    // View-only mode — show another user's profile
    loadViewOnlyProfile(viewUser);
    return;
  }

  // Own profile
  if (!loggedUser) {
    openLoginModal();
    return;
  }

  updateHeaderProfileUI();
  initProfilePage(loggedUser);
});

/* ════════════════ VIEW-ONLY PROFILE ════════════════ */
function loadViewOnlyProfile(username) {
  updateHeaderProfileUI();

  // Hide edit controls
  const editBtn  = document.getElementById('editProfileBtn');
  const editPfp  = document.getElementById('editPfpBtn');
  if (editBtn)  editBtn.style.display = 'none';
  if (editPfp)  editPfp.style.display = 'none';

  // Hide logout btn if present
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.style.display = 'none';

  document.getElementById('profileUsername').textContent = username.replace(/_/g, ' ');
  document.getElementById('profileBio').textContent =
    localStorage.getItem('wallify_bio_' + username) || 'No bio yet.';

  // pfp: try sessionStorage cache (set when logged-in user visited)
  const pfpSrc = sessionStorage.getItem('pfp_' + username) || generateAvatarSrc(username[0]);
  document.getElementById('profilePagePfp').src = pfpSrc;

  // Show follow button if logged in
  const loggedUser = getAuthUser ? getAuthUser() : null;
  const loggedUsername = loggedUser
    ? (loggedUser.username || loggedUser.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, ''))
    : null;

  if (loggedUsername && loggedUsername !== username) {
    const followBtn = document.getElementById('followBtn');
    if (followBtn) {
      followBtn.classList.remove('hidden');
      followBtn.onclick = () => toggleFollow(loggedUsername, username);
      
      // Check if already following
      fetch('/api/users/' + encodeURIComponent(username))
        .then(r => r.json())
        .then(userData => {
          const isFollowing = (userData.followers || []).includes(loggedUsername);
          followBtn.textContent = isFollowing ? 'Unfollow' : 'Follow';
        })
        .catch(err => console.error('Failed to check follow status:', err));
    }
  }

  loadProfileGrids(username, /* ownProfile */ false);
}

/* ════════════════ FOLLOW/UNFOLLOW ════════════════ */
async function toggleFollow(follower, following) {
  try {
    const followBtn = document.getElementById('followBtn');
    const isFollowing = followBtn.textContent === 'Unfollow';
    
    const endpoint = isFollowing ? '/api/users/unfollow' : '/api/users/follow';
    
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ follower, following }),
    });

    const data = await res.json();

    if (!res.ok) {
      alert('Failed: ' + (data.error || 'Unknown error'));
      return;
    }

    // Update button text
    followBtn.textContent = isFollowing ? 'Follow' : 'Unfollow';

    // Refresh stats by fetching user data again
    fetch('/api/users/' + encodeURIComponent(following))
      .then(r => r.json())
      .then(userData => {
        const followersEl = document.getElementById('statFollowers');
        const followingEl = document.getElementById('statFollowing');
        if (followersEl) followersEl.textContent = (userData.followers || []).length;
        if (followingEl) followingEl.textContent = (userData.following || []).length;
        
        // Also update the logged user's following count
        const loggedUser = getAuthUser ? getAuthUser() : null;
        if (loggedUser) {
          const loggedUsername = loggedUser.username || loggedUser.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
          fetch('/api/users/' + encodeURIComponent(loggedUsername))
            .then(r => r.json())
            .then(loggedUserData => {
              if (followingEl) followingEl.textContent = (loggedUserData.following || []).length;
            })
            .catch(err => console.error('Failed to refresh logged user stats:', err));
        }
      })
      .catch(err => console.error('Failed to refresh stats:', err));
  } catch (err) {
    console.error('Follow error:', err);
    alert('Error: ' + err.message);
  }
}

/* ════════════════ OWN PROFILE INIT ════════════════ */
function initProfilePage(user) {
  const username = user.username || user.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');

  document.getElementById('profilePagePfp').src = user.picture || generateAvatarSrc(username[0]);
  document.getElementById('profileUsername').textContent = username.replace(/_/g, ' ');
  document.getElementById('profileBio').textContent =
    localStorage.getItem('wallify_bio_' + username) || 'No bio yet.';

  // Cache pfp for hover cards etc.
  if (user.picture) sessionStorage.setItem('pfp_' + username, user.picture);

  loadProfileGrids(username, /* ownProfile */ true);
  bindEditButtons(user, username);
  bindLogout();
}

/* ════════════════ LOAD GRIDS ════════════════ */
let profileCatMap = {};
let profileAllData = {};

function loadProfileGrids(username, ownProfile) {
  fetch('/api/data')
    .then(r => r.json())
    .then(allData => {
      profileAllData = allData;

      // Build reverse map: imgName -> category
      profileCatMap = {};
      Object.entries(allData).forEach(([cat, files]) => {
        files.forEach(f => { profileCatMap[f] = cat; });
      });

      return fetch('/api/users/' + encodeURIComponent(username))
        .then(r => r.json())
        .then(userData => {
          const posted = userData.posted_images || [];
          const saved  = userData.saved_images  || [];

          // Update stat counters
          const postsEl = document.getElementById('statPosts');
          const savedEl = document.getElementById('statSaved');
          const followersEl = document.getElementById('statFollowers');
          const followingEl = document.getElementById('statFollowing');
          if (postsEl) postsEl.textContent = posted.length;
          if (savedEl) savedEl.textContent = saved.length;
          if (followersEl) followersEl.textContent = (userData.followers || []).length;
          if (followingEl) followingEl.textContent = (userData.following || []).length;

          renderProfileGrid('uploadsGrid', posted, 'uploads');
          renderProfileGrid('savedGrid',   saved,  'saved posts');
        });
    })
    .catch(err => console.error('Failed to load profile grids', err));
}

function renderProfileGrid(gridId, imgNames, label) {
  const grid = document.getElementById(gridId);
  if (!grid) return;
  grid.innerHTML = '';

  if (!imgNames.length) {
    grid.innerHTML = `<div class="emptyGrid">No ${label} yet.</div>`;
    return;
  }

  imgNames.forEach(imgName => {
    const cat = profileCatMap[imgName];
    if (!cat) return;

    const wrap = document.createElement('div');
    wrap.className = 'profileGridItem';

    const img = document.createElement('img');
    img.src     = `/category/${cat}/${imgName}`;
    img.alt     = imgName;
    img.loading = 'lazy';

    const overlay = document.createElement('div');
    overlay.className = 'gridOverlay';
    overlay.innerHTML = `<div class="gridOverlayIcon">👁</div>`;

    wrap.appendChild(img);
    wrap.appendChild(overlay);
    grid.appendChild(wrap);

    // Open modal on click
    wrap.onclick = () => openProfileModal(imgName, cat);
  });
}

/* ════════════════ PROFILE MODAL ════════════════ */
let profileModalEl = null;

function buildProfileModal() {
  if (profileModalEl) return profileModalEl;

  profileModalEl = document.createElement('div');
  profileModalEl.id = 'profileModal';
  profileModalEl.className = 'hidden';

  profileModalEl.innerHTML = `
    <div class="modalContent">
      <div id="pmUploaderBar" class="modalUploaderBar"></div>
      <div class="modalImages">
        <div class="imgBox">
          <p>Preview</p>
          <img id="pmPreviewImg">
        </div>
        <div class="imgBox">
          <p>Wallpaper</p>
          <img id="pmFullImg">
          <button id="pmDownloadBtn">Download</button>
        </div>
      </div>
      <div id="pmModalCategories" class="modalCategories"></div>
      <div id="pmModalGrid" class="modalGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;padding:0 24px 24px;"></div>
    </div>
  `;

  document.body.appendChild(profileModalEl);

  // Close on backdrop click
  profileModalEl.addEventListener('click', e => {
    if (e.target === profileModalEl) closeProfileModal();
  });

  // ESC
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeProfileModal();
  });

  return profileModalEl;
}

function openProfileModal(imgName, category) {
  const pm = buildProfileModal();
  document.body.style.overflow = 'hidden';

  // Scroll to top
  pm.scrollTop = 0;

  const fullName = imgName.replace('preview', 'full');
  const fullPath = `/category/${category}/${fullName}`;

  document.getElementById('pmPreviewImg').src = `/category/${category}/${imgName}`;
  document.getElementById('pmFullImg').src    = fullPath;

  // Uploader bar
  const uploaderBar = document.getElementById('pmUploaderBar');
  const uploaderName = findImgUploader(imgName);
  const displayName  = uploaderName ? uploaderName.replace(/_/g, ' ') : 'Unknown';
  const pfpSrc       = uploaderName
    ? (sessionStorage.getItem('pfp_' + uploaderName) || generateAvatarSrc(displayName[0]))
    : generateAvatarSrc('?');
  const bio = uploaderName
    ? (localStorage.getItem('wallify_bio_' + uploaderName) || 'Wallify creator')
    : 'Wallify creator';

  uploaderBar.innerHTML = `
    <img class="modalUploaderPfp" src="${pfpSrc}" alt="pfp" onerror="this.src='${generateAvatarSrc(displayName[0])}'">
    <div class="modalUploaderInfo">
      <div class="modalUploaderName">${displayName}</div>
      <div class="modalUploaderSub">${bio}</div>
    </div>
    ${uploaderName ? `<a class="modalVisitBtn" href="/profile.html?view=${encodeURIComponent(uploaderName)}">Visit →</a>` : ''}
  `;

  // Download
  const dlBtn = document.getElementById('pmDownloadBtn');
  dlBtn.textContent = 'Download';
  dlBtn.className = '';
  dlBtn.onclick = () => {
    dlBtn.textContent = 'Downloading...';
    dlBtn.style.opacity = '0.6';
    const a = document.createElement('a');
    a.href = fullPath;
    a.download = fullName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => {
      dlBtn.textContent = 'Download';
      dlBtn.style.opacity = '';
    }, 1500);
  };

  // Style download btn
  dlBtn.style.cssText = `
    background: var(--accent); color: #0e0e0f; font-family: 'Syne',sans-serif;
    font-weight: 700; font-size: 13px; border: none; padding: 10px 20px;
    border-radius: 7px; cursor: pointer; width: 100%; margin-top: 4px;
  `;

  // Category pills
  loadPmCategories(category);
  loadPmGrid(category);

  pm.classList.remove('hidden');
}

function loadPmCategories(activeCat) {
  const bar = document.getElementById('pmModalCategories');
  bar.innerHTML = '';

  Object.keys(profileAllData).forEach(cat => {
    const btn = document.createElement('div');
    btn.innerHTML = `<span>${cat}</span>`;
    if (cat === activeCat) {
      btn.style.cssText = 'background:rgba(240,165,0,0.15);border-color:var(--accent);color:var(--accent);';
    }
    btn.style.cssText += `background:${cat===activeCat?'rgba(240,165,0,0.15)':''};border:1px solid ${cat===activeCat?'var(--accent)':'var(--border)'};color:${cat===activeCat?'var(--accent)':'var(--muted)'};font-size:12px;padding:5px 14px;border-radius:999px;cursor:pointer;`;
    btn.onclick = () => { loadPmCategories(cat); loadPmGrid(cat); };
    bar.appendChild(btn);
  });
}

function loadPmGrid(category) {
  const g = document.getElementById('pmModalGrid');
  g.innerHTML = '';
  const imgs = (profileAllData[category] || []).filter(i => i.includes('preview'));

  imgs.forEach(img => {
    const el = document.createElement('img');
    el.src     = `/category/${category}/${img}`;
    el.loading = 'lazy';
    el.style.cssText = `width:100%;border-radius:7px;object-fit:cover;aspect-ratio:16/9;cursor:pointer;transition:transform 0.2s;background:var(--surface2);`;
    el.onmouseenter = () => el.style.transform = 'scale(1.04)';
    el.onmouseleave = () => el.style.transform = '';

    el.onclick = () => {
      // scroll to top when picking suggestion
      profileModalEl.scrollTo({ top: 0, behavior: 'smooth' });
      openProfileModal(img, category);
    };

    g.appendChild(el);
  });
}

function closeProfileModal() {
  if (profileModalEl) profileModalEl.classList.add('hidden');
  document.body.style.overflow = 'auto';
}

/* find uploader from users.json via API (cached in profileUsersData) */
let profileUsersData = {};

async function preloadUsersData() {
  try {
    const res = await fetch('/api/users/all');
    profileUsersData = await res.json();
  } catch { profileUsersData = {}; }
}

preloadUsersData();

function findImgUploader(imgName) {
  for (const [username, record] of Object.entries(profileUsersData)) {
    if ((record.posted_images || []).includes(imgName)) return username;
  }
  // fallback: check the current page's username
  const usernameEl = document.getElementById('profileUsername');
  if (usernameEl) {
    const displayed = usernameEl.textContent.replace(/\s+/g, '_');
    return displayed || null;
  }
  return null;
}

function generateAvatarSrc(letter) {
  letter = (letter || '?').toUpperCase();
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><rect width='40' height='40' rx='20' fill='%23f0a500'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' font-family='Syne,sans-serif' font-size='18' fill='%230e0e0f'>${letter}</text></svg>`;
  return `data:image/svg+xml,${svg}`;
}

/* ════════════════ TAB SWITCH ════════════════ */
function switchTab(tab) {
  const uploadsGrid = document.getElementById('uploadsGrid');
  const savedGrid   = document.getElementById('savedGrid');
  const tabUploads  = document.getElementById('tabUploads');
  const tabSaved    = document.getElementById('tabSaved');

  if (tab === 'uploads') {
    uploadsGrid.classList.remove('hidden');
    savedGrid.classList.add('hidden');
    tabUploads.classList.add('active');
    tabSaved.classList.remove('active');
  } else {
    savedGrid.classList.remove('hidden');
    uploadsGrid.classList.add('hidden');
    tabSaved.classList.add('active');
    tabUploads.classList.remove('active');
  }
}

/* ════════════════ EDIT PROFILE ════════════════ */
function bindEditButtons(user, username) {
  const editBtn   = document.getElementById('editProfileBtn');
  const cancelBtn = document.getElementById('cancelEditBtn');
  const saveBtn   = document.getElementById('saveProfileBtn');
  const editForm  = document.getElementById('editProfileForm');
  const pfpInput  = document.getElementById('pfpFileInput');
  const pfpPreview = document.getElementById('pfpPickerPreviewImg');

  if (!editBtn) return;

  editBtn.onclick = () => {
    document.getElementById('editUsername').value = username.replace(/_/g,' ');
    document.getElementById('editBio').value = localStorage.getItem('wallify_bio_' + username) || '';
    if (pfpPreview) pfpPreview.src = user.picture || '';
    editForm.classList.remove('hidden');
    editBtn.style.display = 'none';
  };

  cancelBtn.onclick = () => {
    editForm.classList.add('hidden');
    editBtn.style.display = '';
  };

  // Device pfp selection
  if (pfpInput) {
    pfpInput.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target.result;
        if (pfpPreview) pfpPreview.src = dataUrl;
        // Store temporarily
        pfpInput._pendingDataUrl = dataUrl;
      };
      reader.readAsDataURL(file);
    };

    const pfpArea = document.getElementById('pfpPickerArea');
    if (pfpArea) pfpArea.onclick = () => pfpInput.click();
  }

  saveBtn.onclick = () => {
    const newName   = document.getElementById('editUsername').value.trim().replace(/\s+/g,'_').replace(/[^a-zA-Z0-9_]/g,'');
    const newBio    = document.getElementById('editBio').value.trim();
    const pendingPfp = pfpInput && pfpInput._pendingDataUrl;

    if (newBio) {
      localStorage.setItem('wallify_bio_' + (newName || username), newBio);
      document.getElementById('profileBio').textContent = newBio;
    }

    if (pendingPfp) {
      user.picture = pendingPfp;
      setAuthUser(user);
      document.getElementById('profilePagePfp').src = pendingPfp;
      const hpfp = document.getElementById('headerProfilePic');
      if (hpfp) hpfp.src = pendingPfp;
      sessionStorage.setItem('pfp_' + (newName || username), pendingPfp);
      pfpInput._pendingDataUrl = null;
    }

    if (newName) {
      document.getElementById('profileUsername').textContent = newName.replace(/_/g,' ');
      user.name = newName;
      setAuthUser(user);
    }

    editForm.classList.add('hidden');
    editBtn.style.display = '';
  };
}

/* ════════════════ LOGOUT ════════════════ */
function bindLogout() {
  const btn = document.getElementById('logoutBtn');
  if (!btn) return;
  btn.onclick = () => {
    if (confirm('Log out of Wallify?')) {
      logoutUser();
    }
  };
}
