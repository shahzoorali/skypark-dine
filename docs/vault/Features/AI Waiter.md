# AI Waiter

- **Code**: `app/api/waiter/route.ts`, `lib/waiter.ts`, UI `components/AiWaiter.tsx`.
- Calls the Anthropic API (model `claude-opus-5-5`) with the menu subset and a short taste summary ([[Taste and Recommendations]]) — never name, email or phone.
- Per-IP throttle per server instance.
- **Risk**: `ANTHROPIC_API_KEY` is **not set on Amplify and not in the `amplify.yml` whitelist** — the waiter cannot reach the model in production until both are added. (Unconfirmed how the UI degrades.)
