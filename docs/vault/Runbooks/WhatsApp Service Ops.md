# WhatsApp Service Ops

SSH: `ssh -i <pem> ubuntu@65.0.48.45` (host alias `aws-shahruq-mumbai` on the owner's PC). Folder `/home/ubuntu/shahzoor/wa.skyparkcafe.in/`. See [[WhatsApp Check Service]].

- **Health**: `curl https://wa.skyparkcafe.in/health` → `{"connected":true}`.
- **Logs / status**: `pm2 logs wa-skyparkcafe --lines 50 --nostream`, `pm2 describe wa-skyparkcafe`. "unexpected error in 'init queries'" timeouts at startup are harmless.
- **Restart**: `pm2 restart wa-skyparkcafe`.
- **Relink** (logged out or banned): `pm2 stop wa-skyparkcafe`, move `auth/` aside, `pm2 start wa-skyparkcafe`, then open the link page. Print the link without pasting the token anywhere:
  `ssh … "grep -o 'WA_CHECK_TOKEN=.*' /home/ubuntu/shahzoor/wa.skyparkcafe.in/.env | sed 's|WA_CHECK_TOKEN=|https://wa.skyparkcafe.in/link?token=|'"`
  Scan from the spare phone: WhatsApp → Settings → Linked devices → Link a device.
- **Rotate token**: change it in `.env`, `pm2 restart`, update `WA_CHECK_TOKEN` in Amplify, redeploy.
- **Test a lookup** (on the server): POST `/check` with `authorization: Bearer $TOKEN`.
- nginx: config test `sudo nginx -t` before `sudo systemctl reload nginx` — the box serves other sites. Cert renews via certbot's timer.
- Box has ~1.8 GB RAM shared with other sites; the service is capped at 250 MB.
