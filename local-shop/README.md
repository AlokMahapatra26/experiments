# Local Shop

Zero-bloat, mobile-first e-commerce storefront and admin panel for local shops (sarees, earrings, headbands, etc.), built to run on Cloudflare's free tier.

## Stack
- **Runtime & Router:** Cloudflare Workers + Hono (`src/index.ts`)
- **Database:** Cloudflare D1 (SQLite) (`migrations/`)
- **Image Storage:** Cloudflare R2 (`IMAGES` binding) + Edge Cache API (`caches.default`)
- **Frontend:** Server-rendered HTML + HTMX + Raw CSS (`public/styles.css`) + Vanilla JS (`public/cart.js`, `public/admin-upload.js`)
- **Checkout:** Saves order to D1 (`orders` table) and redirects to WhatsApp with a pre-filled itemized message

## Local Development

```bash
cd local-shop
npm install
cp .dev.vars.example .dev.vars   # set ADMIN_PASSWORD & SESSION_SECRET
npm run db:migrate:local
npm run dev
```

- **Storefront:** `http://localhost:8787`
- **Admin Panel:** `http://localhost:8787/admin` (default `.dev.vars` password: `changeme123`)

## 1-Command Client Deployment (Any Cloudflare Account)

Use `scripts/setup.sh` to deploy a standalone store onto any client's Cloudflare account:

1. **Prerequisite:** Make sure **R2** is enabled once in the client's Cloudflare Dashboard (free 10 GB/month tier).
2. If you are logged into a different Cloudflare account in Wrangler, log out first:
   ```bash
   cd local-shop
   npx wrangler logout
   ```
3. Run the setup script:
   ```bash
   ./scripts/setup.sh
   ```
   It will:
   - Open browser login for the client's Cloudflare account
   - Prompt for `slug`, `Shop Name`, `Tagline`, `WhatsApp Number`, `UPI ID`, and `Admin Password`
   - Create `<slug>-db` (D1) and `<slug>-images` (R2)
   - Generate a gitignored `wrangler.<slug>.jsonc`
   - Apply all D1 migrations (`--remote`) and seed `shop_settings`
   - Set `ADMIN_PASSWORD` and auto-generated `SESSION_SECRET` via `wrangler secret put`
   - Deploy the live Worker

## Updating an Existing Client Later

```bash
cd local-shop
# Only if new migrations were added:
npx wrangler d1 migrations apply <slug>-db --remote -c wrangler.<slug>.jsonc

# Deploy latest code:
npx wrangler deploy -c wrangler.<slug>.jsonc
```

## Notes for AI Agents
- Never hand-write `interface Env`; run `npm run cf-typegen` (`wrangler types`) after editing `wrangler.jsonc`.
- Never commit `.dev.vars` or `wrangler.*.jsonc` (both are gitignored).
- Admin product uploads are compressed to WebP client-side in `public/admin-upload.js` before hitting `POST /admin/products`.

