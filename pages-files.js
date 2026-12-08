// Only keep previews for photos shown on the current screen.
const photoPreviews = new Map();

function releasePhotoPreview(id) {
  const preview = photoPreviews.get(id);
  if (preview?.url) URL.revokeObjectURL(preview.url);
  photoPreviews.delete(id);
}

function clearPhotoPreviews() {
  for (const id of photoPreviews.keys()) releasePhotoPreview(id);
}

function loadPhotoPreview(image) {
  const id = image.dataset.photoPreview;
  let preview = photoPreviews.get(id);
  if (!preview) {
    preview = {};
    photoPreviews.set(id, preview);
    preview.ready = PagesStore.documentBlob(id).then(blob => {
      if (photoPreviews.get(id) !== preview) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) return;
      preview.url = URL.createObjectURL(blob);
    });
  }
  preview.ready.then(() => {
    if (image.isConnected && preview.url) image.src = preview.url;
  }).catch(() => {
    if (photoPreviews.get(id) === preview) releasePhotoPreview(id);
  });
}

async function downloadGarageBackup(button) {
  button.disabled = true;
  try {
    const previous = button.dataset.backup === 'previous';
    const backup = previous ? await PagesStore.previousBackup() : await PagesStore.exportBackup();
    if (!backup) return;
    const blob = new Blob([JSON.stringify(backup)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = previous ? 'carception-before-restore.json' : 'carception-backup.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } finally {
    button.disabled = false;
  }
}

function bindBrowserFiles() {
  const images = Array.from(document.querySelectorAll('img[data-photo-preview]'));
  const visible = new Set(images.map(image => image.dataset.photoPreview));
  for (const id of photoPreviews.keys()) {
    if (!visible.has(id)) releasePhotoPreview(id);
  }
  images.forEach(loadPhotoPreview);
  document.querySelectorAll('button[data-backup]').forEach(button => {
    button.onclick = () => run(() => downloadGarageBackup(button));
  });
}
