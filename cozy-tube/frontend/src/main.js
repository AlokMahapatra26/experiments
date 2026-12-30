import './style.css';
import {
  GetLibrary,
  QueueDownloads,
  CancelQueue,
  ToggleFavorite,
  SetWatched,
  SaveProgress,
  DeleteVideo,
} from '../wailsjs/go/main/App';
import { EventsOn } from '../wailsjs/runtime/runtime';

const CATEGORIES = ['All', 'Unwatched', 'Favorites', 'Watch Later', 'Music', 'Study', 'Comfort', 'Recipes & Vlogs'];

const ICONS = {
  logo: `<svg class="icon icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
  search: `<svg class="icon search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  plus: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  folder: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
  heart: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  heartFilled: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  check: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  trash: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
  film: `<svg class="icon icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15 10 9"/></svg>`,
  back: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
  close: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
};

const appEl = document.querySelector('#app');
appEl.innerHTML = `
  <div class="app-shell">
    <header class="header">
      <div class="brand-wrap">
        <div class="brand-badge">${ICONS.logo}</div>
        <div>
          <div class="brand-title">Cozy Tube</div>
          <div class="brand-sub">Your personal offline video shelf</div>
        </div>
      </div>

      <div class="search-box">
        ${ICONS.search}
        <input id="search-input" class="search-input" type="text" placeholder="Search your saved videos..." />
      </div>

      <div id="storage-pill" class="storage-pill">${ICONS.folder} <span>0 videos · 0 MB</span></div>
      <button id="open-save-btn" class="btn-primary" type="button">${ICONS.plus} Save Videos</button>
    </header>

    <!-- Library View -->
    <div id="library-view" class="library-view">
      <nav id="tabs-bar" class="tabs-bar"></nav>

      <section id="queue-banner" class="queue-banner hidden">
        <div class="queue-header">
          <span id="queue-summary">Saving your videos...</span>
          <button id="cancel-queue-btn" class="btn-soft" type="button">Cancel</button>
        </div>
        <div id="queue-list" class="queue-list"></div>
      </section>

      <main class="content">
        <div id="video-grid" class="video-grid"></div>
        <div id="empty-state" class="empty-state hidden">
          <div class="empty-icon-box">${ICONS.film}</div>
          <div class="empty-title">Your shelf is quiet and cozy</div>
          <div class="empty-text">Click <strong>Save Videos</strong> while you have internet to save your favorite YouTube videos and watch them anytime offline.</div>
        </div>
      </main>
    </div>

    <!-- Dedicated Theater Player View -->
    <section id="player-view" class="player-view hidden">
      <div class="player-top-nav">
        <button id="close-player-btn" class="btn-soft" type="button">${ICONS.back} Back to Shelf</button>
        <div class="player-controls">
          <div class="speed-pills" id="speed-pills">
            <button class="speed-btn" data-speed="0.75" type="button">0.75x</button>
            <button class="speed-btn active" data-speed="1" type="button">1x</button>
            <button class="speed-btn" data-speed="1.25" type="button">1.25x</button>
            <button class="speed-btn" data-speed="1.5" type="button">1.5x</button>
            <button class="speed-btn" data-speed="2" type="button">2x</button>
          </div>
          <label class="toggle-label">
            <input id="autoplay-check" type="checkbox" checked />
            Auto-play next
          </label>
        </div>
      </div>

      <div class="player-screen-bezel">
        <video id="theater-video" class="player-video" controls playsinline></video>
      </div>

      <div class="player-console">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap;">
          <div>
            <div id="player-title" class="player-title"></div>
            <div id="player-channel" class="player-channel"></div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button id="player-fav-btn" class="btn-soft" type="button">${ICONS.heart} Favorite</button>
            <button id="player-watched-btn" class="btn-soft" type="button">${ICONS.check} Mark Watched</button>
            <button id="player-delete-btn" class="btn-danger-soft" type="button">${ICONS.trash} Remove</button>
          </div>
        </div>
      </div>
    </section>

    <!-- Save Videos Modal -->
    <div id="save-modal" class="modal-backdrop hidden">
      <div class="modal-card">
        <div class="modal-head">
          <h2>Save Videos for Offline</h2>
          <button id="close-save-btn" class="btn-soft" type="button">${ICONS.close} Close</button>
        </div>

        <textarea
          id="links-textarea"
          class="links-textarea"
          placeholder="Paste one or more YouTube links here (one per line)..."
        ></textarea>

        <div class="field-row">
          <label class="field-col">
            Video Quality
            <select id="quality-select" class="cozy-select">
              <option value="480">Data Saver (480p)</option>
              <option value="720" selected>Cozy HD (720p)</option>
              <option value="1080">Crisp HD (1080p)</option>
            </select>
          </label>

          <label class="field-col">
            Shelf / Folder
            <select id="category-select" class="cozy-select">
              <option value="Watch Later" selected>Watch Later</option>
              <option value="Music">Music</option>
              <option value="Study">Study</option>
              <option value="Comfort">Comfort</option>
              <option value="Recipes & Vlogs">Recipes &amp; Vlogs</option>
            </select>
          </label>
        </div>

        <div id="save-error" class="modal-error hidden"></div>

        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button id="start-save-btn" class="btn-primary" type="button">${ICONS.plus} Add to Shelf</button>
        </div>
      </div>
    </div>
  </div>
`;

