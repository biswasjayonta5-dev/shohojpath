# ShohojPath — Google Play Store pack

## যা ready আছে
- App ID: `app.shohojpath.ssc` · Version 1.0 (code 1) · Target SDK 37
- Privacy policy live: https://shohojpath.vercel.app/privacy
- Release signing config `android/app/build.gradle`-এ ready (keystore/password CI secret থেকে আসবে, repo-তে নয়)
- Store icon 512×512: https://shohojpath.vercel.app/api/app-icon/512

## Store listing (draft — Jayonta approve korbe)
- **App name:** ShohojPath — SSC প্রস্তুতি
- **Short description (80 char):** SSC নোট, AI Mentor, মডেল টেস্ট ও Study Planner — সব এক অ্যাপে।
- **Category:** Education
- **Full description:**
  ShohojPath বাংলাদেশের দশম শ্রেণি ও SSC পরীক্ষার্থীদের জন্য তৈরি একটি সহজ প্রস্তুতি প্ল্যাটফর্ম।
  • ১৪টি বিষয়ের অধ্যায়ভিত্তিক নোট ও PDF বই
  • AI Mentor — যেকোনো প্রশ্ন, এমনকি বইয়ের পৃষ্ঠার ছবি দিলেও ধাপে ধাপে বুঝিয়ে দেয়
  • টাইমারসহ মডেল টেস্ট ও ব্যাখ্যাসহ উত্তর
  • AI Study Planner — পরীক্ষার তারিখ অনুযায়ী ৭ দিনের রুটিন
  • দুর্বল টপিক বিশ্লেষণ ও অগ্রগতি ট্র্যাকিং
  শেখা হোক সহজ, প্রস্তুতি হোক সম্পূর্ণ।

## Data safety (form-e ja bolte hobe)
- Account info (name/email) collected for login — encrypted in transit, deletable on request.
- User content: AI Mentor-e pathano question/image answer deyar jonnoi process hoy.
- No ads, no data selling.

## Jayonta-r ekmatro kaj (ami korte parbo na)
1. Google Play Developer account: https://play.google.com/console — **one-time US$25** registration fee + identity verification (NID/passport). Payment o identity shudhu account malik-i dite pare.
2. Account hole amake bolo — ami release AAB build, signing keystore, screenshot, listing shob sajiye upload-er jonno ready kore dibo; final submit tumi console-e ek click-e korbe.

## Note
- Notun personal developer account-e Play Store ekhon 12 jon tester diye 14 din closed testing chay production release-er age. Tai account kholar por prothome closed test track-e dite hobe.
