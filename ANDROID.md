# ShohojPath Android App

দুইভাবে অ্যাপ পাওয়া যাবে:

## 1. PWA (এখনই, কোনো APK ছাড়া)
Android Chrome-এ https://shohojpath.vercel.app খুললে "ShohojPath অ্যাপ ইনস্টল করো" ব্যানার আসবে।
ইনস্টল করলে হোম স্ক্রিনে আইকনসহ পুরো অ্যাপের মতো চলবে (standalone, অফলাইন পেজসহ)।

## 2. আসল APK (Capacitor)
- App ID: `app.shohojpath.ssc`, নাম: ShohojPath
- অ্যাপটি live site (https://shohojpath.vercel.app) লোড করে, তাই ওয়েবসাইট আপডেট হলেই অ্যাপও আপডেট।
- APK বানাতে: GitHub repo → Actions → "Build Android APK" → Run workflow → শেষ হলে artifact থেকে `app-debug.apk` ডাউনলোড।
- Play Store-এর জন্য release build + signing key লাগবে (পরে করা যাবে)।
