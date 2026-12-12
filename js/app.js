/**
 * PENGU WEBSITE INTERACTIVE ENGINE
 * Governed by UI-Skills (DESIGN.md, baseline-ui, device-frames, fixing-accessibility, fixing-motion-performance)
 */

const MOTION_EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const MOTION_EASE_IN = 'cubic-bezier(0.4, 0, 1, 1)';
const activeMotionHandles = new WeakMap();

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Runs an interruptible Web Animations API transition on a single element. */
function runMotion(el, keyframes, options) {
  if (!el || typeof el.animate !== 'function' || prefersReducedMotion()) return null;
  const prev = activeMotionHandles.get(el);
  if (prev) {
    try {
      prev.cancel();
    } catch (_) {
      // Ignore already finished animations
    }
  }
  const anim = el.animate(keyframes, {
    duration: 200,
    easing: MOTION_EASE_OUT,
    fill: 'none',
    ...options
  });
  activeMotionHandles.set(el, anim);
  anim.addEventListener('finish', () => {
    if (activeMotionHandles.get(el) === anim) activeMotionHandles.delete(el);
  }, { once: true });
  return anim;
}

const preloadedScreens = new Set();

function preloadScreenSrc(src) {
  if (!src || preloadedScreens.has(src)) return;
  preloadedScreens.add(src);
  const img = new Image();
  img.src = src;
}

/** Cancel any active WAAPI motion handle safely on an element. */
function cancelMotion(el) {
  if (!el) return;
  const prev = activeMotionHandles.get(el);
  if (prev) {
    try {
      prev.cancel();
    } catch (_) {
      // Ignore completed animation handles
    }
    activeMotionHandles.delete(el);
  }
}

/** Shared horizontal native-app swipe pager + keyboard/button/tab controller. */
function createSwipeShowcase({
  stageEl,
  imgEl,
  keys,
  captionTitle = null,
  captionDesc = null,
  counterEl = null,
  usePeek = true,
  onSelect = null
}) {
  if (!stageEl || !imgEl || !Array.isArray(keys) || keys.length === 0) return null;

  let peekImg = null;
  if (usePeek) {
    peekImg = document.createElement('img');
    peekImg.className = `${imgEl.className} device-screen-peek`;
    peekImg.src = imgEl.getAttribute('src') || 'assets/screenshots/home.jpg';
    peekImg.alt = '';
    peekImg.setAttribute('aria-hidden', 'true');
    peekImg.draggable = false;
    imgEl.insertAdjacentElement('afterend', peekImg);
  }

  let activeIndex = 0;
  let transitionToken = 0;

  function updateMeta(index, animateCaption = true) {
    const key = keys[index];
    const data = SCREEN_DATA[key];
    if (!data) return;

    if (counterEl) {
      counterEl.textContent = `${index + 1} / ${keys.length}`;
    }

    if (captionTitle) {
      captionTitle.textContent = data.title;
      if (animateCaption) {
        runMotion(captionTitle, [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], { duration: 180, easing: MOTION_EASE_OUT });
      }
    }

    if (captionDesc) {
      captionDesc.textContent = data.desc;
      if (animateCaption) {
        runMotion(captionDesc, [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], { duration: 210, delay: 25, fill: 'backwards', easing: MOTION_EASE_OUT });
      }
    }

    // Warm neighboring screenshots cleanly for instant hand swipes
    preloadScreenSrc(SCREEN_DATA[keys[(index + 1) % keys.length]]?.src);
    preloadScreenSrc(SCREEN_DATA[keys[(index - 1 + keys.length) % keys.length]]?.src);
  }

  function resetDragStyles() {
    cancelMotion(imgEl);
    cancelMotion(peekImg);
    imgEl.style.transform = '';
    imgEl.style.opacity = '';
    if (peekImg) {
      peekImg.style.transform = '';
      peekImg.style.opacity = '0';
    }
  }

  function commitIndex(nextIndex, shouldNotify = true) {
    const prevIndex = activeIndex;
    activeIndex = ((nextIndex % keys.length) + keys.length) % keys.length;
    const data = SCREEN_DATA[keys[activeIndex]];
    if (data) {
      imgEl.src = data.src;
      imgEl.alt = data.title;
    }
    resetDragStyles();
    updateMeta(activeIndex, shouldNotify);
    if (shouldNotify && typeof onSelect === 'function') {
      onSelect(keys[activeIndex], activeIndex, prevIndex);
    }
  }

  function goTo(targetIndex, explicitDirection = 0) {
    const wrappedTarget = ((targetIndex % keys.length) + keys.length) % keys.length;
    if (wrappedTarget === activeIndex) return;

    const dir = explicitDirection !== 0
      ? explicitDirection
      : (wrappedTarget > activeIndex ? 1 : -1);
    const targetData = SCREEN_DATA[keys[wrappedTarget]];
    if (!targetData) return;

    const token = ++transitionToken;
    resetDragStyles();

    if (prefersReducedMotion() || typeof imgEl.animate !== 'function') {
      commitIndex(wrappedTarget, true);
      return;
    }

    const width = stageEl.clientWidth || 300;
    if (peekImg) {
      peekImg.src = targetData.src;
      peekImg.style.opacity = '1';

      const prevIndex = activeIndex;
      activeIndex = wrappedTarget;
      updateMeta(activeIndex, true);
      if (typeof onSelect === 'function') {
        onSelect(keys[activeIndex], activeIndex, prevIndex);
      }

      runMotion(imgEl, [
        { transform: 'translate3d(0, 0, 0)' },
        { transform: `translate3d(${-dir * width}px, 0, 0)` }
      ], { duration: 240, easing: MOTION_EASE_OUT });

      const inAnim = runMotion(peekImg, [
        { transform: `translate3d(${dir * width}px, 0, 0)` },
        { transform: 'translate3d(0, 0, 0)' }
      ], { duration: 240, easing: MOTION_EASE_OUT });

      if (inAnim) {
        inAnim.addEventListener('finish', () => {
          if (transitionToken !== token) return;
          imgEl.src = targetData.src;
          imgEl.alt = targetData.title;
          resetDragStyles();
        }, { once: true });
      } else {
        imgEl.src = targetData.src;
        imgEl.alt = targetData.title;
        resetDragStyles();
      }
      return;
    }

    // Single-image slide crossfade (e.g. responsive variable-aspect Lightbox)
    const exitAnim = runMotion(imgEl, [
      { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      { opacity: 0, transform: `translate3d(${-dir * 28}px, 0, 0)` }
    ], { duration: 100, easing: MOTION_EASE_IN });

    const finishSwap = () => {
      if (transitionToken !== token) return;
      commitIndex(wrappedTarget, true);
      runMotion(imgEl, [
        { opacity: 0, transform: `translate3d(${dir * 28}px, 0, 0)` },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ], { duration: 220, easing: MOTION_EASE_OUT });
    };

    if (exitAnim) {
      exitAnim.addEventListener('finish', finishSwap, { once: true });
    } else {
      finishSwap();
    }
  }

  // Real-time 1:1 Pointer (Finger Touch & Mouse Drag) Swipe Handler
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let dragWidth = 300;
  let isHorizontalDrag = false;
  let dragAbandoned = false;
  let lastDx = 0;
  let lastStep = 0;

  function endDragTracking() {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    if (pointerId !== null) {
      try {
        if (stageEl.hasPointerCapture(pointerId)) stageEl.releasePointerCapture(pointerId);
      } catch (_) {
        // Ignore if pointer capture already released
      }
    }
    stageEl.classList.remove('is-dragging');
    pointerId = null;
  }

  function onPointerMove(e) {
    if (e.pointerId !== pointerId || dragAbandoned) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!isHorizontalDrag) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        dragAbandoned = true;
        endDragTracking();
        return;
      }
      if (Math.abs(dx) < 8) return;

      isHorizontalDrag = true;
      transitionToken++;
      cancelMotion(imgEl);
      cancelMotion(peekImg);
      stageEl.classList.add('is-dragging');
      try {
        stageEl.setPointerCapture(pointerId);
      } catch (_) {
        // Fallback to window listeners safely
      }
    }

    lastDx = Math.max(-dragWidth, Math.min(dragWidth, dx));
    const step = lastDx < 0 ? 1 : -1;

    if (peekImg) {
      if (step !== lastStep) {
        lastStep = step;
        const neighborIdx = (activeIndex + step + keys.length) % keys.length;
        const neighborData = SCREEN_DATA[keys[neighborIdx]];
        if (neighborData) {
          peekImg.src = neighborData.src;
          peekImg.style.opacity = '1';
        }
      }
      imgEl.style.transform = `translate3d(${lastDx}px, 0, 0)`;
      peekImg.style.transform = `translate3d(${step * dragWidth + lastDx}px, 0, 0)`;
    } else {
      const ratio = Math.min(Math.abs(lastDx) / 360, 0.45);
      imgEl.style.transform = `translate3d(${lastDx}px, 0, 0)`;
      imgEl.style.opacity = String(1 - ratio);
    }
  }

  function finalizeSwipe(cancelled = false) {
    const wasDragging = isHorizontalDrag;
    const dx = lastDx;
    const step = dx < 0 ? 1 : -1;
    const elapsed = Math.max(1, performance.now() - startTime);
    const velocity = Math.abs(dx) / elapsed;
    const shouldCommit = !cancelled && wasDragging && (
      Math.abs(dx) >= Math.min(54, dragWidth * 0.18) ||
      (velocity >= 0.3 && Math.abs(dx) >= 18)
    );

    isHorizontalDrag = false;
    dragAbandoned = false;
    lastDx = 0;
    lastStep = 0;
    endDragTracking();

    if (!wasDragging) return;

    stageEl.dataset.suppressClickUntil = String(Date.now() + 340);
    const token = ++transitionToken;

    if (shouldCommit) {
      const targetIndex = (activeIndex + step + keys.length) % keys.length;
      const targetData = SCREEN_DATA[keys[targetIndex]];
      if (!targetData) {
        resetDragStyles();
        return;
      }

      if (prefersReducedMotion() || typeof imgEl.animate !== 'function') {
        commitIndex(targetIndex, true);
        return;
      }

      if (peekImg) {
        const prevIndex = activeIndex;
        activeIndex = targetIndex;
        updateMeta(activeIndex, true);
        if (typeof onSelect === 'function') {
          onSelect(keys[activeIndex], activeIndex, prevIndex);
        }

        runMotion(imgEl, [
          { transform: `translate3d(${dx}px, 0, 0)` },
          { transform: `translate3d(${-step * dragWidth}px, 0, 0)` }
        ], { duration: 220, easing: MOTION_EASE_OUT });

        const commitAnim = runMotion(peekImg, [
          { transform: `translate3d(${step * dragWidth + dx}px, 0, 0)` },
          { transform: 'translate3d(0, 0, 0)' }
        ], { duration: 220, easing: MOTION_EASE_OUT });

        if (commitAnim) {
          commitAnim.addEventListener('finish', () => {
            if (transitionToken !== token) return;
            imgEl.src = targetData.src;
            imgEl.alt = targetData.title;
            resetDragStyles();
          }, { once: true });
        } else {
          imgEl.src = targetData.src;
          imgEl.alt = targetData.title;
          resetDragStyles();
        }
      } else {
        const currentOpacity = imgEl.style.opacity || '1';
        const outAnim = runMotion(imgEl, [
          { opacity: currentOpacity, transform: `translate3d(${dx}px, 0, 0)` },
          { opacity: 0, transform: `translate3d(${-step * 60}px, 0, 0)` }
        ], { duration: 110, easing: MOTION_EASE_IN });

        const swapIn = () => {
          if (transitionToken !== token) return;
          commitIndex(targetIndex, true);
          runMotion(imgEl, [
            { opacity: 0, transform: `translate3d(${step * 32}px, 0, 0)` },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' }
          ], { duration: 220, easing: MOTION_EASE_OUT });
        };

        if (outAnim) outAnim.addEventListener('finish', swapIn, { once: true });
        else swapIn();
      }
      return;
    }

    // Rubber-band snap back if swipe threshold wasn't reached
    if (prefersReducedMotion() || typeof imgEl.animate !== 'function') {
      resetDragStyles();
      return;
    }

    if (peekImg) {
      runMotion(peekImg, [
        { transform: `translate3d(${step * dragWidth + dx}px, 0, 0)` },
        { transform: `translate3d(${step * dragWidth}px, 0, 0)` }
      ], { duration: 180, easing: MOTION_EASE_OUT });
    }

    const snapAnim = runMotion(imgEl, [
      { transform: `translate3d(${dx}px, 0, 0)`, opacity: imgEl.style.opacity || '1' },
      { transform: 'translate3d(0, 0, 0)', opacity: '1' }
    ], { duration: 180, easing: MOTION_EASE_OUT });

    if (snapAnim) {
      snapAnim.addEventListener('finish', () => {
        if (transitionToken === token) resetDragStyles();
      }, { once: true });
    } else {
      resetDragStyles();
    }
  }

  function onPointerUp(e) {
    if (e.pointerId !== pointerId) return;
    finalizeSwipe(false);
  }

  function onPointerCancel(e) {
    if (e.pointerId !== pointerId) return;
    finalizeSwipe(true);
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    startTime = performance.now();
    dragWidth = stageEl.clientWidth || 300;
    isHorizontalDrag = false;
    dragAbandoned = false;
    lastDx = 0;
    lastStep = 0;
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
  });

  stageEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goTo(activeIndex - 1, -1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goTo(activeIndex + 1, 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      stageEl.click();
    }
  });

  updateMeta(0, false);

  return {
    getIndex: () => activeIndex,
    setKeys: (newKeys, startKey) => {
      if (!Array.isArray(newKeys) || newKeys.length === 0) return;
      keys = newKeys;
      const foundIdx = keys.indexOf(startKey);
      commitIndex(foundIdx >= 0 ? foundIdx : 0, false);
    },
    setIndexImmediate: (targetKeyOrIndex, notify = false) => {
      const idx = typeof targetKeyOrIndex === 'number'
        ? targetKeyOrIndex
        : keys.indexOf(targetKeyOrIndex);
      commitIndex(idx >= 0 ? idx : 0, notify);
    },
    goTo,
    prev: () => goTo(activeIndex - 1, -1),
    next: () => goTo(activeIndex + 1, 1)
  };
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initMotionSystem();
  initCartoonExperience();
  initDeviceShowcase();
  initHybridScrollStory();
  initMobileFolderGallery();
  initMusicShowcase();
  initLightbox();
  initPlayground();
  initFaqAccordion();
  initMobileNav();
  initCopyButtons();
  initApkAutoSuggestion();
  initGitHubReleaseSync();
});

