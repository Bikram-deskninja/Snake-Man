/**
 * Cobra-Man: Venom Strike — Unity Rewarded Ads Service Module
 * Set AD_TEST_MODE = false when shipping with live production Unity Ads.
 */

export const UNITY_GAME_ID = '800571830';
export const UNITY_REWARDED_PLACEMENT_ID = 'Rewarded_Android';
export const AD_TEST_MODE = false;

let _sdkInitialized = false;
let _adInFlight = false;

/**
 * Initialize the Unity Ads SDK (no-op preview log when AD_TEST_MODE is true).
 * Flip AD_TEST_MODE to false to run live initialization via the native bridge / SDK.
 */
export function initUnityAds() {
  if (_sdkInitialized) return;
  _sdkInitialized = true;

  if (AD_TEST_MODE) {
    console.info(
      `[AdService] TEST MODE enabled — Unity Game ID: ${UNITY_GAME_ID} | Placement: ${UNITY_REWARDED_PLACEMENT_ID}`
    );
    return;
  }

  // TODO: Production Unity Ads SDK initialization when AD_TEST_MODE is flipped to false.
  // Example (Android WebView bridge):
  //   window.AndroidBridge?.initUnityAds?.(UNITY_GAME_ID, UNITY_REWARDED_PLACEMENT_ID, false);
  // Example (Unity Ads native / JS wrapper):
  //   UnityAds.initialize(UNITY_GAME_ID, false, initListener);
  if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.getUnityGameId === 'function') {
    console.info(
      `[AdService] Live AndroidBridge ready — Unity Game ID: ${UNITY_GAME_ID} | Placement: ${UNITY_REWARDED_PLACEMENT_ID}`
    );
  }
}

export function isRewardedAdReady() {
  if (AD_TEST_MODE) return true;
  if (typeof window === 'undefined' || !window.AndroidBridge || typeof window.AndroidBridge.isRewardedAdReady !== 'function') {
    return false;
  }
  try {
    return window.AndroidBridge.isRewardedAdReady() === true;
  } catch (_) {
    return false;
  }
}

/**
 * Show a Rewarded Ad using UNITY_GAME_ID & UNITY_REWARDED_PLACEMENT_ID.
 * In AD_TEST_MODE = false, displays a 2-second in-game "Test Ad Preview" overlay
 * and then grants the reward callback cleanly.
 *
 * @param {Function} callback - Called when the player earns the reward
 * @param {string} [placement=UNITY_REWARDED_PLACEMENT_ID] - Ad placement ID
 * @param {Function|null} [onCancel=null] - Called if ad fails or closes early
 * @returns {boolean} True if an ad flow started
 */
export function showRewardedAd(callback, placement = UNITY_REWARDED_PLACEMENT_ID, onCancel = null) {
  if (_adInFlight) return false;
  initUnityAds();

  const resolvedPlacement = placement || UNITY_REWARDED_PLACEMENT_ID;

  if (AD_TEST_MODE) {
    _adInFlight = true;
    const overlay = typeof document !== 'undefined' ? document.getElementById('adOverlay') : null;
    const titleEl = typeof document !== 'undefined' ? document.getElementById('adTitle') : null;
    const subEl = typeof document !== 'undefined' ? document.getElementById('adSubtitle') : null;
    const fillEl = typeof document !== 'undefined' ? document.getElementById('adBarFill') : null;

    if (titleEl) titleEl.textContent = 'Test Ad Preview';
    if (subEl) subEl.textContent = `Unity Game ID: ${UNITY_GAME_ID} | Placement: ${resolvedPlacement} (TEST MODE)`;
    if (fillEl) fillEl.style.width = '0%';
    if (overlay) {
      overlay.style.zIndex = '9500';
      overlay.classList.remove('hidden');
    }

    const durMs = 2000;
    const start = Date.now();
    let done = false;
    let barTimer = null;
    const finish = () => {
      if (done) return;
      done = true;
      if (barTimer) { clearInterval(barTimer); barTimer = null; }
      try {
        if (fillEl) fillEl.style.width = '100%';
        if (overlay) overlay.classList.add('hidden');
      } finally {
        _adInFlight = false;
      }
      try {
        if (typeof callback === 'function') callback();
      } catch (err) {
        console.error('[AdService] Reward callback error:', err);
      }
    };
    barTimer = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / durMs) * 100);
      if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
    }, 50);
    setTimeout(finish, durMs);
    return true;
  }

  // TODO: Production Unity Ads SDK show call when AD_TEST_MODE is flipped to false.
  // Passes UNITY_GAME_ID ('800571830') & UNITY_REWARDED_PLACEMENT_ID ('Rewarded_Android') to the native bridge.
  const useNative = typeof window !== 'undefined' && window.AndroidBridge &&
    (typeof window.AndroidBridge.useNativeAds === 'function'
      ? window.AndroidBridge.useNativeAds() === true
      : window.AndroidBridge.useNativeAds === true);

  if (!useNative || typeof window.AndroidBridge.showRewardedAd !== 'function' || !isRewardedAdReady()) {
    if (typeof onCancel === 'function') onCancel();
    return false;
  }

  _adInFlight = true;
  window.__onRewardedAdComplete = (rewarded) => {
    _adInFlight = false;
    const overlay = typeof document !== 'undefined' ? document.getElementById('adOverlay') : null;
    if (overlay) overlay.classList.add('hidden');
    if (rewarded === true && typeof callback === 'function') callback();
    else if (typeof onCancel === 'function') onCancel();
  };
  window.AndroidBridge.showRewardedAd(resolvedPlacement);
  return true;
}
