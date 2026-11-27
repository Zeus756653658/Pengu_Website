/**
 * PENGU WEBSITE INTERACTIVE ENGINE
 * Governed by UI-Skills (DESIGN.md, baseline-ui, device-frames, fixing-accessibility)
 */

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initDeviceShowcase();
  initMusicShowcase();
  initLightbox();
  initPlayground();
  initFaqAccordion();
  initMobileNav();
  initCopyButtons();
  initDownloadModal();
  initGitHubReleaseSync();
});

/* ---------------------------------------------------------
   1. Theme Management (Dark / Light with system fallback)
   --------------------------------------------------------- */
function initTheme() {
  const toggleBtn = document.getElementById('theme-toggle');
  if (!toggleBtn) return;

  const savedTheme = localStorage.getItem('pengu-theme');
  const systemPrefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  
  if (savedTheme) {
    document.documentElement.setAttribute('data-theme', savedTheme);
  } else if (systemPrefersLight) {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
  }

  updateThemeIcon();

  toggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('pengu-theme', newTheme);
    updateThemeIcon();
  });

  function updateThemeIcon() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const sunIcon = toggleBtn.querySelector('.icon-sun');
    const moonIcon = toggleBtn.querySelector('.icon-moon');
    
    if (currentTheme === 'light') {
      if (sunIcon) sunIcon.style.display = 'none';
      if (moonIcon) moonIcon.style.display = 'block';
      toggleBtn.setAttribute('aria-label', 'Switch to dark theme');
    } else {
      if (sunIcon) sunIcon.style.display = 'block';
      if (moonIcon) moonIcon.style.display = 'none';
      toggleBtn.setAttribute('aria-label', 'Switch to light theme');
    }
  }
}

/* ---------------------------------------------------------
   2. Device Showcase & Interactive Screen Switcher
   --------------------------------------------------------- */
const SCREEN_DATA = {
  home: {
    src: 'assets/screenshots/home.jpg',
    title: 'Home Screen — Ready Status & Echo Music',
    desc: 'Instant video link bar, MP4/320kbps MP3 cards, FFmpeg Trimmer, Browser sniffer, and Echo Music Player & Dynamic Island launcher.'
  },
  musicPlayer: {
    src: 'assets/screenshots/music-player.jpg',
    title: 'Music Player — Squiggly Wave & Material You',
    desc: 'OPUS • 139 kbps stream badge, animated squiggly wave seekbar, 1.0x speed, A-B Loop, and Sleep timer.'
  },
  musicLyrics: {
    src: 'assets/screenshots/music-lyrics.jpg',
    title: 'Synced Lyrics — Real-Time LRCLIB Engine',
    desc: 'Time-synced scrolling lyrics powered by LRCLIB with ambient artwork backdrop and bottom wave controller.'
  },
  musicSoundFx: {
    src: 'assets/screenshots/music-soundfx.jpg',
    title: 'Echo Sound FX & Player Studio',
    desc: 'Switch Player Look (Apple Music / Material You), Seekbar Style, hardware Android AudioFX EQ presets, and Bass Boost.'
  },
  progress: {
    src: 'assets/screenshots/progress.jpg',
    title: 'Progress Queue & Terminal Access',
    desc: 'Active/Completed download tabs, Idle/Ready status badge, session progress meter, and quick Terminal CLI shortcut.'
  },
  downloads: {
    src: 'assets/screenshots/downloads-storage.jpg',
    title: 'Downloads, Storage & Private Vault',
    desc: 'Real-time storage bar (359.20 MB / 221.15 GB), category filters (All, Videos, MP3, Vault 🔒), and platform sorting.'
  },
  settingsHub: {
    src: 'assets/screenshots/settings-hub.jpg',
    title: 'Settings — Pengu Activity Hub & Private Vault',
    desc: 'v1.2.0 Activity Hub (Saved Files, Library Size, Studio+ Edits), PIN/Fingerprint Private Vault, and System Dynamic Island.'
  },
  format: {
    src: 'assets/screenshots/format-selection.jpg',
    title: 'Format Selection — 4K AV01 & Audio Streams',
    desc: 'Granular stream picker supporting up to 2160p 60fps, AV01/VP9 video, Opus audio, and multilingual subtitles.'
  },
  downloading: {
    src: 'assets/screenshots/recent-downloads.jpg',
    title: 'Active Download — Real-Time Speed & Progress',
    desc: 'Live circular progress meter, bandwidth indicator, pause/resume, and direct stream multiplexing.'
  },
  menu: {
    src: 'assets/screenshots/menu-drawer.jpg',
    title: 'Side Drawer & Power Tools',
    desc: 'Quick access to In-app Browser Downloader, FFmpeg MP3 Trimmer, Cookies Manager, and custom arguments.'
  },
  about: {
    src: 'assets/screenshots/about.jpg',
    title: 'About Screen — Free & Libre Software',
    desc: 'Created by Dev Rayan (com.devrayan.pengu). In-app GitHub auto-updater, zero tracking, and open-source licenses.'
  }
};