/* ---------------------------------------------------------
   1. Theme Management (Dark / Light with Icon Morph)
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

  updateThemeIcon(false);

  toggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';

    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('pengu-theme', newTheme);
    updateThemeIcon(true);
  });

  function updateThemeIcon(shouldAnimate) {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const sunIcon = toggleBtn.querySelector('.icon-sun');
    const moonIcon = toggleBtn.querySelector('.icon-moon');
    const incomingIcon = currentTheme === 'light' ? moonIcon : sunIcon;

    if (currentTheme === 'light') {
      if (sunIcon) sunIcon.style.display = 'none';
      if (moonIcon) moonIcon.style.display = 'block';
      toggleBtn.setAttribute('aria-label', 'Switch to dark theme');
    } else {
      if (sunIcon) sunIcon.style.display = 'block';
      if (moonIcon) moonIcon.style.display = 'none';
      toggleBtn.setAttribute('aria-label', 'Switch to light theme');
    }

    if (shouldAnimate && incomingIcon) {
      runMotion(incomingIcon, [
        { opacity: 0, transform: 'scale(0.55) rotate(-32deg)' },
        { opacity: 1, transform: 'scale(1) rotate(0deg)' }
      ], { duration: 200, easing: MOTION_EASE_OUT });
    }
  }
}

/* ---------------------------------------------------------
   2. Device Showcase & Interactive Screen Switcher
   --------------------------------------------------------- */
