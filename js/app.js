/**
 * PENGU WEBSITE INTERACTIVE ENGINE
 * Governed by UI-Skills (DESIGN.md, baseline-ui, device-frames, fixing-accessibility)
 */

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initDeviceShowcase();
  initLightbox();
  initPlayground();
  initFaqAccordion();
  initMobileNav();
  initCopyButtons();
  initDownloadModal();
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
    title: 'Home Screen — Fast Paste & Format Cards',
    desc: 'Instant video link detection with dedicated shortcuts for MP4, 320kbps MP3, In-app Browser, and FFmpeg tools.'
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
  progress: {
    src: 'assets/screenshots/progress.jpg',
    title: 'Progress Queue & Terminal CLI',
    desc: 'Live download tasks with queue manager and direct terminal access for custom yt-dlp parameters.'
  },
  downloads: {
    src: 'assets/screenshots/downloads-storage.jpg',
    title: 'Organized Library & Storage Analytics',
    desc: 'Real-time disk storage gauge (e.g. 343 MB / 221 GB) and automatic categorization by YouTube, Instagram, and Facebook.'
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

function initDeviceShowcase() {
  const screenImg = document.getElementById('device-screen-img');
  const tabButtons = document.querySelectorAll('.device-tab-btn');
  const captionTitle = document.getElementById('device-caption-title');
  const captionDesc = document.getElementById('device-caption-desc');

  if (!screenImg) return;

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetScreen = btn.getAttribute('data-screen');
      if (!targetScreen || targetScreen === currentScreenKey) return;

      tabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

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
      const data = SCREEN_DATA[currentScreenKey];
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

  function renderParsedMedia(item) {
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
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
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
