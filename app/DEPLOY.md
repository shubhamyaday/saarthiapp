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

## Before real users
- Supabase > Auth > URL Configuration: add your hosted URL and `saarthi://` as redirect URLs.
- Email confirmation is ON. For phone sign-up, enable an SMS provider (Twilio/MessageBird/Vonage) in Auth > Providers > Phone.
- Make yourself admin (shows "Open admin" in Profile):
  `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'you@example.com');`
- Delete the test user saarthi.test.user@gmail.com.
- Set `ASTROLOGY_API_USER_ID` and `ASTROLOGY_API_KEY` secrets for kundli/panchang.
- Rotate any API key that was ever pasted in chat.
