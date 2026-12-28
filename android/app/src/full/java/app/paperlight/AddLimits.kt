package app.paperlight

import android.annotation.SuppressLint
import android.app.Activity
import android.webkit.WebView
import app.paperlight.limits.LimitsBridge

@SuppressLint("JavascriptInterface")
fun WebView.addLimits(activity: Activity) = addJavascriptInterface(LimitsBridge(activity), "PLLimits")
