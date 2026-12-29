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

## Before real users
- Supabase > Auth > URL Configuration: add your hosted URL and `saarthi://` as redirect URLs.
- Email confirmation is ON for email accounts.
- Phone accounts use a 4-digit PIN checked by the `phone-auth` Edge Function (deploy with `--no-verify-jwt`; tables in `0007_phone_pin.sql`).
  Five wrong PINs lock a number. It does not prove who owns the number, and there is no PIN reset: add SMS codes before a public launch.
- Make yourself admin (shows "Open admin" in Profile):
  `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'you@example.com');`
- Delete the test user saarthi.test.user@gmail.com.
- Set `ASTROLOGY_API_USER_ID` and `ASTROLOGY_API_KEY` secrets for kundli/panchang.
- Rotate any API key that was ever pasted in chat.
