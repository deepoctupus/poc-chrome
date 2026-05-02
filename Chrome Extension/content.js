const processed = new WeakSet();
const ignoredBase64 = new Set();

function initBlacklist() {
  document.querySelectorAll('img').forEach(img => {
    if (img.src && img.src.startsWith('data:image/')) {
      ignoredBase64.add(img.src);
    }
  });
  document.querySelectorAll('*').forEach(el => {
    const style = window.getComputedStyle(el);
    const bg = style.backgroundImage;
    if (!bg || bg === 'none') return;
    const match = bg.match(/url\(["']?(data:image\/[^"')]+)["']?\)/i);
    if (match) {
      ignoredBase64.add(match[1]);
    }
  });
}

function uniqueName(prefix, ext = '') {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2, 8)}${ext ? '.' + ext : ''}`;
}

function scanImages() {
  document.querySelectorAll('img').forEach(img => {
    if (processed.has(img)) return;
    const src = img.src;
    if (src.startsWith('data:image/')) {
      if (!ignoredBase64.has(src)) {
        const ext = src.split('/')[1].split(';')[0];
        chrome.runtime.sendMessage({
          type: 'save-data-url',
          url: src,
          filename: uniqueName('dataimg', ext)
        });
      }
      processed.add(img);
    } else if (src.startsWith('blob:')) {
      chrome.runtime.sendMessage({
        type: 'save-blob-url',
        url: src,
        filename: uniqueName('blobimg', 'png')
      });
      processed.add(img);
    }
  });
}

function scanBackgrounds() {
  document.querySelectorAll('*').forEach(el => {
    if (processed.has(el)) return;
    const style = window.getComputedStyle(el);
    const bg = style.backgroundImage;
    if (!bg || bg === 'none') return;

    const base64Match = bg.match(/url\(["']?(data:image\/[^"')]+)["']?\)/i);
    if (base64Match) {
      const url = base64Match[1];
      if (!ignoredBase64.has(url)) {
        const ext = url.split('/')[1].split(';')[0];
        chrome.runtime.sendMessage({
          type: 'save-data-url',
          url,
          filename: uniqueName('databg', ext)
        });
      }
      processed.add(el);
      return;
    }

    const blobMatch = bg.match(/url\(["']?(blob:[^"')]+)["']?\)/i);
    if (blobMatch) {
      const url = blobMatch[1];
      chrome.runtime.sendMessage({
        type: 'save-blob-url',
        url,
        filename: uniqueName('blobbg', 'png')
      });
      processed.add(el);
      return;
    }
  });
}

const observer = new MutationObserver(() => {
  scanImages();
  scanBackgrounds();
});

initBlacklist();

observer.observe(document.documentElement, {
  subtree: true,
  childList: true,
  attributes: true,
  attributeFilter: ['src', 'style', 'class']
});

scanImages();
scanBackgrounds();

window.addEventListener('message', event => {
  if (event.source !== window) return;
  if (event.data?.type === 'FROM_POC_BLOB') {
    chrome.runtime.sendMessage({
      type: 'save-data-url',
      url: event.data.dataurl,
      filename: event.data.filename
    });
  }
});
