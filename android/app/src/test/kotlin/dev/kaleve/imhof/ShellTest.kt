package dev.kaleve.imhof

import org.junit.Assert.*
import org.junit.Test

class ShellTest {
    @Test fun delayedMapRedirectCannotReplaceANewerAppointmentOrRepeatItAfterPageLoad() {
        val links = PendingLink()
        val first = links.begin()
        val second = links.begin()
        val appointment = "geo:0,0?q=Museum&arrival=1784016780000"
        assertTrue(links.offer(second, appointment))
        assertFalse(links.offer(first, "geo:48.2,11.5"))
        assertEquals(appointment, links.take())
        assertEquals("", links.take())
        assertFalse(links.offer(first, "geo:48.2,11.5"))
        assertTrue(links.offer(links.begin(), "geo:5,7"))
        links.begin()
        assertEquals("", links.take())
    }

    @Test fun sharedTextGivesItsLink() {
        assertEquals("https://maps.app.goo.gl/x1", Links.fromText("Brandenburger Tor\nhttps://maps.app.goo.gl/x1"))
        assertEquals("Platz der Republik 1 Berlin", Links.fromText("Platz der Republik 1\nBerlin"))
    }
    @Test fun onlyShortLinksAreExpanded() {
        assertTrue(Links.isShort("https://maps.app.goo.gl/x")); assertFalse(Links.isShort("https://www.google.com/maps/place/x")); assertFalse(Links.isShort("http://evil/maps.app.goo.gl/"))
    }
    @Test fun aCoarseFixDoesNotReplaceAGoodOne() {
        assertTrue(Locator.better(1000, 800f, null, null)); assertFalse(Locator.better(2000, 800f, 1000, 6f)); assertTrue(Locator.better(2000, 8f, 1000, 800f)); assertTrue(Locator.better(12000, 800f, 1000, 6f))
    }
    @Test fun userAgentNamesTheAppAndItsProjectPage() {
        val ua = MainActivity.userAgent("Mozilla/5.0 (Linux; Android 16)", "0.4")
        assertTrue(ua.endsWith("Imhof/0.4 (+https://github.com/john-athan/imhof)")); assertFalse("@" in ua)
    }
    @Test fun clipNamesCannotLeaveTheirFolder() { assertTrue(Voice.NAME.matches("in-300-slight-left")); assertFalse(Voice.NAME.matches("../x")) }
}
