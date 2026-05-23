/* ═══════════════════════════════════════════════
   WALLIFY — SCRIPT.JS
   Main grid + modal logic
═══════════════════════════════════════════════ */

const categoriesEl = document.getElementById("categories");
const grid         = document.getElementById("grid");
const search       = document.getElementById("search");

let data          = {};
let currentCategory = "";
let allImages     = [];
let filteredImages = [];

let visibleCount  = 0;
const batchSize   = 6;

let observer;
const modal       = document.getElementById("modal");
const previewImgEl = document.getElementById("previewImg");
const fullImgEl   = document.getElementById("fullImg");
const modalCategories = document.getElementById("modalCategories");
const modalGrid   = document.getElementById("modalGrid");
const downloadBtn = document.getElementById("downloadBtn");

/* ── metaData & users cache ── */
let metaData  = {};
let usersData = {};  // username -> {posted_images, saved_images}
let allUsersLoaded = false;

/* ── shuffle helper ── */
function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ── find uploader of an image ── */
function findUploader(imgName) {
  for (const [username, record] of Object.entries(usersData)) {
    if ((record.posted_images || []).includes(imgName)) {
      return username;
    }
  }
  return null;
}

/* ── get pfp src for a username ── */
function getUploaderPfpSrc(username) {
  // Try sessionStorage cache first
  const cached = sessionStorage.getItem('pfp_' + username);
  if (cached) return cached;
  // fallback to a generic avatar svg
  return generateAvatarSrc(username);
}

function generateAvatarSrc(name) {
  const initials = name ? name.charAt(0).toUpperCase() : '?';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><rect width='40' height='40' rx='20' fill='%23f0a500'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' font-family='Syne,sans-serif' font-size='18' fill='%230e0e0f'>${initials}</text></svg>`;
  return `data:image/svg+xml,${svg}`;
}

function cacheLoggedUserPfp() {
  const user = getAuthUser ? getAuthUser() : null;
  if (!user) return;
  const username = user.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
  if (user.picture) {
    sessionStorage.setItem('pfp_' + username, user.picture);
  }
}

/* ════════════════ LOAD DATA ════════════════ */

fetch("/data.json")
  .then(res => res.json())
  .then(res => { metaData = res; });

// Load all users to build uploader map
fetch("/api/users/all")
  .then(res => res.json())
  .then(res => { usersData = res; allUsersLoaded = true; })
  .catch(() => { allUsersLoaded = true; }); // graceful fallback

fetch("/api/data")
  .then(res => res.json())
  .then(res => {
    data = res;
    categoriesEl.innerHTML = "";

    Object.keys(data).forEach(cat => {
      let btn = document.createElement("div");
      btn.innerHTML = `<span>${cat}</span>`;
      btn.onclick = () => {
        document.querySelectorAll('#categories div').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        loadCategory(cat);
      };
      categoriesEl.appendChild(btn);
    });

    const keys = Object.keys(data);
    if (keys.length > 0) {
      const firstBtn = categoriesEl.querySelector('div');
      if (firstBtn) firstBtn.classList.add('active');
      loadCategory(keys[0]);
    }
  });

/* ════════════════ LOAD CATEGORY ════════════════ */
function loadCategory(cat) {
  currentCategory = cat;
  // filter only preview images then SHUFFLE for fresh order each visit
  allImages = shuffleArray(
    (data[cat] || []).filter(img => img.includes("preview"))
  );
  filteredImages = [...allImages];
  resetAndLoad();
}

/* ════════════════ RESET ════════════════ */
function resetAndLoad() {
  grid.innerHTML = "";
  visibleCount   = 0;
  if (observer) observer.disconnect();
  loadMoreImages();
}

/* ════════════════ LOAD MORE ════════════════ */
function loadMoreImages() {
  const next = filteredImages.slice(visibleCount, visibleCount + batchSize);

  next.forEach(img => {
    const wrap = document.createElement("div");
    wrap.className = "gridImgWrap";

    const el = document.createElement("img");
    el.src  = `/category/${currentCategory}/${img}`;
    el.loading = "lazy";
    el.onclick = () => openModal(img, currentCategory);

    // Hover card
    const hoverCard = buildHoverCard(img);
    wrap.appendChild(el);
    wrap.appendChild(hoverCard);
    grid.appendChild(wrap);
  });

  visibleCount += next.length;
  if (visibleCount >= filteredImages.length) return;
  observeLast();
}

/* ── Build hover card ── */
function buildHoverCard(imgName) {
  const card = document.createElement("div");
  card.className = "hoverCard";

  const uploader = findUploader(imgName);
  const displayName = uploader ? uploader.replace(/_/g, ' ') : 'Wallify';
  const pfpSrc  = uploader ? getUploaderPfpSrc(uploader) : generateAvatarSrc('W');

  const bio = uploader
    ? (localStorage.getItem('wallify_bio_' + uploader) || '')
    : '';

  card.innerHTML = `
    <div class="hoverCardInner">
      <img class="hoverCardPfp" src="${pfpSrc}" alt="pfp" onerror="this.src='${generateAvatarSrc(displayName[0])}'">
      <div class="hoverCardName">${displayName}</div>
    </div>
    ${bio ? `<div class="hoverCardBio">${bio}</div>` : ''}
  `;

  return card;
}

