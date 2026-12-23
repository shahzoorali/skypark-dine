# Social Profiles Are Pasted, Not Connected

**Date:** 2026-12-23

**Decision:** On the card back, guests type or paste their Instagram, X and LinkedIn profile. We do not offer "Connect Instagram / LinkedIn".

**Why:**
- A website can't see which apps or accounts are on a phone.
- Instagram's login API covers business and creator accounts only, not personal ones (Meta docs, checked 23 Dec 2026).
- LinkedIn's profile name (`vanityName`) needs the `r_basicprofile` permission, which has to be requested. Not confirmed whether the standard sign-in returns it.

**Instead:** Open, Paste and "Check it's you" on each field. See [[Loyalty Card]].
