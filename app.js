/* Generator de albume cu fotografii (local, fără server)
   - Albume + fotografii (LocalStorage)
   - Upload imagini
   - Editare nume/descriere
   - Setare copertă
   - Reordonare drag&drop
   - Export JSON și export HTML static
*/

const LS_KEY = "photo_album_generator_v1";

const els = {
  albumList: document.getElementById("albumList"),
  albumTitle: document.getElementById("albumTitle"),
  albumDesc: document.getElementById("albumDesc"),
  btnSaveAlbum: document.getElementById("btnSaveAlbum"),
  btnDeleteAlbum: document.getElementById("btnDeleteAlbum"),
  btnNewAlbum: document.getElementById("btnNewAlbum"),
  albumSearch: document.getElementById("albumSearch"),

  activeAlbumName: document.getElementById("activeAlbumName"),
  activeAlbumMeta: document.getElementById("activeAlbumMeta"),

  fileInput: document.getElementById("fileInput"),
  btnClearPhotos: document.getElementById("btnClearPhotos"),
  photoGrid: document.getElementById("photoGrid"),

  detailsEmpty: document.getElementById("detailsEmpty"),
  detailsCard: document.getElementById("detailsCard"),
  detailImg: document.getElementById("detailImg"),
  photoName: document.getElementById("photoName"),
  photoDesc: document.getElementById("photoDesc"),
  btnSetCover: document.getElementById("btnSetCover"),
  btnDeletePhoto: document.getElementById("btnDeletePhoto"),
  photoInfo: document.getElementById("photoInfo"),

  btnExportJson: document.getElementById("btnExportJson"),
  btnExportHtml: document.getElementById("btnExportHtml"),

  toast: document.getElementById("toast"),
};

let state = loadState();
let activeAlbumId = state.activeAlbumId ?? null;
let activePhotoId = null;

/* ----------------- Helpers ----------------- */
function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

function nowISO() {
  return new Date().toISOString();
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => els.toast.classList.remove("show"), 2200);
}

function saveState() {
  state.activeAlbumId = activeAlbumId;
  localStorage.setItem(LS_KEY, JSON.stringify(state));
}

function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) {
      return {
        activeAlbumId: null,
        albums: [
          {
            id: uid("alb"),
            title: "Album demo",
            desc: "Poți șterge albumul demo sau îl poți edita.",
            createdAt: nowISO(),
            coverPhotoId: null,
            photos: []
          }
        ]
      };
    }
    return JSON.parse(raw);
  } catch {
    return { activeAlbumId: null, albums: [] };
  }
}

function getActiveAlbum() {
  return state.albums.find(a => a.id === activeAlbumId) ?? null;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function downloadText(filename, content, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ------------- Rendering ------------------- */
function renderAlbums() {
  const q = (els.albumSearch.value || "").trim().toLowerCase();

  els.albumList.innerHTML = "";
  const filtered = state.albums.filter(a => {
    if (!q) return true;
    return (a.title || "").toLowerCase().includes(q) || (a.desc || "").toLowerCase().includes(q);
  });

  if (filtered.length === 0) {
    const div = document.createElement("div");
    div.className = "muted small";
    div.style.padding = "10px 12px";
    div.textContent = "Niciun album găsit.";
    els.albumList.appendChild(div);
    return;
  }

  filtered.forEach(album => {
    const item = document.createElement("div");
    item.className = "album-item" + (album.id === activeAlbumId ? " active" : "");
    item.tabIndex = 0;

    const left = document.createElement("div");
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = album.title || "Fără titlu";
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = (album.photos?.length ?? 0) + " fotografii";
    left.appendChild(name);
    left.appendChild(meta);

    const badge = document.createElement("div");
    badge.className = "badge";
    badge.textContent = "Selectează";

    item.appendChild(left);
    item.appendChild(badge);

    item.addEventListener("click", () => {
      activeAlbumId = album.id;
      activePhotoId = null;
      syncAlbumForm();
      renderAll();
      saveState();
    });

    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") item.click();
    });

    els.albumList.appendChild(item);
  });
}

function syncAlbumForm() {
  const album = getActiveAlbum();
  if (!album) {
    els.albumTitle.value = "";
    els.albumDesc.value = "";
    return;
  }
  els.albumTitle.value = album.title ?? "";
  els.albumDesc.value = album.desc ?? "";
}

