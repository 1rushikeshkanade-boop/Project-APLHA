package app.paperlight.library

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FreeLibrariesTest {
    private val book = "https://www.gutenberg.org/ebooks/2680.epub3.images"

    @Test fun `a book leads to its library`() {
        assertEquals(book, FreeLibraries.address("/library/gutenberg/2680"))
        assertEquals(
            "https://library.oapen.org/bitstream/20.500.12657/25714/1/9789004342545%20-%20DD.pdf",
            FreeLibraries.address("/library/oapen/25714/1/9789004342545%20-%20DD.pdf")
        )
        assertEquals("https://library.oapen.org/bitstream/id/ab-12/x.pdf", FreeLibraries.address("/library/oapen/id/ab-12/x.pdf"))
    }

    @Test fun `nothing else can be reached`() {
        for (path in listOf(
            "/library/gutenberg/", "/library/gutenberg/26x", "/library/gutenberg/1/../../x", "/library/oapen/../login.pdf",
            "/library/oapen/1/%2e%2E/x.pdf", "/library/oapen/1//x.pdf", "/library/oapen/1/x.html", "/library/oapen/1/x.pdf?a=b",
            "/library/oapen/@evil.com/x.pdf", "/library/other/1", "/index.html"
        )) assertNull(path, FreeLibraries.address(path))
    }

    @Test fun `redirects stay inside the library and encrypted`() {
        assertEquals("https://www.gutenberg.org/cache/epub/2680/a.epub", FreeLibraries.follow(book, "/cache/epub/2680/a.epub"))
        assertEquals("https://www.gutenberg.org/a", FreeLibraries.follow(book, "http://www.gutenberg.org/a"))
        assertEquals(
            "https://library.oapen.org/bitstream/handle/1/x.pdf;jsessionid=F2?sequence=1",
            FreeLibraries.follow("https://library.oapen.org/bitstream/1/x.pdf", "/bitstream/handle/1/x.pdf;jsessionid=F2?sequence=1")
        )
        for (to in listOf("https://evil.com/x", "//evil.com/x", "file:///etc/hosts", "https://library.oapen.org/x", "ht tp:bad"))
            assertNull(to, FreeLibraries.follow(book, to))
    }
}
