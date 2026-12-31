/**
 * Cobra-Man: Venom Strike — Memory-Safe VideoCutscenePlayer
 * Always mounts at most ONE <video> element at a time with preload="none",
 * playsInline, autoPlay, zero backdrop-filter, zero shadowBlur.
 * Releases the Android WebView decoder buffer via pause() + removeAttribute('src') + load()
 * immediately on onEnded, SKIP >>, error, or unmount.
 */

const VIDEO_STYLE_ID = 'cobra-video-cutscene-styles';

function ensureVideoStyles() {
  if (document.getElementById(VIDEO_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = VIDEO_STYLE_ID;
  style.textContent = `
    .vc-overlay {
      position: absolute; inset: 0; z-index: 46;
      display: flex; flex-direction: column; align-items: stretch; justify-content: center;
      background: #000000; overflow: hidden;
      user-select: none; -webkit-user-select: none;
      touch-action: manipulation;
    }
    .vc-topbar {
      position: absolute; top: 0; left: 0; right: 0; height: 48px;
      padding: 0 8px 0 12px; z-index: 6;
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: linear-gradient(180deg, rgba(0, 0, 0, 0.82) 0%, rgba(0, 0, 0, 0) 100%);
      pointer-events: none;
    }
    .vc-badge {
      background: rgba(0, 0, 0, 0.68);
      padding: 4px 12px; border-radius: 4px;
      border: 1px solid rgba(255, 215, 0, 0.42);
      color: #ffd700; font-size: 11px; font-weight: 900; letter-spacing: 1.4px;
      text-transform: uppercase; white-space: nowrap;
      overflow: hidden; text-overflow: ellipsis; max-width: 68%;
    }
    .vc-skip-btn {
      pointer-events: auto;
      min-width: 72px; min-height: 48px; padding: 0 8px;
      display: inline-flex; align-items: center; justify-content: center;
      background: transparent; border: none; color: #fff6d6;
      font-size: 11px; font-weight: 900; letter-spacing: 1.2px;
      cursor: pointer; touch-action: manipulation; flex-shrink: 0;
    }
    .vc-skip-btn > span {
      padding: 6px 12px; border-radius: 999px;
      background: rgba(8, 12, 16, 0.82);
      border: 1px solid rgba(255, 215, 0, 0.48);
    }
    .vc-skip-btn:active { color: #5cff9e; }
    .vc-video {
      width: 100%; height: 100%; object-fit: cover;
      background: #000000; display: block;
    }
    .vc-tap-unmute {
      position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%);
      z-index: 6; min-height: 48px; padding: 0 18px;
      display: inline-flex; align-items: center; justify-content: center;
      background: rgba(0, 0, 0, 0.78); border: 1.5px solid #ffd700;
      border-radius: 999px; color: #fff5cc;
      font-size: 11px; font-weight: 900; letter-spacing: 1.4px;
      text-transform: uppercase; cursor: pointer; touch-action: manipulation;
    }
    .vc-tap-unmute.hidden { display: none; }
  `;
  document.head.appendChild(style);
}

let activeInstance = null;

export class VideoCutscenePlayer {
  /**
   * @param {Object} opts
   * @param {HTMLElement} opts.container - Host container (e.g. #stageWrap)
   * @param {string} opts.src - Static string path to .webm cutscene video
   * @param {string} [opts.badgeLabel] - Top-left badge text
   * @param {boolean} [opts.muted=false] - Start muted (falls back to muted if unmuted autoplay is blocked)
   * @param {Function} [opts.onStart] - Called when video overlay mounts (pause BGM here)
   * @param {Function} [opts.onComplete] - Called after cleanup when video finishes or SKIP >> tapped
   * @param {Function} [opts.onError] - Called after cleanup when video fails to load/decode
   */
  constructor(opts) {
    ensureVideoStyles();
    if (activeInstance && activeInstance !== this) {
      activeInstance.destroy();
    }
    activeInstance = this;
    this.container = opts.container;
    this.src = String(opts.src || '');
    this.badgeLabel = opts.badgeLabel || 'CINEMATIC';
    this.startMuted = !!opts.muted;
    this.onStart = opts.onStart || (() => {});
    this.onComplete = opts.onComplete || (() => {});
    this.onError = opts.onError || opts.onComplete || (() => {});
    this._destroyed = false;
    this._finished = false;
    this._safetyTimer = null;
    this.el = null;
    this.video = null;

    if (!this.container || !this.src) {
      this._triggerError();
      return;
    }
    this._build();
  }

  _build() {
    try { this.onStart(); } catch (_) {}

    const overlay = document.createElement('div');
    overlay.className = 'vc-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', `${this.badgeLabel} video cutscene`);

    const video = document.createElement('video');
    video.className = 'vc-video';
    video.setAttribute('preload', 'none');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('autoplay', '');
    video.preload = 'none';
    video.playsInline = true;
    video.autoplay = true;
    video.controls = false;
    video.muted = this.startMuted;
    video.src = this.src;

    const topbar = document.createElement('div');
    topbar.className = 'vc-topbar';
    topbar.innerHTML =
      `<div class="vc-badge">${this.badgeLabel}</div>` +
      `<button type="button" class="vc-skip-btn" data-vc-skip aria-label="Skip video cutscene"><span>SKIP &gt;&gt;</span></button>`;

    const unmuteBtn = document.createElement('button');
    unmuteBtn.type = 'button';
    unmuteBtn.className = 'vc-tap-unmute hidden';
    unmuteBtn.setAttribute('aria-label', 'Tap for sound');
    unmuteBtn.textContent = 'TAP FOR SOUND';

    overlay.appendChild(video);
    overlay.appendChild(topbar);
    overlay.appendChild(unmuteBtn);

    const onEnded = () => this.finish(false);
    const onErr = () => this._triggerError();
    const onSkip = (e) => {
      e.stopPropagation();
      this.finish(true);
    };
    const onUnmute = (e) => {
      e.stopPropagation();
      video.muted = false;
      unmuteBtn.classList.add('hidden');
      video.play().catch(() => {});
    };

    video.addEventListener('ended', onEnded, { once: true });
    video.addEventListener('error', onErr, { once: true });
    topbar.querySelector('[data-vc-skip]').addEventListener('click', onSkip);
    unmuteBtn.addEventListener('click', onUnmute);

    this.el = overlay;
    this.video = video;
    this.container.appendChild(overlay);

    // Safety timeout in case a broken codec never emits ended/error
    this._safetyTimer = setTimeout(() => {
      if (!this._destroyed && video.readyState === 0) {
        this._triggerError();
      }
    }, 6500);

    try {
      video.load();
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (this._destroyed) return;
          // Retry muted if autoplay-with-audio policy blocked playback
          if (!video.muted) {
            video.muted = true;
            unmuteBtn.classList.remove('hidden');
            const p2 = video.play();
            if (p2 && typeof p2.catch === 'function') {
              p2.catch(() => this._triggerError());
            }
          } else {
            this._triggerError();
          }
        });
      }
    } catch (_) {
      this._triggerError();
    }
  }

  _releaseVideoBuffer() {
    if (this._safetyTimer) {
      clearTimeout(this._safetyTimer);
      this._safetyTimer = null;
    }
    const v = this.video;
    if (v) {
      try { v.pause(); } catch (_) {}
      try { v.removeAttribute('src'); } catch (_) {}
      try { v.load(); } catch (_) {}
      this.video = null;
    }
  }

  finish() {
    if (this._finished || this._destroyed) return;
    this._finished = true;
    const cb = this.onComplete;
    this.destroy();
    try { cb(); } catch (_) {}
  }

  _triggerError() {
    if (this._finished || this._destroyed) return;
    this._finished = true;
    const cb = this.onError;
    this.destroy();
    try { cb(); } catch (_) {}
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this._releaseVideoBuffer();
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
    if (activeInstance === this) activeInstance = null;
  }
}
