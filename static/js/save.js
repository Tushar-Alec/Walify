/* ═══════════════════════════════════════════════
   WALLIFY — SAVE.JS
   Toggle-save logic for wallpapers
═══════════════════════════════════════════════ */

async function toggleSave(imgName) {
  const user = getAuthUser();
  if (!user) {
    openLoginModal();
    return;
  }

  const username = user.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');

  try {
    const res = await fetch('/api/users/toggle-save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, imgName }),
    });
    const data = await res.json();
    return data.saved;
  } catch (err) {
    console.error('Toggle save failed', err);
    return null;
  }
}

async function isImageSaved(imgName) {
  const user = getAuthUser();
  if (!user) return false;

  const username = user.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');

  try {
    const res = await fetch('/api/users/' + encodeURIComponent(username));
    const data = await res.json();
    return (data.saved_images || []).includes(imgName);
  } catch {
    return false;
  }
}