/* ════════════════ INFINITE SCROLL ════════════════ */
function observeLast() {
  const lastEl = grid.lastElementChild;
  if (!lastEl) return;

  observer = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) {
      observer.disconnect();
      loadMoreImages();
    }
  });

  observer.observe(lastEl);
}

/* ════════════════ MODAL ════════════════ */
function openModal(img, category) {
  document.body.style.overflow = "hidden";

  // scroll modal to top
  modal.scrollTop = 0;

  const fullImg  = img.replace("preview", "full");
  const fullPath = `/category/${category}/${fullImg}`;

  previewImgEl.src = `/category/${category}/${img}`;
  fullImgEl.src    = fullPath;

  // Uploader bar
  setModalUploaderBar(img);

  // Download
  downloadBtn.onclick = () => {
    startDownloadAnimation();
    const a = document.createElement("a");
    a.href = fullPath;
    a.download = fullImg;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(stopDownloadAnimation, 1500);
  };

  modal.classList.remove("hidden");
  loadModalCategories(category);
  loadModalGrid(category);
  
  // Load comments and ratings
  if (typeof loadCommentsAndRatings === 'function') {
    loadCommentsAndRatings(img);
  }
}

function setModalUploaderBar(imgName) {
  const bar = document.getElementById("modalUploaderBar");
  if (!bar) return;

  const uploader    = findUploader(imgName);
  const displayName = uploader ? uploader.replace(/_/g, ' ') : 'Unknown';
  const pfpSrc      = uploader ? getUploaderPfpSrc(uploader) : generateAvatarSrc('?');
  const bio         = uploader
    ? (localStorage.getItem('wallify_bio_' + uploader) || 'Wallify creator')
    : 'Wallify creator';

  // visit button: go to profile with ?view=<username>
  const visitHref = uploader ? `/profile.html?view=${encodeURIComponent(uploader)}` : '#';

  bar.innerHTML = `
    <img class="modalUploaderPfp" src="${pfpSrc}" alt="pfp" onerror="this.src='${generateAvatarSrc(displayName[0])}'">
    <div class="modalUploaderInfo">
      <div class="modalUploaderName">${displayName}</div>
      <div class="modalUploaderSub">${bio}</div>
    </div>
    ${uploader ? `<a class="modalVisitBtn" href="${visitHref}">Visit →</a>` : ''}
  `;
}

function loadModalCategories(activeCat) {
  modalCategories.innerHTML = "";

  Object.keys(data).forEach(cat => {
    let btn = document.createElement("div");
    btn.innerHTML = `<span>${cat}</span>`;

    if (cat === activeCat) {
      btn.style.background = "rgba(240,165,0,0.15)";
      btn.style.borderColor = "var(--accent)";
      btn.style.color = "var(--accent)";
    }

    btn.onclick = () => {
      loadModalGrid(cat);
      loadModalCategories(cat);
    };

    modalCategories.appendChild(btn);
  });
}

function loadModalGrid(category) {
  modalGrid.innerHTML = "";

  const imgs = (data[category] || []).filter(img => img.includes("preview"));

  imgs.forEach(img => {
    let el = document.createElement("img");
    el.src     = `/category/${category}/${img}`;
    el.loading = "lazy";

    el.onclick = () => {
      // scroll modal back to top when selecting from suggestion grid
      modal.scrollTo({ top: 0, behavior: 'smooth' });
      openModal(img, category);
    };

    modalGrid.appendChild(el);
  });
}

function closeModalFunc() {
  modal.classList.add("hidden");
  document.body.style.overflow = "auto";
}

// ESC key
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModalFunc();
});

// Click outside
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModalFunc();
});

/* ════════════════ SEARCH ════════════════ */
const searchBtn = document.getElementById("searchBtn");

function performSearch() {
  const val = search.value.toLowerCase().trim();

  if (!val) {
    filteredImages = [...allImages];
    resetAndLoad();
    return;
  }

  filteredImages = allImages.filter(img => {
    const meta = metaData[img];
    if (!meta) return false;
    const desc = meta.description.toLowerCase();
    return smartMatch(desc, val);
  });

  resetAndLoad();
}

function smartMatch(text, query) {
  const words = query.split(" ");
  return words.every(word => fuzzyMatch(text, word));
}

function fuzzyMatch(str, query) {
  let i = 0, j = 0;
  while (i < str.length && j < query.length) {
    if (str[i] === query[j]) j++;
    i++;
  }
  return j === query.length;
}

search.addEventListener("keydown", (e) => {
  if (e.key === "Enter") performSearch();
});

searchBtn.onclick = performSearch;

/* ════════════════ DOWNLOAD ANIMATION ════════════════ */
function startDownloadAnimation() {
  downloadBtn.classList.add("loading");
  downloadBtn.innerHTML = "Downloading...";
}

function stopDownloadAnimation() {
  downloadBtn.classList.remove("loading");
  downloadBtn.innerHTML = "Download";
}

/* ── Cache logged-in user pfp on load ── */
document.addEventListener('DOMContentLoaded', cacheLoggedUserPfp);