const libraryView = document.getElementById('library-view');
const playerView = document.getElementById('player-view');
const tabsBar = document.getElementById('tabs-bar');
const videoGrid = document.getElementById('video-grid');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const storagePill = document.getElementById('storage-pill');

const queueBanner = document.getElementById('queue-banner');
const queueSummary = document.getElementById('queue-summary');
const queueList = document.getElementById('queue-list');
const cancelQueueBtn = document.getElementById('cancel-queue-btn');

const saveModal = document.getElementById('save-modal');
const openSaveBtn = document.getElementById('open-save-btn');
const closeSaveBtn = document.getElementById('close-save-btn');
const linksTextarea = document.getElementById('links-textarea');
const qualitySelect = document.getElementById('quality-select');
const categorySelect = document.getElementById('category-select');
const startSaveBtn = document.getElementById('start-save-btn');
const saveError = document.getElementById('save-error');

const theaterVideo = document.getElementById('theater-video');
const playerTitle = document.getElementById('player-title');
const playerChannel = document.getElementById('player-channel');
const closePlayerBtn = document.getElementById('close-player-btn');
const speedPills = document.getElementById('speed-pills');
const autoplayCheck = document.getElementById('autoplay-check');
const playerFavBtn = document.getElementById('player-fav-btn');
const playerWatchedBtn = document.getElementById('player-watched-btn');
const playerDeleteBtn = document.getElementById('player-delete-btn');

let allItems = [];
let activeCategory = 'All';
let searchQuery = '';
let currentPlaying = null;
let lastProgressSave = 0;

