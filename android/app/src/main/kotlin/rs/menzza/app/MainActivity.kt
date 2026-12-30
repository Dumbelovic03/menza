package rs.menzza.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.TagLostException
import android.nfc.tech.IsoDep
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.HapticFeedbackConstants
import android.view.ViewGroup
import android.view.WindowInsets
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
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private var nfcAdapter: NfcAdapter? = null
    private val nfcExecutor = Executors.newSingleThreadExecutor()
    private val readingTag = AtomicBoolean(false)

    @Volatile
    private var pageReady = false

    @Volatile
    private var pendingCardJson: String? = null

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

        nfcAdapter = NfcAdapter.getDefaultAdapter(this)

        val root = FrameLayout(this)
        webView = WebView(this)
        root.addView(
            webView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )
        setContentView(root)

        root.setOnApplyWindowInsetsListener { view, insets ->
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

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            setGeolocationEnabled(true)
            cacheMode = WebSettings.LOAD_DEFAULT
            mediaPlaybackRequiresUserGesture = false
        }

        webView.addJavascriptInterface(NfcJsBridge(), "MenzzaNFC")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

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
                        "(function(){var m=document.getElementById('modal');if(m&&m.open){m.close();return true;}return false;})()",
                    ) { closed ->
                        if (closed != "true") {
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
        enableReaderMode()
        notifyWebNfcStatus()
    }

    override fun onPause() {
        disableReaderMode()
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
            NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK
        runCatching {
            adapter.enableReaderMode(this, { tag -> readTagAsync(tag) }, flags, null)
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
        nfcExecutor.execute {
            try {
                val isoDep = IsoDep.get(tag)
                    ?: throw NotStudentCardException("Kartica ne podržava ISO-DEP (nije studentska DESFire kartica).")
                val raw = DesfireReader.readFromIsoDep(isoDep, tag.id ?: ByteArray(0))
                val parsed = StudentCardParser.parse(raw)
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
                dispatchErrorToWeb("Kartica je pomerena prerano. Zadrži je uz telefon sekundu duže.")
            } catch (e: NotStudentCardException) {
                dispatchErrorToWeb(e.message ?: "Nepoznata NFC kartica.")
            } catch (e: Exception) {
                dispatchErrorToWeb("Čitanje kartice nije uspelo: ${e.message ?: e.javaClass.simpleName}")
            } finally {
                readingTag.set(false)
            }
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
            webView.evaluateJavascript("window.onMenzzaNfcError && window.onMenzzaNfcError('$escaped');", null)
        }
    }

    private fun openExternalUri(uri: Uri) {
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
        fun copyText(text: String) {
            runOnUiThread {
                val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                clipboard.setPrimaryClip(ClipData.newPlainText("Menzza NFC dump", text))
                Toast.makeText(this@MainActivity, "Dump kopiran u klipbord.", Toast.LENGTH_SHORT).show()
            }
        }
    }
}
