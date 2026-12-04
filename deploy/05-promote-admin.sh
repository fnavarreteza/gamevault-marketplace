#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 5 (Helper): Promote a Registered User to Admin Role in Firestore
# Uses the Firestore REST API + gcloud access token (works natively in Cloud Shell
# without needing a service account key or firebase-admin gRPC credentials).
#
# Usage: ./deploy/05-promote-admin.sh user@example.com
#    or: ./deploy/05-promote-admin.sh <firebase-uid>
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

if [[ -f "${ROOT_DIR}/.env.local" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/.env.local"
  set +a
fi

PROJECT_ID="${PROJECT_ID:-${NEXT_PUBLIC_FIREBASE_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}}"
if [[ -z "${PROJECT_ID}" ]]; then
  echo "ERROR: PROJECT_ID could not be determined."
  exit 1
fi

ACCESS_TOKEN="$(gcloud auth print-access-token)"
BASE_URL="https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents"

echo "==> Looking up '${IDENTIFIER}' in Firestore users collection (project: ${PROJECT_ID})..."

# 1. Try direct lookup by UID first
DOC_NAME=""
HTTP_CODE="$(curl -s -o /dev/null -w "%{http_code}" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  "${BASE_URL}/users/${IDENTIFIER}")"

if [[ "${HTTP_CODE}" == "200" ]]; then
  DOC_NAME="projects/${PROJECT_ID}/databases/(default)/documents/users/${IDENTIFIER}"
else
  # 2. Query by email field
  QUERY_PAYLOAD="$(jq -n --arg email "${IDENTIFIER}" '{
    structuredQuery: {
      from: [{ collectionId: "users" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "email" },
          op: "EQUAL",
          value: { stringValue: $email }
        }
      },
      limit: 1
    }
  }')"

  QUERY_RESP="$(curl -fsS -X POST \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "Content-Type: application/json" \
    -d "${QUERY_PAYLOAD}" \
    "${BASE_URL}:runQuery")"

  DOC_NAME="$(echo "${QUERY_RESP}" | jq -r '.[0].document.name // empty')"
fi

if [[ -z "${DOC_NAME}" ]]; then
  echo "ERROR: No user document found in Firestore 'users' collection for '${IDENTIFIER}'."
  echo "       Make sure you have signed in to the deployed app at least once first."
  exit 1
fi

USER_UID="${DOC_NAME##*/}"
echo "==> Found user UID: ${USER_UID}. Updating role to 'admin'..."

curl -fsS -X PATCH \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"fields":{"role":{"stringValue":"admin"}}}' \
  "https://firestore.googleapis.com/v1/${DOC_NAME}?updateMask.fieldPaths=role" >/dev/null

echo "✅ Successfully promoted user '${USER_UID}' (${IDENTIFIER}) to role=\"admin\"!"
echo "   Refresh your browser to see the Admin button in the top navbar."
