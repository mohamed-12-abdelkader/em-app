EM Academy - React Native WebView with OneSignal
================================================

Overview
--------
React Native (CLI) TypeScript app that wraps `https://e-monline.online/` in a WebView and integrates OneSignal push notifications. Tapping a notification routes the in-app WebView to the correct page.

Choices
-------
- React Native CLI (not Expo)
- `react-native-webview` for site rendering
- `react-native-onesignal` (App ID: 990534fa-ac86-4dc9-bbe1-42111316cc53)

Project Setup
-------------
1) Prerequisites
- Node 18+, JDK 11, Android Studio with SDK 33+, Xcode 14+ on macOS for iOS.

2) Install dependencies
```bash
cd EMAcademy
npm install
```

3) Android: Google Services (FCM)
- Create/Use Firebase project and download `google-services.json` (FCM) for Android app id `com.emacademy`.
- Place file at: `android/app/google-services.json`.
- Add your FCM Server Key in OneSignal dashboard (Settings ➜ Messaging ➜ Android/FCM).

4) iOS: APNs
- In Apple Developer portal, enable Push for your app id (Bundle ID matches Xcode `PRODUCT_BUNDLE_IDENTIFIER`).
- In Xcode, enable Push Notifications and Background Modes ➜ Remote notifications.
- In OneSignal dashboard, add your Apple Push Key (recommended) or certificates.

Running
-------
Android
```bash
cd EMAcademy
npx react-native run-android
```

iOS (macOS)
```bash
cd EMAcademy/ios
pod install
cd ..
npx react-native run-ios
```

App Behavior
------------
- Loads `https://e-monline.online/` in a WebView.
- Requests notification permissions at startup.
- Registers device with OneSignal; shows device id in Settings.
- Injects JS to read `localStorage` keys like `user_id`, `auth_token` and calls OneSignal `login(external_user_id)` if found.
- Handles notification clicks and routes the WebView according to payload:
  - type=lecture_added or course + course_id ➜ `/course/{course_id}`
  - course_id + lecture_id ➜ `/course/{course_id}/lecture/{lecture_id}`
  - post_id ➜ `/post/{post_id}`
  - group_id ➜ `/group/{group_id}`
  - comment_id with course_id ➜ `/course/{course_id}?comment={comment_id}`
  - otherwise ➜ `/notifications`

Notification Payload (backend ➜ OneSignal)
------------------------------------------
Embed relevant fields in `data` so the app can route:
```json
{
  "app_id": "990534fa-ac86-4dc9-bbe1-42111316cc53",
  "include_external_user_ids": ["USER_ID_OPTIONAL"],
  "headings": {"en": "كورس جديد متاح"},
  "contents": {"en": "..."},
  "data": {
    "type": "lecture_added",
    "course_id": 40,
    "lecture_id": null,
    "post_id": null,
    "group_id": null,
    "comment_id": null
  }
}
```

Example cURL (server ➜ OneSignal REST API)
------------------------------------------
Replace `OS_REST_API_KEY` with your OneSignal REST API key.
```bash
curl -X POST https://api.onesignal.com/notifications \
  -H "Authorization: Bearer OS_REST_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "app_id": "990534fa-ac86-4dc9-bbe1-42111316cc53",
    "included_segments": ["All"],
    "headings": {"en": "كورس جديد متاح"},
    "contents": {"en": "اضغط لفتح الكورس"},
    "data": {"type": "lecture_added", "course_id": 40}
  }'
```

Linking and Routing
-------------------
The app reads `notification.additionalData` and maps to a site URL, then updates the WebView.

Android Configuration
---------------------
- `android/build.gradle` adds OneSignal Gradle plugin classpath.
- `android/app/build.gradle` applies `'com.onesignal.androidsdk.onesignal-gradle-plugin'`.
- `android/app/src/main/AndroidManifest.xml`:
  - Adds `POST_NOTIFICATIONS` (Android 13+).
  - App uses `singleTask` launch mode so notification clicks route into existing activity.
- Place `google-services.json` as described above.

iOS Configuration
-----------------
- `ios/EMAcademy/Info.plist` includes `UIBackgroundModes` ➜ `remote-notification`.
- Enable Push Notifications and Background Modes in Xcode project.
- Set up APNs in OneSignal dashboard.

Environment & Secrets
---------------------
- Do not commit keys. Use environment variables or untracked config files.
- App ID is set in code for demo; you can move to env/config.

Manual Test Plan
----------------
1) Launch app on device/emulator. WebView should load the site.
2) In OneSignal dashboard, send a test notification with data `{ "type": "lecture_added", "course_id": 40 }`.
3) Observe native notification. Tap it; app opens and navigates to `/course/40`.
4) Log in on the website within WebView; app should set external user id automatically (if `localStorage.user_id` or compatible exists). Verify device shows under that external user id in OneSignal.

Notes
-----
- You must provide `google-services.json` (Android) and APNs setup (iOS). Without them, push delivery will not work on real devices.
- The app never stores secrets; keep REST API keys in your backend only.

