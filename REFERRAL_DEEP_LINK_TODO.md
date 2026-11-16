# Referral deep linking – TODO

Status: **not implemented**. Referral codes currently only work when typed in manually at signup.

## Current state (found in code)
- Invite link built in `app/(tabs)/home/inviteScreen.tsx`: `https://surrosantara.com/invite/<referralCode>`.
- `app.config.js`: custom scheme `surro`, iOS `associatedDomains: ['applinks:surro.app']`, **no Android `intentFilters`**.
- Domain mismatch: invite link uses `surrosantara.com`, associated domain is `surro.app`.
- No route exists for `/invite/[code]` in `app/`.
- Signup (`app/(auth)/signup.tsx`, `hooks/auth/useSignupForm.ts`) already sends `referralCode` for email registration.
- Server accepts `referralCode` on email register, Google (`POST /auth/google`) and Apple (`POST /auth/apple`).

## To do
1. **Pick one canonical domain** (`surrosantara.com` or `surro.app`) and use it in the invite link, `associatedDomains`, and Android intent filters.
2. **Host the link targets** on that domain:
   - `/.well-known/apple-app-site-association` (iOS) with the bundle id `com.surrosantara.mobile`.
   - `/.well-known/assetlinks.json` (Android) with the package and signing SHA-256.
   - A web landing page at `/invite/:code` that opens the app, else redirects to the App Store / Play Store.
3. **Android**: add `intentFilters` (autoVerify, `VIEW`, host + `pathPrefix: /invite`) in `app.config.js`.
4. **Expo Router**: add `app/invite/[code].tsx` that stores the code (e.g. in secure store / auth store) and redirects to signup.
5. **Prefill signup**: `useSignupForm` should read the stored code and fill the referral field.
6. **Deferred deep link** (app not installed when link is tapped): use the store-install referrer (Android Install Referrer) or a provider (Branch / AppsFlyer / Firebase Dynamic Links replacement) to carry the code through install.
7. **Google / Apple signup**: pass the stored code. Google is wired in `store/auth/actions.ts` (`googleAuth.referralCode`) but the callers do not set it yet; Apple's `appleLogin` takes only the identity token and needs a `referralCode` parameter added.
8. Clear the stored code after a successful signup.

## Server-side notes
- Reward amount defaults: `REFERRAL_REWARD_AMOUNT=1000`, `REFERRAL_REWARD_CURRENCY=NGN`. The mobile invite screen hard-codes 1000; consider returning the amount from the API.
