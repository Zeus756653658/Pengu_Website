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
    setIndexImmediate: (targetKeyOrIndex) => {
      const idx = typeof targetKeyOrIndex === 'number'
        ? targetKeyOrIndex
        : keys.indexOf(targetKeyOrIndex);
      commitIndex(idx >= 0 ? idx : 0, false);
    },
    goTo,
    prev: () => goTo(activeIndex - 1, -1),
    next: () => goTo(activeIndex + 1, 1)
  };
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initMotionSystem();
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

    nextTab.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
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
    btn.addEventListener('click', () => pager.goTo(idx));
  });

  if (prevBtn) prevBtn.addEventListener('click', () => pager.prev());
  if (nextBtn) nextBtn.addEventListener('click', () => pager.next());
}

/* ---------------------------------------------------------
   2B. Music UI & Echo Sound FX Section Switcher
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
   8. Download Option Popup Modal
   --------------------------------------------------------- */
function initDownloadModal() {
  const modal = document.getElementById('download-modal');
  const closeBtn = document.getElementById('download-modal-close');
  const triggers = document.querySelectorAll('.download-modal-trigger, a[href="#download-modal"], [data-download-modal]');

  if (!modal) return;

  const { openModal } = setupModalAccessibility(
    modal,
    closeBtn,
    () => modal.querySelector('.download-option-item') || closeBtn
  );
  triggers.forEach(t => t.addEventListener('click', openModal));
}

/* ---------------------------------------------------------
   9. GitHub Release Auto-Sync Engine (Links, Sizes & Version)
   --------------------------------------------------------- */
const PENGU_RELEASE_CONFIG = {
  owner: 'Zeus756653658',
  repo: 'Pengu',
  cacheKey: 'pengu-github-release-cache-v2',
  fallbackVersion: '1.3.4-beta.7',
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

/** Compare release version strings such as "1.3.4-beta.7" vs "1.3.4" or "1.2.0". */
function compareReleaseVersions(a, b) {
  const parse = (ver) => {
    const clean = String(ver || '').trim().replace(/^v/i, '');
    const [core, pre = ''] = clean.split('-', 2);
    return {
      nums: core.split('.').map(n => parseInt(n, 10) || 0),
      pre: pre ? pre.split('.').map(p => (/^\d+$/.test(p) ? parseInt(p, 10) : p.toLowerCase())) : []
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
  const cleanVersion = rawTag.replace(/^v/i, '') || PENGU_RELEASE_CONFIG.fallbackVersion;
  return {
    version: cleanVersion,
    vVersion: `v${cleanVersion}`,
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
  const heroBadge = document.querySelector('.hero-badge');

  // Pause hero badge pulse ring cleanly whenever offscreen (fixing-motion-performance)
  if (heroBadge && 'IntersectionObserver' in window && !prefersReduced) {
    const pulseObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        heroBadge.classList.toggle('is-offscreen', !entry.isIntersecting);
      }
    }, { threshold: 0.01 });
    pulseObserver.observe(heroBadge);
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
