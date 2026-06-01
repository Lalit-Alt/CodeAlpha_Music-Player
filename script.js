'use strict';

/* ──────────────────────────────────────────
   STATE
────────────────────────────────────────── */
const S = {
  library:      [],   // [{id,name,artist,album,duration,url,file,art,color}]
  idx:          -1,   // current song index
  playing:      false,
  shuffleOn:    false,
  repeat:       'off', // 'off' | 'all' | 'one'
  volume:       1,
  muted:        false,
  savedVol:     1,
  shuffleQ:     [],
  shufflePos:   -1,
};

/* ──────────────────────────────────────────
   AUDIO ENGINE
────────────────────────────────────────── */
const audio = new Audio();
audio.preload = 'metadata';
audio.volume  = 1;

let actx, analyser, srcNode, fftData;
let actxReady = false;

function initActx() {
  if (actxReady) return;
  try {
    actx    = new (window.AudioContext || window.webkitAudioContext)();
    analyser = actx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.8;
    srcNode = actx.createMediaElementSource(audio);
    srcNode.connect(analyser);
    analyser.connect(actx.destination);
    fftData = new Uint8Array(analyser.frequencyBinCount);
    actxReady = true;
  } catch(e) { console.warn('AudioContext unavailable', e); }
}

/* ──────────────────────────────────────────
   HELPERS
────────────────────────────────────────── */
function fmt(s) {
  if (!s || !isFinite(s) || isNaN(s)) return '0:00';
  const m = Math.floor(s / 60), ss = Math.floor(s % 60);
  return `${m}:${String(ss).padStart(2,'0')}`;
}

function colorFor(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = str.charCodeAt(i) + ((h << 5) - h);
  h = Math.abs(h) % 360;
  return `hsl(${h},50%,28%)`;
}

function esc(s) {
  return String(s||'')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function uid() { return `${Date.now()}-${Math.random().toString(36).slice(2)}`; }

function toast(msg, dur=2400) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.getElementById('toastWrap').append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, dur);
}

function safeRRect(ctx, x, y, w, h, r) {
  if (ctx.roundRect) { ctx.roundRect(x,y,w,h,r); }
  else {
    const rad = Array.isArray(r) ? r[0] : r;
    ctx.beginPath();
    ctx.moveTo(x+rad,y); ctx.lineTo(x+w-rad,y);
    ctx.arcTo(x+w,y,x+w,y+h,rad);
    ctx.lineTo(x+w,y+h); ctx.lineTo(x,y+h);
    ctx.arcTo(x,y+h,x,y+h,0);
    ctx.lineTo(x,y); ctx.closePath();
  }
}

/* ──────────────────────────────────────────
   FILE HANDLING
────────────────────────────────────────── */
function handleFiles(files) {
  const valid = Array.from(files).filter(f =>
    f.type.startsWith('audio/') ||
    /\.(mp3|wav|ogg|flac|aac|m4a|opus|wma|ape|aif|aiff)$/i.test(f.name)
  );
  if (!valid.length) { toast('No audio files found'); return; }
  valid.forEach(addFile);
}

function addFile(file) {
  const url   = URL.createObjectURL(file);
  const name  = file.name.replace(/\.[^/.]+$/, '');
  const song  = { id:uid(), name, artist:'Unknown Artist', album:'', duration:0, url, file, art:null, color:colorFor(name) };
  S.library.push(song);

  // Async duration load
  const tmp = new Audio(url);
  tmp.addEventListener('loadedmetadata', () => {
    song.duration = tmp.duration;
    renderLibrary();
    if (S.idx === S.library.indexOf(song)) document.getElementById('totalTime').textContent = fmt(song.duration);
    tmp.src = '';
  }, { once: true });

  // ID3 tag parsing
  if (window.jsmediatags) {
    jsmediatags.read(file, {
      onSuccess({ tags: t }) {
        if (t.title)  song.name   = t.title;
        if (t.artist) song.artist = t.artist;
        if (t.album)  song.album  = t.album;
        if (t.picture) {
          const { data, format } = t.picture;
          const blob = new Blob([new Uint8Array(data)], { type: format });
          song.art = URL.createObjectURL(blob);
        }
        renderLibrary();
        if (S.idx === S.library.indexOf(song)) syncPlayerDisplay();
      },
      onError() {}
    });
  }

  renderLibrary();
  if (S.library.length === 1) loadSong(0);
  toast(`♪ Added: ${name.length > 30 ? name.slice(0,28)+'…' : name}`);
}

