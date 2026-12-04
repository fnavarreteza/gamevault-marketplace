#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 3: Install Node Dependencies & Seed 6 Bilingual Sample Listings
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/config.env"
fi

cd "${ROOT_DIR}"

if [[ ! -f ".env.local" ]]; then
  echo "ERROR: .env.local not found. Run ./deploy/02-setup-firebase.sh first."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env.local
set +a

echo "==> [1/2] Installing dependencies..."
if [[ -f package-lock.json ]]; then
  npm ci
else
  npm install
fi

echo "==> [2/2] Seeding 6 bilingual listings (3 Direct Sales, 3 Live Auctions) into Firestore..."
# Pass a fresh gcloud OAuth token directly to avoid Cloud Shell GCE metadata ADC bugs
export GCLOUD_ACCESS_TOKEN="$(gcloud auth print-access-token)"
npm run seed

echo ""
echo "✅ Step 3 complete: Sample inventory seeded into Firestore."
