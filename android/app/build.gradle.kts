import java.util.Properties

plugins {
    id("com.android.application")
}

// Written by scripts/build-android.mjs: package name and version.
fun properties(path: String): Properties = Properties().apply {
    val file = rootProject.file(path)
    if (file.exists()) file.inputStream().use { load(it) }
}

val site = properties("app.properties")
val signing = properties("keystore/keystore.properties")

fun siteValue(key: String): String =
    site.getProperty(key) ?: error("android/app.properties has no $key. Build with: npm run android:build")

android {
    namespace = "app.rooted.android"
    compileSdk = 37

    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        applicationId = siteValue("packageId")
        minSdk = 24
        targetSdk = 35
        versionCode = siteValue("versionCode").toInt()
        versionName = siteValue("versionName")
    }

    signingConfigs {
        create("release") {
            storeFile = rootProject.file("keystore/" + (signing.getProperty("storeFile") ?: "missing.jks"))
            storePassword = signing.getProperty("storePassword")
            keyAlias = signing.getProperty("keyAlias")
            keyPassword = signing.getProperty("keyPassword")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
        debug {
            // Installs beside the release app, under its own name.
            applicationIdSuffix = ".debug"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