/* ──────────────────────────────────────────
   LIBRARY RENDERING
────────────────────────────────────────── */
function renderLibrary() {
  const list = document.getElementById('libraryList');
  document.getElementById('libStats').textContent =
    `${S.library.length} track${S.library.length !== 1 ? 's' : ''}`;

  if (!S.library.length) {
    list.innerHTML = `<div class="empty-state"><span class="es-icon">🎧</span><p>Your library is empty.<br>Add some music to get started.</p></div>`;
    return;
  }

  list.innerHTML = S.library.map((s, i) => {
    const active   = i === S.idx;
    const playing  = active && S.playing;
    const thumbHtml = s.art
      ? `<img src="${esc(s.art)}" alt="">`
      : `<div class="si-thumb-ph" style="background:${s.color}">♪</div>`;

    return `
    <div class="song-item${active?' active':''}${playing?' playing':''}" data-idx="${i}" data-id="${esc(s.id)}">
      <div class="si-num">
        <span class="si-num-text">${i+1}</span>
        <div class="eq-bars"><div class="eq-bar"></div><div class="eq-bar"></div><div class="eq-bar"></div></div>
      </div>
      <div class="si-thumb">${thumbHtml}</div>
      <div class="si-meta">
        <div class="si-title" title="${esc(s.name)}">${esc(s.name)}</div>
        <div class="si-artist">${esc(s.artist)}</div>
      </div>
      <span class="si-dur">${fmt(s.duration)}</span>
      <div class="si-actions">
        <button class="ren-btn" data-id="${esc(s.id)}" title="Edit info">✏️</button>
        <button class="del-btn del" data-id="${esc(s.id)}" title="Remove">×</button>
      </div>
    </div>`;
  }).join('');

  list.querySelectorAll('.song-item').forEach(el => {
    el.addEventListener('click', e => {
      if (e.target.closest('.si-actions')) return;
      const i = +el.dataset.idx;
      if (i === S.idx) { togglePlay(); }
      else { loadSong(i); play(); }
    });
    el.addEventListener('contextmenu', e => {
      e.preventDefault(); showCtx(e.clientX, e.clientY, el.dataset.id);
    });
  });

  list.querySelectorAll('.ren-btn').forEach(b =>
    b.addEventListener('click', e => { e.stopPropagation(); openEdit(b.dataset.id); })
  );
  list.querySelectorAll('.del-btn').forEach(b =>
    b.addEventListener('click', e => { e.stopPropagation(); deleteSong(b.dataset.id); })
  );
}

/* ──────────────────────────────────────────
   PLAYBACK
────────────────────────────────────────── */
function loadSong(i) {
  if (i < 0 || i >= S.library.length) return;
  S.idx = i;
  audio.src = S.library[i].url;
  audio.load();
  syncPlayerDisplay();
  renderLibrary();
  setTimeout(() => {
    const el = document.querySelector('.song-item.active');
    if (el) el.scrollIntoView({ behavior:'smooth', block:'nearest' });
  }, 60);
}

function play() {
  if (!S.library.length) return;
  initActx();
  if (actx && actx.state === 'suspended') actx.resume();
  audio.play().then(() => {
    S.playing = true;
    syncPlayBtn(); syncVinyl(); renderLibrary();
  }).catch(err => console.warn('Play error:', err));
}

function pause() {
  audio.pause();
  S.playing = false;
  syncPlayBtn(); syncVinyl(); renderLibrary();
}

function togglePlay() {
  if (!S.library.length) return;
  if (S.idx < 0) { loadSong(0); play(); return; }
  S.playing ? pause() : play();
}

