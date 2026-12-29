package app.paperlight

import android.graphics.BitmapFactory
import android.os.Bundle
import android.util.Base64
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Reads the drawn page photos in tests/fixtures/photos with the real text recognition. */
@RunWith(AndroidJUnit4::class)
class PhotoTextTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()

    private fun read(jpeg: String): JSONObject {
        val ready = CountDownLatch(1)
        var answer = ""
        PhotoText().read(jpeg) { answer = it; ready.countDown() }
        assertTrue("no answer", ready.await(10, TimeUnit.MINUTES))
        return JSONObject(answer)
    }

    private fun photo(name: String) = instrumentation.context.assets.open(name).use { it.readBytes() }

    private fun words(name: String): String {
        val bytes = photo(name)
        val size = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        val answer = read(Base64.encodeToString(bytes, Base64.NO_WRAP)).put("W", size.width).put("H", size.height)
        // Kept for the page's own tests: see tests/README.md.
        instrumentation.targetContext.openFileOutput("$name.json", 0).use { it.write(answer.toString().toByteArray()) }
        val lines = answer.getJSONArray("lines")
        return (0 until lines.length()).joinToString(" ") { lines.getJSONObject(it).getString("t") }
    }

    @Test fun readsABentPage() {
        val text = words("IMG_9.jpg")
        for (part in listOf("LAYING PLANS", "vital importance to the State", "undismayed by any danger")) {
            assertTrue("$part is missing in: $text", part in text)
        }
    }

    @Test fun readsBothPagesOfAnOpenBook() {
        val text = words("IMG_10.jpg")
        for (part in listOf("All warfare is based on deception", "him where he is unprepared")) {
            assertTrue("$part is missing in: $text", part in text)
        }
    }

    @Test fun answersForSidewaysAndBlurredPhotos() {
        words("sideways.jpg")
        words("blurred.jpg")
    }

    @Test fun reportsAPictureItCannotOpen() = assertEquals("picture", read("bm90IGEgcGhvdG8=").getString("error"))
}