const SCREEN_DATA = {
  home: {
    src: 'assets/screenshots/home.jpg',
    title: 'Home Screen — Ready Status & Music Player',
    desc: 'Instant video link bar, MP4/320kbps MP3 cards, FFmpeg Trimmer, Browser sniffer, and Music Player & Dynamic Island launcher.'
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
    title: 'Sound FX & Player Studio',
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
  const stageEl = document.getElementById('device-screen-stage');
  const screenImg = document.getElementById('device-screen-img');
  const tabButtons = Array.from(document.querySelectorAll('.device-tabs-nav .device-tab-btn[data-screen]'));
  const captionTitle = document.getElementById('device-caption-title');
  const captionDesc = document.getElementById('device-caption-desc');
  const counterEl = document.getElementById('device-pager-counter');
  const prevBtn = document.getElementById('device-prev-btn');
  const nextBtn = document.getElementById('device-next-btn');

  if (!stageEl || !screenImg || tabButtons.length === 0) return;

  const keys = tabButtons.map(btn => btn.getAttribute('data-screen')).filter(Boolean);

  function syncActiveTab(targetIdx, prevIdx) {
    const prevBtnEl = tabButtons[prevIdx];
    const prevRect = prevBtnEl ? prevBtnEl.getBoundingClientRect() : null;
    const nextTab = tabButtons[targetIdx];
    if (!nextTab) return;

    currentScreenKey = keys[targetIdx];
    tabButtons.forEach((b, i) => {
      const isActive = i === targetIdx;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    if (prevRect && prevBtnEl !== nextTab) {
      const nextRect = nextTab.getBoundingClientRect();
      if (Math.abs(prevRect.top - nextRect.top) < 8) {
        const dx = Math.max(-28, Math.min(28, prevRect.left - nextRect.left));
        runMotion(nextTab, [
          { transform: `translateX(${dx}px) scale(0.96)` },
          { transform: 'translateX(0) scale(1)' }
        ], { duration: 200, easing: MOTION_EASE_OUT });
      }
    }

    const tabNav = nextTab.parentElement;
    if (tabNav && tabNav.scrollWidth > tabNav.clientWidth) {
      const targetLeft = nextTab.offsetLeft - tabNav.clientWidth / 2 + nextTab.clientWidth / 2;
      tabNav.scrollTo({ left: Math.max(0, targetLeft), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  }

  const pager = createSwipeShowcase({
    stageEl,
    imgEl: screenImg,
    keys,
    captionTitle,
    captionDesc,
    counterEl,
    usePeek: true,
    onSelect: (_, idx, prevIdx) => syncActiveTab(idx, prevIdx)
  });

  if (!pager) return;

  tabButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      window.__penguHeroManualLock = true;
      pager.goTo(idx);
    });
  });

  if (prevBtn) prevBtn.addEventListener('click', () => {
    window.__penguHeroManualLock = true;
    pager.prev();
  });
  if (nextBtn) nextBtn.addEventListener('click', () => {
    window.__penguHeroManualLock = true;
    pager.next();
  });

  window.__penguSetStoryPhoneScreen = (key) => {
    if (key !== currentScreenKey && typeof pager.setIndexImmediate === 'function') {
      pager.setIndexImmediate(key, true);
    }
  };
}

/* ---------------------------------------------------------
   2B. Music UI & AudioFX Section Switcher
   --------------------------------------------------------- */
function initMusicShowcase() {
  const stageEl = document.getElementById('music-screen-stage');
  const musicImg = document.getElementById('music-screen-img');
  const controls = Array.from(document.querySelectorAll('[data-music-screen]'));
  const captionTitle = document.getElementById('music-caption-title');
  const captionDesc = document.getElementById('music-caption-desc');
  const counterEl = document.getElementById('music-pager-counter');
  const prevBtn = document.getElementById('music-prev-btn');
  const nextBtn = document.getElementById('music-next-btn');

  if (!stageEl || !musicImg || controls.length === 0) return;

  const keys = Array.from(new Set(controls.map(c => c.getAttribute('data-music-screen')).filter(Boolean)));

  function syncMusicControls(key) {
    currentMusicKey = key;
    controls.forEach(item => {
      const isMatch = item.getAttribute('data-music-screen') === key;
      item.classList.toggle('active', isMatch);
      item.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });
  }

  const pager = createSwipeShowcase({
    stageEl,
    imgEl: musicImg,
    keys,
    captionTitle,
    captionDesc,
    counterEl,
    usePeek: true,
    onSelect: (key) => syncMusicControls(key)
  });

  if (!pager) return;

  controls.forEach(ctrl => {
    ctrl.addEventListener('click', () => {
      const idx = keys.indexOf(ctrl.getAttribute('data-music-screen'));
      if (idx >= 0) pager.goTo(idx);
    });
  });

  if (prevBtn) prevBtn.addEventListener('click', () => pager.prev());
  if (nextBtn) nextBtn.addEventListener('click', () => pager.next());
}

/* ---------------------------------------------------------
   Shared Accessible Dialog Helpers (fixing-accessibility skill)
   --------------------------------------------------------- */
function getFocusableElements(container) {
  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter(el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
}

function setupModalAccessibility(modal, closeBtn, onOpenFocus) {
  let lastTrigger = null;

  function openModal(e) {
    if (e) e.preventDefault();
    lastTrigger = document.activeElement;
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    const focusModalTarget = () => {
      if (!modal.classList.contains('active')) return;
      const requested = onOpenFocus ? onOpenFocus() : closeBtn;
      const target = (requested && typeof requested.focus === 'function' && requested.tabIndex >= 0)
        ? requested
        : (getFocusableElements(modal)[0] || closeBtn);
      if (target && typeof target.focus === 'function') {
        void modal.offsetHeight;
        target.focus({ preventScroll: true });
      }
    };

    void modal.offsetHeight;
    focusModalTarget();

    if (!modal.contains(document.activeElement)) {
      requestAnimationFrame(() => {
        if (modal.classList.contains('active') && !modal.contains(document.activeElement)) {
          focusModalTarget();
        }
      });
      setTimeout(() => {
        if (modal.classList.contains('active') && !modal.contains(document.activeElement)) {
          focusModalTarget();
        }
      }, 30);
    }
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

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('active')) {
      closeModal();
    }
  });

  modal.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('active')) return;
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
  const stageEl = document.getElementById('lightbox-stage');
  const modalImg = document.getElementById('lightbox-img');
  const modalCaption = document.getElementById('lightbox-caption');
  const closeBtn = document.getElementById('lightbox-close');
  const prevBtn = document.getElementById('lightbox-prev');
  const nextBtn = document.getElementById('lightbox-next');
  const zoomTriggers = document.querySelectorAll('.zoom-trigger');

  if (!modal || !modalImg || !stageEl) return;

  const { openModal } = setupModalAccessibility(modal, closeBtn);

  const heroKeys = Array.from(document.querySelectorAll('.device-tabs-nav .device-tab-btn[data-screen]'))
    .map(b => b.getAttribute('data-screen')).filter(Boolean);
  const musicKeys = ['musicPlayer', 'musicLyrics', 'musicSoundFx'];

  const lightboxPager = createSwipeShowcase({
    stageEl,
    imgEl: modalImg,
    keys: heroKeys.length ? heroKeys : Object.keys(SCREEN_DATA),
    captionTitle: modalCaption,
    usePeek: false
  });

  if (prevBtn && lightboxPager) prevBtn.addEventListener('click', () => lightboxPager.prev());
  if (nextBtn && lightboxPager) nextBtn.addEventListener('click', () => lightboxPager.next());

  document.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('active') || !lightboxPager) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      lightboxPager.prev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      lightboxPager.next();
    }
  });

  if (lightboxPager) {
    window.__penguOpenLightboxWithKeys = (customKeys, activeKey, evt) => {
      if (Array.isArray(customKeys) && customKeys.length) {
        lightboxPager.setKeys(customKeys, activeKey || customKeys[0]);
      }
      openModal(evt);
    };
  }

  zoomTriggers.forEach(trigger => {
    trigger.addEventListener('click', (e) => {
      if (Number(trigger.dataset.suppressClickUntil || 0) > Date.now()) {
        e.preventDefault();
        return;
      }

      const group = trigger.getAttribute('data-lightbox-group');
      const isMusic = group === 'music';
      const activeKey = isMusic ? currentMusicKey : currentScreenKey;
      const keys = isMusic ? musicKeys : (heroKeys.length ? heroKeys : Object.keys(SCREEN_DATA));

      if (lightboxPager) {
        lightboxPager.setKeys(keys, activeKey);
      }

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
        runMotion(card, [
          { transform: 'scale(0.975)' },
          { transform: 'scale(1)' }
        ], { duration: 160, easing: MOTION_EASE_OUT });
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          card.click();
        }
      });

      formatsGrid.appendChild(card);

      if (shouldScroll) {
        runMotion(card, [
          { opacity: 0, transform: 'translateY(8px) scale(0.97)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ], { duration: 220, delay: Math.min(idx * 45, 180), fill: 'backwards', easing: MOTION_EASE_OUT });
      }
    });

    resultBox.classList.add('active');
    if (shouldScroll) {
      runMotion(resultBox, [
        { opacity: 0, transform: 'translateY(8px) scale(0.985)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' }
      ], { duration: 210, easing: MOTION_EASE_OUT });
      resultBox.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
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
    const defaultHtml = btn.innerHTML;
    let resetTimer = null;

    btn.addEventListener('click', () => {
      const textToCopy = btn.getAttribute('data-copy');
      if (!textToCopy) return;

      navigator.clipboard.writeText(textToCopy).then(() => {
        if (resetTimer) clearTimeout(resetTimer);
        btn.innerHTML = '<span style="display:inline-flex;align-items:center;gap:4px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>Copied</span>';
        btn.classList.add('copied');

        const labelEl = btn.firstElementChild;
        runMotion(labelEl, [
          { opacity: 0, transform: 'translateY(5px) scale(0.9)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ], { duration: 180, easing: MOTION_EASE_OUT });

        resetTimer = setTimeout(() => {
          btn.innerHTML = defaultHtml;
          btn.classList.remove('copied');
          runMotion(btn.firstElementChild || btn, [
            { opacity: 0, transform: 'translateY(-4px) scale(0.94)' },
            { opacity: 1, transform: 'translateY(0) scale(1)' }
          ], { duration: 160, easing: MOTION_EASE_OUT });
        }, 2000);
      }).catch(err => {
        console.error('Copy failed: ', err);
      });
    });
  });
}


/* ---------------------------------------------------------
   8. Smart Device & Architecture Auto-Suggestion Engine
   --------------------------------------------------------- */
const APK_ARCH_META = {
  arm64: {
    name: 'ARM64-v8a',
    shortLabel: 'Modern Android Phone (64-bit)',
    presetReason: 'Best fit for 90%+ modern Android 8–15 phones (Samsung, Pixel, OnePlus, Xiaomi) — smallest & fastest native install.'
  },
  armv7: {
    name: 'ARMeabi-v7a',
    shortLabel: 'Older Android Phone (32-bit)',
    presetReason: 'Lightweight 32-bit ARM build tuned for older Android devices and entry-level chipsets.'
  },
  x86_64: {
    name: 'x86_64',
    shortLabel: '64-bit PC Emulator / ChromeOS',
    presetReason: 'Built for 64-bit x86 Android emulators (BlueStacks, LDPlayer, Nox, WSA) and Chromebooks.'
  },
  x86: {
    name: 'x86',
    shortLabel: '32-bit x86 Emulator / VM',
    presetReason: 'Dedicated 32-bit x86 build for legacy virtual machines and older PC emulators.'
  }
};

function getArchFromClientHints(architecture, bitness) {
  const cpu = String(architecture || '').toLowerCase();
  const is32Bit = String(bitness || '') === '32';

  if (cpu === 'arm' || cpu === 'arm64' || cpu === 'aarch64') {
    return is32Bit ? 'armv7' : 'arm64';
  }
  if (cpu === 'x86' || /^i[3-6]86$/.test(cpu)) {
    return is32Bit ? 'x86' : 'x86_64';
  }
  return null;
}

function getArchFromUserAgent(combo) {
  if (/armv7|armeabi-v7a|armv6/i.test(combo)) return 'armv7';
  if (/arm64|aarch64|armv8/i.test(combo)) return 'arm64';
  if (/x86_64|x64|amd64/i.test(combo)) return 'x86_64';
  if (/\b(i686|i386|x86)\b/i.test(combo)) return 'x86';
  return null;
}

function detectVisitorDeviceSync() {
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const combo = `${ua} ${platform}`;

  if (/Android/i.test(ua)) {
    if (/x86_64|x64|amd64/i.test(combo)) {
      return {
        arch: 'x86_64',
        deviceChip: 'Android (x86_64)',
        reason: 'Detected 64-bit x86 Android hardware — direct x86_64 APK avoids translation lag.'
      };
    }
    if (/\b(i686|i386|x86)\b/i.test(combo)) {
      return {
        arch: 'x86',
        deviceChip: 'Android (32-bit x86)',
        reason: 'Detected 32-bit x86 Android environment — x86 APK is your exact match.'
      };
    }
    if (/armv7|armeabi-v7a|armv6/i.test(combo) && !/aarch64|arm64|armv8/i.test(combo)) {
      return {
        arch: 'armv7',
        deviceChip: 'Android (32-bit ARM)',
        reason: 'Detected 32-bit ARM processor — lighter ARMeabi-v7a APK recommended for your device.'
      };
    }
    return {
      arch: 'arm64',
      deviceChip: 'Android Phone (ARM64)',
      reason: 'Detected Android phone — ARM64-v8a gives fastest native performance & smaller APK size.'
    };
  }

  if (/CrOS/i.test(ua)) {
    const isArm = /aarch64|arm64|armv8/i.test(combo);
    return isArm
      ? {
          arch: 'arm64',
          deviceChip: 'ChromeOS (ARM64)',
          reason: 'Detected ARM64 Chromebook — ARM64-v8a matches your Chromebook Android runtime.'
        }
      : {
          arch: 'x86_64',
          deviceChip: 'ChromeOS (x86_64)',
          reason: 'Detected ChromeOS x86_64 — install x86_64 APK for your Chromebook Android subsystem.'
        };
  }

  if (/iPhone|iPad|iPod/i.test(ua)) {
    return {
      arch: 'arm64',
      deviceChip: 'iPhone / iPad (Transfer)',
      reason: 'Pengu requires Android 8.0+. Transfer ARM64-v8a to your Android phone or grab Universal APK below.'
    };
  }

  const desktopArch = getArchFromUserAgent(combo) || 'x86_64';
  const isArmDesktop = desktopArch === 'arm64';
  const osName = /Win/i.test(platform) || /Windows/i.test(ua)
    ? 'Windows PC'
    : /Mac/i.test(platform) || /Macintosh/i.test(ua)
      ? (isArmDesktop ? 'Apple Silicon Mac' : 'Mac')
      : /Linux/i.test(platform)
        ? 'Linux PC'
        : 'Desktop Browser';

  return {
    arch: desktopArch,
    deviceChip: `${osName} (${APK_ARCH_META[desktopArch].name})`,
    reason: `Detected ${osName} — ${APK_ARCH_META[desktopArch].name} is the closest match for this computer. For an Android phone, select Modern Phone or 32-bit Phone.`
  };
}

function initApkAutoSuggestion() {
  const suggestRoot = document.getElementById('apk-auto-suggest');
  const grid = document.getElementById('download-arch-grid');
  if (!suggestRoot || !grid) return;

  const chipEl = document.getElementById('apk-detected-device');
  const titleEl = document.getElementById('apk-suggest-title');
  const descEl = document.getElementById('apk-suggest-desc');
  const btnEl = document.getElementById('apk-suggest-btn');
  const btnLabelEl = document.getElementById('apk-suggest-btn-label');
  const btnSizeEl = document.getElementById('apk-suggest-btn-size');
  const presetBtns = Array.from(document.querySelectorAll('.apk-preset-btn'));

  let activePreset = 'auto';
  let autoDetected = detectVisitorDeviceSync();

  const applySuggestion = (arch, reasonText, chipText) => {
    const validArch = APK_ARCH_META[arch] ? arch : 'arm64';
    const meta = APK_ARCH_META[validArch];
    const targetCard = grid.querySelector(`.apk-mini-card[data-apk-arch="${validArch}"]`);

    if (chipEl && chipText) chipEl.textContent = `Detected: ${chipText}`;
    if (titleEl) titleEl.textContent = `Recommended APK: ${meta.name}`;
    if (descEl) descEl.textContent = reasonText || meta.presetReason;

    // Highlight matching 4x2 box and update badges cleanly
    grid.querySelectorAll('.apk-mini-card[data-apk-arch]').forEach(card => {
      const cardArch = card.getAttribute('data-apk-arch');
      const isMatch = cardArch === validArch;
      card.classList.toggle('is-suggested', isMatch);
      const badge = card.querySelector('.apk-mini-badge');
      if (badge) {
        badge.textContent = isMatch ? '★ SUGGESTED' : (badge.getAttribute('data-default-badge') || 'APK BUILD');
      }
    });

    // Keep primary Suggestion CTA button synced with live card href, filename & size
    if (btnEl && targetCard) {
      const liveHref = targetCard.getAttribute('href');
      const liveDownload = targetCard.getAttribute('download');
      const liveSize = targetCard.querySelector('[data-apk-size]')?.textContent?.trim();
      if (liveHref) btnEl.setAttribute('href', liveHref);
      if (liveDownload) btnEl.setAttribute('download', liveDownload);
      if (btnLabelEl) btnLabelEl.textContent = `Install ${meta.name}`;
      if (btnSizeEl && liveSize) btnSizeEl.textContent = liveSize;
    }
  };

  const renderCurrentSelection = () => {
    if (activePreset === 'auto') {
      applySuggestion(autoDetected.arch, autoDetected.reason, autoDetected.deviceChip);
    } else {
      const meta = APK_ARCH_META[activePreset] || APK_ARCH_META.arm64;
      applySuggestion(activePreset, `${meta.shortLabel} selected — ${meta.presetReason}`, autoDetected.deviceChip);
    }
  };

  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      activePreset = btn.getAttribute('data-arch-preset') || 'auto';
      presetBtns.forEach(b => b.classList.toggle('active', b === btn));
      renderCurrentSelection();
    });
  });

  window.__penguRefreshSuggestion = renderCurrentSelection;
  renderCurrentSelection();

  // Progressive Client Hints check for exact CPU bitness & Android device model
  const uaData = navigator.userAgentData;
  if (uaData && typeof uaData.getHighEntropyValues === 'function') {
    uaData.getHighEntropyValues(['architecture', 'bitness', 'platform', 'model']).then(hints => {
      if (!hints) return;
      const plat = hints.platform || (uaData.platform || '');
      const arch = String(hints.architecture || '').toLowerCase();
      const bitness = String(hints.bitness || '');
      const model = hints.model ? String(hints.model).trim() : '';
      const hintedArch = getArchFromClientHints(arch, bitness);

      if (/Android/i.test(plat)) {
        const devSuffix = model ? ` • ${model}` : '';
        if (hintedArch === 'armv7') {
          autoDetected = {
            arch: 'armv7',
            deviceChip: `Android${devSuffix} (32-bit ARM)`,
            reason: 'High-accuracy device check: 32-bit ARM Android detected — install compact ARMeabi-v7a.'
          };
        } else if (hintedArch === 'x86_64') {
          autoDetected = {
            arch: 'x86_64',
            deviceChip: `Android${devSuffix} (x86_64)`,
            reason: 'High-accuracy device check: 64-bit x86 Android detected — x86_64 APK recommended.'
          };
        } else if (hintedArch === 'x86') {
          autoDetected = {
            arch: 'x86',
            deviceChip: `Android${devSuffix} (32-bit x86)`,
            reason: 'High-accuracy device check: 32-bit x86 Android detected — install x86 APK.'
          };
        } else {
          autoDetected = {
            arch: 'arm64',
            deviceChip: `Android${devSuffix} (ARM64-v8a)`,
            reason: 'High-accuracy device check: 64-bit ARM Android detected — ARM64-v8a is your best match.'
          };
        }
      } else if (/Chrome OS|ChromeOS/i.test(plat)) {
        const chromebookArch = hintedArch || 'x86_64';
        autoDetected = {
          arch: chromebookArch,
          deviceChip: `ChromeOS (${APK_ARCH_META[chromebookArch].name})`,
          reason: chromebookArch === 'arm64' || chromebookArch === 'armv7'
            ? `Detected ${APK_ARCH_META[chromebookArch].name} Chromebook — matching APK architecture.`
            : 'Detected ChromeOS x86_64 — x86_64 APK runs natively on your Chromebook.'
        };
      } else if (/Windows|macOS|Linux/i.test(plat)) {
        const desktopArch = hintedArch || autoDetected.arch;
        autoDetected = {
          arch: desktopArch,
          deviceChip: `${plat} (${APK_ARCH_META[desktopArch].name})`,
          reason: `Detected ${plat} ${APK_ARCH_META[desktopArch].name} — best match for this computer. For an Android phone, select Modern Phone or 32-bit Phone.`
        };
      } else if (plat) {
        const cpuTag = arch ? `${arch.toUpperCase()}${bitness ? ' ' + bitness + '-bit' : ''}` : (bitness ? `${bitness}-bit` : '');
        autoDetected = {
          arch: autoDetected.arch,
          deviceChip: cpuTag ? `${plat} (${cpuTag})` : plat,
          reason: `Detected ${plat} ${cpuTag ? '(' + cpuTag + ') ' : ''}— using the closest available APK architecture.`
        };
      }

      renderCurrentSelection();
    }).catch(() => {
      // Fallback already applied synchronously
    });
  }
}

