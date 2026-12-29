# BOSAL commerce architecture and launch checklist (v19)

## Access boundaries
- Public storefront: anonymous browsing and demo basket, no writes to product inventory.
- Owner: protected /owner/ account; full catalogue control; exclusive /team/ staff account creation, role changes, password resets and revocation.
- Store manager: catalogue read/write/delete and bulk price/stock/visibility.
- Product editor: catalogue read/write and bulk price/stock/visibility; no permanent deletion.
- Inventory clerk: read catalogue; bulk stock update only.
- Customer: /account/ verified-email account; no staff or owner API access. Registration feature-flagged until verified sender and privacy notice are ready.
- Rider, cashier, accountant: proposed later permissions scoped to assigned orders, payment reconciliation and reporting; NOT enabled yet.

## Data
Keep existing SQLite-backed CATALOG namespace and original owner identity object. Separate account directory object stores account records, hashed invitation/verification codes, salted PBKDF2 password hashes, expiring hashed sessions and team directory. Existing product data and photos remain in catalogue object. Role changes, password resets and deactivation all invalidate existing sessions. One staff session per account. The owner creates each staff account outright with a temporary password and hands it over privately; the account is flagged mustChange and is refused every staff API action until the employee sets a password of their own, after which the temporary one stops working. Staff never self-register and no invitation codes exist. Customer email verification uses Resend only when configured and enabled. Customer registration does not accept staff roles. Product history includes actor email for staff edits.

## Before product onboarding
Set one Worker secret, OWNER_SETUP_CODE (24+ random chars), and share it with the owner privately. Optionally also set OWNER_EMAIL to pin the administrator account to a single address; left unset, the holder of the code chooses the address when registering. There is no expiry on the setup window — it stays open until the account is claimed, then closes permanently. Owner chooses his own password at /owner/. Confirm the owner can upload a photo, set price and stock, and create a staff account. Do not request the owner's email password, bank PIN or OTP. The owner creates and manages all staff accounts himself at /team/.

## Before customer registration
Owner-approved privacy notice, support contact, data retention and deletion policy; verified sender domain (e.g. accounts@bosalstore.online); configure RESEND_API_KEY, ACCOUNT_FROM_EMAIL, CUSTOMER_SIGNUP_ENABLED=true only after approval and live mail verification. Verification codes expire after 30 minutes, per-IP rate limits and 50 outbound verification emails/day; review mail abuse and pending record cleanup before launch. Staff password recovery is owner-driven (Reset password at /team/). Customer password recovery, MFA, security review and production device tests remain launch gates.

## Pricing and delivery controls
Prices and stock are editable three ways, all guarded by the same optimistic-concurrency check (`expectedUpdatedAt`): inline on each dashboard row, in bulk across a selection (same value, or a percentage rise/fall with rounding to the nearest naira, 10, 50 or 100), and by spreadsheet. The spreadsheet round trip is Download product list to CSV, edit in Excel, Upload price list; `/api/owner/import` applies price, stock and visibility for up to 1000 products in one atomic transaction and refuses the whole file if any row is stale or malformed. `/api/owner/bulk` accepts either one value for every item or a value per item.
Delivery areas and fees live in the catalogue object under `delivery` and are set by the owner (or a store manager) at /owner/: up to 12 named areas each with a fee or "on enquiry", an optional smallest delivery order, an optional free-delivery threshold, and two notes. They are returned by the public `/api/catalog`, listed on the storefront, used by the basket to quote a fee and an estimated total, and used by the rider demo instead of a hardcoded figure. Switching delivery off makes the storefront show pickup only.

## Before commerce
Owner supplies store address, opening hours, logo, customer support number, stock/prices/product photos, pickup and delivery zones/fees, refund/cancellation rules, preferred payment methods and settlement account ownership via payment provider onboarding. Implement server-priced orders, stock reservation and idempotency, scoped order permissions, rider dispatch, signed payment webhooks, refunds, audit trail, backup/restore and monitoring. No payment card data stored. Existing delivery remains simulation. Do not collect real shipping addresses or payments until order workflows and privacy safeguards are approved.
