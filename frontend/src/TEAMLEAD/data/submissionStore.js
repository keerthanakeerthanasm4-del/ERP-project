const DATABASE = "nexus-submission-preview";
const STORE = "submissions";
const SIGNAL = "nexus-submission-preview-updated";

function openStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function savePreviewSubmission(submission) {
  const db = await openStore();
  const record = { ...submission, files: (submission.files ?? []).map(({ blob, url, ...file }) =>
    blob ? { ...file, blob } : { ...file, url }) };
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(record);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    try { localStorage.setItem(SIGNAL, `${submission.id}:${Date.now()}`); } catch { /* Storage is unavailable. */ }
  } finally { db.close(); }
}

export async function readPreviewSubmissions() {
  const db = await openStore();
  try {
    const records = await new Promise((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return records.map((record) => ({ ...record, files: (record.files ?? []).map((file) =>
      file.blob ? { ...file, url: URL.createObjectURL(file.blob) } : file) }));
  } finally { db.close(); }
}

export function subscribePreviewSubmissions(callback) {
  const listener = (event) => { if (event.key === SIGNAL) callback(); };
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}