let currentScreenKey = 'home';
let currentMusicKey = 'musicPlayer';

function initDeviceShowcase() {
  const screenImg = document.getElementById('device-screen-img');
  const tabButtons = document.querySelectorAll('.device-tabs-nav .device-tab-btn[data-screen]');
  const captionTitle = document.getElementById('device-caption-title');
  const captionDesc = document.getElementById('device-caption-desc');

  if (!screenImg) return;

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetScreen = btn.getAttribute('data-screen');
      if (!targetScreen || targetScreen === currentScreenKey) return;

      tabButtons.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');

      // Auto-center the active tab in the horizontally scrollable bar on mobile
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });

      switchScreen(targetScreen);
    });
  });

  function switchScreen(screenKey) {
    const data = SCREEN_DATA[screenKey];
    if (!data) return;

    currentScreenKey = screenKey;

    // Smooth compositor transition (baseline-ui: max 200ms)
    screenImg.style.opacity = '0';
    screenImg.style.transform = 'scale(0.98)';

    setTimeout(() => {
      screenImg.src = data.src;
      screenImg.alt = data.title;
      screenImg.style.opacity = '1';
      screenImg.style.transform = 'scale(1)';

      if (captionTitle) captionTitle.textContent = data.title;
      if (captionDesc) captionDesc.textContent = data.desc;
    }, 150);
  }
}

/* ---------------------------------------------------------
   2B. Music UI & Echo Sound FX Section Switcher
   --------------------------------------------------------- */
function initMusicShowcase() {
  const musicImg = document.getElementById('music-screen-img');
  const controls = document.querySelectorAll('[data-music-screen]');
  const captionTitle = document.getElementById('music-caption-title');
  const captionDesc = document.getElementById('music-caption-desc');

  if (!musicImg || controls.length === 0) return;

  controls.forEach(ctrl => {
    ctrl.addEventListener('click', () => {
      const targetKey = ctrl.getAttribute('data-music-screen');
      if (!targetKey || targetKey === currentMusicKey) return;
      const data = SCREEN_DATA[targetKey];
      if (!data) return;

      currentMusicKey = targetKey;

      controls.forEach(item => {
        const isMatch = item.getAttribute('data-music-screen') === targetKey;
        item.classList.toggle('active', isMatch);
        item.setAttribute('aria-selected', isMatch ? 'true' : 'false');
      });

      musicImg.style.opacity = '0';
      musicImg.style.transform = 'scale(0.98)';

      setTimeout(() => {
        musicImg.src = data.src;
        musicImg.alt = data.title;
        musicImg.style.opacity = '1';
        musicImg.style.transform = 'scale(1)';

        if (captionTitle) captionTitle.textContent = data.title;
        if (captionDesc) captionDesc.textContent = data.desc;
      }, 150);
    });
  });
}

/* ---------------------------------------------------------
   Shared Accessible Dialog Helpers (fixing-accessibility skill)
   --------------------------------------------------------- */
function getFocusableElements(container) {
  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter(el => el.offsetParent !== null);
}

function setupModalAccessibility(modal, closeBtn, onOpenFocus) {
  let lastTrigger = null;

  function openModal(e) {
    if (e) e.preventDefault();
    lastTrigger = document.activeElement;
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      const target = onOpenFocus ? onOpenFocus() : closeBtn;
      if (target && typeof target.focus === 'function') {
        target.focus({ preventScroll: true });
      }
    });
  }

  function closeModal() {
    if (!modal.classList.contains('active')) return;
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  }

  if (closeBtn) closeBtn.addEventListener('click', closeModal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  modal.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('active')) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeModal();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = getFocusableElements(modal);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  return { openModal, closeModal };
}

/* ---------------------------------------------------------
   3. Lightbox Viewer (Full Resolution Screenshot Inspection)
   --------------------------------------------------------- */
