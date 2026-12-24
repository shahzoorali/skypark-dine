# Profile Journey

Five steps at `/profile?next=/loyalty` (`components/ProfileJourney.tsx`, page `app/profile/page.tsx`, API `/api/profile`, logic `lib/profile.ts` + `lib/profileCore.ts`). Finishing steps 1–4 creates the [[Loyalty Card]].

1. **Name** — first/last prefilled from Google; each field must be tapped to confirm (pulses orange until then).
2. **Birthday** (day + month, no year) and **gender** (Male / Female only).
3. **Phone** — country picker with flag and dial code (India first, +91 default), number validated with `libphonenumber-js/max`. Then [[Phone Verification]].
4. **Follow** — opens @skyparkcafe on Instagram, then a tick ("I follow") and their Instagram name. See [[Loyalty Needs an Instagram Follow]].
5. **Extras (optional)** — offers consent (SMS/WhatsApp), diet, allergies, wedding anniversary, how they found us. "Skip for now".

## Rules
- Required = names + birthday + gender + verified phone + Instagram step (`isComplete` in `lib/profileCore.ts`).
- Server validates everything (`applyDetails`): names letters only ≤ 40, valid day/month, fixed option lists (`DIETS`, `ALLERGIES`, `FOUND_VIA`).
- The journey resumes at the first unfinished step.
- Stored as `profile.details`; offers consent keeps a timestamp.
- Windows desktop browsers show "IN" instead of flag emoji; phones show flags.
