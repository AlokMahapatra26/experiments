import './style.css';
import { CheckDependencies, LoadVideo, PickLocalVideo, CancelLoad } from '../wailsjs/go/main/App';
import { EventsOn } from '../wailsjs/runtime/runtime';

const CHARSETS = {
  standard: ' .:-=+*#%@',
  detailed: " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: ' ░▒▓█',
};

const appEl = document.querySelector('#app');
appEl.innerHTML = `
  <div class="layout">
    <header class="topbar">
      <div class="brand">
        <span>ASCII TUBE</span>
      </div>
      <form class="url-form" id="url-form">
        <input
          id="url-input"
          class="url-input"
          type="text"
          placeholder="Paste a YouTube URL (e.g. https://www.youtube.com/watch?v=...)"
          autocomplete="off"
        />
        <button id="load-btn" class="btn" type="submit">Load Video</button>
        <button id="local-video-btn" class="btn btn-secondary" type="button">Open Video</button>
        <input id="photo-input" type="file" accept="image/*" hidden />
        <button id="photo-btn" class="btn btn-secondary" type="button">Open Photo</button>
      </form>
      <div id="dep-pill" class="dep-pill">Starting up...</div>
    </header>

    <main class="stage" id="stage">
      <canvas id="ascii-canvas"></canvas>

      <div id="placeholder" class="placeholder">
        <pre>
   ___   _____ ______________   ______      __
  / _ | / ___// ___/  _/  _/ | /_  __/_ __ / /  ___
 / __ | \\__ \\/ /___/ /_/ /     / / / // // _ \\/ -_)
/_/ |_|/___/\\___/___/___/     /_/  \\_,_//_.__/\\__/
        </pre>
        <p>Paste a YouTube link above, click <strong>Open Video</strong> or <strong>Open Photo</strong>, or drag &amp; drop a file here to view it in ASCII.</p>
      </div>

      <div id="overlay-status" class="overlay-status hidden">
        <div class="status-text" id="status-text">Loading...</div>
        <div class="progress-track">
          <div class="progress-fill" id="progress-fill"></div>
        </div>
        <button id="cancel-btn" class="btn btn-secondary" type="button">Cancel</button>
      </div>

      <div id="error-banner" class="error-banner hidden"></div>

      <video id="source-video" class="hidden-pip" crossorigin="anonymous" playsinline></video>
      <img id="source-img" class="hidden-pip" alt="Source photo" />
    </main>

    <footer class="controls">
      <div class="transport-row">
        <button id="play-btn" class="btn btn-secondary" type="button" disabled>Play</button>
        <div class="seek-wrap">
          <input id="seek-slider" class="seek-slider" type="range" min="0" max="100" step="0.1" value="0" disabled />
          <span id="time-label" class="time-label">00:00 / 00:00</span>
        </div>
        <div class="control-group">
          <button id="mute-btn" class="btn btn-secondary" type="button">Mute</button>
          <input id="volume-slider" type="range" min="0" max="1" step="0.05" value="0.8" />
        </div>
        <span id="video-title" class="video-title" title="">No video loaded</span>
      </div>

      <div class="ascii-row">
        <label class="control-group">
          Style
          <select id="mode-select">
            <option value="matrix" selected>Matrix Green</option>
            <option value="classic">Classic White</option>
            <option value="color">Full Color</option>
          </select>
        </label>

        <label class="control-group">
          Characters
          <select id="charset-select">
            <option value="standard" selected>Classic</option>
            <option value="detailed">Fine</option>
            <option value="blocks">Blocks (░▒▓█)</option>
          </select>
        </label>

        <label class="control-group">
          Detail
          <input id="cols-slider" type="range" min="50" max="200" step="5" value="120" />
          <span id="cols-val" class="val-badge">120</span>
        </label>

        <label class="control-group">
          Contrast
          <input id="contrast-slider" type="range" min="0.5" max="2.5" step="0.05" value="1.15" />
          <span id="contrast-val" class="val-badge">1.15</span>
        </label>

        <label class="control-group">
          <input id="invert-check" type="checkbox" />
          Invert
        </label>

        <label class="control-group">
          <input id="pip-check" type="checkbox" />
          Show Original
        </label>
      </div>
    </footer>
  </div>
`;

