package app.paperlight.limits

/** The apps that can have a time limit. Keep in step with <queries> in AndroidManifest.xml. */
object SocialApps {
    const val INSTAGRAM = "com.instagram.android"

    /** The view that holds Instagram's reels, one per page. Instagram can rename it in an update. */
    const val REELS_VIEW = "com.instagram.android:id/clips_viewer_view_pager"

    val names = linkedMapOf(
        INSTAGRAM to "Instagram",
        "com.google.android.youtube" to "YouTube",
        "com.facebook.katana" to "Facebook",
        "com.twitter.android" to "X",
        "com.snapchat.android" to "Snapchat",
        "com.instagram.barcelona" to "Threads",
        "com.reddit.frontpage" to "Reddit",
        "com.whatsapp" to "WhatsApp",
        "org.telegram.messenger" to "Telegram",
        "com.linkedin.android" to "LinkedIn",
    )
}
