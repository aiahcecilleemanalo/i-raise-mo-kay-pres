(function () {
  if (window.cpLoaded) return;
  window.cpLoaded = true;

  localStorage.removeItem('irisk_posts');

  function showToast(text, isError) {
    const existing = document.getElementById('iriskToast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'iriskToast';
    toast.textContent = text;
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      background: isError ? '#dc2626' : '#0025cc',
      color: '#ffffff',
      padding: '12px 20px',
      borderRadius: '10px',
      fontWeight: '600',
      fontSize: '0.95rem',
      boxShadow: '0 8px 20px rgba(0,0,0,0.18)',
      zIndex: '9999',
      transition: 'opacity 0.3s ease, transform 0.3s ease',
      opacity: '0',
      transform: 'translateY(10px)'
    });

    document.body.appendChild(toast);
    requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateY(0)';
    });

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  const input = document.querySelector('input[placeholder="Create post"], textarea[placeholder="Create post"]');
  if (!input) return;

  let composer = input.parentElement;
  const findPostBtn = el => [...el.querySelectorAll('button')].find(b => b.textContent.trim() === 'Post');
  while (composer.parentElement && !findPostBtn(composer)) composer = composer.parentElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'cp-dialog';
  dialog.innerHTML = `
    <form class="cp-form">
      <h2>Create post</h2>
      <label>Community
        <select name="community">
          <option>Facilities</option>
          <option>Enrollment</option>
          <option>Scholarship</option>
          <option>Academics</option>
        </select>
      </label>
      <label>Title
        <input name="title" maxlength="150" required placeholder="What is your concern?">
      </label>
      <label>Details
        <textarea name="body" rows="5" required placeholder="Tell us what happened"></textarea>
      </label>
      <label>Image (optional)
        <input name="image" type="file" accept="image/*">
      </label>
      <div class="cp-preview" hidden>
        <img alt="Image preview">
        <button type="button" class="cp-remove">Remove image</button>
      </div>
      <div class="cp-actions">
        <button type="button" class="cp-cancel">Cancel</button>
        <button type="submit" class="cp-submit">Post</button>
      </div>
    </form>`;
  document.body.appendChild(dialog);

  const form = dialog.querySelector('form');
  const fileInput = form.elements.image;
  const preview = dialog.querySelector('.cp-preview');
  const previewImg = preview.querySelector('img');
  let imageData = '';
  let pick = 0;

  function clearImage() {
    pick++;
    imageData = '';
    fileInput.value = '';
    previewImg.removeAttribute('src');
    preview.hidden = true;
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return clearImage();
    const current = ++pick;
    imageData = '';
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (current !== pick) return;
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      imageData = canvas.toDataURL('image/jpeg', 0.8);
      previewImg.src = imageData;
      preview.hidden = false;
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast('Could not read the image. Try a JPG or PNG.', true);
      clearImage();
    };
    img.src = url;
  });

  dialog.querySelector('.cp-remove').addEventListener('click', clearImage);
  dialog.querySelector('.cp-cancel').addEventListener('click', () => dialog.close());

  function openForm() {
    if (typeof needLogin === 'function' && needLogin()) return;
    if (dialog.open) return;

    const currentC = new URLSearchParams(window.location.search).get('c');
    if (currentC) form.elements.community.value = currentC;

    if (input.value.trim()) form.elements.title.value = input.value.trim();
    input.blur();
    dialog.showModal();
  }

  document.addEventListener('click', e => {
    if (e.target === input || e.target.closest('button') === findPostBtn(composer)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openForm();
    }
  }, true);

  form.addEventListener('submit', async e => {
    e.preventDefault();

    const userId = localStorage.getItem('irisk_user_id');
    if (!userId) {
      dialog.close();
      if (typeof needLogin === 'function') needLogin();
      else window.location.href = 'login.html';
      return;
    }

    const payload = {
      community_name: form.elements.community.value,
      created_by: Number(userId),
      title: form.elements.title.value.trim(),
      content: form.elements.body.value.trim(),
      image: imageData
    };

    if (!payload.title || !payload.content) return showToast('Add a title and details.', true);

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok) {
        return showToast(data.error || 'Failed to save post.', true);
      }

      form.reset();
      clearImage();
      input.value = '';
      dialog.close();

      if (typeof loadPosts === 'function') {
        await loadPosts();
      }
      showToast('Concern posted successfully!');
    } catch (err) {
      showToast('Cannot connect to server.', true);
    }
  });
})();
