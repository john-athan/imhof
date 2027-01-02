import java.util.Properties

plugins { id("com.android.application") }

// The release key stays outside the repo (~/.config/imhof-android): lose it and the app can no longer update itself.
val releaseKeys = File(System.getProperty("user.home"), ".config/imhof-android/keystore.properties")
    .takeIf { it.exists() }?.let { f -> Properties().apply { f.inputStream().use { load(it) } } }

android {
    namespace  = "dev.kaleve.imhof"
    compileSdk = 37

    defaultConfig {
        applicationId = "dev.kaleve.imhof"
        minSdk        = 33
        targetSdk     = 36
        versionCode   = 11
        versionName   = "0.11"
    }

    signingConfigs {
        if (releaseKeys != null) create("release") {
            storeFile     = File(releaseKeys.getProperty("storeFile"))
            storePassword = releaseKeys.getProperty("storePassword")
            keyAlias      = releaseKeys.getProperty("keyAlias")
            keyPassword   = releaseKeys.getProperty("keyPassword")
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("release")
            isMinifyEnabled   = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    dependenciesInfo { includeInApk = false; includeInBundle = false }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_21; targetCompatibility = JavaVersion.VERSION_21 }
    // the voice is played straight out of the APK, so it has to lie there uncompressed
    androidResources { noCompress += listOf("ogg", "ttf") }
    sourceSets["main"].java.srcDir("src/main/kotlin")
    sourceSets["test"].java.srcDir("src/test/kotlin")
    // the web app, built by `bun run build.ts` in ../app; git never sees this copy
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("web").get().asFile)
}

val web by tasks.registering(Sync::class) {
    from(rootProject.file("../app/dist")); into(layout.buildDirectory.dir("web/web"))
}
tasks.named("preBuild") { dependsOn(web) }

// no dependencies: an Activity, a WebView and the platform's own location, sensors and media
dependencies { testImplementation("junit:junit:4.13.2") }

kotlin { jvmToolchain(21) }
