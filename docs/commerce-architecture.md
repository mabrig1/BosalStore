# BOSAL commerce architecture and launch checklist (v13)

## Access boundaries
- Public storefront: anonymous browsing and demo basket, no writes to product inventory.
- Owner: original protected /owner/ account; full catalogue control; exclusive /team/ staff invitations, role changes, and revocation.
- Store manager: catalogue read/write/delete and bulk price/stock/visibility.
- Product editor: catalogue read/write and bulk price/stock/visibility; no permanent deletion.
- Inventory clerk: read catalogue; bulk stock update only.
- Customer: /account/ verified-email account; no staff or owner API access. Registration feature-flagged until verified sender and privacy notice are ready.
- Rider, cashier, accountant: proposed later permissions scoped to assigned orders, payment reconciliation and reporting; NOT enabled yet.

## Data
Keep existing SQLite-backed CATALOG namespace and original owner identity object. Separate account directory object stores account records, hashed invitation/verification codes, salted PBKDF2 password hashes, expiring hashed sessions and team directory. Existing product data and photos remain in catalogue object. Role changes invalidate existing sessions. One staff session per account. Owner must send generated invitation privately; no owner password requested. Customer email verification uses Resend only when configured and enabled. Customer registration does not accept staff roles. Product history includes actor email for staff edits.

## Before product onboarding
Obtain owner's full name and authorized email. Configure OWNER_EMAIL and secure OWNER_SETUP_CODE (24+ random chars), share invitation privately. Owner chooses password. Confirm owner can upload photo, price, stock and add staff. Do not request owner email password, bank PIN or OTP. Owner can invite other staff himself.

## Before customer registration
Owner-approved privacy notice, support contact, data retention and deletion policy; verified sender domain (e.g. accounts@bosalstore.online); configure RESEND_API_KEY, ACCOUNT_FROM_EMAIL, CUSTOMER_SIGNUP_ENABLED=true only after approval and live mail verification. Verification codes expire after 30 minutes, per-IP rate limits and 50 outbound verification emails/day; review mail abuse and pending record cleanup before launch. Staff invitation codes expire in seven days. Staff/customer password recovery, MFA, security review and production device tests remain launch gates.

## Before commerce
Owner supplies store address, opening hours, logo, customer support number, stock/prices/product photos, pickup and delivery zones/fees, refund/cancellation rules, preferred payment methods and settlement account ownership via payment provider onboarding. Implement server-priced orders, stock reservation and idempotency, scoped order permissions, rider dispatch, signed payment webhooks, refunds, audit trail, backup/restore and monitoring. No payment card data stored. Existing delivery remains simulation. Do not collect real shipping addresses or payments until order workflows and privacy safeguards are approved.
