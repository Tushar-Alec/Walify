/* ═══════════════════════════════════════════════
   WALLIFY — COMMENTS.JS
   Comments and ratings functionality
═══════════════════════════════════════════════ */

let currentImageName = null;

document.addEventListener('DOMContentLoaded', () => {
  // Rating stars click handler
  const stars = document.querySelectorAll('.star');
  stars.forEach(star => {
    star.addEventListener('click', handleRatingClick);
  });

  // Comment submit handler
  const submitCommentBtn = document.getElementById('submitCommentBtn');
  if (submitCommentBtn) {
    submitCommentBtn.addEventListener('click', handleCommentSubmit);
  }
});

/* ─── Rating Handler ─── */
async function handleRatingClick(e) {
  const user = getAuthUser ? getAuthUser() : null;
  if (!user) {
    openLoginModal();
    return;
  }

  const rating = parseInt(e.target.dataset.rating);
  if (!currentImageName) return;

  const username = user.username || user.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');

  try {
    const res = await fetch('/api/ratings/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username,
        image_name: currentImageName,
        rating: rating
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      alert('Failed to rate: ' + (data.error || 'Unknown error'));
      return;
    }

    // Update UI
    updateRatingUI(data.average, data.count, rating);
  } catch (err) {
    console.error('Rating error:', err);
    alert('Error: ' + err.message);
  }
}

/* ─── Comment Handler ─── */
async function handleCommentSubmit() {
  const user = getAuthUser ? getAuthUser() : null;
  if (!user) {
    openLoginModal();
    return;
  }

  const commentInput = document.getElementById('commentInput');
  const text = commentInput.value.trim();

  if (!text || !currentImageName) return;

  const username = user.username || user.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');

  try {
    const res = await fetch('/api/comments/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username,
        image_name: currentImageName,
        text: text
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      alert('Failed to post comment: ' + (data.error || 'Unknown error'));
      return;
    }

    // Clear input and reload comments
    commentInput.value = '';
    loadComments(currentImageName);
  } catch (err) {
    console.error('Comment error:', err);
    alert('Error: ' + err.message);
  }
}

/* ─── Load Comments ─── */
async function loadComments(imageName) {
  try {
    const res = await fetch(`/api/comments/${encodeURIComponent(imageName)}`);
    const data = await res.json();

    const commentsList = document.getElementById('commentsList');
    if (!commentsList) return;

    if (!data.comments || data.comments.length === 0) {
      commentsList.innerHTML = '<p class="noComments">No comments yet.</p>';
      return;
    }

    commentsList.innerHTML = data.comments.map(comment => `
      <div class="comment" data-id="${comment.id}">
        <div class="commentHeader">
          <span class="commentUsername">${comment.username.replace(/_/g, ' ')}</span>
          <span class="commentTimestamp">${formatTimestamp(comment.timestamp)}</span>
        </div>
        <div class="commentText">${comment.text}</div>
        <button class="deleteCommentBtn" onclick="deleteComment(${comment.id}, '${comment.username}')">Delete</button>
      </div>
    `).join('');
  } catch (err) {
    console.error('Failed to load comments:', err);
  }
}

/* ─── Delete Comment ─── */
async function deleteComment(commentId, commentUsername) {
  const user = getAuthUser ? getAuthUser() : null;
  if (!user) return;

  const currentUsername = user.username || user.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');

  if (currentUsername !== commentUsername) {
    alert('You can only delete your own comments');
    return;
  }

  if (!currentImageName) return;

  try {
    const res = await fetch('/api/comments/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_name: currentImageName,
        comment_id: commentId,
        username: currentUsername
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      alert('Failed to delete comment: ' + (data.error || 'Unknown error'));
      return;
    }

    loadComments(currentImageName);
  } catch (err) {
    console.error('Delete comment error:', err);
    alert('Error: ' + err.message);
  }
}

/* ─── Load Ratings ─── */
async function loadRatings(imageName) {
  try {
    const res = await fetch(`/api/ratings/${encodeURIComponent(imageName)}`);
    const data = await res.json();

    updateRatingUI(data.average, data.count);

    // Load user's rating if logged in
    const user = getAuthUser ? getAuthUser() : null;
    if (user) {
      const username = user.username || user.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
      const userRes = await fetch(`/api/ratings/${encodeURIComponent(imageName)}/${encodeURIComponent(username)}`);
      const userData = await userRes.json();
      if (userData.rating) {
        highlightStars(userData.rating);
      }
    }
  } catch (err) {
    console.error('Failed to load ratings:', err);
  }
}

/* ─── Update Rating UI ─── */
function updateRatingUI(average, count, userRating = null) {
  const averageEl = document.getElementById('ratingAverage');
  const countEl = document.getElementById('ratingCount');

  if (averageEl) averageEl.textContent = average || '—';
  if (countEl) countEl.textContent = count || 0;

  if (userRating) {
    highlightStars(userRating);
  }
}

/* ─── Highlight Stars ─── */
function highlightStars(rating) {
  const stars = document.querySelectorAll('.star');
  stars.forEach((star, index) => {
    if (index < rating) {
      star.classList.add('filled');
    } else {
      star.classList.remove('filled');
    }
  });
}

/* ─── Format Timestamp ─── */
function formatTimestamp(timestamp) {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const diff = (now - date) / 1000; // seconds

  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString();
}

/* ─── Expose for script.js ─── */
window.loadCommentsAndRatings = function(imageName) {
  currentImageName = imageName;
  loadComments(imageName);
  loadRatings(imageName);
};
