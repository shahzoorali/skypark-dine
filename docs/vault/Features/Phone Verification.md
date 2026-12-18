# Phone Verification

`POST /api/profile` actions `phone-start {country, number}` and `phone-verify {code}`.

1. Parse and validate the number for the chosen country.
2. Already verified with the same number → done.
3. Per-guest cap: **5 WhatsApp lookups per hour** (`takeLookup`, `profile.waLookups`). Over the cap → skip to SMS.
4. Ask the [[WhatsApp Check Service]]. On WhatsApp → accepted (`verifiedVia: 'whatsapp'`), **no code, no message**.
5. Otherwise (not on WhatsApp, service down, or cap hit) → 6-digit SMS code: hashed with the guest id, 10 min expiry, 5 tries, resend after 30 s, max 3 codes/hour.
6. `SMS_MODE=aws` sends through AWS SNS ([[SMS and DLT]]); any other value is **test mode — the code is returned to the screen**. Production is in test mode until DLT is done.

## Known risks (accepted for now)
- A WhatsApp number is accepted without proving the guest owns it.
- The same number can be used on several Google accounts (no uniqueness check yet).
- Settings: `WA_CHECK_URL`, `WA_CHECK_TOKEN`, `SMS_MODE`, `SMS_REGION`, `SMS_SENDER_ID`, `SMS_DLT_ENTITY_ID`, `SMS_DLT_TEMPLATE_ID`.
