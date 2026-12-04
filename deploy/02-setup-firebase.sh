#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 2: Bind Firebase to GCP Project, Register Web App, Generate .env.local,
#         and Deploy Firestore Rules, Composite Indexes & Storage Rules
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/config.env"
fi

PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}"
if [[ -z "${PROJECT_ID}" ]]; then
  echo "ERROR: PROJECT_ID is not set."
  exit 1
fi

FIREBASE_CMD="npx --yes firebase-tools"
if command -v firebase >/dev/null 2>&1; then
  FIREBASE_CMD="firebase"
fi

echo "==> [1/5] Checking Firebase CLI authentication..."
if ! ${FIREBASE_CMD} projects:list >/dev/null 2>&1; then
  echo "    Firebase CLI is not logged in. Starting Cloud Shell login..."
  ${FIREBASE_CMD} login --no-localhost
fi

echo "==> [2/5] Binding Firebase to Google Cloud project '${PROJECT_ID}'..."
if ${FIREBASE_CMD} projects:list --json | jq -e --arg pid "${PROJECT_ID}" '.result[] | select(.projectId == $pid)' >/dev/null 2>&1; then
  echo "    Firebase is already enabled on '${PROJECT_ID}'."
else
  echo "    Adding Firebase to '${PROJECT_ID}'..."
  ${FIREBASE_CMD} projects:addfirebase "${PROJECT_ID}"
fi

echo "==> [3/5] Ensuring Firebase Web App exists..."
APP_ID="$(${FIREBASE_CMD} apps:list WEB --project "${PROJECT_ID}" --json | jq -r '.result[0].appId // empty')"
if [[ -z "${APP_ID}" ]]; then
  echo "    Creating Firebase Web App 'maso-games-web'..."
  ${FIREBASE_CMD} apps:create WEB "maso-games-web" --project "${PROJECT_ID}"
  APP_ID="$(${FIREBASE_CMD} apps:list WEB --project "${PROJECT_ID}" --json | jq -r '.result[0].appId // empty')"
fi
echo "    Using Web App ID: ${APP_ID}"

echo "==> [4/5] Generating .env.local from Firebase Web SDK config..."
SDK_JSON="$(${FIREBASE_CMD} apps:sdkconfig WEB "${APP_ID}" --project "${PROJECT_ID}" --json)"

API_KEY="$(echo "${SDK_JSON}" | jq -r '.result.sdkConfig.apiKey')"
AUTH_DOMAIN="$(echo "${SDK_JSON}" | jq -r '.result.sdkConfig.authDomain')"
STORAGE_BUCKET="$(echo "${SDK_JSON}" | jq -r '.result.sdkConfig.storageBucket')"
MESSAGING_SENDER_ID="$(echo "${SDK_JSON}" | jq -r '.result.sdkConfig.messagingSenderId')"
APP_ID_CFG="$(echo "${SDK_JSON}" | jq -r '.result.sdkConfig.appId')"

cat > "${ROOT_DIR}/.env.local" <<EOF
NEXT_PUBLIC_FIREBASE_API_KEY=${API_KEY}
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=${AUTH_DOMAIN}
NEXT_PUBLIC_FIREBASE_PROJECT_ID=${PROJECT_ID}
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=${STORAGE_BUCKET}
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=${MESSAGING_SENDER_ID}
NEXT_PUBLIC_FIREBASE_APP_ID=${APP_ID_CFG}
EOF

echo "    Wrote ${ROOT_DIR}/.env.local"

echo "==> [5/5] Deploying Firestore security rules, composite indexes, and Storage rules..."
cd "${ROOT_DIR}"
${FIREBASE_CMD} deploy --only firestore:rules,firestore:indexes --project "${PROJECT_ID}"

echo "    Deploying Firebase Storage rules..."
if ! ${FIREBASE_CMD} deploy --only storage --project "${PROJECT_ID}"; then
  echo ""
  echo "⚠️  Storage rules skipped: initialize your default Storage bucket once in Firebase Console:"
  echo "    https://console.firebase.google.com/project/${PROJECT_ID}/storage"
  echo "    (All products -> Build -> Storage -> Get started), then re-run:"
  echo "    ${FIREBASE_CMD} deploy --only storage --project ${PROJECT_ID}"
fi

echo ""
echo "✅ Step 2 complete: Firebase bound, .env.local generated, and Firestore rules/indexes deployed."
echo "   Reminder: Enable Email/Password & Google Sign-In in Firebase Console:"
echo "   https://console.firebase.google.com/project/${PROJECT_ID}/authentication/providers"
