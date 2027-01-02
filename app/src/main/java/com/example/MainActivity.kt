package com.example

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color as ComposeColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner

class MainActivity : ComponentActivity() {

  private lateinit var rewardedAdManager: UnityRewardedAdManager

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()

    // Extend into display cutout area cleanly in landscape fullscreen
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      window.attributes.layoutInDisplayCutoutMode =
        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    applyImmersiveMode()

    rewardedAdManager = UnityRewardedAdManager(this).also { it.initialize() }

    setContent {
      Box(modifier = Modifier.fillMaxSize().background(ComposeColor(0xFF120705))) {
        SandsOfFuryGameHost(
          rewardedAdManager = rewardedAdManager,
          onRequestExit = { finish() }
        )
      }
    }
  }

  override fun onDestroy() {
    if (::rewardedAdManager.isInitialized) {
      rewardedAdManager.destroy()
    }
    super.onDestroy()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      applyImmersiveMode()
    }
  }

  private fun applyImmersiveMode() {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    val controller = WindowInsetsControllerCompat(window, window.decorView)
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }
}

/**
 * Live production Android <-> HTML5 JavascriptInterface bridge for Unity Rewarded Ads.
 * Test mode is disabled (USE_TEST_MODE = false).
 * Game ID: 800571830 | Placement ID: Rewarded_Android
 */
private class GameAdBridge(
  private val webView: WebView,
  private val adManager: UnityRewardedAdManager,
  private val onOpenExternalUrl: (String) -> Unit
) {
  @Suppress("unused")
  @JavascriptInterface
  fun useNativeAds(): Boolean = true

  @Suppress("unused")
  @JavascriptInterface
  fun isTestMode(): Boolean = UnityRewardedAdManager.USE_TEST_MODE

  @Suppress("unused")
  @JavascriptInterface
  fun getUnityGameId(): String = UnityRewardedAdManager.UNITY_GAME_ID

  @Suppress("unused")
  @JavascriptInterface
  fun getRewardedPlacementId(): String = UnityRewardedAdManager.REWARDED_PLACEMENT_ID

  @Suppress("unused")
  @JavascriptInterface
  fun isRewardedAdReady(): Boolean = adManager.isReady()

  @Suppress("unused")
  @JavascriptInterface
  fun showRewardedAd(placement: String) {
    adManager.showRewardedAd { rewarded ->
      webView.post {
        webView.evaluateJavascript("window.__onRewardedAdComplete($rewarded)", null)
      }
    }
  }

  @Suppress("unused")
  @JavascriptInterface
  fun openExternalUrl(url: String) {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      webView.post { onOpenExternalUrl(url) }
    }
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun SandsOfFuryGameHost(
  rewardedAdManager: UnityRewardedAdManager,
  onRequestExit: () -> Unit
) {
  val context = LocalContext.current
  val lifecycleOwner = LocalLifecycleOwner.current

  val webView = remember(context) {
    WebView(context).apply {
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
      setBackgroundColor(Color.parseColor("#120705"))
      setLayerType(View.LAYER_TYPE_HARDWARE, null)
      isHorizontalScrollBarEnabled = false
      isVerticalScrollBarEnabled = false
      overScrollMode = View.OVER_SCROLL_NEVER
      isLongClickable = false
      setOnLongClickListener { true }

      settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        databaseEnabled = true
        mediaPlaybackRequiresUserGesture = false
        useWideViewPort = true
        loadWithOverviewMode = true
        setSupportZoom(false)
        builtInZoomControls = false
        displayZoomControls = false
        allowFileAccess = true
        cacheMode = WebSettings.LOAD_DEFAULT
      }

      webChromeClient = WebChromeClient()
      webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(
          view: WebView?,
          request: WebResourceRequest?
        ): Boolean {
          val uri = request?.url ?: return false
          val url = uri.toString()
          if (url.startsWith("file:///android_asset/")) return false
          if (url.startsWith("https://") || url.startsWith("http://")) {
            runCatching {
              context.startActivity(Intent(Intent.ACTION_VIEW, uri).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
              })
            }
          }
          return true
        }
      }

      addJavascriptInterface(
        GameAdBridge(this, rewardedAdManager) { url ->
          runCatching {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
              addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            })
          }
        },
        "AndroidBridge"
      )
      loadUrl("file:///android_asset/sands_of_fury.html")
    }
  }

  BackHandler {
    webView.evaluateJavascript("window.__handleBackPress ? window.__handleBackPress() : false") { result ->
      if (result != "true") {
        onRequestExit()
      }
    }
  }

  DisposableEffect(lifecycleOwner, webView) {
    val observer = LifecycleEventObserver { _, event ->
      when (event) {
        Lifecycle.Event.ON_PAUSE -> {
          webView.evaluateJavascript("if (window.__suspendAllAudio) window.__suspendAllAudio();", null)
          webView.onPause()
          rewardedAdManager.onPause()
        }
        Lifecycle.Event.ON_RESUME -> {
          webView.onResume()
          webView.evaluateJavascript("if (window.__resumeAllAudio) window.__resumeAllAudio();", null)
          rewardedAdManager.onResume()
        }
        else -> Unit
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose {
      lifecycleOwner.lifecycle.removeObserver(observer)
      webView.evaluateJavascript("if (window.__teardownAllAudio) window.__teardownAllAudio(); else if (window.__suspendAllAudio) window.__suspendAllAudio();", null)
      webView.onPause()
      webView.stopLoading()
      webView.removeJavascriptInterface("AndroidBridge")
      webView.destroy()
    }
  }

  AndroidView(
    factory = { webView },
    modifier = Modifier.fillMaxSize()
  )
}
