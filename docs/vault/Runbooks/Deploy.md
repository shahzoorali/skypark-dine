# Deploy

- Push to `main` → Amplify app `dwzhgpn5a6cs0` (ap-south-1) builds with `amplify.yml`: `npm ci`, write whitelisted env vars to `.env.production`, `npm run build`.
- Watch: `aws amplify list-jobs --app-id dwzhgpn5a6cs0 --branch-name main --region ap-south-1 --max-items 1`.
- Redeploy without a commit (e.g. after changing env vars): `aws amplify start-job --app-id dwzhgpn5a6cs0 --branch-name main --job-type RELEASE --region ap-south-1`.
- **Env changes need a redeploy** to reach the server, and a new variable must also be added to the `amplify.yml` grep whitelist ([[Secrets and Env]]).
- Always pass `--region ap-south-1` (Amplify, DynamoDB); SMS lives in `us-east-1`.
- Domain: `app.skyparkcafe.in` (custom domain, Route 53); `main.dwzhgpn5a6cs0.amplifyapp.com` also works.
- Smoke test: `/`, `/api/orders?table=1` (shows mode), `/privacy`, `/profile`, `/api/profile` → `{"signedIn":false}`.
- Data migrations that change storage shape: run before and after the deploy ([[Guest Storage Migration]]).