/* ---------------------------------------------------------
   9. GitHub Release Auto-Sync Engine (Links, Sizes & Version)
   --------------------------------------------------------- */
const PENGU_RELEASE_CONFIG = {
  owner: 'Zeus756653658',
  repo: 'Pengu',
  cacheKey: 'pengu-github-release-cache-v3',
  fallbackVersion: '1.3.7-beta.10',
  rateLimitCooldownMs: 90 * 1000,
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

/** Compare release version strings such as "1.3.6-beta-9" vs "1.3.6-beta.10" or "1.3.4". */
function compareReleaseVersions(a, b) {
  const parse = (ver) => {
    const clean = String(ver || '').trim().replace(/^v/i, '');
    const dashIdx = clean.indexOf('-');
    const core = dashIdx === -1 ? clean : clean.slice(0, dashIdx);
    const pre = dashIdx === -1 ? '' : clean.slice(dashIdx + 1);
    return {
      nums: core.split('.').map(n => parseInt(n, 10) || 0),
      pre: pre ? pre.split(/[.-]+/).filter(Boolean).map(p => (/^\d+$/.test(p) ? parseInt(p, 10) : p.toLowerCase())) : []
    };
  };
  const va = parse(a);
  const vb = parse(b);
  const len = Math.max(va.nums.length, vb.nums.length);
  for (let i = 0; i < len; i++) {
    const diff = (va.nums[i] || 0) - (vb.nums[i] || 0);
    if (diff !== 0) return diff;
  }
  if (va.pre.length === 0 && vb.pre.length > 0) return 1;
  if (va.pre.length > 0 && vb.pre.length === 0) return -1;
  const plen = Math.max(va.pre.length, vb.pre.length);
  for (let i = 0; i < plen; i++) {
    const pa = va.pre[i];
    const pb = vb.pre[i];
    if (pa === undefined) return -1;
    if (pb === undefined) return 1;
    if (pa === pb) continue;
    if (typeof pa === 'number' && typeof pb === 'number') return pa - pb;
    return String(pa).localeCompare(String(pb));
  }
  return 0;
}

function normalizeReleasePayload(raw) {
  if (!raw || raw.draft || !Array.isArray(raw.assets)) return null;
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
  const tagVersion = rawTag.replace(/^v/i, '') || PENGU_RELEASE_CONFIG.fallbackVersion;
  // Prefer dot-formatted version from release title (e.g. "Pengu - 1.3.6-beta.9") when semantically identical to tag ("1.3.6-beta-9")
  const titleMatch = String(raw.name || '').match(/(\d+\.\d+\.\d+(?:[-.][a-zA-Z0-9.]+)?)/);
  const cleanVersion = (titleMatch && compareReleaseVersions(titleMatch[1], tagVersion) === 0)
    ? titleMatch[1]
    : tagVersion;
  return {
    version: cleanVersion,
    vVersion: `v${cleanVersion}`,
    releaseName: String(raw.name || '').trim(),
    body: typeof raw.body === 'string' ? raw.body.slice(0, 16000) : '',
    publishedAt: raw.published_at || raw.created_at || '',
    releaseUrl: raw.html_url || `https://github.com/${PENGU_RELEASE_CONFIG.owner}/${PENGU_RELEASE_CONFIG.repo}/releases`,
    assets: apkAssets
  };
}

/** Pick newest published non-draft release containing APK assets (including beta/pre-releases). */
function pickNewestRelease(payload) {
  const candidates = (Array.isArray(payload) ? payload : [payload])
    .map(normalizeReleasePayload)
    .filter(Boolean);
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const ta = Date.parse(a.publishedAt) || 0;
    const tb = Date.parse(b.publishedAt) || 0;
    if (tb !== ta) return tb - ta;
    return compareReleaseVersions(b.version, a.version);
  });
  return candidates[0];
}

function createDynamicApkCard(asset) {
  const link = document.createElement('a');
  link.href = asset.url;
  link.className = 'apk-mini-card';
  link.setAttribute('download', asset.name);
  link.setAttribute('data-dynamic-apk', 'true');
  link.setAttribute('role', 'listitem');

  const top = document.createElement('div');
  top.className = 'apk-mini-top';

  const heading = document.createElement('div');
  heading.className = 'apk-mini-heading';

  const archName = document.createElement('span');
  archName.className = 'apk-mini-name';
  archName.textContent = asset.name.replace(/\.apk$/i, '');

  const badge = document.createElement('span');
  badge.className = 'apk-mini-badge';
  badge.setAttribute('data-default-badge', 'APK BUILD');
  badge.textContent = 'APK BUILD';

  heading.appendChild(archName);
  heading.appendChild(badge);

  const logoWrap = document.createElement('span');
  logoWrap.className = 'apk-mini-logo';
  logoWrap.setAttribute('aria-hidden', 'true');
  const logoImg = document.createElement('img');
  logoImg.src = 'assets/icons/pengu-logo.png';
  logoImg.alt = '';
  logoImg.width = 24;
  logoImg.height = 24;
  logoWrap.appendChild(logoImg);

  top.appendChild(heading);
  top.appendChild(logoWrap);

  const desc = document.createElement('p');
  desc.className = 'apk-mini-desc';
  desc.textContent = `Direct GitHub release asset (${asset.name})`;

  const footer = document.createElement('div');
  footer.className = 'apk-mini-footer';

  const sizeTag = document.createElement('span');
  sizeTag.className = 'apk-mini-size tabular-nums';
  sizeTag.textContent = asset.sizeText || 'APK';

  const actionBtn = document.createElement('span');
  actionBtn.className = 'apk-mini-cta';
  actionBtn.innerHTML = `
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
      <polyline points="7 10 12 15 17 10"></polyline>
      <line x1="12" y1="15" x2="12" y2="3"></line>
    </svg>
    <span>Download</span>
  `;

  footer.appendChild(sizeTag);
  footer.appendChild(actionBtn);
  link.appendChild(top);
  link.appendChild(desc);
  link.appendChild(footer);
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

  // 2. Update all APK download links (Header, Drawer, Download 4x2 Grid & Universal fallback)
  const archGrid = document.getElementById('download-arch-grid');
  if (archGrid) {
    archGrid.querySelectorAll('[data-dynamic-apk="true"]').forEach(el => el.remove());
  }

  document.querySelectorAll('a[data-apk-arch]').forEach(link => {
    const arch = link.getAttribute('data-apk-arch');
    const asset = byArch[arch];
    const isArchCard = link.classList.contains('apk-mini-card');

    if (asset) {
      link.setAttribute('href', asset.url);
      link.setAttribute('download', asset.name);
      if (isArchCard) link.hidden = false;
    } else if (isArchCard) {
      link.hidden = true;
    }
  });

  // Append any extra unlisted APK assets dynamically into architecture grid
  if (archGrid && extraAssets.length > 0) {
    for (const extra of extraAssets) {
      archGrid.appendChild(createDynamicApkCard(extra));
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

  // Keep Smart Auto-Suggestion CTA & sizes synced with the latest GitHub release
  if (typeof window.__penguRefreshSuggestion === 'function') {
    window.__penguRefreshSuggestion();
  }

  // 3B. Auto-update Comparison Table directly from GitHub Release Notes
  applyReleaseNotesToComparisonTable(release);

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

function sanitizeReleaseText(raw) {
  return String(raw || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\bEcho[-\s]*style\b/gi, 'Modern')
    .replace(/\bEcho\s+(Sound\s*FX|AudioFX|Music(?:\s+Player)?)\b/gi, '$1')
    .replace(/\bEcho\b/gi, '')
    .replace(/^[^\w(]+/, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.:;])/g, '$1')
    .trim();
}

function summarizeReleaseHighlight(detailText, fallbackTitle) {
  let clean = sanitizeReleaseText(detailText)
    .replace(/\([^)]*(?:\.kt|\.xml|Util|Bar|Page|Manager|Dialog)[^)]*\)/gi, '')
    .replace(/\b[A-Z][a-z]+(?:[A-Z][a-z]+)+\b(?:\s+and\s+\b[A-Z][a-z]+(?:[A-Z][a-z]+)+\b)?\s+(?:with|to|for)\s+/g, '')
    .replace(/^(?:Added|Fixed|Updated|Upgraded|Improved|Built|Introduced)\s+(?:an?\s+|the\s+|built-in\s+|unified\s+)?/i, '')
    .replace(/\b(?:SettingsPage|WhatsNewDialog|WhatsNewManager|CommandSecurityUtil|DirectFileDownloader|PenguTheme)\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!clean) clean = sanitizeReleaseText(fallbackTitle);
  // Capitalize first letter cleanly after verb stripping
  clean = clean.charAt(0).toUpperCase() + clean.slice(1);
  const firstClause = clean.split(/[.;](?:\s|$)/)[0].trim() || clean;
  if (firstClause.length <= 64) return firstClause;
  let shortened = firstClause.slice(0, 62).replace(/\s+\S*$/, '').trim();
  while (/\s+(?:a|an|the|with|and|or|to|for|of|in|on|at|across|show|using|once)$/i.test(shortened)) {
    shortened = shortened.replace(/\s+(?:a|an|the|with|and|or|to|for|of|in|on|at|across|show|using|once)$/i, '').trim();
  }
  shortened = shortened.replace(/[\s,;:-]+$/, '').trim();
  return shortened.length >= 16 ? shortened : firstClause.slice(0, 58).replace(/[\s,;:-]+$/, '').trim();
}