function next() {
  if (!S.library.length) return;
  if (S.repeat === 'one') { audio.currentTime = 0; play(); return; }

  let ni;
  if (S.shuffleOn) {
    S.shufflePos++;
    if (S.shufflePos >= S.shuffleQ.length) {
      if (S.repeat === 'all') { S.shuffleQ = buildShuffle(); S.shufflePos = 0; }
      else { pause(); return; }
    }
    ni = S.shuffleQ[S.shufflePos];
  } else {
    ni = S.idx + 1;
    if (ni >= S.library.length) {
      if (S.repeat === 'all') { ni = 0; }
      else { pause(); return; }
    }
  }
  loadSong(ni); play();
}

function prev() {
  if (!S.library.length) return;
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }

  let pi;
  if (S.shuffleOn) {
    S.shufflePos = Math.max(0, S.shufflePos - 1);
    pi = S.shuffleQ[S.shufflePos];
  } else {
    pi = S.idx - 1;
    if (pi < 0) pi = S.library.length - 1;
  }
  loadSong(pi); play();
}

function buildShuffle() {
  const a = S.library.map((_,i) => i);
  for (let i = a.length-1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}

/* ──────────────────────────────────────────
   AUDIO EVENTS
────────────────────────────────────────── */
audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  document.getElementById('progressFill').style.width = pct + '%';
  document.getElementById('currentTime').textContent = fmt(audio.currentTime);
});

audio.addEventListener('loadedmetadata', () => {
  const s = S.library[S.idx];
  if (!s) return;
  s.duration = audio.duration;
  document.getElementById('totalTime').textContent = fmt(audio.duration);
  renderLibrary();
});

audio.addEventListener('ended', next);

audio.addEventListener('error', () => {
  if (!S.library.length) return;
  toast('⚠ Could not play this file');
  S.playing = false; syncPlayBtn(); syncVinyl();
});

/* ──────────────────────────────────────────
   PROGRESS / SEEK
────────────────────────────────────────── */
const track     = document.getElementById('progressTrack');
const fillEl    = document.getElementById('progressFill');
const tipEl     = document.getElementById('seekTooltip');
let   dragging  = false;

function getPct(e) {
  const r = track.getBoundingClientRect();
  return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
}

function seekTo(pct) {
  if (audio.duration) audio.currentTime = pct * audio.duration;
}

track.addEventListener('mousedown', e => { dragging = true; seekTo(getPct(e)); });
track.addEventListener('mousemove', e => {
  const pct = getPct(e);
  tipEl.textContent = fmt(pct * (audio.duration||0));
  tipEl.style.left  = (pct*100) + '%';
  if (dragging) seekTo(pct);
});
document.addEventListener('mousemove', e => { if (dragging) seekTo(getPct(e)); });
document.addEventListener('mouseup',   () => { dragging = false; });

// Touch
track.addEventListener('touchstart', e => { dragging=true; seekTo(getPct(e.touches[0])); }, {passive:true});
document.addEventListener('touchmove', e => { if(dragging) seekTo(getPct(e.touches[0])); }, {passive:true});
document.addEventListener('touchend',  () => { dragging=false; });

/* ──────────────────────────────────────────
   VOLUME
────────────────────────────────────────── */
document.getElementById('volumeSlider').addEventListener('input', e => {
  const v = +e.target.value;
  audio.volume = v; S.volume = v; S.muted = v===0;
  if (v > 0) S.savedVol = v;
  setVolIcon(v);
});

function toggleMute() {
  if (S.muted) {
    const v = S.savedVol || 1;
    audio.volume = v; S.muted = false;
    document.getElementById('volumeSlider').value = v;
    setVolIcon(v);
  } else {
    S.savedVol = audio.volume;
    audio.volume = 0; S.muted = true;
    document.getElementById('volumeSlider').value = 0;
    setVolIcon(0);
  }
}

function setVolIcon(v) {
  const ic = document.getElementById('volIcon');
  if (v === 0) {
    ic.innerHTML = `<path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>`;
  } else if (v < 0.45) {
    ic.innerHTML = `<path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z"/>`;
  } else {
    ic.innerHTML = `<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>`;
  }
}

