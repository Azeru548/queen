# Kingslay — Clothing Store

Static shop site for Kingslay. Products live in Firebase Firestore, product photos in Cloudinary, and buyer orders go to WhatsApp. There is no build step: pages load the Firebase SDK from the CDN and Tailwind from the Play CDN.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Home page; shows the six newest products |
| `listing.html` | Shop page with brand filters, search, and sorting |
| `description.html?id=<productId>` | Product page (photos, details, condition, price, WhatsApp order button) |
| `admin.html` | Sign-in-gated dashboard to add, edit, and delete products |
| `upload.html` | Redirect to `admin.html`, kept for old links |

## Runtime modules

- `firebase.js` — shared Firebase app/auth/Firestore setup, the live `watchProducts` listener, price formatting, and the WhatsApp link builder.
- `catalog-runtime.js` — renders the home grid and shop page, brand filters, search, sorting, counters, the footer year, and saved items.
- `product-detail-runtime.js` — renders a single product from the `?id=` query parameter, including its photo gallery.
- `admin-runtime.js` — admin sign-in, live product manager, add/edit form, and Cloudinary upload (up to 3 photos per product).
- `cloudinary-config.js` — Cloudinary cloud name and unsigned upload preset.
- `upload-runtime.js` — old upload script, no longer loaded by any page.

## Run locally

Any static file server works, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Sign-in on `admin.html` needs the serving domain to be listed in Firebase Console → Authentication → Settings → Authorized domains (`localhost` is authorized by default).

## Publishing access (important)

`firestore.rules` allows public reads but restricts writes to admins. As committed, the admin list contains the placeholder `REPLACE_WITH_YOUR_ADMIN_UID`, so **every write is refused until you replace it**:

1. Create the admin account in Firebase Console → Authentication → Users (email/password), then sign in on `admin.html`.
2. Copy the UID shown on the dashboard (also visible in the console).
3. Replace `REPLACE_WITH_YOUR_ADMIN_UID` in `firestore.rules` with that UID.
4. Deploy the rules with the Firebase CLI: `firebase deploy --only firestore:rules` (project: `openx-35ddc`), or paste the rules in Firebase Console → Firestore Database → Rules and publish.

Alternatively, grant the account an `admin: true` custom claim; the rules accept it without a UID list.

Each product can have 1 to 3 photos. They are saved as `imageUrls` and `imagePublicIds` (lists), and the first photo is also saved as `imageUrl` and `imagePublicId` so older pages keep working. The rules accept both.

## Images

Uploads go to Cloudinary through the unsigned preset in `cloudinary-config.js`, into the `kingslay/products` folder. Two consequences:

- Anyone who knows the cloud name and preset can upload. Rotate the preset if it is abused.
- Deleting a product does not delete its Cloudinary files (unsigned presets cannot remove files). Clean up unused images in the Cloudinary media library periodically.

## Notes

- The Firebase config in `firebase.js` is public by design for web apps; access control lives in `firestore.rules`, which validates every write (field whitelist, types, price/currency checks, Cloudinary-only image URLs).
