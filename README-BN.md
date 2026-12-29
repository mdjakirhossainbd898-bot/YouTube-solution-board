# Board Video Class — Android Build Starter

এই প্যাকেজে আপনার দেওয়া আগের ওয়েব প্রজেক্টের ছয়টি ফাইল `www/` ফোল্ডারে অপরিবর্তিত রাখা হয়েছে। Capacitor configuration এবং GitHub Actions workflow যোগ করা হয়েছে, যাতে Android ফোন থেকেই GitHub-এ আপলোড করে Cloud-এ একটি পরীক্ষামূলক Debug APK বানানো যায়।

## মোবাইল দিয়ে প্রথম Build

1. ZIP ফাইলটি Extract করুন।
2. GitHub-এ নতুন একটি **Private repository** তৈরি করুন (যেমন `board-video-class-android`)।
3. এই ZIP-এর ভেতরের সব ফাইল ও ফোল্ডার repository-র root-এ upload করুন। `www` ফোল্ডারসহ পুরো structure রাখবেন।
4. GitHub repository-তে **Actions** tab খুলুন। প্রথমবার workflow চালানোর অনুমতি চাইলে enable করুন।
5. `Build Android Debug APK` workflow নির্বাচন করে **Run workflow** চাপুন।
6. Build সফল হলে workflow run-এর নিচের **Artifacts** থেকে `board-video-class-debug-apk` ডাউনলোড করুন।
7. APK নিজের Android ফোনে ইনস্টল করে পরীক্ষা করুন। এটি পরীক্ষামূলক Debug APK, Play Store release নয়।

## গুরুত্বপূর্ণ সীমাবদ্ধতা ও পরের কাজ

- বর্তমান `script.js` এবং `admin.html`-এ Google Login-এর জন্য `signInWithPopup()` আছে। Android WebView-তে popup authentication নির্ভরযোগ্যভাবে কাজ নাও করতে পারে। Android অ্যাপে Google Login চালুর আগে native/redirect authentication সমাধান করে পরীক্ষা করতে হবে।
- Email/password login, YouTube playback, mail/WhatsApp links, Firebase access, Premium flows—সবকিছু বাস্তব ডিভাইসে পরীক্ষা করতে হবে।
- এই workflow কেবল Debug APK বানায়। Play Store-এর জন্য release signing key/keystore, নিরাপদ GitHub Secrets, signed AAB, policy forms, privacy policy এবং Play Console testing আলাদাভাবে করতে হবে।
- `admin.html` source `www/`-এ রাখা হয়েছে, তবে student home screen থেকে এর কোনো link যোগ করা হয়নি। Admin Panel-এর জন্য আলাদা hosted URL ও নিরাপদ authentication flow নির্ধারণ করে বাস্তবে পরীক্ষা করতে হবে।
- Firebase config ক্লায়েন্টে থাকা স্বাভাবিক; কিন্তু Firestore Rules এবং server-side authorization-ই নিরাপত্তার মূল। Rules-এ থাকা admin email ঠিক আছে কি না নিজে যাচাই করুন।
- কোনো Firebase project, YouTube content, account বা Play Console-এ এই প্যাকেজ কোনো পরিবর্তন করেনি।

## Project structure

- `www/index.html` — student web app
- `www/style.css` — styles
- `www/script.js` — app logic
- `www/data.json` — app data and Firebase client config
- `www/admin.html` — separate admin web panel source
- `www/firestore.rules` — Firestore security rules source
- `capacitor.config.json` — Android wrapper configuration
- `.github/workflows/android-debug.yml` — cloud debug APK build

## App ID

বর্তমানে `bd.boardvideoclass.app` placeholder app ID ব্যবহার করা হয়েছে। Play Store release-এর আগে স্থায়ী ও অনন্য application ID নিশ্চিত করতে হবে; প্রকাশের পর এটি পরিবর্তন করা যায় না।
