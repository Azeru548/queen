# Kingslay — Archive & Atelier

Static storefront for Kingslay, an archival designer-fashion archive. Listings live in Firebase Firestore, product images in Cloudinary, and buyer inquiries go to the WhatsApp concierge. There is no build step: pages load the Firebase SDK from the CDN and Tailwind from the Play CDN.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Landing page; shows the six most recent listings |
| `listing.html` | Live catalog with a black hero, designer filters, search, and sorting |
| `description.html?id=<listingId>` | Listing dossier (specs, condition, price, acquire link) |
| `admin.html` | Sign-in-gated dashboard to add, edit, and delete listings |
| `upload.html` | Redirect to `admin.html`, kept for old links |

## Runtime modules

- `firebase.js` — shared Firebase app/auth/Firestore setup, the live `watchProducts` listener, price formatting, and the WhatsApp link builder.
- `catalog-runtime.js` — renders the home grid and catalog, designer filters, search, sorting, counters, the footer year, and saved pieces.
- `product-detail-runtime.js` — renders a single listing from the `?id=` query parameter.
- `admin-runtime.js` — archivist sign-in, live listing manager, add/edit form, and Cloudinary upload.
- `cloudinary-config.js` — Cloudinary cloud name and unsigned upload preset.

## Run locally

Any static file server works, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Sign-in on `admin.html` requires the serving domain to be listed in Firebase Console → Authentication → Settings → Authorized domains (`localhost` is authorized by default).

## Publishing access (important)

`firestore.rules` allows public reads but restricts writes to admins. As committed, the admin list contains the placeholder `REPLACE_WITH_YOUR_ADMIN_UID`, so **every write is refused until you replace it**:

1. Create the archivist account in Firebase Console → Authentication → Users (email/password), then sign in on `admin.html`.
2. Copy the UID shown on the dashboard (also visible in the console).
3. Replace `REPLACE_WITH_YOUR_ADMIN_UID` in `firestore.rules` with that UID.
4. Deploy the rules with the Firebase CLI: `firebase deploy --only firestore:rules` (project: `openx-35ddc`).

Alternatively, grant the account an `admin: true` custom claim; the rules accept it without a UID list.

## Images

Uploads go to Cloudinary through the unsigned preset in `cloudinary-config.js`, into the `kingslay/products` folder. Two consequences:

- Anyone who knows the cloud name and preset can upload. Rotate the preset if it is abused.
- Deleting a listing does not delete its Cloudinary asset (unsigned presets cannot remove files). Clean up orphaned images in the Cloudinary media library periodically.

## Notes

- The Firebase config in `firebase.js` is public by design for web apps; access control lives in `firestore.rules`, which validates every write (field whitelist, types, price/currency checks, Cloudinary-only image URLs).
- The two hero images on `index.html` are hosted on `lh3.googleusercontent.com`. If those URLs ever stop resolving, replace them with self-hosted assets.
