#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "=== Local Shop: 1-Command Cloudflare Deploy ==="
echo ""

if ! npx wrangler whoami >/dev/null 2>&1; then
  echo "Not logged in to Cloudflare. Opening browser login..."
  npx wrangler login
fi

read -rp "Client slug (lowercase, e.g. radha-boutique): " SLUG
SLUG=$(echo "$SLUG" | tr '[:upper:]' '[:lower:]' | sed 's/[^a-z0-9-]/-/g' | sed 's/^-*//;s/-*$//')
if [ -z "$SLUG" ]; then
  echo "Error: slug cannot be empty."
  exit 1
fi

read -rp "Shop Name (e.g. Radha Boutique): " SHOP_NAME
read -rp "Tagline (e.g. Handpicked Sarees & Jewelry): " SHOP_TAGLINE
read -rp "WhatsApp Number with country code (e.g. 919876543210): " WHATSAPP_NUMBER
read -rp "UPI ID (optional, press Enter to skip): " UPI_ID
read -rsp "Admin Password: " ADMIN_PASSWORD
echo ""

if [ -z "$ADMIN_PASSWORD" ]; then
  echo "Error: Admin Password cannot be empty."
  exit 1
fi

DB_NAME="${SLUG}-db"
BUCKET_NAME="${SLUG}-images"
CONFIG_FILE="wrangler.${SLUG}.jsonc"
SESSION_SECRET=$(openssl rand -hex 32)
TODAY=$(date +%Y-%m-%d)

echo ""
echo "1/5 Creating D1 database: ${DB_NAME}..."
DB_OUTPUT=$(npx wrangler d1 create "$DB_NAME" 2>&1 || true)
DB_ID=$(echo "$DB_OUTPUT" | grep -oE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -n1 || true)

if [ -z "$DB_ID" ]; then
  echo "Could not auto-detect database_id. Trying d1 info..."
  DB_ID=$(npx wrangler d1 info "$DB_NAME" --json 2>/dev/null | grep -oE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -n1 || true)
fi

if [ -z "$DB_ID" ]; then
  echo "Failed to get D1 database_id. Output was:"
  echo "$DB_OUTPUT"
  exit 1
fi
echo "    D1 ID: $DB_ID"

echo "2/5 Creating R2 bucket: ${BUCKET_NAME}..."
npx wrangler r2 bucket create "$BUCKET_NAME" >/dev/null 2>&1 || true

echo "3/5 Writing ${CONFIG_FILE}..."
cat > "$CONFIG_FILE" <<EOF
{
  "\$schema": "node_modules/wrangler/config-schema.json",
  "name": "${SLUG}",
  "main": "src/index.ts",
  "compatibility_date": "${TODAY}",
  "compatibility_flags": ["nodejs_compat"],
  "assets": {
    "directory": "./public",
    "binding": "ASSETS"
  },
  "observability": {
    "enabled": true,
    "traces": {
      "enabled": true
    }
  },
  "vars": {
    "SHOP_NAME": "${SHOP_NAME}",
    "SHOP_TAGLINE": "${SHOP_TAGLINE}",
    "WHATSAPP_NUMBER": "${WHATSAPP_NUMBER}",
    "UPI_ID": "${UPI_ID}"
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "${DB_NAME}",
      "database_id": "${DB_ID}",
      "migrations_dir": "migrations"
    }
  ],
  "r2_buckets": [
    {
      "binding": "IMAGES",
      "bucket_name": "${BUCKET_NAME}"
    }
  ]
}
EOF

echo "4/5 Applying D1 migrations & shop settings..."
echo y | npx wrangler d1 migrations apply "$DB_NAME" --remote -c "$CONFIG_FILE"
npx wrangler d1 execute "$DB_NAME" --remote -c "$CONFIG_FILE" --command \
  "UPDATE shop_settings SET shop_name='${SHOP_NAME//\'/\'\'}', shop_tagline='${SHOP_TAGLINE//\'/\'\'}', whatsapp_number='${WHATSAPP_NUMBER//\'/\'\'}', upi_id='${UPI_ID//\'/\'\'}' WHERE id=1;"

echo "5/5 Setting secrets & deploying Worker..."
printf "%s" "$ADMIN_PASSWORD" | npx wrangler secret put ADMIN_PASSWORD -c "$CONFIG_FILE"
printf "%s" "$SESSION_SECRET" | npx wrangler secret put SESSION_SECRET -c "$CONFIG_FILE"
npx wrangler deploy -c "$CONFIG_FILE"

echo ""
echo "=== Done! ${SHOP_NAME} is live. ==="
echo "Admin panel: <your-workers-dev-url>/admin"
echo "Config saved at: local-shop/${CONFIG_FILE}"

