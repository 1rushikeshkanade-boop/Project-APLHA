package app.paperlight

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.content.IntentCompat
import androidx.core.graphics.ColorUtils
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import app.paperlight.library.FreeLibraries
import app.paperlight.limits.LimitsBridge
import app.paperlight.limits.LimitsService
import app.paperlight.today.Reminders
import org.json.JSONObject
import java.io.File
import java.io.IOException

/** Shows the Paperlight page (web/) across the whole screen, including the area around the camera. */
class MainActivity : ComponentActivity() {
    private lateinit var root: FrameLayout
    private lateinit var web: WebView
    private lateinit var bars: WindowInsetsControllerCompat
    private var safeArea = Insets.NONE
    private var pageReady = false

    /** The id of a tapped reminder that the page has not heard of yet. */
    private var tapped: String? = null

    /** PDFs handed over by other apps, by the number used in their page address. */
    private val incoming = mutableMapOf<Int, Uri>()
    private val waiting = ArrayDeque<Int>()

    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val data = result.data.takeIf { result.resultCode == Activity.RESULT_OK }
        val clip = data?.clipData
        val uris = if (clip != null) List(clip.itemCount) { clip.getItemAt(it).uri } else listOfNotNull(data?.data)
        fileCallback?.onReceiveValue(uris.toTypedArray())
        fileCallback = null
    }

    private val photoText = PhotoText()
    private var cameraPhoto: File? = null
    private val takePhoto = registerForActivityResult(ActivityResultContracts.TakePicture()) { taken ->
        val photo = cameraPhoto?.takeIf { taken && it.length() > 0 }
        fileCallback?.onReceiveValue(if (photo == null) emptyArray() else arrayOf(shared(photo)))
        fileCallback = null
    }

    private val askNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        Reminders(this).asked = true
        remindersChanged()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) window.isNavigationBarContrastEnforced = false
        bars = WindowCompat.getInsetsController(window, window.decorView)
        bars.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE

        root = FrameLayout(this)
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            safeArea = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            root.setPadding(0, 0, 0, insets.getInsets(WindowInsetsCompat.Type.ime()).bottom)
            sendSafeArea()
            WindowInsetsCompat.CONSUMED
        }
        openPage()

        onBackPressedDispatcher.addCallback(this) {
            web.evaluateJavascript("!!(window.plBack && window.plBack())") { handled ->
                if (handled != "true") moveTaskToBack(true)
            }
        }
        if (savedInstanceState == null) receive(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        receive(intent)
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        // The user may be back from allowing or refusing a permission that limits need.
        LimitsService.update(this)
        if (pageReady) web.evaluateJavascript("window.plLimitsChanged && window.plLimitsChanged()", null)
        remindersChanged()
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        root.removeAllViews()
        web.destroy()
        photoText.close()
        super.onDestroy()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun openPage() {
        pageReady = false
        val assets = WebViewAssetLoader.Builder()
            .setDomain(HOST)
            .addPathHandler("/incoming/", ::openIncoming)
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web = WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT)
            overScrollMode = View.OVER_SCROLL_NEVER
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            addJavascriptInterface(PageBridge(this@MainActivity), "PLNative")
            addJavascriptInterface(LimitsBridge(this@MainActivity), "PLLimits")
            webViewClient = PageClient(assets)
            webChromeClient = FileChooser()
        }
        root.addView(web, FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT)
        web.loadUrl("https://$HOST/index.html")
    }

    private inner class PageClient(private val assets: WebViewAssetLoader) : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            val path = request.url.encodedPath.orEmpty()
            if (request.url.host == HOST && path.startsWith("/library/")) return FreeLibraries.open(path)
            return assets.shouldInterceptRequest(request.url)
        }

        // Only the bundled page may run in here, because it can reach the phone through PLNative.
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.host == HOST) return false
            if (request.url.scheme == "https") {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                } catch (e: ActivityNotFoundException) {
                    // No browser on this phone; stay where we are.
                }
            }
            return true
        }

        override fun onPageCommitVisible(view: WebView, url: String) = sendSafeArea()

        override fun onPageFinished(view: WebView, url: String) {
            pageReady = true
            sendSafeArea()
            while (waiting.isNotEmpty()) addToLibrary(waiting.removeFirst())
            showToday()
        }

        // A very large PDF can exhaust the page's process. Start it again instead of crashing the app.
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            root.removeView(view)
            view.destroy()
            openPage()
            return true
        }
    }

    private inner class FileChooser : WebChromeClient() {
        override fun onShowFileChooser(
            view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams
        ): Boolean {
            fileCallback?.onReceiveValue(null)
            fileCallback = callback
            if (params.isCaptureEnabled) return openCamera()
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(params.acceptTypes.singleOrNull { "/" in it } ?: "application/pdf")
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
            return try {
                pickFiles.launch(intent)
                true
            } catch (e: ActivityNotFoundException) {
                fileCallback = null
                false
            }
        }
    }

    /** Opens the phone's own camera app, so Paperlight needs no camera permission. */
    private fun openCamera(): Boolean {
        val folder = File(cacheDir, "camera").apply { mkdirs() }
        // The page has already copied earlier photos.
        folder.listFiles()?.forEach { it.delete() }
        val photo = File(folder, "${System.currentTimeMillis()}.jpg")
        cameraPhoto = photo
        return try {
            takePhoto.launch(shared(photo))
            true
        } catch (e: ActivityNotFoundException) {
            fileCallback = null
            false
        }
    }

    private fun shared(photo: File): Uri = FileProvider.getUriForFile(this, "$packageName.camera", photo)

    /** Tells the page, in CSS pixels, how much the camera and the system bars cover. */
    private fun sendSafeArea() {
        val density = resources.displayMetrics.density
        web.evaluateJavascript(
            "(s=>{s.setProperty('--nst','${safeArea.top / density}px');" +
                "s.setProperty('--nsb','${safeArea.bottom / density}px')})(document.documentElement.style)",
            null
        )
    }

    // ---- PDFs opened with or shared to Paperlight

    private fun receive(intent: Intent) {
        // Reopening Paperlight from the list of recent apps repeats the old intent.
        if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
        if (intent.action == Reminders.ACTION_OPEN_TODAY) {
            tapped = intent.getStringExtra(Reminders.EXTRA_ID).orEmpty()
            if (pageReady) showToday()
            return
        }
        val uris = when (intent.action) {
            Intent.ACTION_VIEW -> listOfNotNull(intent.data)
            Intent.ACTION_SEND ->
                listOfNotNull(IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java))
            Intent.ACTION_SEND_MULTIPLE ->
                IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
            else -> emptyList()
        }
        // Only other apps' shared content: a file:// address could point at Paperlight's own private files.
        for (uri in uris.filter { it.scheme == "content" && it.authority?.startsWith(packageName) != true }) {
            val number = incoming.size
            synchronized(incoming) { incoming[number] = uri }
            if (pageReady) addToLibrary(number) else waiting.addLast(number)
        }
    }

    private fun addToLibrary(number: Int) {
        val uri = incoming.getValue(number)
        val name = try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { if (it.moveToFirst()) it.getString(0) else null }
        } catch (e: SecurityException) {
            null
        } ?: "Book.pdf"
        web.evaluateJavascript(
            "window.plIncoming && window.plIncoming('https://$HOST/incoming/$number', ${JSONObject.quote(name)})", null
        )
    }

    private fun openIncoming(path: String): WebResourceResponse? {
        val uri = synchronized(incoming) { incoming[path.toIntOrNull()] } ?: return null
        return try {
            WebResourceResponse("application/pdf", null, contentResolver.openInputStream(uri))
        } catch (e: IOException) {
            null
        } catch (e: SecurityException) {
            null
        }
    }

    /** The user tapped a reminder. */
    private fun showToday() {
        val id = tapped ?: return
        tapped = null
        web.evaluateJavascript("window.plOpenToday && window.plOpenToday(${JSONObject.quote(id)})", null)
    }

    private fun remindersChanged() {
        if (pageReady) web.evaluateJavascript("window.plRemindersChanged && window.plRemindersChanged()", null)
    }

    // ---- Called by the page through PageBridge

    fun askReminders() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && Reminders(this).state() == "ask") {
            askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            startActivity(
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            )
        }
    }

    fun askExact() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        try {
            startActivity(
                Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.fromParts("package", packageName, null))
            )
        } catch (e: ActivityNotFoundException) {
            // This phone has no such setting; reminders stay a few minutes loose.
        }
    }

    fun readPhoto(id: String, jpeg: String) = photoText.read(jpeg) { json ->
        runOnUiThread {
            web.evaluateJavascript("window.plPhotoText && window.plPhotoText(${JSONObject.quote(id)}, ${JSONObject.quote(json)})", null)
        }
    }

    fun setBrightness(level: Float) {
        window.attributes = window.attributes.apply { screenBrightness = level }
    }

    fun setBarsColors(top: String, bottom: String) {
        try {
            root.setBackgroundColor(Color.parseColor(top))
            bars.isAppearanceLightStatusBars = needsDarkIcons(Color.parseColor(top))
            bars.isAppearanceLightNavigationBars = needsDarkIcons(Color.parseColor(bottom))
        } catch (e: IllegalArgumentException) {
            // Not a colour; keep the bars as they are.
        }
    }

    fun setKeepAwake(on: Boolean) {
        if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    fun hideSystemBars(on: Boolean) {
        if (on) bars.hide(WindowInsetsCompat.Type.systemBars()) else bars.show(WindowInsetsCompat.Type.systemBars())
    }

    private companion object {
        const val HOST = WebViewAssetLoader.DEFAULT_DOMAIN
    }
}

/** Dark icons stand out more than white ones on this colour, by the WCAG contrast formula. */
fun needsDarkIcons(background: Int) = ColorUtils.calculateContrast(Color.BLACK, background) >
    ColorUtils.calculateContrast(Color.WHITE, background)
