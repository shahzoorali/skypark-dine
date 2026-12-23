# Google Sign-in

- **Code**: `lib/googleAuth.ts` (`authUrl`, `exchangeCode`, `publicOrigin`, `redirectUri`, `safeReturnTo`), routes `/api/auth/google` (start), `/api/auth/google/callback`, `/api/auth/logout`. Button: `GoogleButton` / `AccountBar` in `components/Guest.tsx`.
- Authorization-code flow, no library ([[Google Sign-in Without a Library]]). Scopes `openid email profile` only (non-sensitive). id_token checked for aud, iss, exp, `email_verified`. State cookie `sp_oauth` (10 min) holds state + `returnTo`.
- Callback sets `sp_guest` and `sp_consent=yes`, then redirects to `publicOrigin` + returnTo.
- **Gotcha**: on Amplify `request.url` is the internal `localhost:3000`; always build public URLs from `PUBLIC_BASE_URL` (`publicOrigin`).
- GCP project `skypark-cafe-518113`, web client "Skypark Dine-in web", redirect URIs for app.skyparkcafe.in and localhost:3000. Consent screen **In production**. Settings `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (app-level in Amplify). Not configured locally, so local sign-in returns 503.
- Only the name, email and photo come from Google; birthday, gender and phone would need sensitive scopes, so the [[Profile Journey]] asks for them.
- **Once signed in** the home page shows no Google box (`AccountBar` is for signed-out guests). `components/ProfileButton.tsx` in `MenuHeader` shows their picture at the top right (card photo, else Google photo, else first letter) and opens /loyalty. Sign out is only at the bottom of /loyalty (`SignedInAs`) and asks first, so nobody signs out by accident.
