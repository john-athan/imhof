package dev.kaleve.imhof

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer

/** Plays the recorded lines in assets/web/voice. Music goes quieter meanwhile. */
class Voice(private val ctx: Context) {
    private val am = ctx.getSystemService(AudioManager::class.java)
    private val attrs = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(attrs).build()
    private var player: MediaPlayer? = null

    fun say(names: List<String>) {
        hush()
        val ok = names.filter(NAME::matches)
        if (ok.isEmpty()) return
        am.requestAudioFocus(focus)
        play(ok, 0)
    }

    private fun play(names: List<String>, i: Int) {
        if (i >= names.size) return hush()
        val p = MediaPlayer()
        player = p
        runCatching {
            ctx.assets.openFd("web/voice/${names[i]}.ogg").use { p.setDataSource(it.fileDescriptor, it.startOffset, it.length) }
            p.setAudioAttributes(attrs)
            p.setOnCompletionListener { it.release(); if (player === it) play(names, i + 1) }
            p.setOnErrorListener { _, _, _ -> hush(); true }
            p.prepare()
            p.start()
        }.onFailure { hush() }
    }

    fun hush() {
        player?.let { runCatching { it.release() } }
        player = null
        am.abandonAudioFocusRequest(focus)
    }

    companion object { val NAME = Regex("[a-z0-9-]{1,40}") }
}
