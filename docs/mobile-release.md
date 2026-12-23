# Mobile App & Store Release Guide

Hobby Tracker is wrapped with **Capacitor 8** so the same Vite web app builds for **Android** (`.aab`) and **iOS** (`.ipa`) without duplicating UI code.

## Local workflow

```bash
npm ci
npm run mobile:sync     # vite build + cap sync (copies dist/ into android/ & ios/)
npm run test:mobile     # checks invite/reset URLs, native manifests, and release config
npm run mobile:android  # opens android/ in Android Studio
npm run mobile:ios      # opens ios/ in Xcode (macOS only)
```

Create a local `.env` from `.env.example` if you want native invite and password-reset links to point to your public web URL during local testing:

```bash
VITE_PUBLIC_APP_URL=https://hobby-tracker-topaz.vercel.app
```

## CI & manual beta releases

- **`.github/workflows/ci.yml`**: runs web tests/build, Android debug build + lint, and unsigned iOS Simulator build (`macos-26-intel`) on every push/PR.
- **`.github/workflows/mobile-release.yml`**: **manual only** (`workflow_dispatch`, restricted to `main`). Uploads **draft/internal** builds to **Google Play Internal Testing** and **Apple TestFlight (internal only)** — never straight to public production.

### One-time store & GitHub setup

1. **Confirm the final App ID before the very first upload** (cannot be changed after creating the store records). Currently configured as `de.jankirschke.hobbytracker` in:
   - `capacitor.config.json` (`appId`)
   - `android/app/build.gradle` (`namespace`, `applicationId`)
   - `android/app/src/main/res/values/strings.xml` (`package_name`, `custom_url_scheme`)
   - `android/app/src/main/java/<appId>/MainActivity.java`
   - `ios/App/App.xcodeproj/project.pbxproj` (`PRODUCT_BUNDLE_IDENTIFIER`)
   `scripts/check-release.mjs` verifies that all five match.
2. **Apple Developer / TestFlight (can reuse existing account & distribution signing material)**:
   - Register the explicit App ID (`de.jankirschke.hobbytracker`), create the App Store Connect app record, and generate an App Store Distribution provisioning profile for it.
   - Existing Apple Distribution `.p12` certificate and App Store Connect Team API key (`.p8`, Key ID, Issuer ID) can be reused without creating new ones.
3. **Replace default Capacitor icons & splash screens** in `android/app/src/main/res/` and `ios/App/App/Assets.xcassets/`.
4. **GitHub Repository Variables** (`Settings → Secrets and variables → Actions → Variables`):
   - `MOBILE_RELEASE_ENABLED` = `true` (safety switch; leave unset until ready)
   - `VITE_PUBLIC_APP_URL` = live `https://` web URL (e.g. `https://hobby-tracker-topaz.vercel.app`)
   - `APPLE_TEAM_ID` = 10-character Apple Developer Team ID
5. **GitHub Environment `store-release`** (`Settings → Environments`, restrict to `main` and enable **Required reviewers**):
   - **iOS secrets** (aligned with the proven TestFlight workflow):
     - `APPLE_CERTIFICATE_P12_BASE64`, `APPLE_CERTIFICATE_PASSWORD`
     - `APPLE_PROVISIONING_PROFILE_BASE64` (App Store distribution profile matching `APPLE_TEAM_ID` + `appId`)
     - `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_PRIVATE_KEY_BASE64`
   - **Android secrets**:
     - `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
     - `GOOGLE_PLAY_JSON`
6. **First Android upload**: Google Play requires the very first `.aab` to be uploaded manually in Play Console to create the app entry; afterwards Fastlane uploads to the `internal` track automatically.
7. **Supabase Auth URLs & SMTP**:
   - Add your live HTTPS URL (e.g. `https://hobby-tracker-topaz.vercel.app/`) to **Supabase → Authentication → URL Configuration → Redirect URLs** so password reset links land back in the app.
   - Configure a custom SMTP provider (e.g. Brevo/Resend) before onboarding external users, since Supabase's default email only delivers to project team members.

### Running a beta release

1. Merge to `main` and wait for green CI.
2. Bump `"version"` in `package.json` when starting a new marketing version (e.g. `1.0.1`).
3. Go to **Actions → Mobile beta release → Run workflow** on `main`, pick `android`, `ios`, or `both`, and enter a `build_number` strictly higher than **every** previous upload (including retries).

---

## Checklist to align before beta & public store launch

### Before first beta upload (TestFlight / Play Internal)
- Confirm final **app name**, **public domain** (keep `hobby-tracker-topaz.vercel.app` or custom domain), and permanent **`appId`** (`de.jankirschke.hobbytracker` vs. another namespace).
- Confirm **store account ownership & cost split** (individual / EU DSA non-trader while the app is free; collaborator roles in App Store Connect & Play Console).
- Confirm **Supabase & Vercel access**, dev vs. prod separation, custom **SMTP** provider, and a monthly **cost cap** before scaling beyond the Free Tier.
- Replace the default Capacitor launcher icons and splash screens.

### Required before public App Store / Google Play submission
| Topic | Requirement | Status / Notes |
| --- | --- | --- |
| **Account deletion** | Apple Guideline 5.1.1(v) & Google Play Data Deletion policy require **in-app account deletion** plus a **public web deletion URL** that deletes user data + storage media. | **Not yet implemented.** Needs a Supabase Edge Function (deleting storage objects + `auth.users`) and UI in Profile. |
| **User-generated content (UGC)** | Apple Guideline 1.2 requires reporting offensive content, blocking abusive users, and reachable moderation contact info (applies to photos, voice notes, comments). | **Not yet implemented.** Required even for invite-only friend groups. |
| **Privacy policy & Support URL** | Public HTTPS pages linked in both store listings and inside the app, matching Apple Privacy Nutrition Labels & Google Play Data Safety answers. | **Not yet implemented.** Decide on shared support email & named data controller. |
| **Demo account for reviewers** | Both stores require a working login (with sample group/check-ins) in App Review Notes. | Prepare before submission. |
| **Google Play closed testing** | Personal Google Play accounts created after Nov 2023 must run a **14-day closed test with ≥ 12 opted-in testers** before production access unlocks. | Plan ~2 weeks ahead of public Android launch. |
| **Unfinished push UI** | Apple Guidelines 2.1/2.2 reject visible "coming soon" placeholders. | **Done for v1:** unfinished Notifications button is hidden from Profile until push delivery ships. |
| **Monetization / "Buy me a coffee"** | v1 ships **100% free with no in-app tip/donation link** (avoids Apple 3.1.1 IAP rejections and EU DSA trader obligations). | Revisit post-v1 if desired (web-only or native IAP). |