function formatBytes(bytes) {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function formatDuration(sec) {
  if (!sec || !Number.isFinite(sec)) return '';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getFilteredItems() {
  return allItems.filter((item) => {
    if (activeCategory === 'Unwatched' && item.watched) return false;
    if (activeCategory === 'Favorites' && !item.favorite) return false;
    if (
      activeCategory !== 'All' &&
      activeCategory !== 'Unwatched' &&
      activeCategory !== 'Favorites' &&
      item.category !== activeCategory
    ) {
      return false;
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const hay = `${item.title} ${item.channel} ${item.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderTabs() {
  tabsBar.innerHTML = CATEGORIES.map((cat) => {
    const icon = cat === 'Favorites' ? ICONS.heart : '';
    const active = cat === activeCategory ? 'active' : '';
    return `<button class="tab-pill ${active}" data-cat="${escapeHtml(cat)}" type="button">${icon}${escapeHtml(cat)}</button>`;
  }).join('');

  tabsBar.querySelectorAll('.tab-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      renderTabs();
      renderGrid();
    });
  });
}

function renderGrid() {
  const items = getFilteredItems();
  if (items.length === 0) {
    videoGrid.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  videoGrid.innerHTML = items
    .map((it) => {
      const dur = formatDuration(it.duration);
      const pct = it.duration > 0 && it.lastPosition > 3 ? Math.min(100, (it.lastPosition / it.duration) * 100) : 0;
      return `
        <article class="video-card" data-id="${escapeHtml(it.id)}">
          <div class="thumb-wrap" data-play="${escapeHtml(it.id)}">
            ${
              it.thumbUrl
                ? `<img class="thumb-img" src="${escapeHtml(it.thumbUrl)}" alt="" loading="lazy" decoding="async" />`
                : `<div class="thumb-placeholder">${ICONS.film}</div>`
            }
            ${it.watched ? `<span class="watched-badge">${ICONS.check} Watched</span>` : ''}
            ${dur ? `<span class="duration-badge">${dur}</span>` : ''}
            ${pct > 0 ? `<div class="resume-bar"><div class="resume-fill" style="width:${pct}%"></div></div>` : ''}
          </div>
          <div class="card-body">
            <div class="card-title" data-play="${escapeHtml(it.id)}" title="${escapeHtml(it.title)}">${escapeHtml(it.title)}</div>
            <div class="card-meta">
              <span>${escapeHtml(it.channel)}</span>
              <span class="cat-tag">${escapeHtml(it.category)}</span>
            </div>
            <div class="card-actions">
              <button class="icon-btn ${it.favorite ? 'fav-active' : ''}" data-fav="${escapeHtml(it.id)}" type="button">
                ${it.favorite ? ICONS.heartFilled : ICONS.heart}
                <span>${it.favorite ? 'Saved' : 'Favorite'}</span>
              </button>
              <button class="icon-btn" data-del="${escapeHtml(it.id)}" type="button">
                ${ICONS.trash}
                <span>Remove</span>
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  videoGrid.querySelectorAll('[data-play]').forEach((el) => {
    el.addEventListener('click', () => {
      const item = allItems.find((x) => x.id === el.dataset.play);
      if (item) openPlayer(item);
    });
  });

  videoGrid.querySelectorAll('[data-fav]').forEach((el) => {
    el.addEventListener('click', async () => {
      await ToggleFavorite(el.dataset.fav);
      await refreshLibrary();
    });
  });

  videoGrid.querySelectorAll('[data-del]').forEach((el) => {
    el.addEventListener('click', async () => {
      await DeleteVideo(el.dataset.del);
      await refreshLibrary();
    });
  });
}

async function refreshLibrary() {
  const state = await GetLibrary();
  allItems = state.items || [];
  const count = allItems.length;
  storagePill.innerHTML = `${ICONS.folder} <span>${count} ${count === 1 ? 'video' : 'videos'} · ${formatBytes(state.totalBytes)}</span>`;
  renderGrid();
}

// Download queue updates
EventsOn('queue:update', (jobs) => {
  if (!jobs || jobs.length === 0) {
    queueBanner.classList.add('hidden');
    return;
  }
  const active = jobs.filter((j) => j.status === 'waiting' || j.status === 'downloading' || j.status === 'preparing');
  if (active.length === 0) {
    refreshLibrary();
    setTimeout(() => queueBanner.classList.add('hidden'), 1800);
  } else {
    queueBanner.classList.remove('hidden');
  }
  queueSummary.textContent =
    active.length > 0 ? `Saving ${active.length} ${active.length === 1 ? 'video' : 'videos'}...` : 'Saved to your shelf';

  queueList.innerHTML = jobs
    .map(
      (j) => `
      <div class="queue-item">
        <span class="queue-item-title">${escapeHtml(j.title)}</span>
        <span>${escapeHtml(j.message)}</span>
        <div class="queue-progress">
          <div class="queue-progress-fill" style="width:${Math.max(0, Math.min(100, j.percent || 0))}%"></div>
        </div>
      </div>
    `
    )
    .join('');
});

EventsOn('library:updated', () => {
  refreshLibrary();
});

// Save Modal
openSaveBtn.addEventListener('click', () => {
  saveError.classList.add('hidden');
  saveModal.classList.remove('hidden');
  linksTextarea.focus();
});

closeSaveBtn.addEventListener('click', () => {
  saveModal.classList.add('hidden');
});

startSaveBtn.addEventListener('click', async () => {
  const links = linksTextarea.value.trim();
  if (!links) {
    saveError.textContent = 'Please paste at least one YouTube link.';
    saveError.classList.remove('hidden');
    return;
  }
  startSaveBtn.disabled = true;
  saveError.classList.add('hidden');
  try {
    await QueueDownloads(links, qualitySelect.value, categorySelect.value);
    linksTextarea.value = '';
    saveModal.classList.add('hidden');
  } catch (err) {
    saveError.textContent = typeof err === 'string' ? err : err?.message || 'Could not add links.';
    saveError.classList.remove('hidden');
  } finally {
    startSaveBtn.disabled = false;
  }
});

cancelQueueBtn.addEventListener('click', () => {
  CancelQueue();
});

// Dedicated Cozy Theater Player
function openPlayer(item) {
  currentPlaying = item;
  playerTitle.textContent = item.title;
  playerChannel.textContent = `${item.channel} · ${item.category}`;
  updatePlayerButtons();

  libraryView.classList.add('hidden');
  playerView.classList.remove('hidden');

  theaterVideo.src = item.videoUrl;
  theaterVideo.load();
  if (item.lastPosition && item.lastPosition > 3 && item.lastPosition < (item.duration || 999999) - 5) {
    theaterVideo.currentTime = item.lastPosition;
  }
  const activeSpeed = speedPills.querySelector('.speed-btn.active')?.dataset.speed || '1';
  theaterVideo.playbackRate = parseFloat(activeSpeed);

  theaterVideo.play().catch(() => {});
}

function updatePlayerButtons() {
  if (!currentPlaying) return;
  playerFavBtn.classList.toggle('is-active', !!currentPlaying.favorite);
  playerFavBtn.innerHTML = currentPlaying.favorite
    ? `${ICONS.heartFilled} Favorited`
    : `${ICONS.heart} Favorite`;
  playerWatchedBtn.innerHTML = currentPlaying.watched
    ? `${ICONS.check} Watched`
    : `${ICONS.check} Mark Watched`;
}

async function closePlayer() {
  if (document.fullscreenElement) {
    await document.exitFullscreen().catch(() => {});
  }
  if (currentPlaying) {
    await SaveProgress(currentPlaying.id, theaterVideo.currentTime || 0);
  }
  theaterVideo.pause();
  theaterVideo.removeAttribute('src');
  theaterVideo.load();
  playerView.classList.add('hidden');
  libraryView.classList.remove('hidden');
  currentPlaying = null;
  await refreshLibrary();
}

closePlayerBtn.addEventListener('click', closePlayer);

theaterVideo.addEventListener('timeupdate', () => {
  if (!currentPlaying || theaterVideo.paused) return;
  const now = Date.now();
  if (now - lastProgressSave > 5000) {
    lastProgressSave = now;
    SaveProgress(currentPlaying.id, theaterVideo.currentTime || 0);
  }
});

theaterVideo.addEventListener('ended', async () => {
  if (!currentPlaying) return;
  await SetWatched(currentPlaying.id, true);
  await refreshLibrary();

  if (autoplayCheck.checked) {
    const list = getFilteredItems();
    const idx = list.findIndex((x) => x.id === currentPlaying.id);
    if (idx !== -1 && idx + 1 < list.length) {
      openPlayer(list[idx + 1]);
    }
  }
});

speedPills.querySelectorAll('.speed-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    speedPills.querySelectorAll('.speed-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    theaterVideo.playbackRate = parseFloat(btn.dataset.speed);
  });
});

playerFavBtn.addEventListener('click', async () => {
  if (!currentPlaying) return;
  currentPlaying.favorite = await ToggleFavorite(currentPlaying.id);
  updatePlayerButtons();
  refreshLibrary();
});

playerWatchedBtn.addEventListener('click', async () => {
  if (!currentPlaying) return;
  currentPlaying.watched = !currentPlaying.watched;
  await SetWatched(currentPlaying.id, currentPlaying.watched);
  updatePlayerButtons();
  refreshLibrary();
});

playerDeleteBtn.addEventListener('click', async () => {
  if (!currentPlaying) return;
  const id = currentPlaying.id;
  await closePlayer();
  await DeleteVideo(id);
  await refreshLibrary();
});

searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.trim();
  renderGrid();
});

renderTabs();
refreshLibrary();