// Elements
const urlForm = document.getElementById('url-form');
const urlInput = document.getElementById('url-input');
const loadBtn = document.getElementById('load-btn');
const depPill = document.getElementById('dep-pill');
const stage = document.getElementById('stage');
const asciiCanvas = document.getElementById('ascii-canvas');
const asciiCtx = asciiCanvas.getContext('2d', { alpha: false });
const placeholder = document.getElementById('placeholder');
const overlayStatus = document.getElementById('overlay-status');
const statusText = document.getElementById('status-text');
const progressFill = document.getElementById('progress-fill');
const cancelBtn = document.getElementById('cancel-btn');
const errorBanner = document.getElementById('error-banner');
const video = document.getElementById('source-video');
const sourceImg = document.getElementById('source-img');
const localVideoBtn = document.getElementById('local-video-btn');
const photoInput = document.getElementById('photo-input');
const photoBtn = document.getElementById('photo-btn');

const playBtn = document.getElementById('play-btn');
const seekSlider = document.getElementById('seek-slider');
const timeLabel = document.getElementById('time-label');
const muteBtn = document.getElementById('mute-btn');
const volumeSlider = document.getElementById('volume-slider');
const videoTitle = document.getElementById('video-title');

const modeSelect = document.getElementById('mode-select');
const charsetSelect = document.getElementById('charset-select');
const colsSlider = document.getElementById('cols-slider');
const colsVal = document.getElementById('cols-val');
const contrastSlider = document.getElementById('contrast-slider');
const contrastVal = document.getElementById('contrast-val');
const invertCheck = document.getElementById('invert-check');
const pipCheck = document.getElementById('pip-check');

// Offscreen canvas for sampling video pixels
const sampleCanvas = document.createElement('canvas');
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

let isLoading = false;
let isSeeking = false;
let rafId = null;
let activeSource = null; // 'video' | 'image' | null
let currentImageURL = null;
let currentVideoURL = null;

video.volume = parseFloat(volumeSlider.value);

// Check media engine on startup
CheckDependencies().then((res) => {
  if (res.ready) {
    depPill.textContent = 'Ready';
    depPill.classList.add('ok');
  } else {
    depPill.textContent = 'Unavailable';
    depPill.classList.add('err');
    showError(res.error || 'A required media component is missing on this computer.');
  }
});

// Listen to Go backend progress events
EventsOn('load:status', (payload) => {
  if (!isLoading) return;
  statusText.textContent = payload.message || 'Working...';
  if (typeof payload.percent === 'number') {
    progressFill.style.width = `${Math.max(0, Math.min(100, payload.percent))}%`;
  }
});

function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.classList.remove('hidden');
}

function hideError() {
  errorBanner.classList.add('hidden');
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

async function playVideoSource(streamUrl, title, fallbackDuration = 100, isObjectURL = false) {
  if (currentVideoURL && currentVideoURL !== streamUrl) {
    URL.revokeObjectURL(currentVideoURL);
    currentVideoURL = null;
  }
  if (isObjectURL) {
    currentVideoURL = streamUrl;
  }

  videoTitle.textContent = title || 'Video';
  videoTitle.title = title || 'Video';
  placeholder.style.display = 'none';

  video.src = streamUrl;
  video.load();

  await new Promise((resolve, reject) => {
    const onCanPlay = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('Failed to load video stream in player'));
    };
    const cleanup = () => {
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('error', onError);
    };
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('error', onError);
  });

  activeSource = 'video';
  updatePipVisibility();
  playBtn.disabled = false;
  seekSlider.disabled = false;
  seekSlider.max = video.duration || fallbackDuration || 100;
  await video.play();
  startRenderLoop();
}

urlForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (isLoading) return;

  const url = urlInput.value.trim();
  if (!url) return;

  hideError();
  isLoading = true;
  loadBtn.disabled = true;
  localVideoBtn.disabled = true;
  overlayStatus.classList.remove('hidden');
  progressFill.style.width = '5%';
  statusText.textContent = 'Preparing video...';

  try {
    const info = await LoadVideo(url);
    await playVideoSource(info.streamUrl, info.title || info.id, info.duration);
  } catch (err) {
    const msg = typeof err === 'string' ? err : err?.message || 'Failed to load video';
    if (msg !== 'cancelled') {
      showError(msg);
    }
  } finally {
    isLoading = false;
    loadBtn.disabled = false;
    localVideoBtn.disabled = false;
    overlayStatus.classList.add('hidden');
  }
});

localVideoBtn.addEventListener('click', async () => {
  if (isLoading) return;

  hideError();
  isLoading = true;
  loadBtn.disabled = true;
  localVideoBtn.disabled = true;
  overlayStatus.classList.remove('hidden');
  progressFill.style.width = '20%';
  statusText.textContent = 'Opening video...';

  try {
    const info = await PickLocalVideo();
    if (!info) return;
    await playVideoSource(info.streamUrl, info.title, info.duration);
  } catch (err) {
    const msg = typeof err === 'string' ? err : err?.message || 'Could not open video';
    if (msg !== 'cancelled') {
      showError(msg);
    }
  } finally {
    isLoading = false;
    loadBtn.disabled = false;
    localVideoBtn.disabled = false;
    overlayStatus.classList.add('hidden');
  }
});

