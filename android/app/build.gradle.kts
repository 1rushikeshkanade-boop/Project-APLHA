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
        versionCode = 4
        versionName = "1.3"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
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
        release {
            signingConfig = signingConfigs.findByName("release")
            // Phones have ARM processors. Leaving out the emulator's types keeps the file small.
            ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a") }
        }
        debug { applicationIdSuffix = ".debug" }
    }

    // The page in web/ is the single copy; it is packed into the app at build time.
    sourceSets["main"].assets.srcDir("../../web")
    sourceSets["androidTest"].assets.srcDir("../../tests/fixtures/photos")

    // Packed libraries make the file to download much smaller.
    packaging { jniLibs { useLegacyPackaging = true } }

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
    // Reads the words in photos of book pages, on the phone. The bundled kind works without internet or Play services.
    implementation("com.google.mlkit:text-recognition:16.0.1")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
