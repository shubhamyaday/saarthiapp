# Deploying Saarthi with Expo (EAS)

Backend is already live on Supabase (project `unvrhlbrjdhmugfkmvaj`). The app reads its URL and
publishable key from `.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY`). The publishable key is safe to ship.

```bash
npm install
npx eas-cli login
npx eas-cli init                      # links this folder to an Expo project

# 1. Web (EAS Hosting) - fastest way to get a live URL
npx expo export --platform web
npx eas-cli deploy --prod             # prints your https://....expo.app URL

# 2. Android test build (APK you can install)
npx eas-cli build --platform android --profile preview

# 3. Store builds
npx eas-cli build --platform all --profile production
npx eas-cli submit --platform all --profile production
```

For EAS builds, add the two EXPO_PUBLIC_ values as EAS environment variables (`npx eas-cli env:create`),
because `.env` is local.

## 41-day practice (Today tab)
- Run `supabase/migrations/0006_sankalps.sql` once. Until then the tab still works, but progress stays on the phone.
- `lib/practices.ts` holds every practice. It is starter content: have a pandit review it before launch.
- Reminders are local notifications, so they need a phone build (not web). Android may deliver them a few minutes late.

## Paid trial and monthly plan
Default: ₹9 for 7 days, then ₹299 a month. Everything is free until an admin switches payments on.
1. Make yourself admin (SQL below). Prices are in Profile > Open admin > Plan.
2. In Razorpay, turn on Subscriptions and create API keys. Start with test keys.
3. In Razorpay > Webhooks, add `https://unvrhlbrjdhmugfkmvaj.supabase.co/functions/v1/razorpay-webhook`, choose a secret, and tick every `subscription.*` event.
4. In Supabase > Edge Functions > Secrets, add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`.
5. Do one test payment and one cancel, then switch to live keys and turn on "Ask people to pay".

- New prices reach new subscribers only. An approved Autopay keeps its price.
- One trial per account. Cancelling stops all further charges and keeps the days already paid for.
- Server parts: `0008_subscriptions.sql`, functions `billing` and `razorpay-webhook` (deploy the webhook with `--no-verify-jwt`), and the plan check in `chat`. Keep the two copies of `razorpay.ts` identical.
- Google Play: a Play Store app that sells digital content must offer Google Play Billing. In India another payment system may be offered beside it, after enrolling, not in place of it. Razorpay alone is fine for the website and for an APK you share yourself, not for the Play Store build.

## Guides
- One lead guide per subject (`0009_lead_guides.sql`). Names, titles, bios, greetings and Hindi text are in the `guides` table; portraits are in `assets/guides`. Earlier guides stay in the table but are not shown.
- What each guide knows is in `supabase/functions/chat/knowledge.ts`. Have a practitioner of each subject review it before launch.
- Test server changes in the `chat-next` function first, then deploy the same files to `chat`.

## Design
- Look: old Indian matchbox labels. Tokens are in `lib/theme.ts`; colours come from Astryx's palette generator (MIT). Icons are Heroicons (MIT). Fonts are Anek and Mukta (OFL).
- Astryx's own React Native package is still a test release, so the app does not install it.

## Before real users
- Supabase > Auth > URL Configuration: add your hosted URL and `saarthi://` as redirect URLs.
- Email confirmation is ON for email accounts.
- Phone accounts use a 4-digit PIN checked by the `phone-auth` Edge Function (deploy with `--no-verify-jwt`; tables in `0007_phone_pin.sql`).
  Five wrong PINs lock a number. It does not prove who owns the number, and there is no PIN reset: add SMS codes before a public launch.
- Make yourself admin (shows "Open admin" in Profile):
  `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'you@example.com');`
- Delete the test user saarthi.test.user@gmail.com.
- Charts and panchang are worked out in `supabase/functions/chat/jyotish.ts`; no astrology API key is needed.
- Rotate any API key that was ever pasted in chat.