/* ──────────────────────────────────────────
   SHUFFLE & REPEAT
────────────────────────────────────────── */
function toggleShuffle() {
  S.shuffleOn = !S.shuffleOn;
  if (S.shuffleOn) {
    S.shuffleQ   = buildShuffle();
    S.shufflePos = Math.max(0, S.shuffleQ.indexOf(S.idx));
  }
  document.getElementById('shuffleBtn').classList.toggle('on', S.shuffleOn);
  toast(S.shuffleOn ? '🔀 Shuffle on' : 'Shuffle off');
}

function cycleRepeat() {
  const modes = ['off','all','one'];
  S.repeat = modes[(modes.indexOf(S.repeat)+1) % 3];
  syncRepeatBtn();
  const labels = {off:'Repeat: Off', all:'🔁 Repeat All', one:'🔂 Repeat One'};
  toast(labels[S.repeat]);
}

function syncRepeatBtn() {
  const btn = document.getElementById('repeatBtn');
  const lbl = document.getElementById('repeatLbl');
  const ic  = document.getElementById('repeatIcon');
  btn.classList.toggle('on', S.repeat !== 'off');
  lbl.textContent = S.repeat === 'off' ? 'Off' : S.repeat === 'all' ? 'All' : 'One';
  if (S.repeat === 'one') {
    ic.innerHTML = `<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/>
      <text x="10.5" y="14.5" font-family="sans-serif" font-size="5.5" fill="currentColor" font-weight="bold">1</text>`;
  } else {
    ic.innerHTML = `<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/>`;
  }
}

/* ──────────────────────────────────────────
   DELETE
────────────────────────────────────────── */
function deleteSong(id) {
  const i = S.library.findIndex(s => s.id === id);
  if (i < 0) return;
  const s = S.library[i];
  URL.revokeObjectURL(s.url);
  if (s.art) URL.revokeObjectURL(s.art);
  S.library.splice(i, 1);

  if (!S.library.length) {
    S.idx = -1; S.playing = false;
    audio.src = '';
    syncPlayBtn(); syncVinyl(); syncPlayerDisplay();
  } else if (i < S.idx) {
    S.idx--;
  } else if (i === S.idx) {
    if (S.playing) {
      const ni = Math.min(i, S.library.length-1);
      loadSong(ni); play();
    } else {
      S.idx = Math.min(i, S.library.length-1);
      syncPlayerDisplay();
    }
  }
  renderLibrary();
  toast('Song removed');
}

/* ──────────────────────────────────────────
   RENAME / EDIT
────────────────────────────────────────── */
let editId = null;

function openEdit(id) {
  const s = S.library.find(x => x.id === id);
  if (!s) return;
  editId = id;
  document.getElementById('renameTitle').value  = s.name;
  document.getElementById('renameArtist').value = s.artist;
  document.getElementById('modalOverlay').classList.remove('hidden');
  setTimeout(() => document.getElementById('renameTitle').focus(), 60);
}

function closeModal() {
  document.getElementById('modalOverlay').classList.add('hidden');
  editId = null;
}

function confirmEdit() {
  if (!editId) return;
  const s = S.library.find(x => x.id === editId);
  if (!s) { closeModal(); return; }
  const t = document.getElementById('renameTitle').value.trim();
  const a = document.getElementById('renameArtist').value.trim();
  if (t) s.name   = t;
  if (a) s.artist = a;
  closeModal();
  renderLibrary();
  if (S.library.indexOf(s) === S.idx) syncPlayerDisplay();
  toast('✔ Song info updated');
}

/* ──────────────────────────────────────────
   CONTEXT MENU
────────────────────────────────────────── */
let ctxId = null;

function showCtx(x, y, id) {
  ctxId = id;
  const m = document.getElementById('contextMenu');
  m.classList.remove('hidden');
  m.style.left = x+'px'; m.style.top = y+'px';
  requestAnimationFrame(() => {
    const r = m.getBoundingClientRect();
    if (r.right  > window.innerWidth)  m.style.left = (x - r.width)+'px';
    if (r.bottom > window.innerHeight) m.style.top  = (y - r.height)+'px';
  });
}

