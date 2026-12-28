# Building LibreGuitar

Every version is built from the same code. Start with [Node.js](https://nodejs.org) 20.19 or newer, then:

    git clone https://github.com/shubhamshnd/libreguitar.git
    cd libreguitar
    npm install

## Mac and Windows

    npm start            # run it without installing
    npm run dist:mac     # on a Mac: release/*.dmg
    npm run dist:win     # on Windows: release/*.exe

The installers are not signed. To publish a release, change `version` in `package.json`, commit, then push a matching tag. GitHub builds the Mac, Windows and Android apps and adds them to the release:

    git tag v1.0.1
    git push origin main v1.0.1

## Web

    npm run web          # build, then open the address it prints

To put it online, run `npm run build` and upload everything in `dist/` to any web host. It works in a subfolder too, such as GitHub Pages.

- The address must start with `https://`. Browsers do not allow the microphone otherwise, except on `localhost`.
- It needs Chrome or Edge 111, Safari 16.4 or Firefox 113, or newer.
- Progress and added songs are kept in that browser only. Clearing the site's data erases them.

## iPhone and iPad

You need a Mac with Xcode 16 or newer, and iOS 16.4 or newer on the device. An Apple ID is enough for your own phone.

    npm run ios          # build, copy it into the iOS project, open Xcode

In Xcode:

1. Click **App** in the left sidebar, then **Signing & Capabilities**. Choose your team twice: once for the **App** target and once for **StreakWidget**.
   If Xcode says the identifier is taken, select the App *project* (above the targets), open **Build Settings**, search for `APP_ID` and change it to something of your own, such as `com.yourname.libreguitar`. The app, the widget and the storage they share all follow it.
2. Plug in your iPhone, pick it at the top of the window and press Run.
3. The first time, the phone asks you to turn on Developer Mode, and to trust you under Settings → General → VPN & Device Management.

With a free Apple ID the app stops opening after 7 days; press Run again to renew it. The App Store needs a paid Apple Developer account.

To add the streak widget, hold your finger on the home screen, tap **Edit → Add Widget** and search for LibreGuitar. It comes in three sizes.

## Android

You need [Android Studio](https://developer.android.com/studio), which includes the Android SDK and the right Java version.

    npm run android      # build, copy it into the Android project, open Android Studio

Turn on USB debugging on your phone, plug it in, choose it at the top and press Run. To make a file you can share, use **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.

To add the streak widget, hold your finger on the home screen, tap **Widgets** and find LibreGuitar. Make it taller to see the whole month, or shorter to see just this week.

From a terminal, with Java 21 and `ANDROID_HOME` set:

    npm run build && npx cap sync android
    cd android && ./gradlew assembleDebug

The app is then in `android/app/build/outputs/apk/debug/`.

The APK on the release page is signed with a private key, so every update installs over the last one. GitHub reads it from two repository secrets: `ANDROID_KEYSTORE` (a PKCS12 file in base64, with the alias `libreguitar`) and `ANDROID_KEYSTORE_PASSWORD`. A copy of the project needs its own key. An APK you build yourself will not install over the one from the release page; uninstall that first.

## After changing the code

Phone projects hold a copy of the web build, so run `npm run ios` or `npm run android` again after every change.

    npm test             # chord detection, songs and lessons
    npm run e2e          # drives the real app with a synthesized guitar

The phone part of `npm run e2e` needs two test browsers once: `npx playwright-core install webkit chromium-headless-shell`.

If you change the logo, `node scripts/icons.mjs` redraws the phone icons.
