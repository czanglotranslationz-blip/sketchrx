# Firebase App Check setup (web + Android)

Complete this in the **Firebase Console** for your production project before setting `ENFORCE_APP_CHECK=true` on App Hosting.

## Web (Next.js)

1. **Firebase Console → App Check → Apps** → select your **Web** app.
2. Click **Register** → choose **reCAPTCHA v3**.
3. Copy the **site key** → set as `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` on the App Hosting backend (build-time).
4. Under **APIs**, enable **Enforcement** for **Cloud Firestore** and **Cloud Storage** if clients access them directly.

The web client initializes App Check in [`src/lib/firebase.ts`](../src/lib/firebase.ts) when the site key is present.

### Local development

1. In App Check → your web app → **Manage debug tokens**.
2. Run the app locally; the browser console prints a debug token (or set `NEXT_PUBLIC_APP_CHECK_DEBUG_TOKEN` in `.env.local`).
3. Register that token in the console.

## Android (SketchRx)

1. **App Check → Apps** → your **Android** app (`com.rehabsketch.app` or your package name).
2. Register **Play Integrity** (production).
3. Add your **release SHA-256** from Play Console or your release keystore:

   ```bash
   keytool -list -v -keystore your-release.keystore -alias your-alias
   ```

4. **Debug builds** use `DebugAppCheckProviderFactory` ([`SketchRxApplication.kt`](../SketchRx/app/src/main/java/com/rehabsketch/app/SketchRxApplication.kt)). Register debug tokens the same way as web.

5. Do **not** ship release builds with the debug provider.

## Staged enforcement (recommended)

1. Deploy with `APP_CHECK_MONITOR_ONLY=true`, `ENFORCE_APP_CHECK=false` (see [`apphosting.production.yaml`](../apphosting.production.yaml) monitor variant comments).
2. Watch App Hosting logs for `[app-check] missing token` or verify failures.
3. Redeploy with `ENFORCE_APP_CHECK=true`, `APP_CHECK_MONITOR_ONLY=false`.

## Verification

- Web: generate an exercise on `/create` — request should include `X-Firebase-AppCheck`.
- Android: release build → generate — Play Integrity token attached via [`AppCheckInterceptor.kt`](../SketchRx/app/src/main/java/com/rehabsketch/app/network/AppCheckInterceptor.kt).
- curl without token → `401` with `code: "app_check_required"` when enforcement is on.

See also [SECURITY_ABUSE_DEFERRAL.md](./SECURITY_ABUSE_DEFERRAL.md) for the full production checklist.
