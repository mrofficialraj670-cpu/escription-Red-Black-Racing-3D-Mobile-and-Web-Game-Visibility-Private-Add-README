# Redline Racing

A mobile-first, pseudo-3D endless street racer with a red-and-black night-racing look. Steer with the on-screen buttons on mobile or the arrow keys/A and D on desktop.

## Run the web game

```sh
npm run build
npm start
```

Open `http://localhost:4173`. The PWA can also be installed from a supported browser.

## Build an Android APK

The Android WebView wrapper packages the same game assets. On GitHub, open **Actions → Build Android APK → Run workflow**. Download the `redline-debug-apk` artifact and install `app-debug.apk` on an Android device.

For a local build, install Android SDK platform 35 and Gradle 8.9, then run:

```sh
cd android
gradle assembleDebug
```

The debug APK is at `android/app/build/outputs/apk/debug/app-debug.apk`. This debug build is for testing; publishing on Google Play requires a signed release AAB and a Play Console submission.
