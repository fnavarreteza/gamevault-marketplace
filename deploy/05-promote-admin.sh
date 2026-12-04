#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 5 (Helper): Promote a Registered User to Admin Role in Firestore
# Usage: ./deploy/05-promote-admin.sh user@example.com
# ==============================================================================

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <user-email-or-uid>"
  exit 1
fi

IDENTIFIER="$1"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/config.env"
fi

cd "${ROOT_DIR}"

if [[ -f ".env.local" ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env.local
  set +a
fi

PROJECT_ID="${PROJECT_ID:-${NEXT_PUBLIC_FIREBASE_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}}"
if [[ -z "${PROJECT_ID}" ]]; then
  echo "ERROR: PROJECT_ID could not be determined."
  exit 1
fi

echo "==> Promoting '${IDENTIFIER}' to admin in project '${PROJECT_ID}'..."
GCLOUD_ACCESS_TOKEN="$(gcloud auth print-access-token)"

GCLOUD_ACCESS_TOKEN="${GCLOUD_ACCESS_TOKEN}" PROJECT_ID="${PROJECT_ID}" IDENTIFIER="${IDENTIFIER}" npx --yes tsx -e '
import { initializeApp, applicationDefault, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

async function run() {
  const projectId = process.env.PROJECT_ID!;
  const identifier = process.env.IDENTIFIER!;
  const token = process.env.GCLOUD_ACCESS_TOKEN?.trim();

  if (getApps().length === 0) {
    initializeApp({
      credential: token
        ? { getAccessToken: async () => ({ access_token: token, expires_in: 3600 }) }
        : applicationDefault(),
      projectId,
    });
  }
  const db = getFirestore();
  let docRef = db.collection("users").doc(identifier);
  let snap = await docRef.get();

  if (!snap.exists) {
    const q = await db.collection("users").where("email", "==", identifier).limit(1).get();
    if (q.empty) {
      console.error(`No user found in Firestore users collection for "${identifier}". Sign in to the app once first.`);
      process.exit(1);
    }
    docRef = q.docs[0].ref;
  }

  await docRef.update({ role: "admin" });
  console.log(`✅ Promoted user ${docRef.id} (${identifier}) to role="admin".`);
}
run().catch((e) => { console.error(e); process.exit(1); });
'