function initLightbox() {
  const modal = document.getElementById('lightbox-modal');
  const modalImg = document.getElementById('lightbox-img');
  const modalCaption = document.getElementById('lightbox-caption');
  const closeBtn = document.getElementById('lightbox-close');
  const zoomTriggers = document.querySelectorAll('.zoom-trigger');

  if (!modal || !modalImg) return;

  const { openModal } = setupModalAccessibility(modal, closeBtn);

  zoomTriggers.forEach(trigger => {
    trigger.addEventListener('click', (e) => {
      const group = trigger.getAttribute('data-lightbox-group');
      const key = group === 'music' ? currentMusicKey : currentScreenKey;
      const data = SCREEN_DATA[key];
      if (!data) return;

      modalImg.src = data.src;
      modalImg.alt = data.title;
      if (modalCaption) modalCaption.textContent = data.title;

      openModal(e);
    });
  });
}

/* ---------------------------------------------------------
   4. Interactive Link Simulator & Format Playground
   --------------------------------------------------------- */
const SAMPLE_MEDIA = {
  yt: {
    url: 'https://youtube.com/watch?v=sample-kalyani-4k',
    title: 'KALYANI (with Shreya Ghoshal) OFFICIAL MUSIC VIDEO | ARJN | KD...',
    author: 'MONEY VERSE RECORDS • 04:47',
    thumb: 'assets/screenshots/format-selection.jpg',
    formats: [
      { tag: 'SUGGESTED', spec: '2160p 4K UHD + Audio', details: '3840x2026 • 218.71 MB • WEBM (AV01 OPUS)', selected: true },
      { tag: 'VIDEO', spec: '1080p FHD (60fps)', details: '1920x1080 • 84.12 MB • MP4 (AVC1 H.264)', selected: false },
      { tag: 'AUDIO', spec: 'Audio Only (Medium Opus)', details: '4.75 MB • 138.8 Kbps • WEBM (OPUS)', selected: false },
      { tag: 'MP3', spec: 'Extracted MP3 (FFmpeg)', details: '10.95 MB • 320 Kbps High Quality', selected: false }
    ],
    subtitles: 'English (India), Spanish, Hindi, French (4 available)'
  },
  ig: {
    url: 'https://instagram.com/reel/avengers-doom-magneto',
    title: 'First look at Doctor Doom vs Magneto | Avengers Doomsday Teaser',
    author: 'Mcu Master • 1.16 MB',
    thumb: 'assets/screenshots/downloads-storage.jpg',
    formats: [
      { tag: 'ORIGINAL', spec: '1080x1920 Vertical HD', details: '1.16 MB • 30fps • MP4 (H.264 + AAC)', selected: true },
      { tag: 'AUDIO ONLY', spec: 'Reel Audio Extract', details: '420 KB • 160 Kbps • M4A', selected: false }
    ],
    subtitles: 'Auto-generated captions available'
  },
  tt: {
    url: 'https://tiktok.com/@creative_artist/video/viral-clip',
    title: 'Viral Motion Graphics Showcase — Clean Render No Watermark',
    author: 'Creative Lab • 14.2 MB',
    thumb: 'assets/screenshots/home.jpg',
    formats: [
      { tag: 'NO WATERMARK', spec: '1080p HD Clean Stream', details: '14.2 MB • 60fps • MP4 (H.264)', selected: true },
      { tag: 'AUDIO ONLY', spec: 'Original Sound MP3', details: '1.8 MB • 320 Kbps', selected: false }
    ],
    subtitles: 'English'
  },
  sc: {
    url: 'https://soundcloud.com/artist/lofi-midnight-vibes',
    title: 'Midnight Chillhop & Lofi Sessions Vol. 4',
    author: 'Dev Vibes Studio • 42:15',
    thumb: 'assets/screenshots/recent-downloads.jpg',
    formats: [
      { tag: 'LOSSLESS', spec: 'Original High-Res Stream', details: '96.8 MB • Opus 160kbps', selected: false },
      { tag: 'MP3 320K', spec: 'Converted 320 Kbps MP3', details: '96.7 MB • 320 Kbps (CBR)', selected: true }
    ],
    subtitles: 'None'
  }
};

