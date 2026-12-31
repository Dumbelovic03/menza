package rs.menzza.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.TagLostException
import android.nfc.tech.IsoDep
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.provider.Settings
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import java.time.LocalDate
import java.time.ZoneId
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : ComponentActivity() {

    private lateinit var rootLayout: FrameLayout
    private lateinit var webView: WebView
    private var nfcAdapter: NfcAdapter? = null
    private val nfcExecutor = Executors.newSingleThreadExecutor()
    private val readingTag = AtomicBoolean(false)

    @Volatile
    private var pageReady = false

    @Volatile
    private var activityResumed = false

    @Volatile
    private var pendingCardJson: String? = null

    @Volatile
    private var pendingNotifResult: Boolean? = null

    private var pendingGeoOrigin: String? = null
    private var pendingGeoCallback: GeolocationPermissions.Callback? = null

    private val locationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) { grants ->
        val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        pendingGeoCallback?.invoke(pendingGeoOrigin, granted, false)
        pendingGeoOrigin = null
        pendingGeoCallback = null
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            NotificationHelper.scheduleDailyAlarm(this)
        }
        if (activityResumed && pageReady) {
            dispatchNotificationPermissionResult(granted)
        } else {
            pendingNotifResult = granted
        }
    }

    private val nfcStateReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == NfcAdapter.ACTION_ADAPTER_STATE_CHANGED) {
                val state = intent.getIntExtra(NfcAdapter.EXTRA_ADAPTER_STATE, NfcAdapter.STATE_OFF)
                if (state == NfcAdapter.STATE_ON || state == NfcAdapter.STATE_OFF) {
                    if (state == NfcAdapter.STATE_ON) enableReaderMode() else disableReaderMode()
                    notifyWebNfcStatus()
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val belgradeToday = LocalDate.now(BELGRADE_ZONE)
        NotificationHelper.ensureChannel(this)
        NotificationHelper.scheduleDailyAlarm(this)
        NotificationHelper.runDailyChecks(this, belgradeToday)

        nfcAdapter = NfcAdapter.getDefaultAdapter(this)

        val isSystemDark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES
        val initialBg = if (isSystemDark) COLOR_BG_DARK else COLOR_BG_LIGHT

        rootLayout = FrameLayout(this).apply {
            setBackgroundColor(initialBg)
        }
        webView = WebView(this).apply {
            setBackgroundColor(initialBg)
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
        }
        rootLayout.addView(
            webView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )
        setContentView(rootLayout)
        applySystemBarColors(isSystemDark)

        // Hold native splash cleanly until WebView finishes initial load (capped at 450 ms)
        val splashStart = SystemClock.elapsedRealtime()
        rootLayout.viewTreeObserver.addOnPreDrawListener(object : ViewTreeObserver.OnPreDrawListener {
            override fun onPreDraw(): Boolean {
                val ready = pageReady || (SystemClock.elapsedRealtime() - splashStart) >= 450L
                if (ready) {
                    rootLayout.viewTreeObserver.removeOnPreDrawListener(this)
                }
                return ready
            }
        })

        rootLayout.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars())
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            } else {
                @Suppress("DEPRECATION")
                view.setPadding(
                    insets.systemWindowInsetLeft,
                    insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight,
                    insets.systemWindowInsetBottom,
                )
            }
            insets
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        runCatching { CookieManager.getInstance().setAcceptCookie(false) }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setGeolocationEnabled(true)
            cacheMode = WebSettings.LOAD_DEFAULT
            mediaPlaybackRequiresUserGesture = false
            setSupportZoom(false)
        }

        webView.addJavascriptInterface(NfcJsBridge(), "MenzzaNFC")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? {
                val url = request.url
                val host = url.host.orEmpty()
                if (host == "appassets.androidplatform.net") {
                    return assetLoader.shouldInterceptRequest(url)
                }
                // Block web analytics beacons inside the native Android app for strict privacy
                if (host.endsWith("cloudflareinsights.com")) {
                    return WebResourceResponse("text/plain", "utf-8", 204, "No Content", emptyMap(), ByteArrayInputStream(ByteArray(0)))
                }
                return null
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest,
            ): Boolean {
                val uri = request.url
                if (uri.host == "appassets.androidplatform.net") return false
                openExternalUri(uri)
                return true
            }

            override fun onPageFinished(view: WebView, url: String?) {
                pageReady = true
                notifyWebNfcStatus()
                val pending = pendingCardJson
                if (pending != null) {
                    pendingCardJson = null
                    dispatchCardToWeb(pending)
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String,
                callback: GeolocationPermissions.Callback,
            ) {
                val fine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                val coarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
                if (fine || coarse) {
                    callback.invoke(origin, true, false)
                } else {
                    pendingGeoOrigin = origin
                    pendingGeoCallback = callback
                    locationPermissionLauncher.launch(
                        arrayOf(
                            Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION,
                        ),
                    )
                }
            }
        }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    webView.evaluateJavascript(
                        "(function(){var m=document.getElementById('modal');if(m&&m.open){if(m.querySelector('#nfcOnboard')||!m.querySelector('.close'))return 'blocked';if(window.closeModal)window.closeModal();else m.close();return 'closed';}return 'none';})()",
                    ) { result ->
                        if (result != "\"closed\"" && result != "\"blocked\"") {
                            if (webView.canGoBack()) {
                                webView.goBack()
                            } else {
                                finish()
                            }
                        }
                    }
                }
            },
        )

        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
        handleNfcIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleNfcIntent(intent)
    }

    override fun onStart() {
        super.onStart()
        val filter = IntentFilter(NfcAdapter.ACTION_ADAPTER_STATE_CHANGED)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(nfcStateReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("DEPRECATION")
            registerReceiver(nfcStateReceiver, filter)
        }
    }

    override fun onStop() {
        super.onStop()
        runCatching { unregisterReceiver(nfcStateReceiver) }
    }

    override fun onResume() {
        super.onResume()
        activityResumed = true
        webView.onResume()
        enableReaderMode()
        notifyWebNfcStatus()
        val pendingNotif = pendingNotifResult
        if (pendingNotif != null && pageReady) {
            pendingNotifResult = null
            dispatchNotificationPermissionResult(pendingNotif)
        }
    }

    override fun onPause() {
        activityResumed = false
        disableReaderMode()
        webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        nfcExecutor.shutdownNow()
        webView.destroy()
        super.onDestroy()
    }

    private fun currentNfcStatus(): String {
        val adapter = nfcAdapter ?: return "unsupported"
        return if (adapter.isEnabled) "enabled" else "disabled"
    }

    private fun enableReaderMode() {
        val adapter = nfcAdapter ?: return
        if (!adapter.isEnabled) return
        val flags = NfcAdapter.FLAG_READER_NFC_A or
            NfcAdapter.FLAG_READER_NFC_B or
            NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK or
            NfcAdapter.FLAG_READER_NO_PLATFORM_SOUNDS
        val extras = Bundle().apply {
            putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, 500)
        }
        runCatching {
            adapter.enableReaderMode(this, { tag -> readTagAsync(tag) }, flags, extras)
        }
    }

    private fun disableReaderMode() {
        runCatching { nfcAdapter?.disableReaderMode(this) }
    }

    private fun handleNfcIntent(intent: Intent?) {
        if (intent == null) return
        val action = intent.action
        if (action != NfcAdapter.ACTION_TECH_DISCOVERED && action != NfcAdapter.ACTION_TAG_DISCOVERED) {
            return
        }
        val tag: Tag? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(NfcAdapter.EXTRA_TAG, Tag::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(NfcAdapter.EXTRA_TAG)
        }
        if (tag != null) {
            readTagAsync(tag)
        }
    }

    private fun readTagAsync(tag: Tag) {
        if (!readingTag.compareAndSet(false, true)) return
        dispatchReadingToWeb()
        nfcExecutor.execute {
            try {
                val isoDep = IsoDep.get(tag)
                    ?: throw NotStudentCardException("Kartica ne podržava ISO-DEP (nije studentska DESFire kartica).")
                val today = LocalDate.now(BELGRADE_ZONE)
                val raw = DesfireReader.readFromIsoDep(isoDep)
                val parsed = StudentCardParser.parse(raw, today)
                NotificationHelper.saveCardSnapshot(this, parsed, today)
                NotificationHelper.checkLowMealsOnScan(this, parsed, today)
                val json = parsed.toJson()
                if (pageReady) {
                    runOnUiThread {
                        val haptic = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                            HapticFeedbackConstants.CONFIRM
                        } else {
                            HapticFeedbackConstants.LONG_PRESS
                        }
                        webView.performHapticFeedback(haptic)
                        dispatchCardToWeb(json)
                    }
                } else {
                    pendingCardJson = json
                }
            } catch (e: TagLostException) {
                dispatchErrorToWeb("Kartica je pomerena prerano — zadrži je uz telefon dok se obroci ne učitaju.")
            } catch (e: NotStudentCardException) {
                dispatchErrorToWeb(e.message ?: "Nepoznata NFC kartica.")
            } catch (e: Exception) {
                dispatchErrorToWeb("Čitanje kartice nije uspelo. Prisloni karticu ponovo.")
            } finally {
                readingTag.set(false)
            }
        }
    }

    private fun dispatchReadingToWeb() {
        if (!pageReady) return
        runOnUiThread {
            webView.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
            webView.evaluateJavascript("window.onMenzzaNfcReading && window.onMenzzaNfcReading();", null)
        }
    }

    private fun notifyWebNfcStatus() {
        if (!pageReady) return
        val status = currentNfcStatus()
        runOnUiThread {
            webView.evaluateJavascript("window.onMenzzaNfcStatus && window.onMenzzaNfcStatus('$status');", null)
        }
    }

    private fun dispatchCardToWeb(json: String) {
        if (!pageReady) return
        runOnUiThread {
            webView.evaluateJavascript("window.onMenzzaCard && window.onMenzzaCard($json);", null)
        }
    }

    private fun dispatchErrorToWeb(message: String) {
        if (!pageReady) return
        val escaped = message
            .replace("\\", "\\\\")
            .replace("'", "\\'")
            .replace("\n", " ")
        runOnUiThread {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                webView.performHapticFeedback(HapticFeedbackConstants.REJECT)
            }
            webView.evaluateJavascript("window.onMenzzaNfcError && window.onMenzzaNfcError('$escaped');", null)
        }
    }

    private fun dispatchNotificationPermissionResult(granted: Boolean) {
        if (!pageReady) return
        runOnUiThread {
            webView.evaluateJavascript(
                "window.onMenzzaNotificationPermissionResult && window.onMenzzaNotificationPermissionResult($granted);",
                null,
            )
        }
    }

    private fun applySystemBarColors(dark: Boolean) {
        val bg = if (dark) COLOR_BG_DARK else COLOR_BG_LIGHT
        rootLayout.setBackgroundColor(bg)
        webView.setBackgroundColor(bg)
        @Suppress("DEPRECATION")
        window.statusBarColor = bg
        @Suppress("DEPRECATION")
        window.navigationBarColor = bg
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (dark) 0 else mask, mask)
        } else {
            @Suppress("DEPRECATION")
            var vis = window.decorView.systemUiVisibility
            @Suppress("DEPRECATION")
            vis = if (dark) {
                vis and View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
            } else {
                vis or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                @Suppress("DEPRECATION")
                vis = if (dark) {
                    vis and View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR.inv()
                } else {
                    vis or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                }
            }
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = vis
        }
    }

    private fun openExternalUri(uri: Uri) {
        val scheme = uri.scheme?.lowercase().orEmpty()
        if (scheme !in ALLOWED_EXTERNAL_SCHEMES) return
        runCatching {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        }.onFailure {
            Toast.makeText(this, "Nije moguće otvoriti link.", Toast.LENGTH_SHORT).show()
        }
    }

    inner class NfcJsBridge {
        @JavascriptInterface
        fun getStatus(): String = currentNfcStatus()

        @JavascriptInterface
        fun openNfcSettings() {
            runOnUiThread {
                val nfcIntent = Intent(Settings.ACTION_NFC_SETTINGS)
                runCatching { startActivity(nfcIntent) }
                    .onFailure {
                        runCatching { startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS)) }
                    }
            }
        }

        @JavascriptInterface
        fun consumePendingCardJson(): String {
            val pending = pendingCardJson ?: return ""
            pendingCardJson = null
            return pending
        }

        @JavascriptInterface
        fun syncSystemBars(dark: Boolean) {
            runOnUiThread { applySystemBarColors(dark) }
        }

        @JavascriptInterface
        fun areNotificationsEnabled(): Boolean =
            NotificationHelper.isEnabled(this@MainActivity) && NotificationHelper.hasPermission(this@MainActivity)

        @JavascriptInterface
        fun setNotificationsEnabled(enabled: Boolean) {
            runOnUiThread {
                NotificationHelper.setEnabled(this@MainActivity, enabled)
                if (enabled && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    !NotificationHelper.hasPermission(this@MainActivity)
                ) {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            }
        }

        @JavascriptInterface
        fun requestNotificationPermissionIfNeeded() {
            runOnUiThread {
                if (NotificationHelper.isEnabled(this@MainActivity) &&
                    Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    !NotificationHelper.hasPermission(this@MainActivity)
                ) {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            }
        }

        @JavascriptInterface
        fun enableNotificationsForOnboarding() {
            runOnUiThread {
                NotificationHelper.setEnabled(this@MainActivity, true)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    !NotificationHelper.hasPermission(this@MainActivity)
                ) {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    NotificationHelper.scheduleDailyAlarm(this@MainActivity)
                    dispatchNotificationPermissionResult(NotificationHelper.hasPermission(this@MainActivity))
                }
            }
        }
    }

    companion object {
        private val BELGRADE_ZONE: ZoneId = ZoneId.of("Europe/Belgrade")
        private val ALLOWED_EXTERNAL_SCHEMES = setOf("https", "http", "tel")
        private val COLOR_BG_LIGHT = Color.parseColor("#f3f5fb")
        private val COLOR_BG_DARK = Color.parseColor("#0c1022")
    }
}
