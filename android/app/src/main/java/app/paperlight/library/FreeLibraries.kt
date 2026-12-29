package app.paperlight.library

import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.FilterInputStream
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL

/**
 * Fetches a book the user chose from a free library. The page asks for `/library/...` on its own address, because
 * these libraries don't let web pages read their files directly. Only the addresses below can be reached this way.
 */
object FreeLibraries {
    private const val MAX_REDIRECTS = 5
    private val GUTENBERG = Regex("/library/gutenberg/(\\d{1,7})")
    private val OAPEN = Regex("/library/oapen/((?:id/)?[\\w%.,()+\\-/~]+\\.pdf)", RegexOption.IGNORE_CASE)
    private val HOSTS = setOf("www.gutenberg.org", "library.oapen.org")

    /** The library's address for a path of the page, or null when it is not a book. [path] is still percent-encoded. */
    fun address(path: String): String? {
        GUTENBERG.matchEntire(path)?.let { return "https://www.gutenberg.org/ebooks/${it.groupValues[1]}.epub3.images" }
        val file = OAPEN.matchEntire(path)?.groupValues?.get(1) ?: return null
        if (file.split('/').any { it.replace("%2e", ".", ignoreCase = true) in setOf("", ".", "..") }) return null
        return "https://library.oapen.org/bitstream/" + (if (file.startsWith("id/")) file else "20.500.12657/$file")
    }

    /** Where a redirect leads, or null when it leaves the library or drops encryption. */
    fun follow(from: String, location: String): String? = try {
        val next = URI(from).resolve(location)
        val upgraded = if (next.scheme == "http") URI("https" + next.toString().removePrefix("http")) else next
        upgraded.toString().takeIf { upgraded.scheme == "https" && upgraded.host == URI(from).host && upgraded.host in HOSTS }
    } catch (e: IllegalArgumentException) {
        null
    } catch (e: java.net.URISyntaxException) {
        null
    }

    fun open(path: String): WebResourceResponse {
        var address = address(path) ?: return answer(404, "Not Found")
        try {
            repeat(MAX_REDIRECTS + 1) {
                val connection = URL(address).openConnection() as HttpURLConnection
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 20_000
                connection.readTimeout = 45_000
                connection.setRequestProperty("User-Agent", "Paperlight (Android book reader)")
                // Keep the length readable: books are compressed already.
                connection.setRequestProperty("Accept-Encoding", "identity")
                val status = connection.responseCode
                if (status in 300..399) {
                    val next = connection.getHeaderField("Location")?.let { follow(address, it) }
                    connection.disconnect()
                    address = next ?: return answer(502, "Bad Gateway")
                    return@repeat
                }
                if (status != 200) {
                    connection.disconnect()
                    return answer(if (status == 404 || status == 410) 404 else 502, "Refused")
                }
                val size = connection.contentLengthLong
                return answer(200, "OK", Closing(connection), if (size > 0) mapOf("X-Size" to size.toString()) else emptyMap())
            }
            return answer(502, "Too many redirects")
        } catch (e: IOException) {
            return answer(504, "No answer")
        }
    }

    private fun answer(
        status: Int, reason: String, body: InputStream = ByteArrayInputStream(ByteArray(0)),
        headers: Map<String, String> = emptyMap()
    ) = WebResourceResponse("application/octet-stream", null, status, reason, headers + ("Cache-Control" to "no-store"), body)

    /** Ends the connection with the stream, also when the user cancels halfway. */
    private class Closing(private val connection: HttpURLConnection) : FilterInputStream(connection.inputStream) {
        override fun close() {
            connection.disconnect()
            super.close()
        }
    }
}