cancelBtn.addEventListener('click', () => {
  CancelLoad();
  isLoading = false;
  loadBtn.disabled = false;
  localVideoBtn.disabled = false;
  overlayStatus.classList.add('hidden');
});

// Transport controls
playBtn.addEventListener('click', togglePlay);
function togglePlay() {
  if (!video.src) return;
  if (video.paused) {
    video.play();
  } else {
    video.pause();
  }
}

video.addEventListener('play', () => {
  playBtn.textContent = 'Pause';
  startRenderLoop();
});

video.addEventListener('pause', () => {
  playBtn.textContent = 'Play';
  renderAsciiFrame();
});

video.addEventListener('ended', () => {
  playBtn.textContent = 'Play';
});

video.addEventListener('timeupdate', () => {
  if (!isSeeking && video.duration) {
    seekSlider.value = video.currentTime;
  }
  timeLabel.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
});

seekSlider.addEventListener('input', () => {
  isSeeking = true;
  timeLabel.textContent = `${formatTime(parseFloat(seekSlider.value))} / ${formatTime(video.duration)}`;
});

seekSlider.addEventListener('change', () => {
  video.currentTime = parseFloat(seekSlider.value);
  isSeeking = false;
  renderAsciiFrame();
});

volumeSlider.addEventListener('input', () => {
  video.volume = parseFloat(volumeSlider.value);
  video.muted = video.volume === 0;
  muteBtn.textContent = video.muted ? 'Unmute' : 'Mute';
});

muteBtn.addEventListener('click', () => {
  video.muted = !video.muted;
  muteBtn.textContent = video.muted ? 'Unmute' : 'Mute';
});

// Photo upload & drag-and-drop
photoBtn.addEventListener('click', () => photoInput.click());

photoInput.addEventListener('change', () => {
  const file = photoInput.files?.[0];
  if (file) loadPhotoFile(file);
  photoInput.value = '';
});

stage.addEventListener('dragover', (e) => {
  e.preventDefault();
  stage.classList.add('drag-over');
});

stage.addEventListener('dragleave', () => {
  stage.classList.remove('drag-over');
});

stage.addEventListener('drop', async (e) => {
  e.preventDefault();
  stage.classList.remove('drag-over');
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  if (file.type.startsWith('image/')) {
    loadPhotoFile(file);
  } else if (file.type.startsWith('video/')) {
    hideError();
    try {
      const objUrl = URL.createObjectURL(file);
      await playVideoSource(objUrl, file.name, 100, true);
    } catch (err) {
      showError(err?.message || 'Could not play that video file.');
    }
  }
});

function loadPhotoFile(file) {
  hideError();
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  video.pause();
  video.removeAttribute('src');
  video.load();

  if (currentImageURL) {
    URL.revokeObjectURL(currentImageURL);
  }
  currentImageURL = URL.createObjectURL(file);

  sourceImg.onload = () => {
    activeSource = 'image';
    placeholder.style.display = 'none';
    videoTitle.textContent = file.name;
    videoTitle.title = file.name;
    playBtn.disabled = true;
    playBtn.textContent = 'Play';
    seekSlider.disabled = true;
    seekSlider.value = 0;
    timeLabel.textContent = 'Photo';
    updatePipVisibility();
    renderAsciiFrame();
  };
  sourceImg.onerror = () => {
    showError('Could not load that image file.');
  };
  sourceImg.src = currentImageURL;
}

function updatePipVisibility() {
  const show = pipCheck.checked;
  video.classList.toggle('hidden-pip', !(show && activeSource === 'video'));
  sourceImg.classList.toggle('hidden-pip', !(show && activeSource === 'image'));
}

// ASCII controls
colsSlider.addEventListener('input', () => {
  colsVal.textContent = colsSlider.value;
  if (activeSource === 'image' || (video.paused && video.src)) renderAsciiFrame();
});

contrastSlider.addEventListener('input', () => {
  contrastVal.textContent = parseFloat(contrastSlider.value).toFixed(2);
  if (activeSource === 'image' || (video.paused && video.src)) renderAsciiFrame();
});

modeSelect.addEventListener('change', () => {
  if (activeSource === 'image' || (video.paused && video.src)) renderAsciiFrame();
});