function hideCtx() { document.getElementById('contextMenu').classList.add('hidden'); ctxId=null; }

document.getElementById('ctxPlay').addEventListener('click', () => {
  const i = S.library.findIndex(s=>s.id===ctxId);
  if (i>=0) { loadSong(i); play(); }
  hideCtx();
});

document.getElementById('ctxRename').addEventListener('click', () => {
  openEdit(ctxId); hideCtx();
});

document.getElementById('ctxDelete').addEventListener('click', () => {
  deleteSong(ctxId); hideCtx();
});

document.addEventListener('click', e => { if(!e.target.closest('#contextMenu')) hideCtx(); });

/* ──────────────────────────────────────────
   PLAYER DISPLAY SYNC
────────────────────────────────────────── */
function syncPlayerDisplay() {
  const s = S.library[S.idx];
  if (!s) {
    document.getElementById('songTitleMain').textContent  = 'No song selected';
    document.getElementById('songArtistMain').textContent = 'Add music to get started';
    document.getElementById('totalTime').textContent      = '0:00';
    document.getElementById('currentTime').textContent    = '0:00';
    document.getElementById('progressFill').style.width   = '0%';
    setVinylArt(null, null); setBgArt(null, null);
    return;
  }
  document.getElementById('songTitleMain').textContent  = s.name;
  document.getElementById('songArtistMain').textContent = s.artist || 'Unknown Artist';
  document.getElementById('totalTime').textContent      = fmt(s.duration);
  setVinylArt(s.art, s.color);
  setBgArt(s.art, s.color);
}

function setVinylArt(art, color) {
  const lbl = document.getElementById('vinylLabel');
  if (art) { lbl.innerHTML = `<img src="${esc(art)}" alt="album art">`; }
  else     { lbl.innerHTML = `<div class="label-ph" style="background:${color||'#2a2214'}">♪</div>`; }
}

function setBgArt(art, color) {
  const bg = document.getElementById('playerBg');
  if (art) { bg.style.backgroundImage = `url(${art})`; bg.style.backgroundColor='transparent'; }
  else     { bg.style.backgroundImage = 'none'; bg.style.backgroundColor = color||'transparent'; }
  bg.classList.toggle('vis', !!(art||color));
}

function syncPlayBtn() {
  document.getElementById('ppIcon').innerHTML = S.playing
    ? `<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>`
    : `<path d="M8 5v14l11-7z"/>`;
}

function syncVinyl() {
  document.getElementById('vinylDisc').style.animationPlayState =
    S.playing ? 'running' : 'paused';
}

/* ──────────────────────────────────────────
   VISUALIZER
────────────────────────────────────────── */
const cvs  = document.getElementById('visualizer');
const vctx = cvs.getContext('2d');

function resizeCvs() {
  cvs.width  = document.getElementById('player').offsetWidth;
  cvs.height = 72;
}
window.addEventListener('resize', resizeCvs);
resizeCvs();

(function vizLoop() {
  const W = cvs.width, H = cvs.height;
  vctx.clearRect(0,0,W,H);

  if (actxReady && S.playing && fftData) {
    analyser.getByteFrequencyData(fftData);
    const n  = fftData.length;
    const bw = Math.max(2, (W - n*2) / n);
    for (let i = 0; i < n; i++) {
      const v  = fftData[i] / 255;
      const bh = Math.max(2, v * H);
      const x  = i * (bw + 2);
      const g  = vctx.createLinearGradient(0, H-bh, 0, H);
      g.addColorStop(0,   `rgba(244,162,38,${v.toFixed(2)})`);
      g.addColorStop(0.55,`rgba(255,107,53,${(v*.6).toFixed(2)})`);
      g.addColorStop(1,   `rgba(255,107,53,.08)`);
      vctx.fillStyle = g;
      vctx.beginPath();
      safeRRect(vctx, x, H-bh, bw, bh, [2,2,0,0]);
      vctx.fill();
    }
  } else {
    // Idle pulse bars
    const n = 32, bw = (W - n*2) / n;
    const t = Date.now() / 950;
    for (let i = 0; i < n; i++) {
      const pulse = Math.sin(t + i * 0.28) * 0.035 + 0.055;
      vctx.fillStyle = `rgba(244,162,38,${pulse.toFixed(3)})`;
      vctx.beginPath();
      safeRRect(vctx, i*(bw+2), H-3, bw, 3, 1);
      vctx.fill();
    }
  }
  requestAnimationFrame(vizLoop);
})();

