(() => {
  const MAX_DIM = 1200;
  const QUALITY = 0.82;

  function compressToWebP(file) {
    return new Promise((resolve) => {
      if (!file.type.startsWith('image/')) {
        resolve(file);
        return;
      }

      const img = new Image();
      const url = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          if (width >= height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
            resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
          },
          'image/webp',
          QUALITY
        );
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };

      img.src = url;
    });
  }

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    const fileInput = form.querySelector('input[type="file"][name="images"]');
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) return;
    if (form.dataset.compressed === '1') return;

    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Optimizing photos...';
    }

    try {
      const dt = new DataTransfer();
      const compressed = await Promise.all(Array.from(fileInput.files).map(compressToWebP));
      for (const f of compressed) {
        dt.items.add(f);
      }
      fileInput.files = dt.files;
    } catch {
      // Fallback: submit original files if DataTransfer is unsupported
    }

    form.dataset.compressed = '1';
    if (submitBtn) submitBtn.textContent = 'Uploading...';
    form.submit();
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });
})();

