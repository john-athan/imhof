package dev.kaleve.imhof

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.net.Uri
import android.os.Bundle
import android.view.Surface
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.window.OnBackInvokedDispatcher
import org.json.JSONObject
import kotlin.concurrent.thread

/** The web app from the APK in a WebView, plus what a page cannot do: see [Bridge]. Nothing else lives here. */
class MainActivity : Activity(), SensorEventListener {
    private lateinit var web: WebView
    private lateinit var locator: Locator
    private lateinit var voice: Voice
    private val links = PendingLink()
    private var guiding = false
    private var headingOn = false
    private var lastHeading = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(saved: Bundle?) {
        super.onCreate(saved)
        window.setDecorFitsSystemWindows(false)
        locator = Locator(applicationContext, ::sendFix)
        voice = Voice(applicationContext)
        web = WebView(this)
        web.setBackgroundColor(0xFF16305A.toInt())
        with(web.settings) {
            javaScriptEnabled = true; domStorageEnabled = true; allowFileAccess = false; allowContentAccess = false
            textZoom = 100
            userAgentString = userAgent(userAgentString, versionName())
        }
        // while guiding with the screen off the page must keep running
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
        web.webViewClient = Client()
        web.webChromeClient = Chooser()
        web.addJavascriptInterface(Bridge(), "ImhofShell")
        web.isHapticFeedbackEnabled = true
        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        web.setOnApplyWindowInsetsListener { v, i -> insets(v, i); i }
        setContentView(web)
        onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) {
            web.evaluateJavascript("window.imhof?imhof.back():false") { if (it != "true") moveTaskToBack(true) }
        }
        take(intent)
        web.loadUrl(ORIGIN)
    }

    override fun onNewIntent(i: Intent) { super.onNewIntent(i); take(i) }
    override fun onDestroy() { locator.stop(); compass(false); voice.hush(); GuideService.stop(this); web.destroy(); super.onDestroy() }
    override fun onStop() { super.onStop(); if (!guiding) { locator.stop(); compass(false) } }
    override fun onStart() { super.onStart(); if (wanted) locator.start(); if (headingOn) compass(true) }
    private var wanted = false

    private fun take(i: Intent?) {
        val raw = when (i?.action) {
            Intent.ACTION_VIEW -> i.dataString
            Intent.ACTION_SEND -> i.getStringExtra(Intent.EXTRA_TEXT)?.let(Links::fromText)
            else -> null
        } ?: return
        val ticket = links.begin()
        if (!Links.isShort(raw)) return hand(ticket, raw)
        thread { val u = runCatching { Links.expand(raw) }.getOrDefault(raw); runOnUiThread { hand(ticket, u) } }
    }
    /** The page may not be there yet: then it asks for the link itself (Bridge.intent). */
    private fun hand(ticket: Any, uri: String) {
        if (isDestroyed || !links.offer(ticket, uri)) return
        js("if(window.imhof&&window.__map){const link=ImhofShell.intent();if(link)imhof.link(link)}")
    }

    /** The sensor listener is the activity itself, so it must be gone before the activity is. */
    private fun compass(on: Boolean) {
        val sm = getSystemService(SensorManager::class.java); sm.unregisterListener(this)
        if (on) sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)?.let { sm.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
    }

    private fun js(code: String) = web.evaluateJavascript(code, null)

    private fun sendFix(l: Location) {
        val o = JSONObject().put("acc", l.accuracy.toDouble()).put("time", l.time)
            .put("speed", if (l.hasSpeed()) l.speed.toDouble() else JSONObject.NULL).put("heading", if (l.hasBearing()) l.bearing.toDouble() else JSONObject.NULL)
        js("window.imhof&&imhof.fix(Object.assign($o,{at:[${l.longitude},${l.latitude}]}))")
    }

    /** The page lays itself out under the bars; it needs their height in its own pixels. */
    private fun insets(v: View, i: WindowInsets) {
        val b = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout()); val d = v.resources.displayMetrics.density
        bars = "${b.top / d},${b.bottom / d}"
        safe = "if(document.documentElement){document.documentElement.style.setProperty('--st','${b.top / d}px');document.documentElement.style.setProperty('--sb','${b.bottom / d}px');dispatchEvent(new Event('resize'))}"
        js(safe)
    }
    @Volatile private var bars = "0,0"
    private var safe = ""

    override fun onRequestPermissionsResult(code: Int, p: Array<out String>, r: IntArray) {
        if (code != 1) return
        if (locator.allowed()) locator.start() else js("window.imhof&&imhof.denied()")
    }

    override fun onSensorChanged(e: SensorEvent) {
        val now = System.currentTimeMillis(); if (now - lastHeading < 90) return; lastHeading = now
        val m = FloatArray(9); val o = FloatArray(3)
        SensorManager.getRotationMatrixFromVector(m, e.values); SensorManager.getOrientation(m, o)
        val turn = when (display?.rotation) { Surface.ROTATION_90 -> 90; Surface.ROTATION_180 -> 180; Surface.ROTATION_270 -> 270; else -> 0 }
        js("window.imhof&&imhof.heading(${((Math.toDegrees(o[0].toDouble()) + turn + 360) % 360).toInt()})")
    }
    override fun onAccuracyChanged(s: Sensor?, a: Int) {}

    private inner class Client : WebViewClient() {
        override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? {
            if (r.url.host != HOST) return null
            val path = (r.url.path ?: "/").trimStart('/').ifEmpty { "index.html" }
            if (".." in path) return missing()
            return try { WebResourceResponse(mime(path), if (path.endsWith(".html")) "utf-8" else null, 200, "OK", mapOf("Cache-Control" to "no-cache"), assets.open("web/$path")) } catch (_: java.io.IOException) { missing() }
        }
        private fun missing() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), "".byteInputStream())
        override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean { if (r.url.host == HOST) return false; openOutside(r.url.toString()); return true }
        override fun onPageFinished(v: WebView, url: String) { js(safe) }
        override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { recreate(); return true }
    }

    /** Region data and place files are chosen explicitly in the system picker. */
    private var exporting: ByteArray? = null
    private fun reportExport(ok: Boolean) {
        if (!isDestroyed) js("window.dispatchEvent(new CustomEvent('imhof-export',{detail:$ok}))")
    }
    private var chosen: ValueCallback<Array<Uri>>? = null
    private inner class Chooser : WebChromeClient() {
        override fun onShowFileChooser(v: WebView, done: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
            chosen?.onReceiveValue(null); chosen = done
            return runCatching { startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), 3) }.onFailure { chosen = null; done.onReceiveValue(null) }.isSuccess
        }
    }
    @Deprecated("the platform's own way without androidx")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        if (code == 3) { chosen?.onReceiveValue(if (result == RESULT_OK) data?.data?.let { arrayOf(it) } else null); chosen = null }
        if (code == 4) {
            val bytes = exporting
            exporting = null
            if (result != RESULT_OK) return
            val uri = data?.data
            if (bytes == null || uri == null || uri.scheme != "content") return reportExport(false)
            thread {
                val ok = runCatching { checkNotNull(contentResolver.openOutputStream(uri, "wt")).use { it.write(bytes) } }.isSuccess
                runOnUiThread { reportExport(ok) }
            }
        }
    }

    private fun openOutside(url: String) {
        val u = Uri.parse(url); if (u.scheme !in setOf("https", "http", "tel", "mailto")) return
        runCatching { startActivity(Intent(if (u.scheme == "tel") Intent.ACTION_DIAL else Intent.ACTION_VIEW, u)) }
    }

    /** Called from the page (client/lib/native.ts), on a WebView thread. */
    inner class Bridge {
        @JavascriptInterface fun startLocation() = runOnUiThread {
            wanted = true
            if (locator.allowed()) locator.start() else requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), 1)
        }
        @JavascriptInterface fun stopLocation() = runOnUiThread { wanted = false; locator.stop() }
        @JavascriptInterface fun startGuide(text: String) = runOnUiThread {
            guiding = true; window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 2)
            if (locator.allowed()) runCatching { GuideService.start(this@MainActivity, text) }
        }
        @JavascriptInterface fun updateGuide(text: String) = runOnUiThread { if (guiding) GuideService.update(this@MainActivity, text) }
        @JavascriptInterface fun stopGuide() = runOnUiThread { guiding = false; window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); GuideService.stop(this@MainActivity) }
        @JavascriptInterface fun speak(clips: String) = runOnUiThread { voice.say(clips.split(",")) }
        @JavascriptInterface fun hush() = runOnUiThread { voice.hush() }
        @JavascriptInterface fun share(text: String) = runOnUiThread { startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)) }
        @JavascriptInterface fun open(url: String) = runOnUiThread { openOutside(url) }
        @JavascriptInterface fun exportPlaces(raw: String) {
            val bytes = raw.toByteArray()
            runOnUiThread {
                if (exporting != null || bytes.size > 2 * 1024 * 1024) return@runOnUiThread reportExport(false)
                exporting = bytes
                val pick = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/geo+json").putExtra(Intent.EXTRA_TITLE, "Imhof.geojson")
                runCatching { startActivityForResult(pick, 4) }.onFailure { exporting = null; reportExport(false) }
            }
        }
        /** The link the app was opened with, once. */
        @JavascriptInterface fun intent(): String = links.take()
        @JavascriptInterface fun light(dark: Boolean) = runOnUiThread {
            val m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (dark) 0 else m, m)
        }
        /** Height of the bars in the page's pixels, "top,bottom", for the first layout. */
        @JavascriptInterface fun bars(): String = bars
        @JavascriptInterface fun heading(on: Boolean) = runOnUiThread {
            headingOn = on; compass(on)
        }
    }

    private fun versionName(): String = runCatching { packageManager.getPackageInfo(packageName, 0).versionName }.getOrNull() ?: "0"

    companion object {
        /** The services this app talks to ask for a user agent that names the app and where to read about it, never a person. */
        fun userAgent(base: String, version: String) = "$base Imhof/$version (+https://github.com/john-athan/imhof)"
        private const val HOST = "imhof.localhost"
        private const val ORIGIN = "https://$HOST/"
        fun mime(path: String) = when (path.substringAfterLast('.')) {
            "html" -> "text/html"; "js", "mjs" -> "text/javascript"; "css" -> "text/css"; "svg" -> "image/svg+xml"; "json" -> "application/json"; "ttf" -> "font/ttf"; "ogg" -> "audio/ogg"; "png" -> "image/png"; "webp" -> "image/webp"; else -> "application/octet-stream"
        }
    }
}