/* ──────────────────────────────────────────
   KEYBOARD SHORTCUTS
────────────────────────────────────────── */
document.addEventListener('keydown', e => {
  const tag = document.activeElement.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea') return;
  switch(e.code) {
    case 'Space':       e.preventDefault(); togglePlay(); break;
    case 'ArrowLeft':   e.preventDefault(); prev(); break;
    case 'ArrowRight':  e.preventDefault(); next(); break;
    case 'ArrowUp':
      e.preventDefault();
      audio.volume = Math.min(1, audio.volume + 0.05);
      document.getElementById('volumeSlider').value = audio.volume;
      S.savedVol = audio.volume; setVolIcon(audio.volume); break;
    case 'ArrowDown':
      e.preventDefault();
      audio.volume = Math.max(0, audio.volume - 0.05);
      document.getElementById('volumeSlider').value = audio.volume;
      setVolIcon(audio.volume); break;
    case 'KeyM': toggleMute(); break;
    case 'KeyS': toggleShuffle(); break;
    case 'KeyR': cycleRepeat(); break;
    case 'Escape': hideCtx(); closeModal(); break;
  }
});

/* ──────────────────────────────────────────
   EVENT BINDINGS
────────────────────────────────────────── */
document.getElementById('playPauseBtn').addEventListener('click', togglePlay);
document.getElementById('prevBtn').addEventListener('click', prev);
document.getElementById('nextBtn').addEventListener('click', next);
document.getElementById('shuffleBtn').addEventListener('click', toggleShuffle);
document.getElementById('repeatBtn').addEventListener('click', cycleRepeat);
document.getElementById('muteBtn').addEventListener('click', toggleMute);
document.getElementById('modalCancel').addEventListener('click', closeModal);
document.getElementById('modalConfirm').addEventListener('click', confirmEdit);
document.getElementById('modalOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
});
document.getElementById('renameTitle').addEventListener('keydown', e => { if(e.key==='Enter') confirmEdit(); });
document.getElementById('renameArtist').addEventListener('keydown', e => { if(e.key==='Enter') confirmEdit(); });

document.getElementById('clearAllBtn').addEventListener('click', () => {
  if (!S.library.length) return;
  if (!confirm('Remove all songs from the library?')) return;
  S.library.forEach(s => { URL.revokeObjectURL(s.url); if(s.art) URL.revokeObjectURL(s.art); });
  S.library=[]; S.idx=-1; S.playing=false;
  audio.src=''; syncPlayBtn(); syncVinyl(); syncPlayerDisplay(); renderLibrary();
  toast('Library cleared');
});

/* ──────────────────────────────────────────
   FILE DROP / INPUT
────────────────────────────────────────── */
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');

fileInput.addEventListener('change', e => { handleFiles(e.target.files); fileInput.value=''; });

dropZone.addEventListener('dragover',  e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault(); dropZone.classList.remove('dragover');
  handleFiles(e.dataTransfer.files);
});

// Global drop anywhere in the window
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => {
  e.preventDefault();
  if (!e.target.closest('#dropZone')) handleFiles(e.dataTransfer.files);
});

/* ──────────────────────────────────────────
   INIT
────────────────────────────────────────── */
syncPlayBtn();
syncVinyl();
syncRepeatBtn();
syncPlayerDisplay();
renderLibrary();
setVolIcon(1);

// Vinyl starts with animation paused
document.getElementById('vinylDisc').style.animationPlayState = 'paused';