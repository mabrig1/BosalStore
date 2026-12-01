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
