// Android app for Rooted: a Trusted Web Activity that opens the web app full screen in
// the phone's browser engine (Chrome), so sign-in, push notifications and updates are
// the website's own. Build it with `npm run android:build -- --url=https://your-domain`.
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "RootedAndroid"
include(":app")
