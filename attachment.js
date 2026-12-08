async function showAttachment() {
  document.documentElement.lang = language;
  const id = decodeURIComponent(location.hash.slice(1));
  const [meta, blob] = await Promise.all([PagesStore.documentMeta(id), PagesStore.documentBlob(id)]);
  if (!meta || !blob) throw Error();
  const url = URL.createObjectURL(blob);
  document.title = meta.name + ' · Carception';
  document.querySelector('#file-name').textContent = meta.name;
  const download = document.querySelector('#download');
  download.href = url;
  download.download = meta.name;
  download.textContent = t('Download original');
  download.hidden = false;
  const view = document.querySelector('#file-view');
  if (['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) {
    const image = new Image();
    image.alt = meta.name;
    image.src = url;
    view.append(image);
  } else if (blob.type === 'application/pdf') {
    const frame = document.createElement('iframe');
    frame.title = meta.name;
    frame.src = url;
    view.append(frame);
  } else {
    view.textContent = t('Download the file to open it.');
  }
}
showAttachment().catch(() => {
  document.querySelector('#file-view').textContent = t('Could not open this document.');
});
