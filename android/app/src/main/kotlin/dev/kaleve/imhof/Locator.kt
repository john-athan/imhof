package dev.kaleve.imhof

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.location.LocationRequest

/** Positions from the platform itself: the fused provider where the system has one, satellites and network otherwise. */
class Locator(private val ctx: Context, private val onFix: (Location) -> Unit) : LocationListener {
    private val lm = ctx.getSystemService(LocationManager::class.java)
    private var running = false
    private var last: Location? = null

    fun allowed() = ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
        ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission") // allowed() is asked first
    fun start() {
        if (running || !allowed()) return
        running = true
        val have = lm.allProviders
        // without Google's services the fused provider may exist and stay silent, so satellites are always asked too
        val use = listOf(LocationManager.FUSED_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER).filter { it in have }
        use.mapNotNull { runCatching { lm.getLastKnownLocation(it) }.getOrNull() }.filter { System.currentTimeMillis() - it.time < 600_000 }.maxByOrNull { it.time }?.let(::onLocationChanged)
        val req = LocationRequest.Builder(1000).setQuality(LocationRequest.QUALITY_HIGH_ACCURACY).setMinUpdateIntervalMillis(500).build()
        for (p in use) runCatching { lm.requestLocationUpdates(p, req, ctx.mainExecutor, this) }
    }

    fun stop() { running = false; lm.removeUpdates(this) }

    override fun onLocationChanged(l: Location) {
        if (!better(l.time, l.accuracy, last?.time, last?.accuracy)) return
        last = l
        onFix(l)
    }
    override fun onProviderDisabled(provider: String) {}
    override fun onProviderEnabled(provider: String) {}

    companion object {
        /** A coarse network fix must not throw the arrow across town while satellites are still being received. */
        fun better(t: Long, acc: Float, lastT: Long?, lastAcc: Float?): Boolean =
            lastT == null || lastAcc == null || t - lastT > 8000 || (t >= lastT && acc <= maxOf(lastAcc * 2f, 25f))
    }
}
