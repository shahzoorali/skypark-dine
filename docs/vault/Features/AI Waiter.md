# AI Waiter

- **Code**: `app/api/waiter/route.ts`, `lib/waiter.ts` (instructions + menu text), `lib/bedrock.ts`, `lib/memory.ts`, UI `components/AiWaiter.tsx`.
- **Model**: Kimi K3 on AWS Bedrock, Mumbai, via the India-only inference profile `in.moonshotai.kimi-k3` (on-demand model ID is rejected; needs a profile). `ConverseStream`, `reasoning_effort: low` (first word ~2.5 s instead of ~5 s). Kimi K3 **rejects `temperature`**.
- **Auth**: AWS credentials only (Amplify compute role `skypark-dine-compute`; locally your AWS profile). Needs `bedrock:InvokeModel*` on the Kimi models and the `in.` profile — see [[Secrets and Env]].
- Env (all optional): `BOT_MODEL`, `BOT_EFFORT`, `MEMORY_MODEL`, `BEDROCK_REGION`.
- Limits per server instance, per 10 minutes, set by owners on **/owner/ai** (doc `bot-settings`, logged): normally 20 questions per table (per IP address without a table), 200 per IP address (guests on the cafe Wi-Fi share one). Refused tries do not count (`lib/throttle.ts`, shared with `/api/orders`).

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
- `/owner/chats`: 7-day stats, filters (to review, bad answers, errors; they keep the search), full conversations at `/owner/chats/<id>` with a review note.
- **Instructions for the waiter** (doc `waiter-notes`, edited on `/owner/ai` by managers and owners): the owner's standing notes, added to every chat from the next message. The main lever for fixing what the review turns up.
- APIs: `POST /api/waiter/feedback`, `POST /api/owner/chats` (manager+).
- **Conversation ID** (admin only): `chatCode(id)` → `C-XXXXXXXX` (first 8 hex of the chat's UUID). Shown in the chat list, chat page (with full id and a link to the guest), and the guest page. `/owner/chats?q=` finds a chat by ID (with or without `C-`, ≥4 characters) or by words in it. Guests never see it.

## AI settings (`/owner/ai`, admin phase 4)
- `lib/aiSettings.ts`: doc `bot-settings` `{botModel, botEffort, memoryModel, waiterOff, updatedAt, updatedBy}`, cached 30 s per server; unset → `BOT_MODEL` / `BOT_EFFORT` / `MEMORY_MODEL`. Used by `/api/waiter`, `learnFromChat` and the health checks.
- Allow-list only: Kimi K3 (`in.moonshotai.kimi-k3`), K3.1 (`in.moonshotai.kimi-k3.1`), K2.5 (`moonshotai.kimi-k2.5`). K2 Thinking left out: 4–9 s and not covered by the IAM policy (`moonshot.*`, not `moonshotai.*`).
- **K3/K3.1 reject `temperature`** — `takesTemperature(id)` decides per model (memory pass).
- `POST /api/owner/ai`: `test` (manager+; real waiter prompt + menu + owner notes, not saved as a chat, 1 per 5 s per admin, 45 s timeout; returns first-word/total time and tokens incl. cached) and `save` (owner; logged as "changed AI settings" with old → new).
- **Switch the waiter off**: `waiterOff` → `/api/waiter` returns 503 "The AI waiter is resting right now. Please ask our staff…"; health shows a warning.
- Measured 19 Dec (cold coffee question, low): K3 first word 1.6 s, K3.1 1.7 s, K2.5 0.8 s. Bedrock caches the ~12.5k-token menu prompt.

## Cafe facts and history (2026-12-19)
- `config/cafeStory.ts` `CAFE_STORY` is appended to `WAITER_INSTRUCTIONS`. Two parts: **practical facts** (hours 12 noon–5 am, rooftop indoor/outdoor, ~200 seats, smoking area, parking, Wi-Fi via staff, outside cakes OK, electronic-music nights and events, Chicken 65 the signature dish, Ravist link, bookings by phone, no cover, no alcohol, lift + wheelchair access, covered area, cards/UPI/cash, @skyparkcafe; "It's a Skypark weather" for weather talk) used whenever relevant; **the story** (opened April 2012, Road No. 12 Banjara Hills; owners Shahzoor Ali and Mukarrum Sharif; name from the rooftop view, by their friend Shefali; 2012 BlackBerry NFC/PlayBook cafe, now past; 2013 BlackBerry Achievement Awards runner-up, Entrepreneur of the Year) only when asked.
- Owner's rules: name only the two owners (no other past team members); say "BlackBerry", not RIM; never discuss hookah (just "not available"), police, licences/permissions, late-night rules, fights.
- Sources: owner's answers, RIM/Edelman coverage report PDF (Oct 2012), bbin.in posts. Old press links in the PDF are dead; its text copy covers them.
- Delivery: waiter says "Zomato" / "Swiggy" / "@skyparkcafe"; `components/AiWaiter.tsx` `Linked` turns those words into fixed links from `config/business.ts` `outsideLinks` (the model never writes URLs).