function inferCompetitorColumns(title, detail, category) {
  const hay = `${title} ${detail}`.toLowerCase();
  if (category === 'security' || /signing|security|hardening|https|privacy|safe browsing|protection/.test(hay)) {
    return {
      sealOk: true,
      sealText: 'Standard Open-Source',
      genericOk: false,
      genericText: 'Ad SDKs & Trackers'
    };
  }
  if (/4k|2160|av01|yt-dlp|cli|terminal|cookie/.test(hay)) {
    return {
      sealOk: true,
      sealText: 'Yes',
      genericOk: false,
      genericText: 'Capped / Paywalled'
    };
  }
  if (/music|player|lyric|audiofx|eq|font|glass|playlist|library|vault/.test(hay)) {
    return {
      sealOk: false,
      sealText: 'None',
      genericOk: false,
      genericText: 'Not Available / Paid'
    };
  }
  if (/settings|navigation|update dialog|what's new|bug|reliability|status/.test(hay)) {
    return {
      sealOk: false,
      sealText: 'Basic',
      genericOk: false,
      genericText: 'Cluttered / Ad Popups'
    };
  }
  return {
    sealOk: false,
    sealText: 'None',
    genericOk: false,
    genericText: 'None'
  };
}

function parseMarkdownComparisonTable(body) {
  const lines = String(body || '').split(/\r?\n/);
  for (let i = 0; i < lines.length - 2; i++) {
    const hdr = lines[i].trim();
    const sep = lines[i + 1].trim();
    if (!hdr.startsWith('|') || !/^\|[\s:|-]+\|$/.test(sep)) continue;
    const cols = hdr.split('|').slice(1, -1).map(c => sanitizeReleaseText(c));
    if (cols.length < 3) continue;
    const lowerCols = cols.map(c => c.toLowerCase());
    if (!lowerCols.some(c => c.includes('feature') || c.includes('capability')) || !lowerCols.some(c => c.includes('pengu'))) {
      continue;
    }
    const rows = [];
    for (let j = i + 2; j < lines.length; j++) {
      const rowLine = lines[j].trim();
      if (!rowLine.startsWith('|')) break;
      const cells = rowLine.split('|').slice(1, -1).map(c => sanitizeReleaseText(c));
      if (cells.length >= 3) {
        rows.push({
          feature: cells[0],
          pengu: cells[1],
          seal: cells[2] || 'None',
          generic: cells[3] || 'None',
          sealOk: /^✓|yes|free|supported/i.test(cells[2] || ''),
          genericOk: /^✓|yes/i.test(cells[3] || ''),
          tag: null
        });
      }
    }
    if (rows.length >= 3) return rows;
  }
  return null;
}

function parseReleaseNotesForComparison(release) {
  const body = String(release?.body || '');
  const coreVerMatch = String(release?.version || '').match(/^(\d+\.\d+\.\d+)/);
  const versionShort = coreVerMatch ? `v${coreVerMatch[1]}` : 'Latest';

  const customTable = parseMarkdownComparisonTable(body);
  if (customTable) {
    return { rows: customTable, removedNotes: [], isFromNotes: true };
  }

  const lines = body.split(/\r?\n/);
  let currentBucket = '';
  let pendingItem = null;
  const highlights = [];
  const removedItems = [];

  const flushPending = () => {
    if (!pendingItem) return;
    const detail = pendingItem.subDetails.length > 0 ? pendingItem.subDetails[0] : pendingItem.detail;
    highlights.push({
      title: pendingItem.title,
      detail,
      category: pendingItem.category
    });
    pendingItem = null;
  };

  for (const rawLine of lines) {
    const headingMatch = rawLine.match(/^#{2,3}\s+(.+)$/);
    if (headingMatch) {
      flushPending();
      const h = headingMatch[1].toLowerCase();
      if (/removed|deprecated/.test(h)) {
        currentBucket = 'removed';
      } else if (/security|hardening/.test(h)) {
        currentBucket = 'security';
      } else if (/new feature|what's new|whats new|improvements|bug fix|highlight/.test(h)) {
        currentBucket = 'features';
      } else {
        currentBucket = 'ignore';
      }
      continue;
    }

    if (!currentBucket || currentBucket === 'ignore') continue;

    // Indented sub-bullet supporting the parent highlight
    const subMatch = rawLine.match(/^\s{2,}[-*+]\s+(.+)$/);
    if (subMatch && pendingItem) {
      const subClean = sanitizeReleaseText(subMatch[1]);
      if (subClean && !/\.apk\b|[0-9a-f]{32,}/i.test(subClean)) {
        pendingItem.subDetails.push(subClean);
      }
      continue;
    }

    // Top-level bullet or numbered item: "- **Title:** Description"
    const itemMatch = rawLine.match(/^(?:[-*+]|\d+\.)\s+(?:[^\w\s*`]{1,4}\s*)?\*\*([^*]+?)\*\*\s*[:—–-]?\s*(.*)$/);
    if (!itemMatch) continue;

    flushPending();

    const rawTitle = itemMatch[1];
    const rawDetail = itemMatch[2] || '';
    if (/\.apk\b|universal|arm64-v8a|armeabi-v7a|x86_64|sha-256/i.test(`${rawTitle} ${rawDetail}`)) {
      continue;
    }

    const cleanTitle = sanitizeReleaseText(rawTitle).replace(/:\s*$/, '');
    const cleanDetail = sanitizeReleaseText(rawDetail);
    if (!cleanTitle) continue;

    if (currentBucket === 'removed') {
      removedItems.push(cleanTitle);
      continue;
    }

    pendingItem = {
      title: cleanTitle,
      detail: cleanDetail,
      category: currentBucket === 'security' ? 'security' : 'new',
      subDetails: []
    };
  }
  flushPending();

  const isFromNotes = highlights.length > 0 || removedItems.length > 0;
  const fullBodyLower = body.toLowerCase();
  const removedLower = removedItems.join(' ').toLowerCase();
  const ringtoneRemoved = /removed[^.\n]*ringtone\s+maker|ringtone\s+maker/i.test(`${removedLower} ${fullBodyLower.includes('## 🗑️ removed') ? body.slice(body.toLowerCase().indexOf('removed')) : ''}`);
  const islandRemoved = /dynamic island/i.test(removedLower) || /removed[^.\n]*dynamic island/i.test(fullBodyLower);

  const mergedRows = [];
  const usedKeys = new Set();

  // Top release highlights from GitHub Release Notes (up to 5 crisp rows)
  for (const h of highlights.slice(0, 5)) {
    const key = h.title.toLowerCase();
    usedKeys.add(key);
    const comp = inferCompetitorColumns(h.title, h.detail, h.category);
    mergedRows.push({
      feature: h.title,
      pengu: summarizeReleaseHighlight(h.detail, h.title),
      seal: comp.sealText,
      sealOk: comp.sealOk,
      generic: comp.genericText,
      genericOk: comp.genericOk,
      tag: h.category === 'security'
        ? { label: 'SECURITY', cls: 'is-security' }
        : { label: `NEW ${versionShort}`, cls: 'is-new' }
    });
  }

  // Core evergreen comparison rows (skip if covered by highlight above, adapt for removals)
  const coreRows = [
    {
      match: /4k|2160|av01/,
      feature: '4K 2160p & AV01 Support',
      pengu: 'Full 4K 60fps',
      seal: 'Yes',
      sealOk: true,
      generic: 'Capped at 720p/1080p',
      genericOk: false
    },
    {
      match: /trimmer|ffmpeg/,
      feature: ringtoneRemoved ? 'In-App FFmpeg Video & Audio Muxing' : 'In-App FFmpeg Audio Trimmer',
      pengu: ringtoneRemoved ? 'Lossless FFmpeg Merging' : 'Built-in Trimmer',
      seal: 'Basic',
      sealOk: false,
      generic: 'Paywalled',
      genericOk: false
    },
    {
      match: /music|player|lyrics|audiofx/,
      feature: 'Built-in Music Player & AudioFX',
      pengu: 'LRCLIB Lyrics, EQ & Bass Boost',
      seal: 'None',
      sealOk: false,
      generic: 'Separate Ad-laden Player',
      genericOk: false
    },
    {
      match: /browser/,
      feature: 'Built-in In-App Browser',
      pengu: 'Sniffs Reels & Web',
      seal: 'No (external only)',
      sealOk: false,
      generic: 'Injected full-screen ads',
      genericOk: false
    },
    {
      match: /terminal|yt-dlp|command/,
      feature: 'Custom Terminal / yt-dlp Arguments',
      pengu: 'Full CLI Support',
      seal: 'Yes',
      sealOk: true,
      generic: 'None',
      genericOk: false
    },
    {
      match: /cookie/,
      feature: 'Cookie Authentication Manager',
      pengu: 'Integrated Cookie UI',
      seal: 'Yes',
      sealOk: true,
      generic: 'Account risks',
      genericOk: false
    },
    {
      match: /vault|privacy/,
      feature: islandRemoved ? 'Private Vault & Library Privacy' : 'Private Vault & Library Privacy',
      pengu: 'PIN / Biometric Vault Lock',
      seal: 'None',
      sealOk: false,
      generic: 'None',
      genericOk: false
    },
    {
      match: /ads|tracker/,
      feature: 'Zero Ads & Zero Trackers',
      pengu: '100% Clean & Free',
      seal: 'Free',
      sealOk: true,
      generic: 'Popups, banners & subscriptions',
      genericOk: false
    }
  ];

  const highlightTextCombined = highlights.map(h => `${h.title} ${h.detail}`.toLowerCase()).join(' ');
  for (const row of coreRows) {
    const alreadyShownInTop = usedKeys.has(row.feature.toLowerCase()) ||
      (row.match && /signing|security|terminal/.test(row.match.source) && row.match.test(highlightTextCombined) && mergedRows.some(r => row.match.test(r.feature.toLowerCase())));
    if (!alreadyShownInTop) {
      mergedRows.push(row);
    }
  }

  return { rows: mergedRows, removedNotes: removedItems, isFromNotes };
}

function applyReleaseNotesToComparisonTable(release) {
  const tbody = document.getElementById('comparison-tbody');
  const statusEl = document.getElementById('comparison-sync-status');
  if (!tbody || !release) return;

  const parsed = parseReleaseNotesForComparison(release);
  if (parsed.isFromNotes && parsed.rows.length > 0) {
    tbody.replaceChildren();
    for (const item of parsed.rows) {
      const tr = document.createElement('tr');

      const tdFeature = document.createElement('td');
      const strong = document.createElement('strong');
      strong.textContent = item.feature;
      tdFeature.appendChild(strong);
      if (item.tag) {
        const badge = document.createElement('span');
        badge.className = `comparison-row-tag ${item.tag.cls}`;
        badge.textContent = item.tag.label;
        tdFeature.appendChild(badge);
      }

      const tdPengu = document.createElement('td');
      tdPengu.className = 'col-highlight';
      const spanPengu = document.createElement('span');
      spanPengu.className = 'check-icon';
      spanPengu.textContent = `✓ ${item.pengu}`;
      tdPengu.appendChild(spanPengu);

      const tdSeal = document.createElement('td');
      const spanSeal = document.createElement('span');
      spanSeal.className = item.sealOk ? 'check-icon' : 'cross-icon';
      spanSeal.textContent = `${item.sealOk ? '✓' : '✗'} ${item.seal}`;
      tdSeal.appendChild(spanSeal);

      const tdGeneric = document.createElement('td');
      const spanGeneric = document.createElement('span');
      spanGeneric.className = item.genericOk ? 'check-icon' : 'cross-icon';
      spanGeneric.textContent = `${item.genericOk ? '✓' : '✗'} ${item.generic}`;
      tdGeneric.appendChild(spanGeneric);

      tr.appendChild(tdFeature);
      tr.appendChild(tdPengu);
      tr.appendChild(tdSeal);
      tr.appendChild(tdGeneric);
      tbody.appendChild(tr);
    }
  }

  if (statusEl) {
    const pubDate = release.publishedAt ? new Date(release.publishedAt) : null;
    const dateStr = pubDate && !Number.isNaN(pubDate.getTime())
      ? pubDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
      : '';
    statusEl.replaceChildren();
    const labelSpan = document.createElement('span');
    labelSpan.textContent = parsed.isFromNotes
      ? `📝 Live from GitHub Release Notes (${release.vVersion}${dateStr ? ` • ${dateStr}` : ''})`
      : `📝 Synced with GitHub Release (${release.vVersion}${dateStr ? ` • ${dateStr}` : ''})`;
    statusEl.appendChild(labelSpan);

    if (parsed.removedNotes.length > 0) {
      const remBadge = document.createElement('span');
      remBadge.className = 'comparison-removed-chip';
      remBadge.textContent = `Trimmed: ${parsed.removedNotes.slice(0, 2).join(', ')}`;
      statusEl.appendChild(remBadge);
    }
  }
}

async function fetchLatestGitHubRelease(cachedEntry) {
  const { owner, repo, fetchTimeoutMs } = PENGU_RELEASE_CONFIG;
  // Query /releases?per_page=5 first so newer beta/pre-releases are never shadowed by /releases/latest
  const endpoints = [
    `https://api.github.com/repos/${owner}/${repo}/releases?per_page=5`,
    `https://api.github.com/repos/${owner}/${repo}/releases/latest`
  ];

  for (let i = 0; i < endpoints.length; i++) {
    const url = endpoints[i];
    const headers = { Accept: 'application/vnd.github+json' };
    // Conditional ETag requests returning 304 consume zero GitHub API rate-limit quota
    if (i === 0 && cachedEntry?.etag && cachedEntry?.release) {
      headers['If-None-Match'] = cachedEntry.etag;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), fetchTimeoutMs);
    try {
      const res = await fetch(url, { headers, signal: controller.signal, cache: 'no-cache' });
      clearTimeout(timer);

      if (res.status === 304 && cachedEntry?.release) {
        return { release: cachedEntry.release, etag: cachedEntry.etag, rateLimited: false };
      }
      if (res.status === 403 || res.status === 429) {
        return { release: null, etag: cachedEntry?.etag || '', rateLimited: true };
      }
      if (!res.ok) continue;

      const json = await res.json();
      const picked = pickNewestRelease(json);
      if (picked) {
        return { release: picked, etag: res.headers.get('ETag') || '', rateLimited: false };
      }
    } catch (_) {
      clearTimeout(timer);
    }
  }
  return { release: null, etag: '', rateLimited: false };
}

function initGitHubReleaseSync() {
  const domVersionEl = document.querySelector('[data-release-version]');
  const baselineVersion = (domVersionEl?.textContent || PENGU_RELEASE_CONFIG.fallbackVersion).trim();

  let cachedEntry = null;
  try {
    localStorage.removeItem('pengu-github-release-cache-v1');
    localStorage.removeItem('pengu-github-release-cache-v2');
    const rawCache = localStorage.getItem(PENGU_RELEASE_CONFIG.cacheKey);
    if (rawCache) {
      cachedEntry = JSON.parse(rawCache);
    }
  } catch (_) {
    cachedEntry = null;
  }

  // Only render optimistic cached entry if it is at least as new as HTML baseline
  if (cachedEntry?.release && compareReleaseVersions(cachedEntry.release.version, baselineVersion) >= 0) {
    applyReleaseToDOM(cachedEntry.release);
  } else {
    cachedEntry = null;
  }

  // Respect brief backoff only if a previous uncached request just hit GitHub rate limit
  if (cachedEntry?.rateLimitedUntil && Date.now() < cachedEntry.rateLimitedUntil && !cachedEntry?.etag) {
    return;
  }

  fetchLatestGitHubRelease(cachedEntry).then(({ release, etag, rateLimited }) => {
    if (rateLimited) {
      try {
        localStorage.setItem(
          PENGU_RELEASE_CONFIG.cacheKey,
          JSON.stringify({
            ...(cachedEntry || {}),
            rateLimitedUntil: Date.now() + PENGU_RELEASE_CONFIG.rateLimitCooldownMs
          })
        );
      } catch (_) {
        // Ignore storage quota errors
      }
      return;
    }

    if (!release) return;
    if (compareReleaseVersions(release.version, baselineVersion) >= 0) {
      applyReleaseToDOM(release);
    }

    try {
      localStorage.setItem(
        PENGU_RELEASE_CONFIG.cacheKey,
        JSON.stringify({ fetchedAt: Date.now(), etag, release })
      );
    } catch (_) {
      // Ignore storage quota errors in private browsing
    }
  });
}

/* ---------------------------------------------------------
   10. UI-Skills Motion System (Compositor-Only, Offscreen-Safe)
   --------------------------------------------------------- */
function initMotionSystem() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ambientTargets = [
    document.querySelector('.hero-badge'),
    document.getElementById('hero-pengu-stage'),
    ...document.querySelectorAll('.cartoon-sticker')
  ].filter(Boolean);

  // Pause hero ambient loops cleanly whenever offscreen (fixing-motion-performance)
  if (ambientTargets.length > 0 && 'IntersectionObserver' in window && !prefersReduced) {
    const pulseObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
      }
    }, { threshold: 0.01 });
    ambientTargets.forEach(el => pulseObserver.observe(el));
  }

  if (prefersReduced || !('IntersectionObserver' in window)) return;

  document.documentElement.classList.add('motion-ready');

  // Group selectors so sibling cards stagger subtly (0ms, 45ms, 90ms... capped at 180ms)
  const revealGroups = [
    '.section-header',
    '.music-feature-card',
    '.music-device-stage',
    '.playground-card',
    '.feature-card',
    '.tools-split-grid li',
    '.code-window',
    '.table-responsive',
    '.download-card',
    '.faq-item'
  ];

  const allTargets = [];
  const parentCounts = new WeakMap();
  revealGroups.forEach(selector => {
    const els = document.querySelectorAll(selector);
    els.forEach(el => {
      const parent = el.parentElement || document.body;
      const idx = parentCounts.get(parent) || 0;
      parentCounts.set(parent, idx + 1);
      el.classList.add('reveal-item');
      const delayMs = Math.min(idx * 45, 180);
      el.style.setProperty('--reveal-delay', `${delayMs}ms`);
      allTargets.push(el);
    });
  });

  const revealObserver = new IntersectionObserver((entries, obs) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      obs.unobserve(entry.target);
    }
  }, {
    threshold: 0.08,
    rootMargin: '0px 0px -20px 0px'
  });

  allTargets.forEach(el => revealObserver.observe(el));
}