function renderActiveHeader() {
  const album = getActiveAlbum();
  if (!album) {
    els.activeAlbumName.textContent = "Niciun album selectat";
    els.activeAlbumMeta.textContent = "Creează un album și adaugă fotografii.";
    return;
  }
  els.activeAlbumName.textContent = album.title || "Fără titlu";
  const count = album.photos?.length ?? 0;
  els.activeAlbumMeta.textContent = `${count} fotografii • creat la ${new Date(album.createdAt).toLocaleString()}`;
}

function renderPhotos() {
  const album = getActiveAlbum();
  els.photoGrid.innerHTML = "";

  if (!album) {
    const div = document.createElement("div");
    div.className = "muted";
    div.textContent = "Selectează un album ca să vezi fotografiile.";
    els.photoGrid.appendChild(div);
    return;
  }

  if ((album.photos?.length ?? 0) === 0) {
    const div = document.createElement("div");
    div.className = "muted";
    div.textContent = "Albumul e gol. Apasă „Adaugă fotografii”.";
    els.photoGrid.appendChild(div);
    return;
  }

  album.photos.forEach((p, idx) => {
    const card = document.createElement("div");
    card.className = "card" + (p.id === activePhotoId ? " selected" : "");
    card.draggable = true;
    card.dataset.photoId = p.id;

    if (album.coverPhotoId === p.id) {
      const flag = document.createElement("div");
      flag.className = "cover-flag";
      flag.textContent = "Copertă";
      card.appendChild(flag);
    }

    const img = document.createElement("img");
    img.className = "thumb";
    img.src = p.dataUrl;
    img.alt = p.name || "Fotografie";
    card.appendChild(img);

    const body = document.createElement("div");
    body.className = "card-body";
    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = p.name || `Fotografie ${idx + 1}`;
    const sub = document.createElement("div");
    sub.className = "card-sub";
    sub.textContent = p.desc || "Fără descriere";
    body.appendChild(title);
    body.appendChild(sub);
    card.appendChild(body);

    card.addEventListener("click", () => {
      activePhotoId = p.id;
      renderPhotos();
      renderDetails();
      saveState();
    });

    // Drag & Drop
    card.addEventListener("dragstart", (e) => {
      card.classList.add("dragging");
      e.dataTransfer.setData("text/plain", p.id);
      e.dataTransfer.effectAllowed = "move";
    });
    card.addEventListener("dragend", () => card.classList.remove("dragging"));

    card.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    });

    card.addEventListener("drop", (e) => {
      e.preventDefault();
      const fromId = e.dataTransfer.getData("text/plain");
      const toId = p.id;
      if (!fromId || fromId === toId) return;
      reorderPhotos(fromId, toId);
    });

    els.photoGrid.appendChild(card);
  });
}

function renderDetails() {
  const album = getActiveAlbum();
  const photo = album?.photos?.find(x => x.id === activePhotoId) ?? null;

  if (!album || !photo) {
    els.detailsEmpty.classList.remove("hidden");
    els.detailsCard.classList.add("hidden");
    return;
  }

  els.detailsEmpty.classList.add("hidden");
  els.detailsCard.classList.remove("hidden");

  els.detailImg.src = photo.dataUrl;
  els.photoName.value = photo.name ?? "";
  els.photoDesc.value = photo.desc ?? "";

  const sizeKB = Math.round((photo.sizeBytes ?? 0) / 1024);
  els.photoInfo.textContent = `Fișier: ${photo.originalName} • ${sizeKB} KB • adăugat: ${new Date(photo.createdAt).toLocaleString()}`;
}

function renderAll() {
  renderAlbums();
  renderActiveHeader();
  renderPhotos();
  renderDetails();
}

/* ------------- Actions ------------------- */
function createNewAlbum() {
  const id = uid("alb");
  const album = {
    id,
    title: "Album nou",
    desc: "",
    createdAt: nowISO(),
    coverPhotoId: null,
    photos: []
  };
  state.albums.unshift(album);
  activeAlbumId = id;
  activePhotoId = null;
  syncAlbumForm();
  renderAll();
  saveState();
  showToast("Album nou creat.");
}

