# Khelotsav

The event runs as a separate Cloudflare Worker at `khelotsav.sanskarschools.com`
in the school's existing Cloudflare account and GitHub repository. It does not
embed or forward to Google Apps Script.

Registrations are stored in `sanskar-school-db.khelotsav_registrations`; photos
are private objects under `khelotsav/` in `sanskar-school-media`. Staff use the
existing school admin login and the **Khelotsav** tab to search, view photos,
update status, and download a real Excel `.xlsx` workbook. Excel exports may also
be imported into Google Sheets; there is no automatic Google Sheets sync.
Existing Google form records are not imported or modified.

The public page uses one continuous registration form. Students capture their
school ID. Guardians and other visitors can capture a Voter ID, another
government-issued photo ID, or a Masked Aadhaar card with the QR code covered.
Every category also takes a live selfie and consents before submission.
The responsive sports poster becomes a compact event banner on phones.

## Development and deployment

From the repository root:

```sh
npm ci
npm run typecheck
npm run build
npm test
npx wrangler deploy --config khelotsav/wrangler.jsonc --dry-run
```

Apply additive D1 migrations before deploying code that uses new tables. Preserve
the main Worker's bindings and secrets. The event Worker needs the same DB/FILES
resources and its own rate limiter; it needs no Google credentials or new secret.

```sh
npm run db:migrate:remote
npm run deploy
npm run deploy:khelotsav
```

Cloudflare Workers Builds settings for the event:

- Repository: `UdayySoni/sanskar_schools`, branch `main`, repository root `/`.
- Worker: `sanskar-khelotsav`.
- Build command: `npm run test:khelotsav`.
- Deploy command: `npm run deploy:khelotsav`.

The school Worker retains `npm run build` and `npm run deploy`. GitHub Actions
also checks both applications. Do not assume a Git push deployed successfully:
verify the Cloudflare build and the live domain.

## Live operation

The initial release was published on 9 December 2026. The old Google redirect
has been disabled. HTTPS now serves this page directly at the event subdomain.
Cloudflare's GitHub build connection was configured for `sanskar-khelotsav`.

Open `https://sanskarschools.com/admin`, sign in with the existing school account,
and choose **Khelotsav**. Search and pagination cover all registrations; the
Excel download includes all records, not only the current page. Photos are
available only through authenticated admin links.

Validation: 31 automated tests passed. Signed-out live desktop/mobile checks
verified the domain, photo, conditional ID fields and readiness. Simulated camera
capture passed with the production security policy. Real persistence and Excel
tests used isolated local storage. No test visitor was submitted to production.

Disable only the former Khelotsav Redirect Rule after the event custom domain is
active. No changes to apex/www DNS, email, or nameservers are required.

## Storage and access

Only authenticated active school admins can retrieve photos or export records.
Photo responses use `no-store`, and there is no public photo-serving endpoint.
Requests have bounded bodies, required consent, photo checks and per-IP rate
limiting. Retry references are unique database keys; identical retries return
the same receipt, while changed payloads cannot overwrite an existing record.
Photos are written before the database row; a failed write can leave a private
orphan object for later cleanup, never a successful receipt without a saved row.

Do not submit test visitors to production without explicit authorization.
The automated tests use isolated local D1/R2 and simulated camera input.

## Photo credit

`public/khali.webp`: Vaikoovery, *Great Khali.jpg*, Wikimedia Commons,
https://commons.wikimedia.org/wiki/File:Great_Khali.jpg, CC BY 3.0
(https://creativecommons.org/licenses/by/3.0/). Resized and WebP-converted;
cropped for display. The footer includes the attribution.