/* ---------------------------------------------------------
   11. 3D Cartoon Mascot Interaction & rAF Pointer Tilt
   --------------------------------------------------------- */
function initCartoonExperience() {
  const mascotBtn = document.getElementById('hero-pengu-mascot');
  const speechEl = document.getElementById('pengu-speech-text');
  const mascotLines = [
    'Swipe my phone screens or scroll down to grab APK! →',
    'Up to 4K 2160p AV01 + 60fps native merging!',
    'Built-in Music Player UI, synced lyrics & AudioFX EQ!',
    '100% Free & Libre — zero ads, zero tracking!',
    'Scroll down to the Download section for all 4 APK builds ↓'
  ];
  let lineIndex = 0;

  if (mascotBtn) {
    mascotBtn.addEventListener('click', () => {
      lineIndex = (lineIndex + 1) % mascotLines.length;
      if (speechEl) {
        speechEl.textContent = mascotLines[lineIndex];
        runMotion(speechEl, [
          { opacity: 0, transform: 'translateY(6px) scale(0.95)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ], { duration: 200, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
      }
      const svg = mascotBtn.querySelector('.pengu-buddy-svg');
      if (svg) {
        runMotion(svg, [
          { transform: 'translateY(0) scaleX(1) scaleY(1)' },
          { transform: 'translateY(-14px) scaleX(0.92) scaleY(1.1)', offset: 0.35 },
          { transform: 'translateY(2px) scaleX(1.06) scaleY(0.94)', offset: 0.72 },
          { transform: 'translateY(0) scaleX(1) scaleY(1)' }
        ], { duration: 360, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
      }
    });
  }

  // Smooth rAF-batched 3D tilt for fine pointers (frontend-slides TiltEffect + fixing-motion-performance)
  if (prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    return;
  }

  const attachTilt = (el, maxDeg) => {
    let rafId = null;
    let targetX = 0;
    let targetY = 0;

    const applyTransform = () => {
      rafId = null;
      if (el.querySelector('.device-screen.is-dragging')) {
        el.style.transform = '';
        return;
      }
      el.style.transform = `perspective(950px) rotateX(${targetX.toFixed(2)}deg) rotateY(${targetY.toFixed(2)}deg) translateZ(0)`;
    };

    el.addEventListener('pointermove', (e) => {
      if (el.querySelector('.device-screen.is-dragging')) {
        el.style.transform = '';
        return;
      }
      const rect = el.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / (rect.width || 1) - 0.5;
      const ny = (e.clientY - rect.top) / (rect.height || 1) - 0.5;
      targetY = Math.max(-maxDeg, Math.min(maxDeg, nx * maxDeg * 2));
      targetX = Math.max(-maxDeg, Math.min(maxDeg, -ny * maxDeg * 2));
      if (!rafId) rafId = requestAnimationFrame(applyTransform);
    }, { passive: true });

    el.addEventListener('pointerleave', () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      el.style.transform = '';
    });
  };

  document.querySelectorAll('.device-frame').forEach(frame => attachTilt(frame, 6.5));
  document.querySelectorAll('.feature-card').forEach(card => attachTilt(card, 4.5));
}

/* ---------------------------------------------------------
   12. Fast Hybrid 3D Scroll Story + Cursor-Reactive Footer
   --------------------------------------------------------- */
function initHybridScrollStory() {
  const storyBand = document.getElementById('hybrid-story-band');
  const carrier = document.getElementById('phone-flight-carrier');
  const studioHalo = document.getElementById('studio-halo-ring');
  const backdrops = document.getElementById('hybrid-room-backdrops');
  const backPanel = document.getElementById('hybrid-back-panel');
  const stageRig = document.getElementById('hybrid-stage-rig');

  if (!storyBand || !carrier) return;

  const rooms = {
    hero: document.getElementById('room-hero'),
    dive: document.getElementById('room-dive'),
    spot: document.getElementById('room-spotlight'),
    frost: document.getElementById('room-frost'),
    studio: document.getElementById('room-studio')
  };
  const backWords = {
    hero: document.getElementById('bw-hero'),
    dive: document.getElementById('bw-dive'),
    spot: document.getElementById('bw-spot'),
    frost: document.getElementById('bw-frost'),
    studio: document.getElementById('bw-studio')
  };
  const stickers = {
    s4k: document.getElementById('st-4k'),
    mp3: document.getElementById('st-mp3'),
    ads: document.getElementById('st-ads'),
    ff: document.getElementById('st-ffmpeg')
  };
  const stageEls = {
    hero: document.getElementById('device-showcase'),
    dive: document.getElementById('stage-dive'),
    spot: document.getElementById('stage-spot'),
    frost: document.getElementById('stage-frost'),
    studio: document.getElementById('stage-studio'),
    lower: document.getElementById('lower-sections-band')
  };

  const reduced = prefersReducedMotion();
  const isMobile = () => window.innerWidth <= 868;

  let bounds = { bandSpan: 5500, vh: 900, heroEnd: 0.2, diveEnd: 0.4, spotEnd: 0.6, frostEnd: 0.8, studioExitStart: 0.86, studioExitEnd: 0.96, unpins: {} };
  const recomputeBounds = () => {
    const vh = window.innerHeight || 900;
    const lowerTop = stageEls.lower ? stageEls.lower.offsetTop : storyBand.offsetHeight;
    // Complete entire 3D exit cleanly BEFORE #screenshots enters viewport bottom
    const bandSpan = Math.max(1, lowerTop - vh * 0.65);
    const frac = (el, fb) => el ? Math.max(0.05, Math.min(0.95, el.offsetTop / bandSpan)) : fb;
    const unpinFrac = (el) => {
      if (!el) return 1;
      const u = (el.offsetTop + Math.max(80, el.offsetHeight - vh)) / bandSpan;
      return Math.max(0.04, Math.min(0.98, u));
    };
    const heroEnd = frac(stageEls.dive, 0.20);
    const diveEnd = frac(stageEls.spot, 0.40);
    const spotEnd = frac(stageEls.frost, 0.60);
    const frostEnd = frac(stageEls.studio, 0.80);
    const studioExitStart = Math.max(frostEnd + 0.04, 0.86);
    const studioExitEnd = 0.96;
    const unpins = {
      hero: unpinFrac(stageEls.hero),
      dive: unpinFrac(stageEls.dive),
      spot: unpinFrac(stageEls.spot),
      frost: unpinFrac(stageEls.frost),
      studio: unpinFrac(stageEls.studio)
    };
    bounds = { bandSpan, vh, heroEnd, diveEnd, spotEnd, frostEnd, studioExitStart, studioExitEnd, unpins };
  };

  const targetPose = { xPct: isMobile() ? 0 : 22, yPct: isMobile() ? -25 : 0, rotX: 4, rotY: -14, rotZ: 2, scale: isMobile() ? 0.94 : 1, spread: 1, opacity: 1 };
  const currentPose = { ...targetPose };
  let pointerX = 0;
  let pointerY = 0;
  let scrollP = 0;
  let bandVisible = true;
  let rafRunning = false;

  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      if (!bandVisible) return;
      pointerX = (e.clientX / (window.innerWidth || 1)) * 2 - 1;
      pointerY = (e.clientY / (window.innerHeight || 1)) * 2 - 1;
    }, { passive: true });
  }

  const updateStoryTargets = () => {
    const B = bounds;
    scrollP = Math.max(0, Math.min(1.2, window.scrollY / B.bandSpan));
    const mobile = isMobile();
    const norm = (a, b) => Math.max(0, Math.min(1, (scrollP - a) / Math.max(0.001, b - a)));

    // Hide fixed 3D backdrops & phone rig 100% before Lower Sections scroll into view
    const rigFade = scrollP >= B.studioExitStart ? Math.max(0, 1 - norm(B.studioExitStart, B.studioExitEnd)) : 1;
    bandVisible = rigFade > 0.01;
    const vis = bandVisible ? 'visible' : 'hidden';
    if (backdrops) {
      backdrops.style.opacity = String(rigFade);
      backdrops.style.visibility = vis;
    }
    if (backPanel) {
      backPanel.style.opacity = String(rigFade);
      backPanel.style.visibility = vis;
    }
    if (stageRig) {
      stageRig.style.visibility = vis;
    }

    // Sync flying phone screen across scroll stages
    if (scrollP > B.heroEnd) window.__penguHeroManualLock = false;
    if (!window.__penguHeroManualLock && typeof window.__penguSetStoryPhoneScreen === 'function') {
      if (scrollP <= B.heroEnd) window.__penguSetStoryPhoneScreen('home');
      else if (scrollP < B.diveEnd) window.__penguSetStoryPhoneScreen(norm(B.heroEnd, B.diveEnd) < 0.5 ? 'progress' : 'downloading');
      else if (scrollP < B.spotEnd) window.__penguSetStoryPhoneScreen(norm(B.diveEnd, B.spotEnd) < 0.5 ? 'format' : 'menu');
      else if (scrollP < B.frostEnd) window.__penguSetStoryPhoneScreen(norm(B.spotEnd, B.frostEnd) < 0.5 ? 'musicPlayer' : 'musicLyrics');
      else if (scrollP < B.studioExitStart) window.__penguSetStoryPhoneScreen(norm(B.frostEnd, B.studioExitStart) < 0.5 ? 'musicSoundFx' : 'settingsHub');
      else window.__penguSetStoryPhoneScreen('downloads');
    }

    // Cross-fade Backdrop Rooms + Dual Circular Clip-Path Wipes
    const setOp = (el, val) => { if (el) el.style.opacity = String(Math.max(0, Math.min(1, val))); };
    setOp(rooms.hero, scrollP < B.heroEnd ? 1 : 1 - norm(B.heroEnd, B.heroEnd + 0.08));
    setOp(rooms.dive, scrollP >= B.heroEnd - 0.03 && scrollP <= B.diveEnd + 0.05 ? norm(B.heroEnd - 0.03, B.heroEnd + 0.05) * (1 - norm(B.diveEnd - 0.04, B.diveEnd + 0.05)) : 0);
    setOp(rooms.studio, scrollP >= B.frostEnd - 0.03 && scrollP <= B.studioExitEnd ? norm(B.frostEnd - 0.03, B.frostEnd + 0.05) * (1 - norm(B.studioExitStart, B.studioExitEnd)) : 0);

    if (rooms.spot) {
      let r = 0;
      const inA = B.diveEnd - 0.03;
      const peakA = B.diveEnd + 0.05;
      const holdB = B.spotEnd - 0.03;
      const outB = B.spotEnd + 0.05;
      if (scrollP >= inA && scrollP < peakA) r = norm(inA, peakA) * 82;
      else if (scrollP >= peakA && scrollP <= holdB) r = 82;
      else if (scrollP > holdB && scrollP <= outB) r = (1 - norm(holdB, outB)) * 82;
      rooms.spot.style.clipPath = `circle(${r.toFixed(1)}% at 50% 50%)`;
    }
    if (rooms.frost) {
      let r = 0;
      const inA = B.spotEnd - 0.03;
      const peakA = B.spotEnd + 0.05;
      const holdB = B.frostEnd - 0.03;
      const outB = B.frostEnd + 0.05;
      if (scrollP >= inA && scrollP < peakA) r = norm(inA, peakA) * 82;
      else if (scrollP >= peakA && scrollP <= holdB) r = 82;
      else if (scrollP > holdB && scrollP <= outB) r = (1 - norm(holdB, outB)) * 82;
      rooms.frost.style.clipPath = `circle(${r.toFixed(1)}% at 50% 50%)`;
    }

    const setBack = (el, a, b) => {
      if (!el) return;
      const mid = (a + b) / 2;
      const half = Math.max(0.03, (b - a) / 2);
      const op = Math.max(0, 1 - Math.abs(scrollP - mid) / half);
      el.style.opacity = (op * 0.9).toFixed(3);
      el.style.transform = `translate3d(${((mid - scrollP) * 220).toFixed(1)}px, 0, 0) scale(${(0.95 + op * 0.08).toFixed(3)})`;
    };
    setBack(backWords.hero, -0.05, B.heroEnd);
    setBack(backWords.dive, B.heroEnd, B.diveEnd);
    setBack(backWords.spot, B.diveEnd, B.spotEnd);
    setBack(backWords.frost, B.spotEnd, B.frostEnd);
    setBack(backWords.studio, B.frostEnd, B.studioExitEnd);

    // Fade each stage card BEFORE its sticky box unpins upward over the phone
    const fadeStageCard = (el, unpinP) => {
      const card = el ? el.querySelector('.front-copy') : null;
      if (!card) return;
      const fadeSpan = Math.max(0.03, (B.vh / B.bandSpan) * 0.16);
      const fadeStart = Math.max(0.01, unpinP - fadeSpan);
      const op = scrollP >= fadeStart ? Math.max(0, 1 - norm(fadeStart, unpinP)) : 1;
      card.style.opacity = String(op);
    };
    fadeStageCard(stageEls.hero, B.unpins.hero || B.heroEnd * 0.45);
    fadeStageCard(stageEls.dive, B.unpins.dive || B.diveEnd * 0.75);
    fadeStageCard(stageEls.spot, B.unpins.spot || B.spotEnd * 0.82);
    fadeStageCard(stageEls.frost, B.unpins.frost || B.frostEnd * 0.88);
    const studioCopy = stageEls.studio ? stageEls.studio.querySelector('.front-copy') : null;
    if (studioCopy) {
      studioCopy.style.opacity = scrollP > B.studioExitStart ? String(Math.max(0, 1 - norm(B.studioExitStart, B.studioExitEnd))) : '1';
    }

    // 3D Flight Coordinates — glide in first 25% of stage and HOLD cleanly on opposite side!
    const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
    if (scrollP < B.heroEnd) {
      // Hero card on LEFT -> hold Phone cleanly on RIGHT (+23vw)
      targetPose.xPct = mobile ? 0 : 23;
      targetPose.yPct = mobile ? -25 : 0;
      targetPose.rotX = 4;
      targetPose.rotY = -14;
      targetPose.rotZ = 2;
      targetPose.scale = mobile ? 0.94 : 1.0;
      targetPose.spread = 1.05;
      targetPose.opacity = 1;
    } else if (scrollP < B.diveEnd) {
      // Dive card on RIGHT -> bank quickly LEFT (-24vw) in first 25%, then HOLD cleanly on LEFT
      const t = Math.min(1, norm(B.heroEnd, B.diveEnd) / 0.25);
      targetPose.xPct = lerp(mobile ? 0 : 23, mobile ? 0 : -24, t);
      targetPose.yPct = mobile ? -25 : 0;
      targetPose.rotX = lerp(4, -6, t);
      targetPose.rotY = lerp(-14, 16, t);
      targetPose.rotZ = lerp(2, -3, t);
      targetPose.scale = mobile ? 0.96 : 1.02;
      targetPose.spread = lerp(1.05, 1.24, t);
      targetPose.opacity = 1;
    } else if (scrollP < B.spotEnd) {
      // Spot card on LEFT -> bank quickly RIGHT (+24vw) in first 25%, then HOLD cleanly on RIGHT
      const t = Math.min(1, norm(B.diveEnd, B.spotEnd) / 0.25);
      targetPose.xPct = lerp(mobile ? 0 : -24, mobile ? 0 : 24, t);
      targetPose.yPct = mobile ? -25 : 0;
      targetPose.rotX = lerp(-6, 5, t);
      targetPose.rotY = lerp(16, -14, t);
      targetPose.rotZ = lerp(-3, 3, t);
      targetPose.scale = mobile ? 0.96 : 1.02;
      targetPose.spread = lerp(1.24, 1.15, t);
      targetPose.opacity = 1;
    } else if (scrollP < B.frostEnd) {
      // Frost card on RIGHT -> bank quickly LEFT (-24vw) in first 25%, then HOLD cleanly on LEFT
      const t = Math.min(1, norm(B.spotEnd, B.frostEnd) / 0.25);
      targetPose.xPct = lerp(mobile ? 0 : 24, mobile ? 0 : -24, t);
      targetPose.yPct = mobile ? -25 : 0;
      targetPose.rotX = lerp(5, -4, t);
      targetPose.rotY = lerp(-14, 15, t);
      targetPose.rotZ = lerp(3, -3, t);
      targetPose.scale = mobile ? 0.96 : 1.02;
      targetPose.spread = lerp(1.15, 1.32, t);
      targetPose.opacity = 1;
    } else if (scrollP < B.studioExitStart) {
      // Studio card on LEFT -> bank quickly RIGHT (+24vw) in first 25%, then HOLD with Halo
      const t = Math.min(1, norm(B.frostEnd, B.studioExitStart) / 0.3);
      targetPose.xPct = lerp(mobile ? 0 : -24, mobile ? 0 : 24, t);
      targetPose.yPct = mobile ? -25 : 0;
      targetPose.rotX = lerp(-4, 5, t);
      targetPose.rotY = lerp(15, -14, t);
      targetPose.rotZ = lerp(-3, 2, t);
      targetPose.scale = mobile ? 0.96 : 1.01;
      targetPose.spread = 1.2;
      targetPose.opacity = 1;
    } else {
      const t = norm(B.studioExitStart, B.studioExitEnd);
      targetPose.xPct = lerp(mobile ? 0 : 24, 0, t);
      targetPose.yPct = lerp(mobile ? -25 : 0, -110, t);
      targetPose.rotX = 0;
      targetPose.rotY = 0;
      targetPose.rotZ = 0;
      targetPose.scale = lerp(1, 0.72, t);
      targetPose.opacity = Math.max(0, 1 - t * 1.25);
    }

    if (studioHalo) {
      const haloOp = scrollP >= B.frostEnd && scrollP <= B.studioExitEnd
        ? Math.min(1, norm(B.frostEnd, B.frostEnd + 0.06)) * (1 - norm(B.studioExitStart, B.studioExitEnd))
        : 0;
      studioHalo.style.opacity = String(haloOp);
      studioHalo.style.transform = `scale(${(0.75 + haloOp * 0.35).toFixed(2)}) rotate(${(scrollP * 320).toFixed(1)}deg)`;
    }

    if (bandVisible && !rafRunning) {
      rafRunning = true;
      lastFrame = performance.now();
      requestAnimationFrame(tickHybrid);
    }
  };

  let lastFrame = performance.now();
  function tickHybrid(now) {
    if (!bandVisible) {
      rafRunning = false;
      return;
    }
    requestAnimationFrame(tickHybrid);
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const t = now * 0.001;

    const damp = reduced ? 1 : (1 - Math.exp(-11 * dt));
    currentPose.xPct += (targetPose.xPct - currentPose.xPct) * damp;
    currentPose.yPct += (targetPose.yPct - currentPose.yPct) * damp;
    currentPose.rotX += ((targetPose.rotX - pointerY * 5) - currentPose.rotX) * damp;
    currentPose.rotY += ((targetPose.rotY + pointerX * 9) - currentPose.rotY) * damp;
    currentPose.rotZ += (targetPose.rotZ - currentPose.rotZ) * damp;
    currentPose.scale += (targetPose.scale - currentPose.scale) * damp;
    currentPose.spread += (targetPose.spread - currentPose.spread) * damp;
    currentPose.opacity += (targetPose.opacity - currentPose.opacity) * damp;

    const bobY = reduced ? 0 : Math.sin(t * 1.55) * 6;
    carrier.style.opacity = currentPose.opacity.toFixed(3);
    carrier.style.transform = `translate3d(${currentPose.xPct.toFixed(2)}vw, calc(${currentPose.yPct.toFixed(2)}vh + ${bobY.toFixed(1)}px), 0) scale(${currentPose.scale.toFixed(3)}) rotateX(${currentPose.rotX.toFixed(2)}deg) rotateY(${currentPose.rotY.toFixed(2)}deg) rotateZ(${currentPose.rotZ.toFixed(2)}deg)`;

    if (!reduced) {
      const s = currentPose.spread;
      if (stickers.s4k) stickers.s4k.style.transform = `translate3d(${(-10 * s + pointerX * 14).toFixed(1)}px, ${(Math.sin(t * 1.8) * 7 - pointerY * 10).toFixed(1)}px, 40px) rotate(${(-7 + Math.sin(t) * 3).toFixed(1)}deg)`;
      if (stickers.mp3) stickers.mp3.style.transform = `translate3d(${(12 * s + pointerX * 18).toFixed(1)}px, ${(Math.cos(t * 1.6) * 8 - pointerY * 12).toFixed(1)}px, 55px) rotate(${(6 + Math.cos(t) * 3).toFixed(1)}deg)`;
      if (stickers.ads) stickers.ads.style.transform = `translate3d(${(-12 * s + pointerX * 16).toFixed(1)}px, ${(Math.cos(t * 1.9) * 7 - pointerY * 12).toFixed(1)}px, 45px) rotate(${(-5 - Math.sin(t) * 3).toFixed(1)}deg)`;
      if (stickers.ff) stickers.ff.style.transform = `translate3d(${(10 * s + pointerX * 14).toFixed(1)}px, ${(Math.sin(t * 2.1) * 6 - pointerY * 10).toFixed(1)}px, 35px) rotate(${(5 - Math.cos(t) * 3).toFixed(1)}deg)`;
    }
  }

  recomputeBounds();
  updateStoryTargets();
  window.addEventListener('scroll', updateStoryTargets, { passive: true });
  window.addEventListener('resize', () => {
    recomputeBounds();
    updateStoryTargets();
  }, { passive: true });
  window.addEventListener('load', () => {
    recomputeBounds();
    updateStoryTargets();
  });

  // Cursor-Reactive Giant PENGU Wordmark Footer
  const footerEl = document.getElementById('hybrid-reactive-footer');
  const letters = Array.from(document.querySelectorAll('#hybrid-reactive-footer .reactive-letter'));
  if (footerEl && letters.length && !reduced) {
    footerEl.addEventListener('pointermove', (e) => {
      letters.forEach(lt => {
        const r = lt.getBoundingClientRect();
        const dist = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        const prox = Math.max(0, 1 - dist / 240);
        lt.style.transform = `translateY(${(-prox * 18).toFixed(1)}px) scale(${(1 + prox * 0.14).toFixed(3)})`;
        lt.style.color = prox > 0.1 ? `rgba(255, 184, 0, ${(0.25 + prox * 0.75).toFixed(2)})` : '';
        lt.style.textShadow = prox > 0.25 ? `0 0 ${Math.round(prox * 32)}px rgba(255, 184, 0, 0.45)` : '';
      });
    }, { passive: true });
    footerEl.addEventListener('pointerleave', () => {
      letters.forEach(lt => {
        lt.style.transform = '';
        lt.style.color = '';
        lt.style.textShadow = '';
      });
    });
  }
}

/* ---------------------------------------------------------
   13. Mobile-Folder Style Screenshot Gallery (#screenshots)
   --------------------------------------------------------- */
function initMobileFolderGallery() {
  const foldersGrid = document.getElementById('gallery-folders-grid');
  const itemsGrid = document.getElementById('gallery-folder-items');
  const titleEl = document.getElementById('gallery-folder-title');
  const backBtn = document.getElementById('gallery-all-btn');
  if (!foldersGrid || !itemsGrid) return;

  const FOLDERS = [
    {
      id: 'all',
      name: 'All Screens',
      subtitle: 'Complete Pengu Android tour',
      keys: ['home', 'format', 'progress', 'downloading', 'musicPlayer', 'musicLyrics', 'musicSoundFx', 'downloads', 'settingsHub', 'menu', 'about']
    },
    {
      id: 'downloader',
      name: 'Downloader & 4K',
      subtitle: 'Home, 4K Formats & Queue',
      keys: ['home', 'format', 'progress', 'downloading']
    },
    {
      id: 'music',
      name: 'Music & AudioFX',
      subtitle: 'Player UI, Lyrics & EQ',
      keys: ['musicPlayer', 'musicLyrics', 'musicSoundFx']
    },
    {
      id: 'vault',
      name: 'Vault & Settings',
      subtitle: 'Storage, Lock, Drawer & Dev',
      keys: ['downloads', 'settingsHub', 'menu', 'about']
    }
  ];

  let activeFolderId = 'all';

  const renderFolderItems = (folderId, animateEntry = false) => {
    const folder = FOLDERS.find(f => f.id === folderId) || FOLDERS[0];
    activeFolderId = folder.id;

    foldersGrid.querySelectorAll('.mobile-folder-card').forEach(btn => {
      const isAct = btn.getAttribute('data-folder-id') === folder.id;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
      const icon = btn.querySelector('.folder-icon-glyph');
      if (icon) icon.textContent = isAct ? '📂' : '📁';
    });

    if (titleEl) {
      titleEl.textContent = `${folder.name} (${folder.keys.length} Screenshots)`;
    }
    if (backBtn) {
      backBtn.hidden = folder.id === 'all';
    }

    itemsGrid.innerHTML = '';
    folder.keys.forEach((key, idx) => {
      const data = SCREEN_DATA[key];
      if (!data) return;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'ss-shock-card';
      card.setAttribute('data-gallery-key', key);

      const ring = document.createElement('span');
      ring.className = 'shock-ring';

      const top = document.createElement('div');
      top.className = 'ss-card-top';
      const num = document.createElement('span');
      num.className = 'ss-num-badge';
      num.textContent = `${String(idx + 1).padStart(2, '0')} / ${folder.keys.length}`;
      const logo = document.createElement('img');
      logo.src = 'assets/icons/pengu-logo.png';
      logo.alt = '';
      logo.className = 'ss-mini-logo';
      logo.width = 24;
      logo.height = 24;
      top.appendChild(num);
      top.appendChild(logo);

      const frame = document.createElement('div');
      frame.className = 'ss-thumb-frame';
      const img = document.createElement('img');
      img.src = data.src;
      img.alt = data.title;
      img.className = 'ss-thumb-img';
      frame.appendChild(img);

      const title = document.createElement('div');
      title.className = 'ss-card-title';
      title.textContent = data.title.split(' — ')[0] || data.title;

      const sub = document.createElement('p');
      sub.className = 'ss-card-sub';
      sub.textContent = data.desc;

      card.appendChild(ring);
      card.appendChild(top);
      card.appendChild(frame);
      card.appendChild(title);
      card.appendChild(sub);

      card.addEventListener('click', (e) => {
        if (!prefersReducedMotion()) {
          ring.animate([
            { transform: 'scale(0.95)', opacity: 0.92 },
            { transform: 'scale(1.13)', opacity: 0 }
          ], { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
        if (typeof window.__penguOpenLightboxWithKeys === 'function') {
          window.__penguOpenLightboxWithKeys(folder.keys, key, e);
        }
      });

      if (animateEntry && !prefersReducedMotion()) {
        card.animate([
          { opacity: 0, transform: 'translateY(14px) scale(0.95)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ], { duration: 240, delay: Math.min(idx * 35, 180), easing: MOTION_EASE_OUT, fill: 'both' });
      }

      itemsGrid.appendChild(card);
    });
  };

  FOLDERS.forEach((folder) => {
    const fBtn = document.createElement('button');
    fBtn.type = 'button';
    fBtn.className = `mobile-folder-card${folder.id === activeFolderId ? ' active' : ''}`;
    fBtn.setAttribute('data-folder-id', folder.id);
    fBtn.setAttribute('role', 'tab');
    fBtn.setAttribute('aria-selected', String(folder.id === activeFolderId));

    const ring = document.createElement('span');
    ring.className = 'shock-ring';

    const topRow = document.createElement('div');
    topRow.className = 'folder-top-row';
    const iconChip = document.createElement('span');
    iconChip.className = 'folder-icon-chip';
    const glyph = document.createElement('span');
    glyph.className = 'folder-icon-glyph';
    glyph.textContent = folder.id === activeFolderId ? '📂' : '📁';
    const label = document.createElement('span');
    label.textContent = 'Album';
    iconChip.appendChild(glyph);
    iconChip.appendChild(label);

    const countBadge = document.createElement('span');
    countBadge.className = 'folder-count-badge tabular-nums';
    countBadge.textContent = `${folder.keys.length}`;
    topRow.appendChild(iconChip);
    topRow.appendChild(countBadge);

    const collage = document.createElement('div');
    collage.className = 'folder-collage';
    const previewKeys = folder.keys.slice(0, 4);
    while (previewKeys.length < 4) previewKeys.push(folder.keys[previewKeys.length % folder.keys.length]);
    previewKeys.forEach((k) => {
      const thumbBox = document.createElement('div');
      thumbBox.className = 'folder-mini-thumb';
      const tImg = document.createElement('img');
      tImg.src = SCREEN_DATA[k].src;
      tImg.alt = '';
      tImg.draggable = false;
      thumbBox.appendChild(tImg);
      collage.appendChild(thumbBox);
    });

    const fTitle = document.createElement('div');
    fTitle.className = 'folder-title';
    fTitle.textContent = folder.name;

    const fSub = document.createElement('div');
    fSub.className = 'folder-sub';
    fSub.textContent = folder.subtitle;

    fBtn.appendChild(ring);
    fBtn.appendChild(topRow);
    fBtn.appendChild(collage);
    fBtn.appendChild(fTitle);
    fBtn.appendChild(fSub);

    fBtn.addEventListener('click', () => {
      if (!prefersReducedMotion()) {
        ring.animate([
          { transform: 'scale(0.95)', opacity: 0.9 },
          { transform: 'scale(1.12)', opacity: 0 }
        ], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      }
      renderFolderItems(folder.id, true);
    });

    foldersGrid.appendChild(fBtn);
  });

  if (backBtn) {
    backBtn.addEventListener('click', () => renderFolderItems('all', true));
  }

  renderFolderItems('all', false);
}
