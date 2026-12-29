package app.paperlight

import android.graphics.Color
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith

/** The clock and battery stay readable on every colour the page puts behind them. */
@RunWith(AndroidJUnit4::class)
class BarIconsTest {
    @Test fun darkIconsOnLightColoursOnly() {
        for (light in listOf("#ffffff", "#f4e8cc", "#d6ead4", "#6cc4f5")) assertEquals(light, true, needsDarkIcons(Color.parseColor(light)))
        for (dark in listOf("#000000", "#0e0f11", "#17174d", "#5a4bb0")) assertEquals(dark, false, needsDarkIcons(Color.parseColor(dark)))
    }
}
