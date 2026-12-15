# Pathway store handoff

## Image storage setup

1. Sign in to the store admin, then open **Admin ? Settings ? Image storage**.
2. Add the buyer's Cloudflare R2 account, bucket, API-token credentials, public domain and a unique project prefix.
3. Press **Save & test**. The app verifies access before replacing stored credentials. Secret values are never sent back to the browser.
4. Leave storage on **Automatic** unless R2-only or database-only behavior is specifically required.
5. Upload and check an image in **Admin ? Media**. Verify the public URL, storage badge and delete action.

See `CLOUDFLARE.md` for the Cloudflare dashboard steps, environment fallback and troubleshooting. Environment credentials are optional; admin-managed credentials do not require source access.

## Environment fallback

For operators who manage the source/deployment, `.env.example` lists the optional R2 fallback variables. Keep actual credentials in the uncommitted `.env` or hosting secret store, never in source control or this document.

## Deploy to Vercel (drag & drop)

1. Create a free database at <https://turso.tech> and copy its `libsql://` URL and auth token.
2. Put them in `.env` as `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`
   (copy `.env.example` to `.env` first).
3. Go to <https://vercel.com/drop> and drag in **the extracted folder** - the one that
   contains `package.json`. Do not upload the zip itself.
4. Vercel installs dependencies, builds and publishes the site. The build targets Vercel
   automatically; no extra build flags are needed.
5. In Vercel: Project -> Settings -> Environment Variables -> add the same two Turso
   variables for Production, then Redeploy. Tables and sample data are created on the
   first request, so no SQL needs to be run by hand.

### Before going live

- Sign in at `/admin/login` and change the seeded admin password
  (default `admin@email.com` / `123456789`) under **Setup**.
- Replace the sample photography in `public/` with real product images.
- Fill in the brand, contact and shipping details under **Settings**.