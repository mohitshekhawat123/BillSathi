# BillSaathi mock bill lookup

The Android app runs offline by default. A configured development build adds optional enrollment and single-bill linking. Use synthetic data only. No payment routes, provider credentials or live BBPS requests exist here.

## Local setup

Use Node 22.13+ in the 22.x series, npm and Docker Desktop with Linux containers. From the repository root in PowerShell, create an ignored local environment file once. Keep it with the database. Losing the encryption key makes linked numbers unreadable.

```powershell
Set-Location backend
npm ci
if (Test-Path .env) { throw 'Keep the existing .env and skip key generation' }
node -e "const fs=require('node:fs'), hex=()=>require('node:crypto').randomBytes(32).toString('hex'), pw=hex();fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD='+pw).replace('REPLACE_PASSWORD',pw).replace('JWT_SECRET=', 'JWT_SECRET='+hex()).replace('CONSUMER_NUMBER_ENCRYPTION_KEY=', 'CONSUMER_NUMBER_ENCRYPTION_KEY='+hex()),{flag:'wx'})"
```

Start the local service from `backend`. PostgreSQL binds only to loopback port 55432. Reuse the same Compose project and password when restarting.

```powershell
docker compose up -d --wait
npm run generate
npm run migrate
npm test
npm run typecheck
npm run build
npm run dev
```

Tests start an ephemeral HTTP listener and add synthetic households to the configured local database. They refuse remote hosts. No tables are reset. Use a dedicated development database. Stop the watcher with Ctrl+C and use `docker compose stop` to keep the volume.

## Android development

From another PowerShell terminal at the repository root, start an Android emulator and run the following. Rebuild the native app for the reminder changes.

```powershell
$env:EXPO_PUBLIC_API_BASE_URL='http://10.0.2.2:3000'
npm run android
```

Set only the origin here. The client adds /v1. For USB debugging, run `adb reverse tcp:3000 tcp:3000` and use `http://127.0.0.1:3000`. HTTP is limited to local development addresses in debug builds. Use HTTPS elsewhere. Restart Metro after changing the URL. Leave it unset to hide lookup controls.

1. Open Settings and enroll with test household and owner names. The device secret, ID and rotating refresh token live together in SecureStore. The access token stays in memory. Enrollment creates a separate household per installation. Device transfer and account recovery are future work.
2. Add a Linked or Prepaid bill and choose **Save and link bill**, or open an unpaid bill and choose **Link bill**. The older local provider/account fields are still included in local backups. Leave these fields empty for mock lookup.
3. Pick a category, find and select a provider, enter a synthetic number such as 1234567890 and confirm consent. The app sends only the opaque local bill ID, type, category, selected provider, entered number and optional prepaid expiry. Notes, attachments, PIN, payment history and backup files stay outside the API.
4. Fetch a postpaid quote. Review the amount and date before choosing **Update this cycle** and confirming. The cycle keeps its original ID and recurrence. Prepaid displays the entered expiry and a read-only plan list. Unlink stops lookups while keeping history. Unlink before changing a local bill to Manual. Manual bills have no lookup controls.
5. Stop the backend and reopen a bill. Confirm that local editing, reminders and notes remain usable. Restart and retry. No background sync runs.

## Exercise the API

In a private Bash shell with curl and jq, use disposable test data. Avoid logging the enrollment response. The example keeps credentials in shell variables.

```bash
host=http://127.0.0.1:3000
curl -fsS "$host/health"
curl -fsS "$host/ready"
session=$(curl -fsS "$host/v1/households/enroll" -H 'Content-Type: application/json' \
  -d '{"householdName":"Demo","ownerDisplayName":"Tester","deviceName":"Emulator","platform":"android"}')
token=$(jq -r .accessToken <<<"$session")
api() { curl -fsS -H "Authorization: Bearer $token" -H 'Content-Type: application/json' "$@"; }
api "$host/v1/me"
api "$host/v1/billers?category=ELECTRICITY"
link=$(api "$host/v1/bills/link" -H 'Idempotency-Key: demo-power-1' \
  -d '{"localBillId":"demo-power","kind":"POSTPAID","category":"ELECTRICITY","providerName":"Mock Power","billerId":"mock-electricity","consumerNumber":"1234567890"}')
echo "$link"
id=$(jq -r .linkId <<<"$link")
api -X POST "$host/v1/bills/links/$id/fetch"
api -X DELETE "$host/v1/bills/links/$id"
unset token session
```

## HTTP contract

All routes below use /v1 except GET /health (process) and GET /ready (database). Authenticated routes use Bearer access tokens. Errors have `{error:{code,requestId}}` and a matching X-Request-Id header.

