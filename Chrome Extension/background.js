chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'save-data-url') {
    postImageToServer(msg.url, msg.filename);
    return;
  }

  if (msg.type === 'save-blob-url') {
    chrome.scripting.executeScript({
      target: { tabId: sender.tab.id },
      func: blobToBase64AndSend,
      args: [msg.url, msg.filename]
    });
  }
});

function blobToBase64AndSend(blobUrl, filename) {
  fetch(blobUrl)
    .then(r => r.blob())
    .then(blob => {
      const reader = new FileReader();
      reader.onload = function() {
        window.postMessage({
          type: 'FROM_POC_BLOB',
          dataurl: reader.result,
          filename
        }, '*');
      };
      reader.readAsDataURL(blob);
    }).catch((e) => {
      window.postMessage({
        type: 'FROM_POC_BLOB',
        error: 'Failed to convert blob: ' + String(e),
        filename
      }, '*');
    });
}

function postImageToServer(dataUrl, filename) {
  fetch("http://localhost:5000/image", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ base64: dataUrl, filename })
  })
    .then(res => res.json())
    .then(res => console.log("Server response:", res))
    .catch(err => console.error("Upload failed:", err));
}