function initPlayground() {
  const input = document.getElementById('playground-input');
  const parseBtn = document.getElementById('playground-parse-btn');
  const samplePills = document.querySelectorAll('.sample-pill');
  const resultBox = document.getElementById('parsed-media-box');
  const thumbEl = document.getElementById('parsed-thumb');
  const titleEl = document.getElementById('parsed-title');
  const authorEl = document.getElementById('parsed-author');
  const formatsGrid = document.getElementById('parsed-formats-grid');
  const subsEl = document.getElementById('parsed-subs');

  if (!input || !parseBtn || !resultBox) return;

  samplePills.forEach(pill => {
    pill.addEventListener('click', () => {
      const key = pill.getAttribute('data-sample');
      const data = SAMPLE_MEDIA[key];
      if (!data) return;

      input.value = data.url;
      renderParsedMedia(data);
    });
  });

  parseBtn.addEventListener('click', () => {
    const val = input.value.trim();
    if (!val) {
      input.focus();
      return;
    }

    parseBtn.disabled = true;
    parseBtn.innerHTML = 'Analyzing Streams...';

    setTimeout(() => {
      parseBtn.disabled = false;
      parseBtn.innerHTML = 'Parse Link &rarr;';
      renderParsedMedia(SAMPLE_MEDIA.yt);
    }, 400);
  });

  function renderParsedMedia(item, shouldScroll = true) {
    if (!thumbEl || !titleEl || !authorEl || !formatsGrid) return;

    titleEl.textContent = item.title;
    authorEl.textContent = item.author;
    if (subsEl) subsEl.textContent = item.subtitles;

    formatsGrid.innerHTML = '';
    item.formats.forEach((f, idx) => {
      const card = document.createElement('div');
      card.className = `format-option-card ${f.selected ? 'selected' : ''}`;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', f.selected ? 'true' : 'false');
      card.setAttribute('tabindex', '0');
      
      card.innerHTML = `
        <span class="format-tag">${f.tag}</span>
        <div class="format-specs">${f.spec}</div>
        <div class="format-details">${f.details}</div>
      `;

      card.addEventListener('click', () => {
        document.querySelectorAll('.format-option-card').forEach(c => {
          c.classList.remove('selected');
          c.setAttribute('aria-checked', 'false');
        });
        card.classList.add('selected');
        card.setAttribute('aria-checked', 'true');
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          card.click();
        }
      });

      formatsGrid.appendChild(card);
    });

    resultBox.classList.add('active');
    if (shouldScroll) {
      resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  // Render default sample cards immediately on initial load
  renderParsedMedia(SAMPLE_MEDIA.yt, false);
}

/* ---------------------------------------------------------
   5. FAQ Accordion (Complies with fixing-accessibility)
   --------------------------------------------------------- */
function initFaqAccordion() {
  const faqItems = document.querySelectorAll('.faq-item');

  faqItems.forEach(item => {
    const trigger = item.querySelector('.faq-trigger');
    const body = item.querySelector('.faq-body');

    if (!trigger || !body) return;

    trigger.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');

      // Close other items for a tidy single-open accordion
      faqItems.forEach(other => {
        if (other !== item) {
          other.classList.remove('open');
          const otherTrigger = other.querySelector('.faq-trigger');
          if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
        }
      });

      if (isOpen) {
        item.classList.remove('open');
        trigger.setAttribute('aria-expanded', 'false');
      } else {
        item.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });
}

/* ---------------------------------------------------------
   6. Mobile Navigation Drawer
   --------------------------------------------------------- */
function initMobileNav() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-nav-drawer');

  if (!menuBtn || !drawer) return;

  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isActive = drawer.classList.contains('active');
    if (isActive) {
      drawer.classList.remove('active');
      menuBtn.setAttribute('aria-expanded', 'false');
    } else {
      drawer.classList.add('active');
      menuBtn.setAttribute('aria-expanded', 'true');
    }
  });

  drawer.querySelectorAll('a, button').forEach(item => {
    item.addEventListener('click', () => {
      drawer.classList.remove('active');
      menuBtn.setAttribute('aria-expanded', 'false');
    });
  });

  // Close drawer when tapping anywhere outside or pressing Escape
  document.addEventListener('click', (e) => {
    if (drawer.classList.contains('active') && !drawer.contains(e.target) && !menuBtn.contains(e.target)) {
      drawer.classList.remove('active');
      menuBtn.setAttribute('aria-expanded', 'false');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('active')) {
      drawer.classList.remove('active');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.focus({ preventScroll: true });
    }
  });
}

/* ---------------------------------------------------------
   7. Copy Buttons Feedback
   --------------------------------------------------------- */
