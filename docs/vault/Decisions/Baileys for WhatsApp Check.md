# Baileys for WhatsApp Check

**Decision** (owner, Dec 2026): check whether a number is on WhatsApp with Baileys (unofficial WhatsApp Web client) on a spare number, sending no message; numbers on WhatsApp are accepted without a code; others get an SMS code.
**Alternatives rejected**: official WhatsApp Cloud API OTP (owner did not want any WhatsApp message sent); official contact-check API (removed by Meta); SMS for everyone; missed-call check.
**Accepted risks**: against WhatsApp's terms, the spare number can be banned (then everyone falls back to SMS); a WhatsApp number isn't proof of ownership; needs an always-on server. See [[WhatsApp Check Service]], [[Phone Verification]].
