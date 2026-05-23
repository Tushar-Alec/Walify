/* ===================== UPLOAD.JS ===================== */
/* Upload modal — does NOT touch existing code */

function openUploadModal() {
  const user = getAuthUser();
  if (!user) { openLoginModal(); return; }
  loadUploadCategories();
  document.getElementById("uploadModal").classList.remove("hidden");
}

function closeUploadModal() {
  document.getElementById("uploadModal").classList.add("hidden");
}

/* load existing categories into <select> — exact same pattern as spec */
function loadUploadCategories() {
  const select = document.getElementById("categorySelect");
  fetch("/api/data")
    .then(res => res.json())
    .then(data => {
      select.innerHTML = "";
      Object.keys(data).forEach(cat => {
        let opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        select.appendChild(opt);
      });
    });
}

document.addEventListener("DOMContentLoaded", () => {

  /* upload header button */
  document.getElementById("uploadHeaderBtn").onclick = openUploadModal;

  /* close upload modal */
  document.getElementById("uploadModalClose").onclick = closeUploadModal;

  /* click outside to close */
  document.getElementById("uploadModal").addEventListener("click", (e) => {
    if (e.target === document.getElementById("uploadModal")) closeUploadModal();
  });

  /* form submit */
  const form       = document.getElementById("uploadForm");
  const select     = document.getElementById("categorySelect");
  const newCatInput = document.getElementById("newCategory");
  const descInput  = document.getElementById("description");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const formData = new FormData(form);
    let category = newCatInput.value.trim() || select.value;
    formData.set("category", category);
    formData.set("description", descInput.value.trim());

    try {
      /* use exact existing /upload endpoint — untouched */
      const res = await fetch("/upload", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Upload failed");

      /* after successful upload, record in users.json */
      const user = getAuthUser();
      if (user) {
        const username = user.name.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_]/g, "");
        await fetch("/api/users/record-upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, category: category.toLowerCase() })
        });
      }

      alert("Uploaded 🔥");
      form.reset();
      closeUploadModal();

    } catch (err) {
      console.error(err);
      alert("Upload failed ❌");
    }
  });
});
