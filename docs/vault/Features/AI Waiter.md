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
- After each reply, `after()` runs `learnFromChat`: Kimi K2.5 (`moonshotai.kimi-k2.5`, on-demand, Mumbai) reads the last 6 turns + saved facts and returns JSON add/confirm/forget. Max 3 new facts per chat, 40 kept, weak facts fade after ~6 months. It never saves allergies, diet, health, religion, money, or profile facts.
- Guests see, delete or switch it off at `/memory` (`components/MemoryPanel.tsx`, `app/api/memory/route.ts`). Switching off wipes the facts.

## Next levels (not built)
3 predict next order, 4 cart building / call staff tools, 5 learn from outcomes. See the brainstorm in session history.
