package com.example

import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.activity.ComponentActivity
import com.unity3d.ads.IUnityAdsInitializationListener
import com.unity3d.ads.IUnityAdsLoadListener
import com.unity3d.ads.IUnityAdsShowListener
import com.unity3d.ads.UnityAds
import com.unity3d.ads.UnityAdsShowOptions
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Unity Ads rewarded-ad manager for Cobra-Man: Venom Strike.
 * Set USE_TEST_MODE = false when releasing live production ads.
 */
class UnityRewardedAdManager(
  private val activity: ComponentActivity
) {
  companion object {
    const val UNITY_GAME_ID = "800571830"
    const val REWARDED_PLACEMENT_ID = "Rewarded_Android"
    const val USE_TEST_MODE = false

    private const val TAG = "UnityAdsManager"
    private const val INIT_RETRY_DELAY_MS = 30_000L
    private const val LOAD_RETRY_DELAY_MS = 30_000L
    private const val NO_FILL_BASE_DELAY_MS = 60_000L
    private const val NO_FILL_MAX_DELAY_MS = 300_000L
    private const val MAX_AUTO_NO_FILL_RETRIES = 2
  }

  private val mainHandler = Handler(Looper.getMainLooper())

  @Volatile
  private var isDestroyed = false

  @Volatile
  private var isPaused = false

  @Volatile
  private var isInitialized = false

  @Volatile
  private var isLoading = false

  @Volatile
  private var isAdLoaded = false

  @Volatile
  private var isShowing = false

  @Volatile
  private var consecutiveNoFillCount = 0

  @Volatile
  private var nextLoadAllowedAtMs = 0L

  private val retryInitRunnable = Runnable { if (!isPaused) initialize() }
  private val retryLoadRunnable = Runnable { if (!isPaused) loadRewardedAd() }

  fun initialize() {
    if (isDestroyed || isInitialized || UnityAds.isInitialized) {
      if (UnityAds.isInitialized && !isInitialized) {
        isInitialized = true
        loadRewardedAd()
      }
      return
    }
    mainHandler.removeCallbacks(retryInitRunnable)
    runCatching {
      UnityAds.initialize(
        activity.applicationContext,
        UNITY_GAME_ID,
        USE_TEST_MODE,
        object : IUnityAdsInitializationListener {
          override fun onInitializationComplete() {
            if (isDestroyed) return
            isInitialized = true
            Log.i(TAG, "Unity Ads live SDK initialized (gameId=$UNITY_GAME_ID, testMode=$USE_TEST_MODE)")
            loadRewardedAd()
          }

          override fun onInitializationFailed(
            error: UnityAds.UnityAdsInitializationError,
            message: String
          ) {
            if (isDestroyed) return
            isInitialized = false
            Log.w(TAG, "Unity Ads init failed: $error - $message")
            mainHandler.removeCallbacks(retryInitRunnable)
            if (!isPaused) {
              mainHandler.postDelayed(retryInitRunnable, INIT_RETRY_DELAY_MS)
            }
          }
        }
      )
    }.onFailure { err ->
      Log.w(TAG, "Unity Ads init threw exception", err)
      if (!isDestroyed && !isPaused) {
        mainHandler.removeCallbacks(retryInitRunnable)
        mainHandler.postDelayed(retryInitRunnable, INIT_RETRY_DELAY_MS)
      }
    }
  }

  fun loadRewardedAd(force: Boolean = false) {
    if (isDestroyed || isPaused || !isInitialized || isLoading || isAdLoaded || isShowing) return
    val now = android.os.SystemClock.elapsedRealtime()
    if (!force && now < nextLoadAllowedAtMs) return
    if (!force && consecutiveNoFillCount >= MAX_AUTO_NO_FILL_RETRIES) return
    isLoading = true
    mainHandler.removeCallbacks(retryLoadRunnable)
    runCatching {
      UnityAds.load(
        REWARDED_PLACEMENT_ID,
        object : IUnityAdsLoadListener {
          override fun onUnityAdsAdLoaded(placementId: String) {
            if (isDestroyed) return
            isLoading = false
            isAdLoaded = true
            consecutiveNoFillCount = 0
            nextLoadAllowedAtMs = 0L
            Log.i(TAG, "Rewarded ad loaded: $placementId")
          }

          override fun onUnityAdsFailedToLoad(
            placementId: String,
            error: UnityAds.UnityAdsLoadError,
            message: String
          ) {
            if (isDestroyed) return
            isLoading = false
            isAdLoaded = false
            val isPlacementMissing = error == UnityAds.UnityAdsLoadError.INVALID_ARGUMENT ||
              message.contains("PLACEMENT_NOT_FOUND", ignoreCase = true) ||
              message.contains("Placement not found", ignoreCase = true)
            val isNoFill = error == UnityAds.UnityAdsLoadError.NO_FILL ||
              message.contains("NO_FILL", ignoreCase = true) ||
              message.contains("No ad fill", ignoreCase = true)

            if (isPlacementMissing) {
              Log.w(TAG, "Rewarded ad placement unavailable ($placementId): $error - $message")
              return
            }

            if (isNoFill) {
              consecutiveNoFillCount++
              val delayMs = (NO_FILL_BASE_DELAY_MS shl (consecutiveNoFillCount - 1).coerceAtMost(3))
                .coerceAtMost(NO_FILL_MAX_DELAY_MS)
              nextLoadAllowedAtMs = android.os.SystemClock.elapsedRealtime() + delayMs
              Log.w(
                TAG,
                "Rewarded ad no fill ($placementId, attempt $consecutiveNoFillCount/$MAX_AUTO_NO_FILL_RETRIES): next auto retry paused (${delayMs / 1000}s)"
              )
              mainHandler.removeCallbacks(retryLoadRunnable)
              if (!isPaused && consecutiveNoFillCount < MAX_AUTO_NO_FILL_RETRIES) {
                mainHandler.postDelayed(retryLoadRunnable, delayMs)
              }
            } else {
              nextLoadAllowedAtMs = android.os.SystemClock.elapsedRealtime() + LOAD_RETRY_DELAY_MS
              Log.w(TAG, "Rewarded ad failed to load ($placementId): $error - $message")
              mainHandler.removeCallbacks(retryLoadRunnable)
              if (!isPaused) {
                mainHandler.postDelayed(retryLoadRunnable, LOAD_RETRY_DELAY_MS)
              }
            }
          }
        }
      )
    }.onFailure { err ->
      isLoading = false
      isAdLoaded = false
      nextLoadAllowedAtMs = android.os.SystemClock.elapsedRealtime() + LOAD_RETRY_DELAY_MS
      Log.w(TAG, "Unity Ads load threw exception", err)
      if (!isDestroyed && !isPaused) {
        mainHandler.removeCallbacks(retryLoadRunnable)
        mainHandler.postDelayed(retryLoadRunnable, LOAD_RETRY_DELAY_MS)
      }
    }
  }

  fun onPause() {
    isPaused = true
    mainHandler.removeCallbacks(retryInitRunnable)
    mainHandler.removeCallbacks(retryLoadRunnable)
  }

  fun onResume() {
    isPaused = false
    if (!isDestroyed && isInitialized && !isAdLoaded) {
      loadRewardedAd(force = false)
    }
  }

  fun isReady(): Boolean = isInitialized && isAdLoaded && !isShowing && !isDestroyed

  fun showRewardedAd(onResult: (Boolean) -> Unit) {
    val delivered = AtomicBoolean(false)
    fun finishOnce(rewarded: Boolean) {
      if (delivered.compareAndSet(false, true)) {
        onResult(rewarded)
      }
    }

    activity.runOnUiThread {
      if (isDestroyed || !isReady()) {
        if (!isDestroyed) {
          if (!isInitialized) initialize()
          else {
            // Allow one on-demand reload when the player taps a Watch Ad button once cooldown elapsed.
            val now = android.os.SystemClock.elapsedRealtime()
            if (now >= nextLoadAllowedAtMs) {
              consecutiveNoFillCount = 0
              loadRewardedAd(force = true)
            }
          }
        }
        finishOnce(false)
        return@runOnUiThread
      }

      isAdLoaded = false
      isShowing = true

      runCatching {
        UnityAds.show(
          activity,
          REWARDED_PLACEMENT_ID,
          UnityAdsShowOptions(),
          object : IUnityAdsShowListener {
            override fun onUnityAdsShowFailure(
              placementId: String,
              error: UnityAds.UnityAdsShowError,
              message: String
            ) {
              Log.w(TAG, "Rewarded ad show failed ($placementId): $error - $message")
              isShowing = false
              loadRewardedAd()
              finishOnce(false)
            }

            override fun onUnityAdsShowStart(placementId: String) {
              Log.i(TAG, "Rewarded ad started: $placementId")
            }

            override fun onUnityAdsShowClick(placementId: String) {
              Log.i(TAG, "Rewarded ad clicked: $placementId")
            }

            override fun onUnityAdsShowComplete(
              placementId: String,
              state: UnityAds.UnityAdsShowCompletionState
            ) {
              val earned = state == UnityAds.UnityAdsShowCompletionState.COMPLETED
              Log.i(TAG, "Rewarded ad completed ($placementId): state=$state, earned=$earned")
              isShowing = false
              loadRewardedAd()
              finishOnce(earned)
            }
          }
        )
      }.onFailure { err ->
        Log.w(TAG, "Unity Ads show threw exception", err)
        isShowing = false
        loadRewardedAd()
        finishOnce(false)
      }
    }
  }

  fun destroy() {
    isDestroyed = true
    mainHandler.removeCallbacks(retryInitRunnable)
    mainHandler.removeCallbacks(retryLoadRunnable)
  }
}
