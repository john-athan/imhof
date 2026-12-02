package dev.kaleve.imhof

import org.junit.Assert.*
import org.junit.Test

class ShellTest {
    @Test fun sharedTextGivesItsLink() {
        assertEquals("https://maps.app.goo.gl/x1", Links.fromText("Frauenkirche\nhttps://maps.app.goo.gl/x1"))
        assertEquals("Leopoldstraße 12 München", Links.fromText("Leopoldstraße 12\nMünchen"))
    }
    @Test fun onlyShortLinksAreExpanded() {
        assertTrue(Links.isShort("https://maps.app.goo.gl/x")); assertFalse(Links.isShort("https://www.google.com/maps/place/x")); assertFalse(Links.isShort("http://evil/maps.app.goo.gl/"))
    }
    @Test fun aCoarseFixDoesNotReplaceAGoodOne() {
        assertTrue(Locator.better(1000, 800f, null, null)); assertFalse(Locator.better(2000, 800f, 1000, 6f)); assertTrue(Locator.better(2000, 8f, 1000, 800f)); assertTrue(Locator.better(12000, 800f, 1000, 6f))
    }
    @Test fun clipNamesCannotLeaveTheirFolder() { assertTrue(Voice.NAME.matches("in-300-slight-left")); assertFalse(Voice.NAME.matches("../x")) }
}
