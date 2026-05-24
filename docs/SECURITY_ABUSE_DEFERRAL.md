# Security: production checklist and deferred controls (P4)

P1–P3 cover **operator tooling**, **App Check**, **IP rate limits**, and **email verification + signup throttling**.

## Production checklist (Firebase App Hosting)

Complete [FIREBASE_APP_CHECK_SETUP.md](./FIREBASE_APP_CHECK_SETUP.md) in the Firebase Console first, then deploy with [`apphosting.production.yaml`](../apphosting.production.yaml) (backend **Environment name** = `production`).

### Staged App Check rollout

1. **Monitor (24–48h):** `APP_CHECK_MONITOR_ONLY=true`, `ENFORCE_APP_CHECK=false` — watch logs for missing/invalid tokens.
2. **Enforce:** `ENFORCE_APP_CHECK=true`, `APP_CHECK_MONITOR_ONLY=false` (values in `apphosting.production.yaml`).

### Environment variables (production)

| Variable | Value | Notes |
|----------|-------|--------|
| `ENFORCE_APP_CHECK` | `true` | After monitor phase |
| `APP_CHECK_MONITOR_ONLY` | `false` | |
| `REQUIRE_EMAIL_VERIFIED` | `true` | Email/password users; OAuth usually verified |
| `GENERATE_IP_RATE_LIMIT_ENABLED` | `true` | |
| `GENERATE_IP_MAX_PER_HOUR` | `15` | Per IP per UTC hour |
| `SIGNUP_MAX_PER_IP_PER_DAY` | `3` | Email + new OAuth signups |
| `RATE_LIMIT_SALT` | Random 32+ chars | Secret Manager / Console — not in git |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | reCAPTCHA v3 site key | **BUILD** + runtime |
| `OPENAI_IMAGE_GENERATION_ENABLED` | `true` | When live generation is intended |

Local / emulator: permissive defaults in [`apphosting.yaml`](../apphosting.yaml) and [`apphosting.emulator.yaml`](../apphosting.emulator.yaml).

### Free tier generation cap

- Code default: **3** generations/month ([`src/lib/tiers.ts`](../src/lib/tiers.ts)).
- Confirm **Admin → Tiers → Free** is ≤ 3; Firestore `/config/tiers` overrides the default.

### Verification matrix

| Check | Expected |
|-------|----------|
| curl POST `/api/generate-exercise` (no App Check) | `401` `app_check_required` when enforced |
| Unverified email/password user | `403` `email_not_verified` |
| Same IP, >15 gens in one UTC hour | `429` `ip_rate_limit_exceeded` |
| 4th email signup same IP same day | `429` at `can-signup` |
| 4th gen same uid same month (free) | `429` `rate_limit_exceeded` |
| Returning OAuth sign-in | Signup IP counter **not** incremented |

Use **Admin → User support** for `generationAttempts` and shared `ipHash`.

---

## Deferred abuse controls (P4): device and geo

This section explains what was intentionally **not** built and when to reconsider.

## Device fingerprinting / one account per device

**Not implemented.** Linking Firebase accounts to hardware IDs or install fingerprints.

**Why deferred**

- Shared clinic tablets and front-desk PCs create false positives.
- Health-adjacent apps face higher scrutiny on persistent device tracking.
- P2 (App Check + IP limits) addresses scripted abuse without binding identity to hardware.

**When to add**

- Metrics show many free-tier accounts from one IP **after** App Check is enforced.
- Consider a **server-written install UUID** (generated on first launch, stored in app-private storage) recorded once at signup via Admin SDK — not Android ID / IMEI.

## Geo blocking / impossible travel / single session

**Not implemented.** No IP geolocation rules, concurrent-session revocation, or “two countries at once” detection.

**Why deferred**

- Clinicians routinely use phone + desktop and work from clinic + home.
- Firebase Auth allows multiple valid sessions by design; forcing single-session harms legitimate use.
- False lockouts are costly for a B2B clinical workflow tool.

**When to add**

- Licensing by country or regulatory region (contractual, not fraud).
- Investigate specific accounts using P1 **User support** (generation attempts with `ipHash`, usage spikes) before automating blocks.

## Metrics to watch (before P4)

| Signal | Where |
|--------|--------|
| High monthly generations per uid | Admin → User support |
| Many blocked moderation attempts | `blockedToday` on user lookup |
| Same `ipHash` across many uids | `generationAttempts` table (admin lookup) |
| Signup spikes per IP | Firestore `rateLimits/signups/*` (Admin SDK only) |

## Recommended order if P4 is needed

1. Enforce `ENFORCE_APP_CHECK=true` in production.
2. Tune `GENERATE_IP_MAX_PER_HOUR` and `SIGNUP_MAX_PER_IP_PER_DAY`.
3. Enable `REQUIRE_EMAIL_VERIFIED=true` for email/password users.
4. Only then evaluate install-id linking or geo rules for specific abuse patterns.
