# AniRadar

Android anime release tracker and sequel notifier powered by AniList, Capacitor, and Firebase Cloud Messaging.

[![GitHub Release](https://img.shields.io/github/v/release/M-adhav/AniRadar?label=Download%20APK&color=2ea44f)](https://github.com/M-adhav/AniRadar/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20Web-blue)](https://aniradar-app.vercel.app)
[![Download Site](https://img.shields.io/badge/Website-aniradar--download-e5484d)](https://aniradar-download.vercel.app)

## Features

- **Sequel & Movie Radar:** Automatically detects newly announced sequels, movies, and spin-offs for anime on your watchlist via the AniList API.
- **Schedule Change Alerts:** Sends push notifications directly to your Android device when release dates or seasons are updated, even when the app is closed.
- **Cloud Watchlist Sync:** Real-time watchlist and device token syncing backed by Firebase Authentication and Firestore.
- **Web & Android Support:** Built with React, TypeScript, Vite, and Capacitor 8.

## Download & Install

1. Download the latest `AniRadar.apk` from the [download website](https://aniradar-download.vercel.app) or the [Releases page](https://github.com/M-adhav/AniRadar/releases/latest) — or use the [web app](https://aniradar-app.vercel.app) directly.
2. Open the APK on your Android device and allow **Install from unknown sources** if prompted.
3. Sign in inside the app, open **Profile**, and tap **Turn on** under Notifications to register your device for push alerts.

## Tech Stack

- **Frontend & Mobile:** React, TypeScript, Vite, Capacitor (`@capacitor/push-notifications`)
- **Backend & Storage:** Firebase Authentication, Cloud Firestore, Firebase Cloud Messaging (FCM)
- **Data Source:** AniList GraphQL API
