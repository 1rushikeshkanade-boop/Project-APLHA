import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Release signing details live outside the repository. Without them, release builds are unsigned.
val signing = Properties().apply {
    val file = rootProject.file(System.getenv("PAPERLIGHT_KEYSTORE_PROPERTIES") ?: "keystore.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

android {
    namespace = "app.paperlight"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.paperlight.reader"
        minSdk = 28
        targetSdk = 36
        versionName = "1.1"
    }

    signingConfigs {
        if (signing.containsKey("storeFile")) create("release") {
            storeFile = file(signing.getProperty("storeFile"))
            storePassword = signing.getProperty("storePassword")
            keyAlias = signing.getProperty("keyAlias")
            keyPassword = signing.getProperty("keyPassword")
        }
    }

    buildTypes {
        release { signingConfig = signingConfigs.findByName("release") }
        debug { applicationIdSuffix = ".debug" }
    }

    // Two versions of the same app. Play Protect can block a downloaded app that asks for the accessibility
    // permission, so "reader" leaves limits out. Its version code is one lower, so "full" installs over it.
    flavorDimensions += "limits"
    val release = 1
    productFlavors {
        create("reader") { versionCode = release * 10 }
        create("full") { versionCode = release * 10 + 1 }
    }

    // The page in web/ is the single copy; it is packed into the app at build time.
    sourceSets["main"].assets.srcDir("../../web")

    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.webkit:webkit:1.14.0")
    testImplementation("junit:junit:4.13.2")
}
