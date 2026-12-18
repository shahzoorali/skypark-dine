# SMS and DLT

SMS codes go through **AWS SNS in us-east-1 (N. Virginia)** — `sendSms` in `lib/profile.ts`, Transactional type.

## Account state (Dec 2026)
- SNS: out of sandbox (production), monthly SMS spend limit $50, delivery logs on.
- End User Messaging protect configuration (account default): **India allowed** (with US); all other countries blocked.
- No Indian sender ID or DLT registration yet.

## To go live
1. Register on an Indian DLT portal (Jio, Vi, Airtel…): business entity, sender ID (e.g. `SKYPRK`), template `{#var#} is your Skypark Cafe verification code. It expires in 10 minutes.` → Entity ID + Template ID.
2. Register the sender ID in AWS End User Messaging SMS with those IDs.
3. Give the Amplify compute role permission `sns:Publish` (**unverified whether it already has it**).
4. Set `SMS_MODE=aws`, `SMS_SENDER_ID`, `SMS_DLT_ENTITY_ID`, `SMS_DLT_TEMPLATE_ID` (and `SMS_REGION` if not us-east-1) in Amplify; redeploy.
5. Test with a number not on WhatsApp.

Until then `SMS_MODE` is unset → codes show on screen ([[Phone Verification]]).
