# AI Waiter

- **Code**: `app/api/waiter/route.ts`, `lib/waiter.ts` (instructions + menu text), `lib/bedrock.ts`, `lib/memory.ts`, UI `components/AiWaiter.tsx`.
- **Model**: Kimi K3 on AWS Bedrock, Mumbai, via the India-only inference profile `in.moonshotai.kimi-k3` (on-demand model ID is rejected; needs a profile). `ConverseStream`, `reasoning_effort: low` (first word ~2.5 s instead of ~5 s). Kimi K3 **rejects `temperature`**.
- **Auth**: AWS credentials only (Amplify compute role `skypark-dine-compute`; locally your AWS profile). Needs `bedrock:InvokeModel*` on the Kimi models and the `in.` profile — see [[Secrets and Env]].
- Env (all optional): `BOT_MODEL`, `BOT_EFFORT`, `MEMORY_MODEL`, `BEDROCK_REGION`.
- Per-IP throttle per server instance.

## What it knows (level 1)
`knownGuest()` adds, for signed-in guests: first name, diet, allergies (from the [[Profile Journey]]), birthday/anniversary today or within 7 days (wished on the first turn only), loyalty progress, and remembered facts. Plus the old taste summary ([[Taste and Recommendations]]) when the personalisation cookie is yes. Never email or phone.

## What it remembers (level 2)
- Stored on the guest record as `memory: {consent, facts[], learnedAt}` ([[Guests and Storage]]); `memory` is UPDATE_ONLY so stale saves can't undo it.
- Learning only for signed-in guests who said yes. The chat shows "Remember what you like for next time?" when the response header `X-Memory: ask`.
- After each reply the chat UI calls `POST /api/memory {action: "learn", chatId}`, which runs `learnFromChat` on the saved chat (Amplify does **not** run `after()` work, so nothing may run after the response): Kimi K2.5 (`moonshotai.kimi-k2.5`, on-demand, Mumbai) reads the last 6 turns + saved facts and returns JSON add/confirm/forget. Max 3 new facts per chat, 40 kept, weak facts fade after ~6 months. It never saves allergies, diet, health, religion, money, or profile facts.
- Guests see, delete or switch it off at `/memory` (`components/MemoryPanel.tsx`, `app/api/memory/route.ts`). Switching off wipes the facts.

## Next levels (not built)
3 predict next order, 4 cart building / call staff tools, 5 learn from outcomes. See the brainstorm in session history.

## Chat review (owner)
- Every exchange is saved (before the reply stream closes) as `chat/<chatId>` (`lib/chats.ts`): the guest's message, the reply, time to first word, errors, guest 👍/👎 with a reason (Wrong dish, Not on the menu, Wrong info, Not helpful). First name only for signed-in guests; never email or phone. Chat id lives in the tab's sessionStorage; "New chat" starts a new one.
- Kept **90 days** (old chats are deleted when the owner opens the list); deleted with the guest on "forget me".
- `/owner/chats` (link on `/owner`): 7-day stats, filters (bad answers, errors, not reviewed), full conversations at `/owner/chats/<id>` with a review note.
- **Instructions for the waiter** (doc `waiter-notes`): the owner's standing notes, added to every chat from the next message. The main lever for fixing what the review turns up.
- APIs: `POST /api/waiter/feedback`, `POST /api/owner/chats` (owner only).
- **Conversation ID** (admin only): `chatCode(id)` → `C-XXXXXXXX` (first 8 hex of the chat's UUID). Shown in the chat list, chat page (with full id and a link to the guest), and the guest page. `/owner/chats?q=` finds a chat by ID (with or without `C-`, ≥4 characters) or by words in it. Guests never see it.