function saveAlbumEdits() {
  const album = getActiveAlbum();
  if (!album) return;

  const title = els.albumTitle.value.trim();
  const desc = els.albumDesc.value.trim();

  album.title = title || "Fără titlu";
  album.desc = desc;
  renderAll();
  saveState();
  showToast("Album salvat.");
}

function deleteActiveAlbum() {
  const album = getActiveAlbum();
  if (!album) return;

  const ok = confirm(`Ștergi albumul "${album.title}"?`);
  if (!ok) return;

  state.albums = state.albums.filter(a => a.id !== album.id);
  activeAlbumId = state.albums[0]?.id ?? null;
  activePhotoId = null;
  syncAlbumForm();
  renderAll();
  saveState();
  showToast("Album șters.");
}

function clearPhotos() {
  const album = getActiveAlbum();
  if (!album) return;
  if ((album.photos?.length ?? 0) === 0) return;

  const ok = confirm("Ștergi toate fotografiile din album?");
  if (!ok) return;

  album.photos = [];
  album.coverPhotoId = null;
  activePhotoId = null;
  renderAll();
  saveState();
  showToast("Fotografiile au fost șterse.");
}

function deleteSelectedPhoto() {
  const album = getActiveAlbum();
  if (!album) return;
  const idx = album.photos.findIndex(p => p.id === activePhotoId);
  if (idx < 0) return;

  const p = album.photos[idx];
  const ok = confirm(`Ștergi fotografia "${p.name || p.originalName}"?`);
  if (!ok) return;

  album.photos.splice(idx, 1);
  if (album.coverPhotoId === p.id) album.coverPhotoId = album.photos[0]?.id ?? null;

  activePhotoId = album.photos[idx]?.id ?? album.photos[idx - 1]?.id ?? null;
  renderAll();
  saveState();
  showToast("Fotografie ștearsă.");
}

function setCover() {
  const album = getActiveAlbum();
  if (!album) return;
  if (!activePhotoId) return;

  album.coverPhotoId = activePhotoId;
  renderPhotos();
  saveState();
  showToast("Coperta a fost setată.");
}

function updateSelectedPhotoFields() {
  const album = getActiveAlbum();
  if (!album) return;
  const photo = album.photos.find(p => p.id === activePhotoId);
  if (!photo) return;

  photo.name = els.photoName.value.trim();
  photo.desc = els.photoDesc.value.trim();
  renderPhotos();
  saveState();
}

function reorderPhotos(fromId, toId) {
  const album = getActiveAlbum();
  if (!album) return;

  const photos = album.photos;
  const fromIndex = photos.findIndex(p => p.id === fromId);
  const toIndex = photos.findIndex(p => p.id === toId);
  if (fromIndex < 0 || toIndex < 0) return;

  const [moved] = photos.splice(fromIndex, 1);
  photos.splice(toIndex, 0, moved);

  renderPhotos();
  saveState();
  showToast("Ordinea a fost schimbată.");
}

async function addFiles(fileList) {
  const album = getActiveAlbum();
  if (!album) {
    showToast("Selectează sau creează un album mai întâi.");
    els.fileInput.value = "";
    return;
  }

  const files = Array.from(fileList || []);
  if (files.length === 0) return;

  const imageFiles = files.filter(f => f.type.startsWith("image/"));
  if (imageFiles.length === 0) {
    showToast("Selectează doar fișiere imagine (JPG/PNG/WebP).");
    return;
  }

  // Limită simplă (ca să nu explodeze LocalStorage)
  const MAX_FILES_AT_ONCE = 20;
  const picked = imageFiles.slice(0, MAX_FILES_AT_ONCE);

  for (const f of picked) {
    const dataUrl = await readFileAsDataUrl(f);
    album.photos.push({
      id: uid("ph"),
      originalName: f.name,
      name: f.name.replace(/\.[^.]+$/, ""),
      desc: "",
      dataUrl,
      sizeBytes: f.size,
      createdAt: nowISO()
    });
  }

  if (!album.coverPhotoId && album.photos.length > 0) {
    album.coverPhotoId = album.photos[0].id;
  }

  renderAll();
  saveState();
  showToast(`${picked.length} fotografii adăugate.`);
  els.fileInput.value = "";
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Nu pot citi fișierul."));
    r.readAsDataURL(file);
  });
}