charsetSelect.addEventListener('change', () => {
  if (activeSource === 'image' || (video.paused && video.src)) renderAsciiFrame();
});

invertCheck.addEventListener('change', () => {
  if (activeSource === 'image' || (video.paused && video.src)) renderAsciiFrame();
});

pipCheck.addEventListener('change', updatePipVisibility);

// Keyboard shortcut: Space to play/pause when not typing in URL box
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && document.activeElement !== urlInput) {
    e.preventDefault();
    togglePlay();
  }
});

window.addEventListener('resize', () => {
  if (activeSource) renderAsciiFrame();
});

function startRenderLoop() {
  if (rafId !== null) return;
  const tick = () => {
    renderAsciiFrame();
    if (!video.paused && !video.ended) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  };
  rafId = requestAnimationFrame(tick);
}

function renderAsciiFrame() {
  let sourceEl = null;
  let vw = 0;
  let vh = 0;

  if (activeSource === 'image') {
    sourceEl = sourceImg;
    vw = sourceImg.naturalWidth;
    vh = sourceImg.naturalHeight;
  } else {
    sourceEl = video;
    vw = video.videoWidth;
    vh = video.videoHeight;
  }

  if (!sourceEl || !vw || !vh) return;

  const cols = parseInt(colsSlider.value, 10);
  // Monospace characters are taller than wide (~0.52 aspect), so scale rows accordingly
  const rows = Math.max(10, Math.round(cols * (vh / vw) * 0.52));

  if (sampleCanvas.width !== cols || sampleCanvas.height !== rows) {
    sampleCanvas.width = cols;
    sampleCanvas.height = rows;
  }

  sampleCtx.drawImage(sourceEl, 0, 0, cols, rows);
  const pixels = sampleCtx.getImageData(0, 0, cols, rows).data;

  // Fit ASCII grid inside stage dimensions
  const stageW = Math.max(320, stage.clientWidth - 16);
  const stageH = Math.max(200, stage.clientHeight - 16);

  // Measure cell aspect ratio for monospace font
  const charAspect = 0.6; // width / fontSize
  const lineRatio = 1.12; // lineHeight / fontSize
  const maxFontByW = stageW / (cols * charAspect);
  const maxFontByH = stageH / (rows * lineRatio);
  const fontSize = Math.max(4, Math.floor(Math.min(maxFontByW, maxFontByH) * 10) / 10);

  const cellW = fontSize * charAspect;
  const cellH = fontSize * lineRatio;
  const canvasW = Math.ceil(cols * cellW);
  const canvasH = Math.ceil(rows * cellH);

  if (asciiCanvas.width !== canvasW || asciiCanvas.height !== canvasH) {
    asciiCanvas.width = canvasW;
    asciiCanvas.height = canvasH;
  }

  asciiCtx.fillStyle = '#05070a';
  asciiCtx.fillRect(0, 0, canvasW, canvasH);
  asciiCtx.font = `${fontSize}px ui-monospace, "JetBrains Mono", "DejaVu Sans Mono", Consolas, monospace`;
  asciiCtx.textBaseline = 'top';

  const charset = CHARSETS[charsetSelect.value] || CHARSETS.standard;
  const rampLen = charset.length - 1;
  const contrast = parseFloat(contrastSlider.value);
  const invert = invertCheck.checked;
  const mode = modeSelect.value;

  if (mode === 'color') {
    for (let y = 0; y < rows; y++) {
      const py = y * cellH;
      for (let x = 0; x < cols; x++) {
        const idx = (y * cols + x) * 4;
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];

        let lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        lum = (lum - 0.5) * contrast + 0.5;
        if (lum < 0) lum = 0;
        if (lum > 1) lum = 1;
        if (invert) lum = 1 - lum;

        const charIdx = Math.round(lum * rampLen);
        const ch = charset[charIdx];
        if (ch === ' ') continue;

        asciiCtx.fillStyle = `rgb(${r},${g},${b})`;
        asciiCtx.fillText(ch, x * cellW, py);
      }
    }
  } else {
    asciiCtx.fillStyle = mode === 'matrix' ? '#22c55e' : '#e6edf3';
    for (let y = 0; y < rows; y++) {
      let line = '';
      for (let x = 0; x < cols; x++) {
        const idx = (y * cols + x) * 4;
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];

        let lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        lum = (lum - 0.5) * contrast + 0.5;
        if (lum < 0) lum = 0;
        if (lum > 1) lum = 1;
        if (invert) lum = 1 - lum;

        const charIdx = Math.round(lum * rampLen);
        line += charset[charIdx];
      }
      asciiCtx.fillText(line, 0, y * cellH);
    }
  }
}