| Method and path | Purpose |
| --- | --- |
| POST /households/enroll | Create household, owner membership and device. Returns the device secret once and a token pair. |
| POST /auth/device-token | Exchange deviceId and deviceSecret for a fresh family. |
| POST /auth/refresh | Submit refreshToken and atomically replace it. Reuse revokes descendants. |
| POST /auth/logout | Revoke the submitted refreshToken. |
| GET /me | Read current household, role, user and safe device summary. |
| DELETE /devices/:deviceId | Owner revokes a household device and its refresh tokens. |
| GET /billers?category=BROADBAND | Directory with supported kinds and required fields. |
| POST /bills/link | Validate and create a link. Optional Idempotency-Key is scoped to device and household. Replays return the same link with its current status. Different input returns 409. |
| GET /bills/links | List active masked links. |
| GET /bills/links/:linkId | Read masked detail, including unlinked history. |
| POST /bills/links/:linkId/fetch | Store a fresh postpaid quote valid for 15 minutes. |
| GET /bills/links/:linkId/plans | Store a prepaid catalog valid for one hour. |
| DELETE /bills/links/:linkId | Mark unlinked and free the active local ID. |

Mock Power is postpaid. Mock Wi-Fi and Mock Mobile support both kinds. Mock DTH is prepaid. Mock Water reports MANUAL_ONLY. Unknown providers and manual bills stay local. Use 6–16 digits excluding all zeros. Invalid numbers return INVALID_CONSUMER. Quotes equal 42,000 paise plus 100 times the last two digits, due seven UTC calendar days later. Plans cost ₹299 for 28 days and ₹799 for 84 days. All payment capabilities are false.

## Data and security

- Household and User join through HouseholdMember with OWNER, MEMBER or VIEWER. Device belongs to a household and optionally a user. RefreshToken chains belong to a device. AuditLog records actions and opaque IDs only.
- BillLink references its household and creating device. PostgreSQL enforces one active household/local ID pair through a partial unique index in the migration. Keep that index when generating later migrations. BillQuote and RechargePlan belong to a link. PaymentOrder reserves household-scoped idempotency and optional quote/plan references without an API.
- Random 256-bit device and refresh credentials are SHA-256 hashed. JWTs use HS256 with a separate JWT_SECRET, issuer, audience and a 15-minute lifetime. Refresh tokens expire after 30 days. Each authenticated request checks device revocation and current membership. Logout leaves issued access tokens valid until expiry. Revoking the device blocks both.
- AES-256-GCM uses a 64-hex-character key, a random nonce and household/link IDs as authenticated data. Requests use strict Zod schemas, a 12 KB JSON limit, Helmet, IP/device limits and a comma-separated CORS_ORIGINS allowlist. Logs include method, server-generated request ID and status only. Never enable request body, SQL parameter or authorization header logging.
- Keep the mock service private. Before hosting, review TLS, trusted proxy handling, rate limits across instances, retention, key rotation, enrollment abuse controls, database backups and access recovery. Replace the local test-only provider transactions with bounded external calls and recheck active link ownership on persistence.

## Render preparation and provider onboarding

The root render.yaml describes a Docker service, internal PostgreSQL connection, pre-deploy migrations, generated JWT secret, manual encryption key and /health. Set CORS_ORIGINS to trusted browser origins only. Verify plan support for pre-deploy commands, private networking, proxy IP handling and /ready before any rollout. No deployment is included.

1. For Setu, contact onboarding@setu.co for BillPay agent registration, business/KYC checklist, partner ID, sandbox client ID and secret, agent IDs, approved categories and test cases. Agree on the HTTPS callback base and authentication. Follow the [Setu quickstart](https://docs.setu.co/payments/billpay/api-integration/quickstart) for screen submission and certification.
2. For Razorpay, contact the [Razorpay](https://razorpay.com/) sales or partnerships team requesting a customer-side Bharat Connect agent integration for an Android household app. Confirm eligibility, KYC, product access, contract, sandbox host, credentials, biller directory, plan coverage, webhook verification and certification cases in writing. Do not assume a checkout account grants BBPS API access.
3. Pick one approved sandbox. Add its adapter under src/providers/bbps, with server-only credentials and separate sandbox configuration. Map required fields, validation, quote expiry, INR paise, prepaid plans and safe errors. Implement authenticated, deduplicated callbacks and pending-result polling where required. Both real provider names currently fail startup with “not configured”.
4. Run adapter contract and isolation tests with approved fixtures for invalid numbers, no bill, unsupported plans, timeouts, delayed or duplicate results, expiry and unlink during lookup. Submit test evidence and screens for partner approval. Keep payment creation disabled pending a separate review of collection, fees, settlement, disputes, reconciliation, refunds and support.
