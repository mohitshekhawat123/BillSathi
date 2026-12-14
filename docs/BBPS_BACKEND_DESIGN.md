# BillSaathi Bharat Connect backend proposal

## Scope

A separate, opt-in service would add bill lookup and payments to the existing Android app. The current app remains the source of truth for manual bills, notes, offline reminders, and locally recorded payments. Users can keep the app fully offline. Linking a bill sends only the details needed for that bill after the user agrees. Notes and local backups stay on the phone.

| Bill kind | What the service would do | Examples |
| --- | --- | --- |
| Linked postpaid | Validate biller fields, fetch the amount due and due date, and pay a fresh bill quote. | Electricity, postpaid mobile, broadband |
| Prepaid recharge | Validate a subscriber, list live plans, submit a selected plan, and report the recharge result. | Prepaid Wi-Fi, mobile, DTH where the provider supports it |
| Manual | Reminders and user-confirmed payments stay on the device. | Rent, maid, or water where the biller is unavailable or the user prefers manual tracking |

## Provider and onboarding

- **Setu BillPay** documents an agent-institution integration, bill fetch and validation, bill payment, disputes, and asynchronous callbacks or status lookups. Setu, its bank partner, and BBPS must approve the agent and launch. Confirm category coverage, prepaid plan APIs, sandbox scenarios, and the approved collection model with Setu. [Setu overview](https://docs.setu.co/payments/billpay/overview) · [Agent quickstart](https://docs.setu.co/payments/billpay/api-integration/quickstart) · [API reference](https://docs.setu.co/payments/billpay/api-integration/apis)
- **Razorpay BBPS** describes customer-side Bharat Connect support as a Customer Operating Unit. Treat Razorpay as a candidate and request the partner contract, COU API reference and sandbox before choosing it for BBPS. Razorpay Payment Gateway can be considered separately for checkout, subject to the approved BBPS collection arrangement. A standard gateway account does not establish access to bill fetch, settlement or recharge. [Razorpay BBPS overview](https://razorpay.com/blog/bbps-payment-gateway-integration-for-government-bodies-utilities-in-india-a-complete-guide-2026/) · [Razorpay payment operations](https://razorpay.com/docs/payments/payments/dashboard/)
- Confirm business KYC and agent or merchant onboarding, approved biller categories, who holds and settles collections, access activation, production keys, fee and tax disclosures, reconciliation reports, and ownership and timelines for failed payments, refunds and complaints. Obtain partner sign-off before exposing pay buttons. Settlement and complaint procedures must match the current Bharat Connect rules and the partner agreement. [RBI BBPS directions](https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12616) · [Bharat Connect settlement guidance](https://www.bharat-connect.com/strapi/uploads/019_Guidelines_for_Settlement_of_Bill_Payment_Transactions_9aa7e5e10b.pdf#page=1)

## Service layout

- **Node.js, Express, TypeScript** expose a versioned JSON API and provider adapters. Separate interfaces cover bill lookup, recharge, bill payment, and gateway checkout.
- **PostgreSQL and Prisma** store devices, links, quotes, orders, and payment outcomes. Monetary amounts use integer paise and explicit currency. The database owns all state transitions.
- **Redis and BullMQ** handle quote polling, payment submission, reconciliation and push retries. A small deployment can use cron with PostgreSQL row leases and the same durable jobs in place of Redis.
- **FCM** can send a generic “Bill update” push containing an opaque event ID. The app fetches details when online, reconciles by BBPS reference, and retains local reminders when the service is unavailable. Push delivery does not drive payment state.

## App API

All app routes below are prefixed with `/v1`. Device-authenticated routes scope every lookup to the authenticated device. IDs are opaque and dates are ISO 8601. Verify the biller's required parameters from the provider directory before asking the user for them.

| Route | Request | Successful response |
| --- | --- | --- |
| `POST /devices` | Opt-in enrollment proof and optional FCM token | Device ID, short-lived access token and rotating refresh token |
| `POST /bills/link` | `localBillId`, `kind`, `billerId`, biller parameters, and optional current prepaid expiry | `linkId`, masked identifier, validation state and available capabilities |
| `POST /bills/:linkId/fetch` | No amount from the app. The server fetches the current postpaid bill. | A fresh quote with `quoteId`, `amountPaise`, `currency`, `dueDate`, `expiresAt` and masked references, or `202` with `requestId` |
| `GET /requests/:requestId` | Poll a pending lookup or validation | `PENDING`, `READY` with the result, or `FAILED` with an error code |
| `GET /bills/:linkId/plans` | Optional page cursor | Provider plan IDs, price, benefits, validity where supplied and expiry of the catalog response |
| `POST /payments/orders` | `linkId`, the user-reviewed `quoteId` or `planId`, and the matching shown total | Order ID, amount and fee breakdown, checkout options, currency and expiry. A change requires a fresh quote and approval. |
| `POST /payments/:orderId/confirm` | Checkout result IDs and signature when supplied by the gateway | Current payment state. The server independently verifies the result. |
| `GET /payments/:orderId` | Resume or poll an order | State, timestamps, refund information, and BBPS or recharge reference after provider confirmation |
| `POST /payments/:orderId/complaints` | Allowed complaint category and user description | Complaint ID and status, linked to the provider reference |
| `POST /webhooks/:provider` | Signed gateway or aggregator event | Acknowledgment after durable inbox storage |

Side-effecting app requests use an `Idempotency-Key` header. Store the key with the device, route, request hash and response or operation ID. Same key and input returns the same result. A different input for the same key returns `409`. An additional uniqueness guard prevents parallel active orders for the same bill cycle or recharge intent. Provider submissions use a stable attempt/reference ID and reconcile timeouts before repeating an external payment.

## Postpaid payment sequence

```text
App -> Service -> BBPS adapter       Re-fetch bill and return current quote
App -> Service                       Accept quote and create order
Service -> Checkout gateway          Create checkout for the exact approved total
App -> Hosted checkout               Pay by UPI intent, card, or net banking
Gateway -> Service                   Notify or verify capture independently
Service -> BBPS adapter              Submit the captured payment for biller settlement
BBPS adapter -> Service              Return pending, then confirm by signed event or poll
Service -> App                       Deliver final status and BBPS reference
App -> Local bill cycle              Mark paid once, using the verified amount and reference
```

Use the partner-approved settlement source and sequence. If the partner provides integrated checkout, that adapter owns collection and submission and the service still reconciles a verified outcome. A checkout success screen or gateway capture alone leaves the bill pending. Failed checkout leaves the bill unpaid. If captured funds cannot be settled, start an idempotent refund after a definitive provider failure and show `Refund pending` until confirmation. An ambiguous timeout goes to reconciliation with support visibility. Submitting again or refunding while settlement is uncertain can create a double charge or a paid bill with a refund. Use a hosted checkout for authentication or payment credentials. BillSaathi never collects a UPI PIN or generates a personal UPI QR.

## Prepaid recharge sequence

```text
App -> Service -> Provider           Link provider and subscriber number. Validate where supported.
App                                  Keep the user-entered expiry and set a local reminder
App -> Service -> Provider           Fetch the current plan catalog
App -> Service -> Hosted checkout    Choose a plan, approve price and pay
Service -> Provider                  Submit the selected plan after confirmed capture
Provider -> Service -> App           Confirm recharge and return reference and validity
App                                  Update expiry and reschedule the local reminder
```

A subscriber number alone generally cannot reveal the current plan, data balance or expiry. Use explicit provider capabilities. Ask the user for current expiry on initial link. After recharge succeeds, use the provider’s effective expiry when available. Otherwise use the successful payment date plus plan validity when the provider documents immediate activation. If the plan can queue or validity is unavailable, ask the user to confirm the new expiry. Keep the prior expiry until a successful, usable result arrives.

## Data and security

| Record | Key fields and invariants |
| --- | --- |
| Device | ID, token hashes, expiry, revocation, optional encrypted FCM token, consent version |
| Bill link | Device ID, local bill ID, provider and biller IDs, kind, encrypted subscriber parameters, masked display value, validation state |
| Quote or plan | Link and provider IDs, bill reference or plan ID, integer amount, fee, validity or due date, source revision, quote expiry |
| Payment order | Device and link, quote/plan, approved total, gateway order ID, capture state, provider attempt and references, BBPS state, refund state |
| Local payment update | Order ID and unique BBPS or recharge reference, verified payment amount/date and service status |
| Webhook inbox and jobs | Provider, event ID, signed payload hash and processing state. Unique provider-event ID and stable job keys |
| Reconciliation and complaint | Provider reference, recorded status, discrepancy, actions, timestamps and complaint ID |

- Keep API keys and signing secrets in a backend secret store, with separate sandbox and production permissions. Encrypt consumer numbers and sensitive provider fields at rest with managed keys and use TLS for transport. Store the device credential in SecureStore on the phone, support token rotation and revocation, and never ship a shared backend secret.
- Use rate limits by device, route and IP, especially enrollment, bill lookup and subscriber validation. Authenticate provider callbacks with their approved signature scheme over the raw body. Enforce replay controls and durable event deduplication, and reconcile callback data against the requested order, amount and provider reference. Charge and refund operations use unique persisted attempt IDs.
- Record redacted audit logs for enrollment, bill link consent, status changes, support access and refunds. Strip identifiers and checkout data from logs, reports and push payloads. Restrict staff access, define retention and deletion periods, and expose device revocation. Card details and UPI PINs stay with the regulated checkout provider.
- Webhook workers accept duplicates and out-of-order events. Apply allowed transitions in a database transaction, emit updates through an outbox, and periodically poll unresolved orders even if webhooks are enabled. Compare daily gateway reports with the aggregator settlement and refund reports.

## User-visible failure states

| State | App message or action |
| --- | --- |
| Invalid consumer or unsupported biller | “Check the number.” Offer a manual bill if the provider is unavailable. |
| No bill due, expired quote or changed amount | Show the latest amount and require approval before checkout. |
| Offline or provider unavailable | Keep local bills usable. Show when the amount was last fetched and disable checkout with an expired quote. |
| Checkout failed or cancelled | “Payment wasn’t completed.” Retry only after the original order’s status is known. |
| Captured, settlement pending | “Payment received. Waiting for the biller.” Show a reference and block duplicate payment. |
| Captured, settlement failed | “Refund started” once the refund is submitted. Show the refund status and reference. |
| Provider success | “Paid” or “Recharged” with a reference and applicable expiry. |
| Complaint open | Show complaint reference, status, and support channel. |

## Testing and rollout

1. Run contract tests with mock adapters first. Cover incorrect subscriber, partial outages, expired or changed quote, checkout cancel, duplicate order, tampered confirmation, wrong amount or ownership, delayed/duplicate/out-of-order callback, successful capture followed by BBPS failure, refund retry, unexpected settlement and chargeback.
2. Obtain sandbox credentials separately from each approved partner. Test bill lookup, validation, complaints, plan availability, refund and settlement scenarios with test keys. Use simulated cases where the partner sandbox cannot produce a needed outcome. Test reboot, offline app usage, auth revocation, and a missing push while the server reconciles correctly.
3. Release opt-in read-only bill lookup to a small allowlist after onboarding. Keep the current local payment action available. Add postpaid checkout behind a separate flag once reconciliation and support are ready. Add prepaid recharge separately for validated providers and plans. Provide a server kill switch for new orders and keep status/refund handling running for in-flight payments.
4. Review complaints, duplicate charge prevention, pending and refund age, reconciliation mismatches, and actual partner fees before expanding. This document authorizes design only. Production credentials and live payment activity require a separate decision.
