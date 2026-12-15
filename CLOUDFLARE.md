# Cloudflare R2 image storage

Pathway stores uploaded images in R2 or in the existing Turso/libSQL database. The default **Automatic** mode uses R2 when credentials are available and falls back to the database otherwise. No schema reset or seed run is needed; the media table is created additively when first used.

## Configure from the deployed admin (preferred)

1. Sign in and open **Admin → Settings → Image storage**.
2. In Cloudflare, open **R2 Object Storage**, create a bucket, and copy its account ID.
3. Create an R2 API token with **Object Read & Write**, scoped to that bucket. Use its access key ID and secret access key.
4. Enable public access for the bucket with an `r2.dev` URL or attach a custom media domain. Enter that public HTTPS URL without a trailing slash.
5. Enter a project-specific prefix such as `pathway-bike-shop`.
6. Choose **Save & test**. The app lists one object using the candidate credentials before saving. A failed test leaves any working credentials unchanged.
7. Keep **Automatic** to use the database if R2 is unavailable, choose **R2 only** to fail uploads when R2 is unavailable, or choose **Database only** to avoid R2.
8. Upload an image from **Admin → Media** or an image field. The library tags each item as R2 or DB. Open the image URL and confirm it returns `200`.
9. Delete a test image from the library and confirm it disappears from the selected storage. An already-absent R2 object counts as deleted.

The admin credential row is `store_r2`, separate from public store settings. The browser receives only the source, bucket, public domain, prefix and masked “configured” flags; it never receives access-key or secret-key values. Blank key fields keep the stored credentials. **Remove admin credentials** deletes that row and falls back to environment credentials, if set.

## Configure from the environment (fallback)

Set these variables in the deployment environment or the project's uncommitted `.env`, then restart/redeploy:

```env
R2_ACCOUNT_ID=
R2_BUCKET_NAME=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_PUBLIC_DOMAIN=https://media.example.com
R2_PREFIX=pathway-bike-shop
```

Only `.env.example` ships in source packages. Do not commit `.env` or paste secret keys into documentation. Use a unique prefix for each store even when stores share a bucket.

## Hosting notes

- **Cloudflare Workers:** this repository configures Nitro with its `cloudflare-module` preset. Build with `bun run build`, then deploy the generated `.output/server/index.mjs` with the generated `.output/server/wrangler.json` (for example, `bunx nitro deploy --prebuilt`). Configure Turso in Worker secrets/variables. R2 can use the admin credential path or the same `R2_*` fallback variables.
- **Cloudflare Pages:** a Pages adapter is not configured in this repository. Do not treat the Worker output as a static Pages upload. A Pages Functions conversion must be separately configured and verified before deployment; the app-level Admin-managed R2 flow works once the application server is running there.
- Public image URLs require a public bucket URL or custom domain. Keep the public domain on HTTPS, and do not include a trailing slash.

## Troubleshooting

- **Save & test fails:** verify the account ID, bucket name, token scope, access key pair, public URL and project prefix. The previous working configuration remains in place.
- **Upload falls back to DB:** check the R2 status at **Admin → Settings → Image storage** and the selected storage mode. Automatic mode preserves upload availability by falling back to Turso.
- **R2 images return 403/404:** check bucket public access/custom-domain routing and that the configured public domain points to the bucket.
- **Delete fails:** restore the correct admin or environment credentials and prefix, then retry. R2 deletion is signed server-side; a `404` is treated as already deleted.
- **Large libraries:** the admin library lists at most 200 R2 objects per project prefix. Paginate before a store grows beyond that limit.
