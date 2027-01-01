/**
 * Reusable Motion-Comic Cutscene Player & Seal Victory Splash
 * Zero external deps, zero backdrop-filter, zero shadowBlur, GPU transform pan/zoom.
 * Removes all DOM nodes & timers immediately when closed so combat RAM stays lean.
 */

const STYLE_ID = 'cobra-motion-comic-styles';

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .mc-overlay {
      position: absolute; inset: 0; z-index: 42;
      display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start;
      background: #07090b; overflow: hidden;
      user-select: none; -webkit-user-select: none;
      touch-action: manipulation;
    }
    .mc-topbar {
      flex: 0 0 auto; width: 100%; height: 36px;
      padding: 0 8px 0 12px; z-index: 12;
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: rgba(6, 8, 12, 0.96);
      border-bottom: 1px solid rgba(255, 215, 0, 0.24);
      pointer-events: auto;
    }
    .mc-chapter-tag {
      background: rgba(0, 0, 0, 0.6);
      padding: 4px 12px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 1.4px;
      color: #ffd700;
      text-transform: uppercase;
      border: 1px solid rgba(255, 215, 0, 0.35);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 68%;
    }
    .mc-skip-btn {
      pointer-events: auto;
      min-width: 68px; min-height: 48px; margin: -6px 0; padding: 0 8px;
      display: inline-flex; align-items: center; justify-content: center;
      background: transparent; border: none; color: rgba(235, 238, 244, 0.78);
      font-size: 11px; font-weight: 800; letter-spacing: 1.2px;
      cursor: pointer; touch-action: manipulation; flex-shrink: 0;
    }
    .mc-skip-btn > span {
      padding: 4px 10px; border-radius: 999px;
      background: rgba(12, 14, 18, 0.78);
      border: 1px solid rgba(255, 255, 255, 0.22);
    }
    .mc-skip-btn:active { color: #ffffff; }
    .mc-viewport {
      position: relative; flex: 1 1 auto; min-height: 0; width: 100%;
      overflow: hidden; background: #050709;
      display: flex; align-items: center; justify-content: center;
    }
    .mc-panel-crop {
      position: relative;
      height: 100%;
      max-width: 100%;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      background: #0a0c10;
      box-shadow: 0 0 0 2px #090b0e;
    }
    .mc-sheet-img {
      position: absolute; left: 0; top: 0;
      width: 100%; height: 100%;
      object-fit: cover;
      transform-origin: 0% 0%;
      will-change: transform, opacity;
      transition: opacity 0.8s ease-in-out, transform 0.8s cubic-bezier(0.22, 0.85, 0.28, 1);
      pointer-events: none;
    }
    .mc-sheet-img.full-page {
      object-fit: contain;
      background: #050709;
      transform-origin: 50% 50%;
    }
    .mc-sheet-img.mc-fading { opacity: 0; }
    .mc-panel-crop.full-page {
      width: 100%; height: 100%; max-width: 100%; aspect-ratio: auto; box-shadow: none;
    }
    .mc-panel-crop.no-anim .mc-sheet-img { transition: opacity 0.8s ease-in-out; }
    .mc-panel-canvas-wrap {
      position: relative; width: 100%; height: 100%;
      display: flex; align-items: center; justify-content: center;
      padding: 8px; box-sizing: border-box; overflow: hidden;
    }
    .mc-panel-canvas {
      max-width: 100%; max-height: 100%; width: auto; height: auto;
      border: 2.5px solid #090b0d; border-radius: 8px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.75);
      background: #0a0c10; will-change: transform, opacity;
      transition: opacity 0.36s ease, transform 0.38s cubic-bezier(0.22, 0.85, 0.28, 1);
      opacity: 1; transform: translate3d(0, 0, 0);
    }
    .mc-panel-canvas.mc-slide-out { opacity: 0; transform: translate3d(-32px, 0, 0) scale(0.985); }
    .mc-panel-canvas.mc-slide-in { opacity: 0; transform: translate3d(32px, 0, 0) scale(0.985); }
    .mc-next-btn {
      pointer-events: auto; min-height: 48px; min-width: 116px; padding: 8px 20px;
      border-radius: 10px; background: linear-gradient(180deg, #5cff9e 0%, #16b850 100%);
      border: 2px solid #e6fff0; color: #051c0d; font-size: 12px; font-weight: 900;
      letter-spacing: 1.4px; text-transform: uppercase; cursor: pointer; touch-action: manipulation;
    }
    .mc-next-btn:active { transform: scale(0.96); }
    .mc-controls-row {
      width: min(96%, 680px); display: flex; align-items: center; justify-content: space-between; gap: 10px; pointer-events: auto;
    }
    .mc-kb-wrap {
      position: relative; width: 100%; height: 100%;
      display: flex; align-items: center; justify-content: center;
      overflow: hidden; will-change: transform;
    }
    .mc-kb-wrap.kb-a { animation: mcKbA 4.6s ease-out forwards; }
    .mc-kb-wrap.kb-b { animation: mcKbB 4.6s ease-out forwards; }
    .mc-kb-wrap.kb-c { animation: mcKbC 4.6s ease-out forwards; }
    @keyframes mcKbA {
      from { transform: scale(1.0) translate3d(0%, 0%, 0); }
      to   { transform: scale(1.085) translate3d(-1.4%, -0.8%, 0); }
    }
    @keyframes mcKbB {
      from { transform: scale(1.03) translate3d(1.2%, 0.4%, 0); }
      to   { transform: scale(1.10) translate3d(-1.0%, -0.6%, 0); }
    }
    @keyframes mcKbC {
      from { transform: scale(1.02) translate3d(-0.8%, 0.5%, 0); }
      to   { transform: scale(1.095) translate3d(0.8%, -0.8%, 0); }
    }
    .mc-lines-box {
      width: min(96%, 700px); display: flex; flex-direction: column; gap: 3px;
      padding: 7px 14px; background: rgba(10, 14, 12, 0.92);
      border: 2px solid #2eff94; border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.68); text-align: center;
    }
    .mc-line {
      color: #fff6d6; font-size: clamp(11px, 2.1vw, 13.5px);
      font-weight: 900; line-height: 1.25; letter-spacing: 0.3px; min-height: 1.2em;
      opacity: 0; transform: translate3d(0, 4px, 0);
      transition: opacity 0.28s ease, transform 0.28s ease;
    }
    .mc-line.shown { opacity: 1; transform: translate3d(0, 0, 0); }
    .mc-line.accent { color: #7cffb2; font-size: clamp(11.5px, 2.2vw, 14px); letter-spacing: 0.8px; }
    .mc-tap-prompt {
      font-size: 10px; font-weight: 900; letter-spacing: 1.3px; color: #ffe885;
      text-transform: uppercase; animation: mcTitlePulse 1.25s ease-in-out infinite; white-space: nowrap;
    }
    .mc-shake-wrap {
      position: absolute; inset: 0;
      will-change: transform;
    }
    .mc-shake-wrap.shaking {
      animation: mcMicroShake 0.42s ease-out 1;
    }
    @keyframes mcMicroShake {
      0%   { transform: translate3d(0, 0, 0); }
      18%  { transform: translate3d(-4px, 3px, 0); }
      38%  { transform: translate3d(4px, -2px, 0); }
      58%  { transform: translate3d(-3px, -2px, 0); }
      78%  { transform: translate3d(2px, 2px, 0); }
      100% { transform: translate3d(0, 0, 0); }
    }
    .mc-banner-wrap {
      flex: 0 0 auto; width: 100%; z-index: 10;
      padding: 6px 14px 8px;
      background: #07090b;
      border-top: 1px solid rgba(255, 215, 0, 0.18);
      display: flex; flex-direction: column; align-items: center; gap: 5px;
      pointer-events: none;
    }
    .mc-caption-box {
      width: min(96%, 680px);
      padding: 6px 14px;
      background: #fff5d6;
      border: 2.5px solid #090b0d;
      box-shadow: 3px 3px 0 #090b0d;
      transform: skewX(-4deg);
      color: #120e07;
      font-size: clamp(11.5px, 2vw, 14px);
      font-weight: 900; line-height: 1.22; letter-spacing: 0.25px;
      text-align: center;
    }
    .mc-caption-box > span {
      display: block; transform: skewX(4deg);
    }
    .mc-meta-row {
      width: min(96%, 680px);
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      font-size: 10px; font-weight: 900; letter-spacing: 1px;
      color: rgba(255, 224, 140, 0.88);
    }
    .mc-progress-track {
      flex: 1; height: 4px; border-radius: 99px;
      background: rgba(255, 255, 255, 0.16); overflow: hidden;
    }
    .mc-progress-fill {
      height: 100%; width: 0%;
      background: linear-gradient(90deg, #ffba36, #4cff96);
    }

    /* Full-Screen Intro Title Card */
    .mc-title-overlay {
      position: absolute; inset: 0; z-index: 43;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      overflow: hidden; background: #050709;
      user-select: none; -webkit-user-select: none;
      touch-action: manipulation;
      animation: mcTitleFadeIn 0.35s ease-out forwards;
    }
    .mc-title-overlay.sliding-out {
      animation: mcTitleSlideOut 0.32s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }
    @keyframes mcTitleFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes mcTitleSlideOut {
      from { opacity: 1; transform: translate3d(0, 0, 0); }
      to   { opacity: 0; transform: translate3d(-4%, 0, 0); }
    }
    .mc-title-bg {
      position: absolute; inset: 0; width: 100%; height: 100%;
      object-fit: cover; pointer-events: none;
      animation: mcTitleZoom 4.6s ease-out forwards;
    }
    @keyframes mcTitleZoom {
      from { transform: scale(1.0); }
      to   { transform: scale(1.06); }
    }
    .mc-title-scrim {
      position: absolute; inset: 0; pointer-events: none;
      background: radial-gradient(ellipse at 50% 50%, rgba(4, 7, 11, 0.72) 0%, rgba(4, 7, 11, 0.42) 55%, rgba(4, 6, 9, 0.76) 100%);
    }
    .mc-title-skip {
      position: absolute; top: 4px; right: 8px; z-index: 6;
      min-width: 72px; min-height: 48px; padding: 0 10px;
      display: inline-flex; align-items: center; justify-content: center;
      background: transparent; border: none; color: rgba(255, 240, 200, 0.88);
      font-size: 11px; font-weight: 900; letter-spacing: 1.2px;
      cursor: pointer; touch-action: manipulation;
    }
    .mc-title-skip > span {
      padding: 5px 12px; border-radius: 999px;
      background: rgba(0, 0, 0, 0.65);
      border: 1px solid rgba(255, 215, 0, 0.45);
    }
    .mc-title-center {
      position: relative; z-index: 4;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 14px 20px; max-width: min(88%, 580px); gap: 8px;
    }
    .mc-title-eyebrow {
      background: rgba(0, 0, 0, 0.68);
      padding: 4px 12px; border-radius: 4px;
      border: 1px solid rgba(255, 215, 0, 0.5);
      color: #ffd700; font-size: 11px; font-weight: 900; letter-spacing: 2px;
      text-transform: uppercase;
    }
    .mc-title-heading {
      margin: 0; color: #fff6d1;
      font-size: clamp(20px, 4.3vw, 34px);
      font-weight: 900; line-height: 1.08; letter-spacing: 1.4px;
      text-transform: uppercase;
      text-shadow: 0 3px 0 #070a0d, 0 0 18px rgba(0, 0, 0, 0.9);
    }
    .mc-title-subtitle {
      margin: 0; color: #d8ffe7;
      font-size: clamp(12.5px, 2.2vw, 16px);
      font-weight: 800; line-height: 1.3; letter-spacing: 0.4px;
      text-shadow: 0 2px 6px rgba(0, 0, 0, 0.95);
    }
    .mc-title-cta {
      margin-top: 8px;
      padding: 7px 16px; border-radius: 999px;
      background: rgba(0, 0, 0, 0.66);
      border: 1.5px solid rgba(92, 255, 158, 0.72);
      color: #7cffb2; font-size: 11px; font-weight: 900; letter-spacing: 2px;
      text-transform: uppercase;
      animation: mcTitlePulse 1.35s ease-in-out infinite;
    }
    @keyframes mcTitlePulse {
      0%, 100% { opacity: 0.72; }
      50%      { opacity: 1; }
    }
    .mc-title-bar {
      position: absolute; left: 0; right: 0; bottom: 0; height: 4px;
      background: rgba(255, 255, 255, 0.14); z-index: 5;
    }
    .mc-title-bar-fill {
      height: 100%; width: 0%;
      background: linear-gradient(90deg, #ffd700, #4cff96);
    }

    /* Seal Victory Splash */
    .seal-overlay {
      position: absolute; inset: 0; z-index: 44;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      overflow: hidden; background: #060908;
      touch-action: manipulation;
    }
    .seal-bg-crop {
      position: absolute; inset: 0; overflow: hidden;
      background: #060908;
      display: flex; align-items: center; justify-content: center;
    }
    .seal-frame-crop {
      position: relative;
      min-width: 100%; min-height: 100%;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      flex-shrink: 0;
    }
    .seal-bg-img {
      position: absolute; left: 0; top: 0; width: 100%; height: 100%;
      object-fit: cover; transform-origin: 0% 0%;
      animation: sealImgPop 0.55s cubic-bezier(0.2, 0.9, 0.25, 1) forwards;
    }
    @keyframes sealImgPop {
      from { opacity: 0.35; }
      to   { opacity: 1; }
    }
    .seal-scrim {
      position: absolute; inset: 0;
      background: radial-gradient(circle at 50% 42%, rgba(8, 22, 16, 0.12) 0%, rgba(5, 8, 10, 0.78) 76%, rgba(4, 6, 8, 0.94) 100%);
      pointer-events: none;
    }
    .seal-content {
      position: relative; z-index: 6;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 10px; padding: 18px 20px; text-align: center;
      max-width: min(92%, 520px);
    }
    .seal-badge {
      padding: 5px 14px; border-radius: 999px;
      background: rgba(6, 28, 18, 0.92);
      border: 2px solid var(--seal-accent, #3cff8f);
      color: var(--seal-accent, #3cff8f);
      font-size: 11px; font-weight: 900; letter-spacing: 2px;
      text-transform: uppercase;
    }
    .seal-title {
      margin: 0;
      color: #fff6cf;
      font-size: clamp(24px, 5vw, 38px);
      font-weight: 900; letter-spacing: 1.5px; line-height: 1.06;
      text-transform: uppercase;
      text-shadow: 0 3px 0 #090b0d, 0 0 18px rgba(60, 255, 143, 0.45);
    }
    .seal-power {
      padding: 8px 16px; border-radius: 8px;
      background: rgba(10, 14, 14, 0.9);
      border: 2px solid #ffd454;
      box-shadow: 4px 4px 0 #07090b;
      color: #ffe88a;
      font-size: clamp(14px, 2.8vw, 19px); font-weight: 900; letter-spacing: 1.2px;
      text-transform: uppercase;
    }
    .seal-desc {
      margin: 0; max-width: 380px;
      color: #e4f3e9; font-size: 12.5px; font-weight: 700; line-height: 1.35;
      text-shadow: 0 2px 4px #050708;
    }
    .seal-continue-btn {
      margin-top: 6px;
      min-height: 50px; min-width: 196px; padding: 12px 26px;
      border-radius: 10px;
      background: linear-gradient(180deg, #5cff9e 0%, #16b850 62%, #0a6e2d 100%);
      border: 3px solid #08120c;
      outline: 2px solid #e6fff0;
      box-shadow: 0 4px 0 #06140b;
      color: #051c0d; font-size: 15px; font-weight: 900; letter-spacing: 1.8px;
      text-transform: uppercase; cursor: pointer; touch-action: manipulation;
    }
    .seal-continue-btn:active { transform: translateY(2px); }
  `;
  document.head.appendChild(style);
}

function resolvePath(assetPath, assetBase) {
  if (!assetPath) return '';
  if (!assetBase) return assetPath;
  const clean = assetPath.startsWith('/cobra_man_assets/')
    ? assetPath.slice('/cobra_man_assets/'.length)
    : assetPath.replace(/^\/+/, '');
  return assetBase.replace(/\/?$/, '/') + clean;
}

/**
 * Computes exact CSS transform to zoom cleanly onto panel (col, row) inside a cols x rows sheet.
 * Slight overscan (1.035) trims outer grid dividers cleanly so zero neighboring panel pixels bleed in.
 */
function panelTransform(col, row, cols = 3, rows = 2, overscan = 1.035) {
  const sx = cols * overscan;
  const sy = rows * overscan;
  const padX = (1 - 1 / overscan) * 0.5;
  const padY = (1 - 1 / overscan) * 0.5;
  const tx = -((col + padX) / cols) * 100;
  const ty = -((row + padY) / rows) * 100;
  return `scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) translate3d(${tx.toFixed(4)}%, ${ty.toFixed(4)}%, 0)`;
}

export class MotionComicPlayer {
  /**
   * @param {Object} opts
   * @param {HTMLElement} opts.container - Host element (e.g. #stageWrap so footer stays visible)
   * @param {string} opts.storyboardSrc - Path to 3x2 storyboard .webp
   * @param {string[]} opts.captions - 6 short dramatic subtitle lines
   * @param {string} [opts.chapterLabel] - Optional top-left badge text
   * @param {number} [opts.autoAdvanceMs=8000] - Locked reading time per panel (no skip / tap-to-next)
   * @param {boolean} [opts.fullPage=false] - Show entire storyboard page (e.g. ending_dawn_storyboard.webp)
   * @param {string} [opts.assetBase=''] - Optional path prefix for Android file:// assets
   * @param {Function} [opts.onComplete] - Called strictly after the final timer finishes
   * @param {Function} [opts.onPanelChange] - Optional callback(panelIndex) for SFX cues
   */
  constructor(opts) {
    ensureStyles();
    this.container = opts.container;
    this.storyboardSrc = resolvePath(opts.storyboardSrc, opts.assetBase || '');
    this.customPanels = Array.isArray(opts.customPanels) && opts.customPanels.length > 0 ? opts.customPanels : null;
    this.showControls = !!opts.showControls;
    this.kenBurns = !!opts.kenBurns;
    this.tapPrompt = !!opts.tapPrompt;
    this.captions = Array.isArray(opts.captions)
      ? opts.captions
      : (this.customPanels ? this.customPanels.map(p => p.caption || (Array.isArray(p.lines) ? p.lines.join(' ') : '')) : []);
    this.chapterLabel = opts.chapterLabel || 'STORY';
    this.fullPage = !!opts.fullPage && !this.customPanels;
    this.cols = opts.cols || 3;
    this.rows = opts.rows || 2;
    this.panelRects = Array.isArray(opts.panelRects) && opts.panelRects.length > 0 ? opts.panelRects : null;
    this.sheetWidth = opts.sheetWidth || 2688;
    this.sheetHeight = opts.sheetHeight || 1512;
    this.autoAdvanceMs = opts.autoAdvanceMs || (this.customPanels ? 6500 : (this.fullPage ? 11500 : 8000));
    this.onComplete = opts.onComplete || (() => {});
    this.onPanelChange = opts.onPanelChange || null;
    this.index = 0;
    this.panelCount = this.customPanels ? this.customPanels.length : (this.fullPage ? 1 : (this.panelRects ? this.panelRects.length : this.cols * this.rows));
    this._timer = null;
    this._fadeTimer = null;
    this._lineTimers = [];
    this._typeTimers = [];
    this._raf = null;
    this._destroyed = false;
    this._sourceImg = null;
    this._sourceReady = false;
    this._build();
    if (this.customPanels) {
      const img = new Image();
      img.onload = () => {
        if (this._destroyed) return;
        this._sourceImg = img;
        this._sourceReady = true;
        this._drawCustomPanel(this.index);
      };
      img.src = this.storyboardSrc;
      this._sourceImg = img;
    }
    this._showPanel(0, true);
  }

  _clearTextTimers() {
    for (let i = 0; i < this._lineTimers.length; i++) clearTimeout(this._lineTimers[i]);
    for (let i = 0; i < this._typeTimers.length; i++) clearInterval(this._typeTimers[i]);
    this._lineTimers = [];
    this._typeTimers = [];
  }

  _build() {
    const el = document.createElement('div');
    el.className = 'mc-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', `${this.chapterLabel} Motion Comic`);
    const skipBtnHtml = this.showControls
      ? `<button type="button" class="mc-skip-btn" data-mc-skip aria-label="Skip cutscene"><span>SKIP</span></button>`
      : '';
    const viewportHtml = this.customPanels
      ? `<div class="mc-panel-canvas-wrap" data-mc-tap-area>` +
          `<div class="mc-kb-wrap" data-mc-kb>` +
            `<canvas class="mc-panel-canvas" data-mc-canvas width="960" height="540" aria-label="${this.chapterLabel} panel"></canvas>` +
          `</div>` +
        `</div>`
      : `<div class="${this.fullPage ? 'mc-panel-crop full-page no-anim' : 'mc-panel-crop no-anim'}">` +
          `<div class="mc-shake-wrap">` +
            `<img class="${this.fullPage ? 'mc-sheet-img full-page mc-fading' : 'mc-sheet-img mc-fading'}" src="${this.storyboardSrc}" alt="${this.chapterLabel} storyboard" draggable="false" />` +
          `</div>` +
        `</div>`;
    const hasMultiLines = this.customPanels && this.customPanels.some(p => Array.isArray(p.lines) && p.lines.length > 0);
    const captionBoxHtml = this.fullPage ? '' : (
      hasMultiLines
        ? `<div class="mc-lines-box" data-mc-lines></div>`
        : `<div class="mc-caption-box"><span data-mc-caption></span></div>`
    );
    const rightActionHtml = this.tapPrompt
      ? `<span class="mc-tap-prompt" data-mc-next>TAP TO CONTINUE &#9654;</span>`
      : `<button type="button" class="mc-next-btn" data-mc-next>NEXT &#9654;</button>`;
    const controlsHtml = this.showControls
      ? `<div class="mc-controls-row">` +
          `<span data-mc-counter>PANEL 1 / ${this.panelCount}</span>` +
          rightActionHtml +
        `</div>`
      : `<div class="mc-meta-row">` +
          `<span data-mc-counter>${this.fullPage ? 'FINALE' : `PANEL 1 / ${this.panelCount}`}</span>` +
          `<div class="mc-progress-track"><div class="mc-progress-fill" data-mc-fill></div></div>` +
        `</div>`;
    el.innerHTML =
      `<div class="mc-topbar">` +
        `<div class="mc-chapter-tag">${this.chapterLabel}</div>` +
        skipBtnHtml +
      `</div>` +
      `<div class="mc-viewport">${viewportHtml}</div>` +
      `<div class="mc-banner-wrap">` +
        captionBoxHtml +
        controlsHtml +
        (this.showControls ? `<div class="mc-meta-row" style="margin-top:2px;"><div class="mc-progress-track"><div class="mc-progress-fill" data-mc-fill></div></div></div>` : '') +
      `</div>`;

    this.el = el;
    this.cropEl = el.querySelector('.mc-panel-crop');
    this.shakeEl = el.querySelector('.mc-shake-wrap');
    this.kbEl = el.querySelector('[data-mc-kb]');
    this.imgEl = el.querySelector('.mc-sheet-img');
    this.canvasEl = el.querySelector('[data-mc-canvas]');
    this.captionEl = el.querySelector('[data-mc-caption]');
    this.linesEl = el.querySelector('[data-mc-lines]');
    this.counterEl = el.querySelector('[data-mc-counter]');
    this.fillEl = el.querySelector('[data-mc-fill]');
    this.nextBtn = el.querySelector('[data-mc-next]');
    const skipBtn = el.querySelector('[data-mc-skip]');
    const tapArea = el.querySelector('[data-mc-tap-area]');

    const blockEarlyAdvance = (e) => { e.stopPropagation(); };
    el.addEventListener('click', blockEarlyAdvance);
    el.addEventListener('touchstart', blockEarlyAdvance, { passive: true });
    if (skipBtn) skipBtn.addEventListener('click', (e) => { e.stopPropagation(); this.skip(); });
    if (this.nextBtn) this.nextBtn.addEventListener('click', (e) => { e.stopPropagation(); this.advance(); });
    if (tapArea) tapArea.addEventListener('click', (e) => { e.stopPropagation(); this.advance(); });
    this.container.appendChild(el);
  }

  _drawCustomPanel(idx) {
    if (!this.canvasEl || !this.customPanels || !this._sourceReady || !this._sourceImg) return;
    const p = this.customPanels[idx];
    if (!p) return;
    const c = this.canvasEl;
    const maxW = 1280;
    const scale = Math.min(1, maxW / p.w);
    c.width = Math.max(1, Math.round(p.w * scale));
    c.height = Math.max(1, Math.round(p.h * scale));
    const cctx = c.getContext('2d');
    if (!cctx) return;
    cctx.clearRect(0, 0, c.width, c.height);
    cctx.save();
    if (Array.isArray(p.polygon) && p.polygon.length >= 3) {
      cctx.fillStyle = '#06090c';
      cctx.fillRect(0, 0, c.width, c.height);
      cctx.beginPath();
      for (let i = 0; i < p.polygon.length; i++) {
        const px = (p.polygon[i][0] - p.x) * scale;
        const py = (p.polygon[i][1] - p.y) * scale;
        if (i === 0) cctx.moveTo(px, py);
        else cctx.lineTo(px, py);
      }
      cctx.closePath();
      cctx.clip();
    }
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(this._sourceImg, p.x, p.y, p.w, p.h, 0, 0, c.width, c.height);
    cctx.restore();
  }

  _renderAnimatedLines(lines) {
    this._clearTextTimers();
    if (!this.linesEl) return;
    this.linesEl.innerHTML = '';
    if (!Array.isArray(lines) || lines.length === 0) return;
    const perLineDelay = Math.max(240, Math.min(620, Math.floor((this.autoAdvanceMs * 0.62) / lines.length)));
    lines.forEach((txt, i) => {
      const div = document.createElement('div');
      const isSfx = /!$|KRA|ZRRR|THE VENOM STRIKE/.test(txt);
      div.className = 'mc-line' + (isSfx ? ' accent' : '');
      div.textContent = '';
      this.linesEl.appendChild(div);
      const startTimer = setTimeout(() => {
        if (this._destroyed) return;
        div.classList.add('shown');
        let pos = 0;
        const step = Math.max(1, Math.ceil(txt.length / 18));
        const iv = setInterval(() => {
          if (this._destroyed) { clearInterval(iv); return; }
          pos = Math.min(txt.length, pos + step);
          div.textContent = txt.slice(0, pos);
          if (pos >= txt.length) clearInterval(iv);
        }, 20);
        this._typeTimers.push(iv);
      }, i * perLineDelay);
      this._lineTimers.push(startTimer);
    });
  }

  advance() {
    if (this._destroyed) return;
    if (this.index < this.panelCount - 1) this._showPanel(this.index + 1, false);
    else this.finish();
  }

  skip() {
    if (this._destroyed) return;
    this.destroy();
    this.onComplete({ skipped: true });
  }

  _showPanel(idx, instant = false) {
    if (this._destroyed) return;
    this.index = idx;
    const applyPanel = () => {
      if (this._destroyed) return;
      const pObj = this.customPanels ? this.customPanels[idx] : null;
      if (this.customPanels && this.canvasEl) {
        this._drawCustomPanel(idx);
        if (this.kenBurns && this.kbEl) {
          this.kbEl.classList.remove('kb-a', 'kb-b', 'kb-c');
          void this.kbEl.offsetWidth;
          this.kbEl.classList.add((pObj && pObj.kb) || (['kb-a', 'kb-b', 'kb-c'][idx % 3]));
        }
        this.canvasEl.classList.remove('mc-slide-out');
        this.canvasEl.classList.add('mc-slide-in');
        void this.canvasEl.offsetWidth;
        requestAnimationFrame(() => {
          if (!this._destroyed && this.canvasEl) this.canvasEl.classList.remove('mc-slide-in');
        });
      } else if (this.fullPage) {
        this.imgEl.style.transform = 'none';
        requestAnimationFrame(() => {
          if (!this._destroyed && this.imgEl) this.imgEl.classList.remove('mc-fading');
        });
      } else {
        const rect = this.panelRects ? this.panelRects[idx] : null;
        this.cropEl.classList.add('no-anim');
        if (rect) {
          const sx = this.sheetWidth / rect.w;
          const sy = this.sheetHeight / rect.h;
          const tx = -(rect.x / this.sheetWidth) * 100;
          const ty = -(rect.y / this.sheetHeight) * 100;
          this.imgEl.style.transform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) translate3d(${tx.toFixed(4)}%, ${ty.toFixed(4)}%, 0)`;
        } else {
          const col = idx % this.cols;
          const row = Math.floor(idx / this.cols);
          this.imgEl.style.transform = panelTransform(col, row, this.cols, this.rows, 1.035);
        }
        void this.imgEl.offsetWidth;
        this.cropEl.classList.remove('no-anim');
        requestAnimationFrame(() => {
          if (!this._destroyed && this.imgEl) this.imgEl.classList.remove('mc-fading');
        });
        if (idx >= 2 && this.shakeEl) {
          this.shakeEl.classList.remove('shaking');
          void this.shakeEl.offsetWidth;
          this.shakeEl.classList.add('shaking');
        }
      }
      if (this.linesEl && pObj && Array.isArray(pObj.lines)) {
        this._renderAnimatedLines(pObj.lines);
      } else if (this.captionEl) {
        this.captionEl.textContent = this.captions[idx] || '';
      }
      this.counterEl.textContent = this.fullPage ? 'FINALE' : `PANEL ${idx + 1} / ${this.panelCount}`;
      if (this.nextBtn && !this.tapPrompt) this.nextBtn.textContent = idx < this.panelCount - 1 ? 'NEXT \u25B6' : 'FINISH \u25B6';
      else if (this.nextBtn && this.tapPrompt) this.nextBtn.textContent = idx < this.panelCount - 1 ? 'TAP TO CONTINUE \u25B6' : 'TAP TO BEGIN \u25B6';
      if (this.onPanelChange) this.onPanelChange(idx);
      this._startAutoTimer();
    };

    clearTimeout(this._fadeTimer);
    if (instant) {
      applyPanel();
    } else if (this.customPanels && this.canvasEl) {
      this._clearTextTimers();
      this.canvasEl.classList.add('mc-slide-out');
      this._fadeTimer = setTimeout(applyPanel, 280);
    } else {
      this.imgEl.classList.add('mc-fading');
      this._fadeTimer = setTimeout(applyPanel, 400);
    }
  }

  _startAutoTimer() {
    clearTimeout(this._timer);
    cancelAnimationFrame(this._raf);
    const start = performance.now();
    const dur = this.autoAdvanceMs;
    const tick = (now) => {
      if (this._destroyed) return;
      const pct = Math.min(100, ((now - start) / dur) * 100);
      if (this.fillEl) this.fillEl.style.width = pct.toFixed(1) + '%';
      if (pct < 100) this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
    this._timer = setTimeout(() => {
      if (this.index < this.panelCount - 1) {
        this._showPanel(this.index + 1, false);
      } else {
        this.finish();
      }
    }, dur);
  }

  finish() {
    if (this._destroyed) return;
    this.destroy();
    this.onComplete({ skipped: false });
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    clearTimeout(this._timer);
    clearTimeout(this._fadeTimer);
    this._clearTextTimers();
    cancelAnimationFrame(this._raf);
    if (this.canvasEl) { this.canvasEl.width = 0; this.canvasEl.height = 0; this.canvasEl = null; }
    this._sourceImg = null;
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    this.el = null;
  }
}

export class StoryTitleCard {
  constructor(opts) {
    ensureStyles();
    this.container = opts.container;
    this.imageSrc = resolvePath(opts.imageSrc, opts.assetBase || '');
    this.eyebrow = opts.eyebrow || 'PROLOGUE';
    this.title = opts.title || '';
    this.subtitle = opts.subtitle || '';
    this.autoAdvanceMs = opts.autoAdvanceMs || 4000;
    this.onComplete = opts.onComplete || (() => {});
    this._timer = null;
    this._slideTimer = null;
    this._raf = null;
    this._closing = false;
    this._destroyed = false;
    this._build();
    this._startTimer();
  }

  _build() {
    const el = document.createElement('div');
    el.className = 'mc-title-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', this.title);
    el.innerHTML =
      `<img class="mc-title-bg" src="${this.imageSrc}" alt="${this.title}" draggable="false" />` +
      `<div class="mc-title-scrim"></div>` +
      `<button type="button" class="mc-title-skip" data-tc-skip aria-label="Skip title screen"><span>SKIP &gt;&gt;</span></button>` +
      `<div class="mc-title-center">` +
        `<div class="mc-title-eyebrow">${this.eyebrow}</div>` +
        `<h2 class="mc-title-heading">${this.title}</h2>` +
        (this.subtitle ? `<p class="mc-title-subtitle">${this.subtitle}</p>` : '') +
        `<div class="mc-title-cta">TAP TO CONTINUE</div>` +
      `</div>` +
      `<div class="mc-title-bar"><div class="mc-title-bar-fill" data-tc-fill></div></div>`;
    this.el = el;
    this.fillEl = el.querySelector('[data-tc-fill]');
    el.querySelector('[data-tc-skip]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.finish(true);
    });
    el.addEventListener('click', () => this.finish(false));
    this.container.appendChild(el);
  }

  _startTimer() {
    const start = performance.now();
    const dur = this.autoAdvanceMs;
    const tick = (now) => {
      if (this._destroyed || this._closing) return;
      const pct = Math.min(100, ((now - start) / dur) * 100);
      this.fillEl.style.width = pct.toFixed(1) + '%';
      if (pct < 100) this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
    this._timer = setTimeout(() => this.finish(false), dur);
  }

  finish(skipped = false) {
    if (this._destroyed || this._closing) return;
    this._closing = true;
    clearTimeout(this._timer);
    cancelAnimationFrame(this._raf);
    if (skipped) {
      this.destroy();
      this.onComplete({ skipped: true });
      return;
    }
    if (this.el) this.el.classList.add('sliding-out');
    this._slideTimer = setTimeout(() => {
      this.destroy();
      this.onComplete({ skipped: false });
    }, 300);
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    clearTimeout(this._timer);
    clearTimeout(this._slideTimer);
    cancelAnimationFrame(this._raf);
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    this.el = null;
  }
}

export class SealVictorySplash {
  /**
   * @param {Object} opts
   * @param {HTMLElement} opts.container - Host element (e.g. #stageWrap)
   * @param {Object} opts.chapter - Chapter entry from storyData.js
   * @param {string} [opts.assetBase=''] - Optional path prefix for Android file:// assets
   * @param {Function} [opts.onContinue] - Called when CONTINUE is tapped
   */
  constructor(opts) {
    ensureStyles();
    this.container = opts.container;
    this.chapter = opts.chapter;
    this.assetBase = opts.assetBase || '';
    this.onContinue = opts.onContinue || (() => {});
    this._destroyed = false;
    this._build();
  }

  _build() {
    const ch = this.chapter;
    const rawSrc = ch.sealSplash || ch.sealSplashFallback || ch.cityBackground;
    const imgSrc = resolvePath(rawSrc, this.assetBase);
    const useCrop = !ch.sealSplash && ch.sealSplashCrop;

    const el = document.createElement('div');
    el.className = 'seal-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', `${ch.sealTitle} Victory Splash`);
    el.style.setProperty('--seal-accent', ch.accentColor || '#3cff8f');

    el.innerHTML =
      `<div class="seal-bg-crop">` +
        `<div class="${useCrop ? 'seal-frame-crop' : ''}" style="${useCrop ? '' : 'position:absolute;inset:0;'}">` +
          `<img class="seal-bg-img" src="${imgSrc}" alt="${ch.sealTitle}" draggable="false" />` +
        `</div>` +
      `</div>` +
      `<div class="seal-scrim"></div>` +
      `<div class="seal-content">` +
        `<div class="seal-badge">${ch.city} · SEAL ${ch.sealNumber} / 6</div>` +
        `<h2 class="seal-title">${ch.sealTitle}</h2>` +
        `<div class="seal-power">POWER UNLOCKED: ${ch.powerUnlocked}</div>` +
        `<p class="seal-desc">${ch.powerDesc || ''}</p>` +
        `<button type="button" class="seal-continue-btn" data-seal-continue>CONTINUE</button>` +
      `</div>`;

    const imgEl = el.querySelector('.seal-bg-img');
    if (useCrop) {
      imgEl.style.transform = panelTransform(useCrop.col, useCrop.row, useCrop.cols, useCrop.rows, 1.035);
    }

    el.querySelector('[data-seal-continue]').addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });

    this.el = el;
    this.container.appendChild(el);
  }

  close() {
    if (this._destroyed) return;
    this.destroy();
    this.onContinue();
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    this.el = null;
  }
}
