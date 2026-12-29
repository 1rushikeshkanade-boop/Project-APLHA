package standin

import android.app.Activity
import android.os.Bundle
import android.widget.TextView

class StandinActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(TextView(this).apply {
            text = "Stand-in for Instagram"
            textSize = 30f
        })
    }
}
