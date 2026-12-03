// AGP 9 compiles Kotlin itself and brings 2.2.10; this raises it to the fleet's pin (the other Android apps get 2.5.0 through the Compose plugin).
buildscript {
    repositories { google(); mavenCentral() }
    dependencies { classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.5.0") }
}
plugins {
    id("com.android.application")             version "9.5.3" apply false
}
