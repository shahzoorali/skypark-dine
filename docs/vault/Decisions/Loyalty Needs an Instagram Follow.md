# Loyalty Needs an Instagram Follow

**Decision** (owner, 25 Dec 2026): new loyalty members must follow @skyparkcafe. Without an Instagram account they can't join. Switch: `followRequired` in `config/loyalty.ts` (false = the step can be skipped).

- **Not verified.** Instagram gives websites no direct follower check. The guest ticks "I follow" and gives their Instagram name (`details.instagram`), shown on their admin guest page so staff can look.
- Meta's messaging API can tell whether someone follows, but only after that person messages the Skypark account. Not built.
- Members with a finished profile from before (`completedAt`) are not asked and keep their card.
- **Risk**: Meta's [spam policy](https://transparency.meta.com/policies/community-standards/spam/) bans offering anything of monetary value for engagement, including follows. The card gives a ₹1,000 gift, so requiring a follow could put the Instagram account at risk.

See [[Profile Journey]], [[Loyalty Needs Sign-in and Profile]].