function initCopyButtons() {
  const copyButtons = document.querySelectorAll('.copy-btn');

  copyButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const textToCopy = btn.getAttribute('data-copy');
      if (!textToCopy) return;

      navigator.clipboard.writeText(textToCopy).then(() => {
        const originalText = btn.innerHTML;
        btn.innerHTML = '<span>&check; Copied</span>';
        btn.classList.add('copied');

        setTimeout(() => {
          btn.innerHTML = originalText;
          btn.classList.remove('copied');
        }, 2000);
      }).catch(err => {
        console.error('Copy failed: ', err);
      });
    });
  });
}


/* ---------------------------------------------------------
   8. Download Option Popup Modal
   --------------------------------------------------------- */
function initDownloadModal() {
  const modal = document.getElementById('download-modal');
  const closeBtn = document.getElementById('download-modal-close');
  const triggers = document.querySelectorAll('.download-modal-trigger, a[href="#download-modal"], [data-download-modal]');

  if (!modal) return;

  const { openModal } = setupModalAccessibility(modal, closeBtn, () => modal.querySelector('.download-option-item') || closeBtn);
  triggers.forEach(t => t.addEventListener('click', openModal));
}

/* ---------------------------------------------------------
   9. GitHub Release Auto-Sync Engine (Links, Sizes & Version)
   --------------------------------------------------------- */
const PENGU_RELEASE_CONFIG = {
  owner: 'Zeus756653658',
  repo: 'Pengu',
  cacheKey: 'pengu-github-release-cache-v1',
  cacheTtlMs: 5 * 60 * 1000, // 5 minutes cache prevents hitting GitHub API limits
  fetchTimeoutMs: 6000
};