/* ------------- Export ------------------- */
function exportJSON() {
  const album = getActiveAlbum();
  if (!album) return showToast("Selectează un album pentru export.");

  const payload = {
    exportedAt: nowISO(),
    album: {
      ...album,
      // dataUrl poate fi mare — dar la cerință e ok
    }
  };

  downloadText(
    `${safeFilename(album.title || "album")}.json`,
    JSON.stringify(payload, null, 2),
    "application/json;charset=utf-8"
  );
  showToast("Export JSON făcut.");
}

function exportHTML() {
  const album = getActiveAlbum();
  if (!album) return showToast("Selectează un album pentru export.");
  const title = album.title || "Album";

  const cover = album.photos.find(p => p.id === album.coverPhotoId) || album.photos[0] || null;

  const cards = album.photos.map(p => `
    <figure class="card">
      <img src="${p.dataUrl}" alt="${escapeHtml(p.name || "Fotografie")}" />
      <figcaption>
        <div class="name">${escapeHtml(p.name || p.originalName)}</div>
        <div class="desc">${escapeHtml(p.desc || "")}</div>
      </figcaption>
    </figure>
  `).join("");

  const html = `<!doctype html>
<html lang="ro">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;background:#0b0f17;color:#e5e7eb}
    .wrap{max-width:1100px;margin:0 auto;padding:22px}
    .hero{border:1px solid rgba(255,255,255,.12);border-radius:18px;overflow:hidden;background:rgba(255,255,255,.04)}
    .hero img{width:100%;display:block;aspect-ratio: 16/7;object-fit:cover}
    .hero .meta{padding:14px 16px}
    h1{margin:0 0 6px 0}
    .muted{color:#a1a1aa}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:14px}
    .card{border:1px solid rgba(255,255,255,.12);border-radius:16px;overflow:hidden;background:rgba(255,255,255,.03);margin:0}
    .card img{width:100%;display:block;aspect-ratio:4/3;object-fit:cover}
    .card figcaption{padding:10px 12px}
    .name{font-weight:800}
    .desc{margin-top:6px;color:#a1a1aa;font-size:13px;min-height:32px}
    footer{margin-top:18px;color:#a1a1aa;font-size:12px}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      ${cover ? `<img src="${cover.dataUrl}" alt="Copertă">` : ``}
      <div class="meta">
        <h1>${escapeHtml(title)}</h1>
        <div class="muted">${escapeHtml(album.desc || "")}</div>
        <div class="muted" style="margin-top:8px;">${album.photos.length} fotografii • export: ${new Date().toLocaleString()}</div>
      </div>
    </div>

    <div class="grid">
      ${cards}
    </div>

    <footer>Export generat din aplicația „Generator de albume”.</footer>
  </div>
</body>
</html>`;

  downloadText(`${safeFilename(title)}.html`, html, "text/html;charset=utf-8");
  showToast("Export HTML făcut.");
}

function safeFilename(name) {
  return String(name || "album")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^\w\-]+/g, "")
    .slice(0, 40) || "album";
}

/* ------------- Events ------------------- */
els.btnNewAlbum.addEventListener("click", createNewAlbum);
els.btnSaveAlbum.addEventListener("click", saveAlbumEdits);
els.btnDeleteAlbum.addEventListener("click", deleteActiveAlbum);
els.albumSearch.addEventListener("input", renderAlbums);

els.fileInput.addEventListener("change", (e) => addFiles(e.target.files));
els.btnClearPhotos.addEventListener("click", clearPhotos);

els.photoName.addEventListener("input", updateSelectedPhotoFields);
els.photoDesc.addEventListener("input", updateSelectedPhotoFields);
els.btnDeletePhoto.addEventListener("click", deleteSelectedPhoto);
els.btnSetCover.addEventListener("click", setCover);

els.btnExportJson.addEventListener("click", exportJSON);
els.btnExportHtml.addEventListener("click", exportHTML);

/* Init */
if (!activeAlbumId && state.albums.length > 0) activeAlbumId = state.albums[0].id;
syncAlbumForm();
renderAll();
saveState();