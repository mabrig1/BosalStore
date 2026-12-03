# BOSAL Store & Restaurant

Independent password-free business demonstration by MABRIG Technologies, copied from APPTEST commit 6c4246e06cc0e2a917b0b6909b4c709e0fdb88cc.

Includes the complete Bosal V7 catalogue (176 supermarket items and 35 meals), PhotoSwipe with MIT license, search, filters, sample basket, rider dispatch, camera proof, image hash, local timestamps, customer demo code, optional GPS and downloadable evidence. Prices and stock are illustrative. Reference images are not verified merchant packshots; some are missing or may fail remotely. No real orders, payments, photo uploads or server-verified delivery records.

## Routes
- `/` and `/bosal/`: storefront
- `/delivery/` and `/bosal/delivery/`: delivery control centre
- `/api/status`: service status

## Deployment
Connect this repository to a new Cloudflare Worker named `bosalstore` (not `apptest`). Deploy command: `npx wrangler deploy`. No database or secrets needed for the demo. Assign a custom domain separately. Run `npm run check` and `npm run deploy:check` first. Camera and geolocation require HTTPS or localhost and permission.

Source APPTEST remains unchanged. Production use requires secure rider/owner accounts, verified inventory and private order/evidence storage.

## Public launch status
A visible Under Construction notice appears on the storefront and delivery demo. The existing preview remains accessible without login; no live orders or payments are accepted.

## Owner dashboard (v10)
Deploy with Wrangler (SQLite Durable Object migration creates persistent catalogue storage). Before initial registration, configure OWNER_EMAIL with the actual business owner's email and OWNER_SETUP_CODE as a secret with at least 24 random characters (generate securely, e.g. openssl rand -hex 24). Share the setup code privately with the verified owner; no public registration, email delivery or email OTP is provided. At https://www.bosalstore.online/owner/ the owner selects Create owner account, enters the authorized email and setup code and chooses a password (12–128 characters). The server stores a salted PBKDF2-SHA256 password hash, never the plaintext. The invitation cannot be reused once an account exists. Remove OWNER_SETUP_CODE and OWNER_EMAIL from Cloudflare after setup; sign-in continues with the registered email and password. Sessions expire in eight hours; a new login replaces the previous session; logout revokes it. The old OWNER_PASSWORD secret is no longer used and can be removed. No automatic email reset yet; do not clear the auth storage without a verified recovery plan. Do not share the owner password or ask for it. Customer browsing requires no login. The initial 211 items seed once, edits persist, and real orders/payments remain disabled. CSV exports metadata, not images. Keep production secrets out of preview deployments.

## Owner productivity (v11)
Dashboard includes category and availability filters, sort, pagination, low-stock and missing-photo counts, per-product quick price/stock editing, one-click hide/show, and atomic bulk updates (up to 100 items with confirmation and conflict checks). Owner can change password using the current password; existing session is invalidated. Hidden product images are available only via authenticated owner API. Email delivery/recovery is not yet enabled. No production order or payment processing.

## Retail identity (v12)
Bespoke warm-paper and burgundy visual identity, original vector shopping illustration (not a photograph), compact department navigation, responsive catalogue filters and product grid, quantity-aware basket and estimated subtotal, same-session cart persistence, merchant photo enlargement and matched owner/delivery styling. The underlying catalogue, authorization and simulated delivery routes remain unchanged. Reference photography remains credited; actual product photos require owner uploads. No real checkout or orders.

## Multi-account architecture (v13)
See [commerce architecture and owner handover checklist](docs/commerce-architecture.md). Owner can invite staff at /team/; employees accept invitations at /account/. Customer signup remains disabled until verified email delivery and privacy approval. No live orders or payments.

## Owner handover (v14)
A simple owner landing page prioritizes adding products, editing the catalogue and staff management. Advanced options are collapsed. Business hours, location, phone numbers and planned payment methods are displayed. Nationwide delivery is an enquiry scope, not a guaranteed service. Private owner email and setup code must be configured only through Cloudflare secrets; settlement account information is not public. No real payments or orders.

## One-time owner handover (v15)
A time-limited SHA-256 commitment to the approved email and cryptographically random invitation code permits initial owner setup even without a Cloudflare secret-management connection. Only the commitment and expiry are committed. Send the code privately; never publish or commit the code or the owner's email. Expires 2026-12-09 13:16 UTC. Existing owner account still prevents a second registration. Explicit OWNER_EMAIL/OWNER_SETUP_CODE configuration takes precedence, and partial configuration fails closed. Remove the commitment after successful handover. Do not share the owner's chosen password.

## Merchant logo (v16)
The supplied BOSAL Stores & Restaurant flyer logo is cropped and optimized as a locally hosted WebP, used on all store, account, owner, staff and delivery headers. The original flyer phone numbers and promotional imagery are not included in the logo crop.

## Prominent merchant branding (v17)
The actual supplied logo replaces the generic grocery illustration in the homepage hero, remains visible in the static loading state, and is enlarged in the header. The slogan is taken from the merchant flyer. Mobile layouts prioritize the logo. Original artwork is preserved; the full promotional flyer is not embedded. No commerce or authentication changes.

## Modern storefront (v18)
Homepage redesign: sticky translucent header with basket count, open-now status, large editorial hero with food photography and the merchant logo card, service highlights, colour-coded department tiles with item counts, restaurant and pantry promo panels, refreshed catalogue (sticky category sidebar, pill search/sort, 4:3 product cards with add-to-basket state), delivery steps band, visit-the-store section and a dark footer. Phones get a floating basket button and horizontally scrolling category chips. Typography is Fraunces and Plus Jakarta Sans, self-hosted in `/fonts` under the SIL Open Font License (no third-party font requests, CSP unchanged). Hero and promo photos (`hero-meals.webp`, `grocery-basket.webp`) are AI-generated illustrative images and are labelled as such; they are not merchant photographs. All catalogue, basket, delivery-demo and owner logic is unchanged. Styles live in `public/store-v8.css`; `market-v7.css` remains for reference only.
