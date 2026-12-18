# Google Sign-in Without a Library

**Decision**: hand-written OAuth code flow (`lib/googleAuth.ts`) instead of NextAuth or similar, with only non-sensitive scopes.
**Why**: one provider, a few dozen lines, no extra dependency against a fast-moving Next.js 16; non-sensitive scopes avoid Google verification. Birthday/gender/phone scopes were rejected (sensitive, review needed, often empty) — the [[Profile Journey]] asks instead. See [[Google Sign-in]].
