# Amplify over Vercel

**Decision**: host on AWS Amplify (ap-south-1) at `app.skyparkcafe.in`, not Vercel / `dine.skyparkcafe.in` as the README says.
**Why** (inferred from history): AWS account, Route 53 and DynamoDB already in use; Mumbai region near guests and PetPooja.
**Consequences**: env vars must be whitelisted in `amplify.yml`; the server sees `localhost:3000` as its own URL, so public URLs come from `PUBLIC_BASE_URL`; filesystem is ephemeral → [[DynamoDB Document Store]].
