package dev.kaleve.imhof

import java.net.HttpURLConnection
import java.net.URL

/** Activity intents can arrive while a short link is expanding or the page is starting. */
internal class PendingLink {
    private var current: Any? = null
    private var pending = ""

    @Synchronized fun begin(): Any {
        pending = ""
        return Any().also { current = it }
    }

    @Synchronized fun offer(ticket: Any, uri: String): Boolean {
        if (ticket !== current) return false
        current = null
        pending = uri
        return true
    }

    @Synchronized fun take(): String = pending.also { pending = "" }
}

/** What another app handed over, as one line for the page (shared/links.ts reads it). */
object Links {
    private val URL_IN_TEXT = Regex("(https?://\\S+|geo:\\S+|google\\.navigation:\\S+)")

    /** Shared text is "Name\nhttps://maps...": the link if there is one, the words otherwise. */
    fun fromText(text: String): String = URL_IN_TEXT.find(text)?.value ?: text.trim().replace(Regex("\\s+"), " ").take(200)

    fun isShort(uri: String) = Regex("^https://(maps\\.app\\.goo\\.gl|goo\\.gl)/").containsMatchIn(uri)

    /** A short link names its place only in its redirect. Only the address is read, the page behind it is not loaded. */
    fun expand(uri: String): String {
        var u = uri
        repeat(4) {
            if (!isShort(u)) return u
            val c = URL(u).openConnection() as HttpURLConnection
            c.instanceFollowRedirects = false; c.connectTimeout = 8000; c.readTimeout = 8000
            val to = try { c.getHeaderField("Location") } finally { c.disconnect() }
            u = to ?: return uri
        }
        return u
    }
}
