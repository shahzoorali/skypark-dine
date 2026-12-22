# AWS Resources

Everything this app uses on AWS. The account also holds other projects. Tag new resources of this app `project` = `skypark` (added to the ones below 2026-12-23).

## Tagged
| Service | Resource | For | Est. USD a month |
|---|---|---|---|
| Amplify | app `skypark-dine` (`dwzhgpn5a6cs0`), branch `main` | hosting and builds | 2.94 |
| Route 53 | zone `skyparkcafe.in` | DNS (`app`, `wa`, mail; also one certificate record for `ops`) | 0.51 |
| DynamoDB | table `skypark-dine-docs` | all data ([[DynamoDB Document Store]]) | 0.04 |
| AppSync Events | API `skypark-dine-live`, namespace `tables` | [[Live Table Sync over AppSync Events]] | under 0.01 |
| CloudWatch Logs | `/aws/amplify/dwzhgpn5a6cs0` | [[Server Logs]] | under 0.01 |
| Bedrock | 13 application inference profiles named `skypark-<model>` (e.g. `skypark-kimi-k3`), one per model in `lib/aiSettings.ts` | [[AI Waiter]], guest memory, health checks | see Bedrock below |
| IAM | role `skypark-dine-compute`; `AmplifySSRLoggingRole-93d0aea3…` and its policy | app permissions, log writing | free |
| **Total** | | | **about 3.50** |

**How the costs were worked out (2026-12-23):** real usage 23 Nov to 23 Dec × AWS Mumbai prices, before tax.
- Amplify: 76 builds, 227 min × $0.01 = $2.27; page serving about $0.65 (this app's share, by requests, of the account's compute charge, so an estimate); 0.12 GB sent out, $0.02.
- DynamoDB: 15 days of use (the table is that old), doubled to a month.
- Traffic was light. Ten times the traffic with the same builds would be about $10. Each push to `main` costs about 3 cents.

All in ap-south-1, except IAM and Route 53 (global).

## Seeing the bill by tag
- Bedrock is billed under the tag only when the app calls the profiles: `billedModel()` in `lib/bedrock.ts` swaps the model id for the profile ARN. A new model needs its own tagged profile, a line there, and both its ARN and the underlying `foundation-model` ARNs (ap-south-1, plus ap-south-2 for `in.` models) in the `bedrock-kimi` policy on `skypark-dine-compute`.
- `project` must be activated under Billing → Cost allocation tags from the organization's payer account (this account can't). Tags take up to a day to be listed and another to show. Don't count on past costs being split.
- Usage per profile: CloudWatch `AWS/Bedrock`, `ModelId` = the profile id.

## Used, not tagged
- **EC2** `i-019d062dc832dc83d` (65.0.48.45): shared with other sites, runs the [[WhatsApp Check Service]].
- **SNS** SMS (us-east-1): account-wide, no resource to tag. Its delivery-log role `sns-sms-delivery-logs` is account-wide too. [[SMS and DLT]]
- **Bedrock before the profiles** (calls straight to the Kimi models can't be tagged). **About $2.30** so far (all 19–22 Dec 2026), on top of the total above: roughly $1.20 live app, $1.10 tests from the dev computer (split by number of calls).
  - Method: Cost Explorer lines `APS3-…` standard tier (India-only rate) for those days; CloudTrail shows only `skypark-dine-compute` and the local `cursor-admin` user calling at that rate then. Streaming calls carry no token counts in CloudTrail, so per-caller cost can't be exact.
  - About 3–4 cents a question at light use, mostly the ~12.5k-token menu being cached afresh (~5 cents; the cache lasts 30 min). Estimated about 1 cent when questions come close together.
- Amplify's custom domain link and the inline policies on `skypark-dine-compute` can't be tagged.

The separate "skyparkops" app in the same account is not part of this project.
