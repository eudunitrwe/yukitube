import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

// GeckoView (Firefox's engine): one build per processor type. Phones are
// arm64-v8a; the emulator is x86_64 (./gradlew -PyukiAbi=x86_64 …).
val geckoVersion = "161.0.20261118180411"
val abi = (findProperty("yukiAbi") as String?) ?: "arm64-v8a"

// The same version as the desktop app: read from the PKGBUILD's pkgver.
val yukiVersion: String = rootProject.file("../pkgbuild/PKGBUILD").readLines()
    .first { it.startsWith("pkgver=") }.substringAfter("=").trim()
val yukiCode: Int = yukiVersion.split(".").map { it.toInt() }.let { (a, b, c) -> a * 10000 + b * 100 + c }

// Release signing key, kept out of the repo (see android/README.md).
val keyProps = Properties().apply {
    val f = file(System.getenv("YUKITUBE_KEYSTORE_PROPS") ?: "${System.getProperty("user.home")}/.android-keys/yukitube.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

// The page bridge is shared with the desktop app (its extension's
// agent-core.js and agent-main.js), and so is uBlock Origin.
val bridgeAssets = layout.buildDirectory.dir("generated/yukiAssets")
val copyBridge by tasks.registering(Copy::class) {
    from(rootProject.file("../remote/browser/agent-core.js")) { into("ext") }
    from(rootProject.file("../remote/browser/extension/agent-main.js")) { into("ext") }
    from(rootProject.file("../pkgbuild")) {
        include("ublock-origin-*.xpi")
        rename { "ublock-origin.xpi" }
    }
    into(bridgeAssets)
}

android {
    namespace = "com.yukitube.app"
    compileSdk { version = release(37) { minorApiLevel = 2 } }

    defaultConfig {
        applicationId = "com.yukitube.app"
        minSdk = 26
        targetSdk = 36
        versionCode = yukiCode
        versionName = yukiVersion
        ndk { abiFilters += abi }
    }

    signingConfigs {
        if (keyProps.getProperty("storeFile") != null) {
            create("release") {
                storeFile = file(keyProps.getProperty("storeFile"))
                storePassword = keyProps.getProperty("storePassword")
                keyAlias = keyProps.getProperty("keyAlias")
                keyPassword = keyProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }

    sourceSets["main"].assets.srcDir(bridgeAssets.get().asFile)

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    androidResources {
        @Suppress("UnstableApiUsage")
        generateLocaleConfig = true
    }
    packaging {
        resources.excludes += setOf("/META-INF/{AL2.0,LGPL2.1}", "DebugProbesKt.bin", "kotlin-tooling-metadata.json")
        // Compressed native libraries: a smaller download (GeckoView is most of it).
        jniLibs.useLegacyPackaging = true
    }
}

kotlin { jvmToolchain(17) }

tasks.named("preBuild") { dependsOn(copyBridge) }

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("org.mozilla.geckoview:geckoview-$abi:$geckoVersion")
    implementation("androidx.media:media:1.7.0")
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
