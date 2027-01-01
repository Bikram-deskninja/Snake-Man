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
    private const val INIT_RETRY_DELAY_MS = 15_000L
    private const val LOAD_RETRY_DELAY_MS = 20_000L
  }

  private val mainHandler = Handler(Looper.getMainLooper())

  @Volatile
  private var isDestroyed = false

  @Volatile
  private var isInitialized = false

  @Volatile
  private var isLoading = false

  @Volatile
  private var isAdLoaded = false

  @Volatile
  private var isShowing = false

  private val retryInitRunnable = Runnable { initialize() }
  private val retryLoadRunnable = Runnable { loadRewardedAd() }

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
            mainHandler.postDelayed(retryInitRunnable, INIT_RETRY_DELAY_MS)
          }
        }
      )
    }.onFailure { err ->
      Log.w(TAG, "Unity Ads init threw exception", err)
      if (!isDestroyed) {
        mainHandler.removeCallbacks(retryInitRunnable)
        mainHandler.postDelayed(retryInitRunnable, INIT_RETRY_DELAY_MS)
      }
    }
  }

  fun loadRewardedAd() {
    if (isDestroyed || !isInitialized || isLoading || isAdLoaded || isShowing) return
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
            Log.w(TAG, "Rewarded ad failed to load ($placementId): $error - $message")
            val isPlacementMissing = error == UnityAds.UnityAdsLoadError.INVALID_ARGUMENT ||
              message.contains("PLACEMENT_NOT_FOUND", ignoreCase = true) ||
              message.contains("Placement not found", ignoreCase = true)
            if (!isPlacementMissing) {
              mainHandler.removeCallbacks(retryLoadRunnable)
              mainHandler.postDelayed(retryLoadRunnable, LOAD_RETRY_DELAY_MS)
            }
          }
        }
      )
    }.onFailure { err ->
      isLoading = false
      isAdLoaded = false
      Log.w(TAG, "Unity Ads load threw exception", err)
      if (!isDestroyed) {
        mainHandler.removeCallbacks(retryLoadRunnable)
        mainHandler.postDelayed(retryLoadRunnable, LOAD_RETRY_DELAY_MS)
      }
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
          if (!isInitialized) initialize() else loadRewardedAd()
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