function formatApkSizeMB(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function classifyApkArch(filename) {
  const name = String(filename || '').toLowerCase();
  if (!name.endsWith('.apk')) return null;
  if (name.includes('arm64')) return 'arm64';
  if (name.includes('armeabi') || name.includes('armv7')) return 'armv7';
  if (name.includes('x86_64') || name.includes('amd64')) return 'x86_64';
  if (name.includes('x86')) return 'x86';
  if (name.includes('universal')) return 'universal';
  return 'other';
}

function normalizeReleasePayload(raw) {
  if (!raw || !Array.isArray(raw.assets)) return null;
  const apkAssets = raw.assets
    .filter(a => a && typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk') && a.browser_download_url)
    .map(a => ({
      name: a.name,
      size: Number(a.size) || 0,
      sizeText: formatApkSizeMB(Number(a.size)),
      url: a.browser_download_url,
      arch: classifyApkArch(a.name)
    }));

  if (apkAssets.length === 0) return null;

  const rawTag = String(raw.tag_name || '').trim();
  const cleanVersion = rawTag.replace(/^v/i, '') || '1.2.0';
  return {
    version: cleanVersion,
    vVersion: `v${cleanVersion}`,
    releaseUrl: raw.html_url || `https://github.com/${PENGU_RELEASE_CONFIG.owner}/${PENGU_RELEASE_CONFIG.repo}/releases`,
    assets: apkAssets
  };
}

function createDynamicApkRow(asset) {
  const link = document.createElement('a');
  link.href = asset.url;
  link.className = 'download-option-item';
  link.setAttribute('download', asset.name);
  link.setAttribute('data-dynamic-apk', 'true');

  const info = document.createElement('div');
  info.className = 'download-option-info';

  const header = document.createElement('div');
  header.className = 'download-option-header';

  const archName = document.createElement('span');
  archName.className = 'download-arch-name';
  archName.textContent = asset.name.replace(/\.apk$/i, '');

  const badge = document.createElement('span');
  badge.className = 'download-arch-badge';
  badge.textContent = 'APK BUILD';

  header.appendChild(archName);
  header.appendChild(badge);

  const desc = document.createElement('p');
  desc.className = 'download-option-desc';
  desc.textContent = `Direct GitHub release asset (${asset.name})`;

  info.appendChild(header);
  info.appendChild(desc);

  const meta = document.createElement('div');
  meta.className = 'download-option-meta';

  const sizeTag = document.createElement('span');
  sizeTag.className = 'download-size-tag tabular-nums';
  sizeTag.textContent = asset.sizeText || 'APK';

  const actionBtn = document.createElement('span');
  actionBtn.className = 'download-action-btn';
  actionBtn.innerHTML = `
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
      <polyline points="7 10 12 15 17 10"></polyline>
      <line x1="12" y1="15" x2="12" y2="3"></line>
    </svg>
    <span>Download</span>
  `;

  meta.appendChild(sizeTag);
  meta.appendChild(actionBtn);
  link.appendChild(info);
  link.appendChild(meta);
  return link;
}

function applyReleaseToDOM(release) {
  if (!release || !release.assets || release.assets.length === 0) return;

  const byArch = {};
  const extraAssets = [];

  for (const asset of release.assets) {
    if (asset.arch && asset.arch !== 'other' && !byArch[asset.arch]) {
      byArch[asset.arch] = asset;
    } else if (asset.arch === 'other') {
      extraAssets.push(asset);
    }
  }

  // Fallback for primary universal button if universal APK is absent in future builds
  const primaryAsset = byArch.universal || byArch.arm64 || release.assets[0];
  if (primaryAsset && !byArch.universal) {
    byArch.universal = primaryAsset;
  }

  // 1. Update all version labels
  document.querySelectorAll('[data-release-version]').forEach(el => {
    el.textContent = release.version;
  });
  document.querySelectorAll('[data-release-v-version]').forEach(el => {
    el.textContent = release.vVersion;
  });
  document.querySelectorAll('[data-release-url]').forEach(el => {
    el.setAttribute('href', release.releaseUrl);
  });

  // 2. Update all APK download links (Hero, Header, Drawer, Sticky Bar, Download Section & Modal)
  const modalBody = document.getElementById('download-modal-body');
  if (modalBody) {
    modalBody.querySelectorAll('[data-dynamic-apk="true"]').forEach(el => el.remove());
  }

  document.querySelectorAll('a[data-apk-arch]').forEach(link => {
    const arch = link.getAttribute('data-apk-arch');
    const asset = byArch[arch];
    const isModalRow = link.classList.contains('download-option-item');

    if (asset) {
      link.setAttribute('href', asset.url);
      link.setAttribute('download', asset.name);
      if (isModalRow) link.hidden = false;
    } else if (isModalRow) {
      link.hidden = true;
    }
  });

  // Append any extra unlisted APK assets dynamically into modal body
  if (modalBody && extraAssets.length > 0) {
    for (const extra of extraAssets) {
      modalBody.appendChild(createDynamicApkRow(extra));
    }
  }

  // 3. Update all live APK size labels
  document.querySelectorAll('[data-apk-size]').forEach(el => {
    const arch = el.getAttribute('data-apk-size');
    const asset = byArch[arch];
    if (asset && asset.sizeText) {
      el.textContent = asset.sizeText;
    }
  });

  // 4. Sync JSON-LD softwareVersion metadata cleanly
  const ldScript = document.querySelector('script[type="application/ld+json"]');
  if (ldScript) {
    try {
      const ld = JSON.parse(ldScript.textContent);
      ld.softwareVersion = release.version;
      ldScript.textContent = JSON.stringify(ld, null, 2);
    } catch (_) {
      // Ignore invalid JSON-LD edits
    }
  }
}

async function fetchLatestGitHubRelease() {
  const { owner, repo, fetchTimeoutMs } = PENGU_RELEASE_CONFIG;
  const headers = { Accept: 'application/vnd.github+json' };
  const endpoints = [
    `https://api.github.com/repos/${owner}/${repo}/releases/latest`,
    `https://api.github.com/repos/${owner}/${repo}/releases?per_page=1`
  ];

  for (const url of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), fetchTimeoutMs);
    try {
      const res = await fetch(url, { headers, signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const json = await res.json();
      const raw = Array.isArray(json) ? json[0] : json;
      const normalized = normalizeReleasePayload(raw);
      if (normalized) return normalized;
    } catch (_) {
      clearTimeout(timer);
    }
  }
  return null;
}

function initGitHubReleaseSync() {
  let cachedEntry = null;
  try {
    const rawCache = localStorage.getItem(PENGU_RELEASE_CONFIG.cacheKey);
    if (rawCache) {
      cachedEntry = JSON.parse(rawCache);
    }
  } catch (_) {
    cachedEntry = null;
  }

  if (cachedEntry && cachedEntry.release) {
    applyReleaseToDOM(cachedEntry.release);
    if (Date.now() - (cachedEntry.fetchedAt || 0) < PENGU_RELEASE_CONFIG.cacheTtlMs) {
      return;
    }
  }

  fetchLatestGitHubRelease().then(liveRelease => {
    if (!liveRelease) return;
    applyReleaseToDOM(liveRelease);
    try {
      localStorage.setItem(
        PENGU_RELEASE_CONFIG.cacheKey,
        JSON.stringify({ fetchedAt: Date.now(), release: liveRelease })
      );
    } catch (_) {
      // Ignore storage quota errors in private browsing
    }
  });
}
