# BOSAL Store & Restaurant — independent application

Built by MABRIG Technologies. Ported from [APPTEST commit 6c4246e06cc0e2a917b0b6909b4c709e0fdb88cc](https://github.com/mabrig1/APPTEST/commit/6c4246e06cc0e2a917b0b6909b4c709e0fdb88cc). This repository is independent; the APPTEST repository and its existing deployment are unchanged.

## Features
- 211 original sample offerings: 176 supermarket goods and 35 restaurant meals/drinks.
- Department/category filters, search, price sorting, pagination, quantity controls, mixed basket, copyable demo enquiry.
- PhotoSwipe 5.4.4 (MIT), reference photo source links and image fallback notices.
- Dedicated delivery control centre with basket transfer, simulated dispatch stages, live camera, JPEG compression, retake, local photo proof, SHA-256, demo six-digit code and optional consent-based GPS, receipt downloads.
- No login, no real payment, no real order collection; private test evidence stays in the browser unless the user downloads it.

## Routes
- `/` — BOSAL storefront
- `/delivery/` — delivery control centre
- `/bosal/` and `/bosal/delivery/` — compatibility routes
- `/api/status` — demo status

## Run and deploy
```sh
npm run check
npm run dev
npx wrangler deploy --dry-run
npx wrangler deploy
````
Cloudflare Worker target is **bosalstore**, not apptest. Connect this repository to a new Worker with deploy command `npx wrangler deploy`. A custom hostname is not assigned by this commit; configure one separately when approved. Camera and optional GPS need HTTPS or localhost and device permission. Images are reference examples inherited from APPTEST, not confirmed merchant photos; not every listing has one, and remote image availability/attribution requires validation. All prices and delivery fees are illustrative. Production needs owner-approved stock, private authenticated rider/merchant tools, server-side verification, retention policy, and payment integration.

PhotoSwipe licence: `public/vendor/photoswipe/LICENSE`.
