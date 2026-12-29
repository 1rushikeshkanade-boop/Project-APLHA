package app.paperlight

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject

/** Reads the printed words in a photo. It runs on the phone; the photo is never sent anywhere. */
class PhotoText {
    private val started = lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }
    private val recognizer by started

    /** [done] gets {"lines":[{"t","x","y","w","h","a"}]} in pixels, where a is the slope in degrees, or {"error"}. */
    fun read(jpeg: String, done: (String) -> Unit) {
        val photo = try {
            val bytes = Base64.decode(jpeg, Base64.DEFAULT)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } catch (e: IllegalArgumentException) {
            null
        } catch (e: OutOfMemoryError) {
            null
        }
        if (photo == null) done(error("picture")) else read(photo, done)
    }

    fun read(photo: Bitmap, done: (String) -> Unit) {
        recognizer.process(InputImage.fromBitmap(photo, 0))
            .addOnSuccessListener { done(lines(it)) }
            .addOnFailureListener { done(error(it.javaClass.simpleName)) }
    }

    /** Does nothing when no photo was read, so that closing Paperlight never loads the library. */
    fun close() {
        if (started.isInitialized()) recognizer.close()
    }

    private fun lines(text: Text): String {
        val lines = JSONArray()
        for (line in text.textBlocks.flatMap { it.lines }) {
            val box = line.boundingBox ?: continue
            lines.put(
                JSONObject().put("t", line.text).put("x", box.left).put("y", box.top)
                    .put("w", box.width()).put("h", box.height()).put("a", line.angle.toDouble())
            )
        }
        return JSONObject().put("lines", lines).toString()
    }

    private fun error(reason: String) = JSONObject().put("error", reason).toString()
}
