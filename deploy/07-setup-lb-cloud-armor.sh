#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Step 7: Provision REGIONAL External Application Load Balancer (STANDARD Tier)
#         + Regional Cloud Armor Basic WAF/DDoS Policy in front of Cloud Run
#
# Cost-Optimized Regional Architecture:
#   - Network Tier: STANDARD (30-40% lower egress cost than PREMIUM)
#   - Proxy-only subnet auto-created in the target region
#   - Regional Cloud Armor (2 consolidated rules = lowest rule fee; graceful skip if quota=0)
#   - Regional Google-Managed SSL via Certificate Manager (free) when CUSTOM_DOMAIN is set
#
# Usage:
#   ./deploy/07-setup-lb-cloud-armor.sh [CUSTOM_DOMAIN]
# ==============================================================================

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
REGION="${REGION:-us-central1}"
SERVICE_NAME="${SERVICE_NAME:-maso-games-marketplace}"
CUSTOM_DOMAIN="${1:-${CUSTOM_DOMAIN:-}}"

# Strip protocol/slashes if passed
CUSTOM_DOMAIN="${CUSTOM_DOMAIN#https://}"
CUSTOM_DOMAIN="${CUSTOM_DOMAIN#http://}"
CUSTOM_DOMAIN="${CUSTOM_DOMAIN%%/*}"
CUSTOM_DOMAIN="${CUSTOM_DOMAIN%.}"

# Regional resource names
LB_PREFIX="${SERVICE_NAME}"
PROXY_SUBNET_NAME="${LB_PREFIX}-proxy-subnet"
IP_NAME="${LB_PREFIX}-regional-ip"
NEG_NAME="${LB_PREFIX}-neg"
BACKEND_NAME="${LB_PREFIX}-regional-backend"
URL_MAP_NAME="${LB_PREFIX}-regional-url-map"
HTTP_REDIRECT_MAP="${LB_PREFIX}-regional-http-redirect"
ARMOR_POLICY="${LB_PREFIX}-regional-armor"
DNS_AUTH_NAME="${LB_PREFIX}-dns-auth"
SSL_CERT_NAME="${LB_PREFIX}-regional-cert"
HTTPS_PROXY_NAME="${LB_PREFIX}-regional-https-proxy"
HTTP_PROXY_NAME="${LB_PREFIX}-regional-http-proxy"
HTTPS_FWD_RULE="${LB_PREFIX}-regional-https-rule"
HTTP_FWD_RULE="${LB_PREFIX}-regional-http-rule"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "ERROR: PROJECT_ID could not be determined."
  exit 1
fi

echo "=============================================================================="
echo "  Regional External Application Load Balancer (STANDARD Tier) + Cloud Armor"
echo "  Project: ${PROJECT_ID} | Region: ${REGION} | Service: ${SERVICE_NAME}"
echo "  Domain:  ${CUSTOM_DOMAIN:-<none — HTTP on regional static IP>}"
echo "=============================================================================="

echo "==> [1/8] Enabling Compute Engine & Certificate Manager APIs..."
gcloud services enable compute.googleapis.com certificatemanager.googleapis.com --project="${PROJECT_ID}"

echo "==> [2/8] Ensuring Regional Proxy-Only Subnet exists in ${REGION}..."
EXISTING_PROXY_SUBNET="$(gcloud compute networks subnets list \
  --network=default \
  --regions="${REGION}" \
  --filter="purpose=REGIONAL_MANAGED_PROXY" \
  --project="${PROJECT_ID}" \
  --format='value(name)' 2>/dev/null | head -n 1 || true)"

if [[ -n "${EXISTING_PROXY_SUBNET}" ]]; then
  echo "    Regional proxy-only subnet '${EXISTING_PROXY_SUBNET}' already exists in ${REGION}."
else
  echo "    Creating proxy-only subnet '${PROXY_SUBNET_NAME}' (10.129.0.0/23) in ${REGION}..."
  gcloud compute networks subnets create "${PROXY_SUBNET_NAME}" \
    --purpose=REGIONAL_MANAGED_PROXY \
    --role=ACTIVE \
    --region="${REGION}" \
    --network=default \
    --range=10.129.0.0/23 \
    --project="${PROJECT_ID}"
fi

echo "==> [3/8] Reserving Regional Static External IPv4 '${IP_NAME}' (STANDARD tier)..."
if gcloud compute addresses describe "${IP_NAME}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Regional static IP '${IP_NAME}' already exists."
else
  gcloud compute addresses create "${IP_NAME}" \
    --region="${REGION}" \
    --network-tier=STANDARD \
    --project="${PROJECT_ID}"
fi
LB_IP="$(gcloud compute addresses describe "${IP_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --format='value(address)')"
echo "    Regional Load Balancer IP: ${LB_IP}"

echo "==> [4/8] Creating Regional Cloud Armor Policy '${ARMOR_POLICY}' (2 consolidated rules)..."
ARMOR_ENABLED="true"
if gcloud compute security-policies describe "${ARMOR_POLICY}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Regional security policy '${ARMOR_POLICY}' already exists. Ensuring rules..."
else
  if ! ARMOR_ERR="$(gcloud compute security-policies create "${ARMOR_POLICY}" \
    --type=CLOUD_ARMOR \
    --region="${REGION}" \
    --description="Basic Regional OWASP WAF & rate-limiting policy for Maso Games" \
    --project="${PROJECT_ID}" 2>&1)"; then
    if echo "${ARMOR_ERR}" | grep -qi "SECURITY_POLICIES"; then
      ARMOR_ENABLED="false"
      echo ""
      echo "⚠️  Regional Cloud Armor skipped: project quota SECURITY_POLICIES is 0."
      echo "   Request a quota increase (0 -> 2) at:"
      echo "   https://console.cloud.google.com/iam-admin/quotas?project=${PROJECT_ID}"
      echo "   Continuing Regional Load Balancer setup — re-run this script once approved!"
      echo ""
    else
      echo "${ARMOR_ERR}"
      exit 1
    fi
  fi
fi

upsert_regional_armor_rule() {
  local PRIORITY="$1"
  shift
  if gcloud compute security-policies rules describe "${PRIORITY}" \
    --security-policy="${ARMOR_POLICY}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute security-policies rules update "${PRIORITY}" \
      --security-policy="${ARMOR_POLICY}" --region="${REGION}" --project="${PROJECT_ID}" "$@" >/dev/null
  else
    gcloud compute security-policies rules create "${PRIORITY}" \
      --security-policy="${ARMOR_POLICY}" --region="${REGION}" --project="${PROJECT_ID}" "$@" >/dev/null
  fi
}

if [[ "${ARMOR_ENABLED}" == "true" ]]; then
  upsert_regional_armor_rule 1000 \
    --src-ip-ranges="*" \
    --action=throttle \
    --rate-limit-threshold-count=120 \
    --rate-limit-threshold-interval-sec=60 \
    --conform-action=allow \
    --exceed-action=deny-429 \
    --enforce-on-key=IP \
    --description="Basic IP rate limiting (120 req/min)"

  upsert_regional_armor_rule 2000 \
    --expression="evaluatePreconfiguredExpr('sqli-v33-stable') || evaluatePreconfiguredExpr('xss-v33-stable') || evaluatePreconfiguredExpr('lfi-v33-stable') || evaluatePreconfiguredExpr('rce-v33-stable') || evaluatePreconfiguredExpr('scannerdetection-v33-stable') || evaluatePreconfiguredExpr('protocolattack-v33-stable')" \
    --action=deny-403 \
    --description="Combined OWASP WAF (SQLi/XSS/LFI/RCE/Scanners/Protocol)"
fi

echo "==> [5/8] Creating Serverless NEG '${NEG_NAME}' targeting Cloud Run '${SERVICE_NAME}'..."
if gcloud compute network-endpoint-groups describe "${NEG_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Serverless NEG '${NEG_NAME}' already exists."
else
  gcloud compute network-endpoint-groups create "${NEG_NAME}" \
    --region="${REGION}" \
    --network-endpoint-type=serverless \
    --cloud-run-service="${SERVICE_NAME}" \
    --project="${PROJECT_ID}"
fi

echo "==> [6/8] Creating Regional Backend Service '${BACKEND_NAME}'..."
if gcloud compute backend-services describe "${BACKEND_NAME}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  echo "    Regional backend service '${BACKEND_NAME}' already exists."
else
  gcloud compute backend-services create "${BACKEND_NAME}" \
    --load-balancing-scheme=EXTERNAL_MANAGED \
    --protocol=HTTPS \
    --region="${REGION}" \
    --project="${PROJECT_ID}"
fi

if ! gcloud compute backend-services describe "${BACKEND_NAME}" --region="${REGION}" --project="${PROJECT_ID}" \
  --format='value(backends[].group)' | grep -q "${NEG_NAME}"; then
  gcloud compute backend-services add-backend "${BACKEND_NAME}" \
    --region="${REGION}" \
    --network-endpoint-group="${NEG_NAME}" \
    --network-endpoint-group-region="${REGION}" \
    --project="${PROJECT_ID}"
fi

if [[ "${ARMOR_ENABLED}" == "true" ]]; then
  gcloud compute backend-services update "${BACKEND_NAME}" \
    --region="${REGION}" \
    --security-policy="${ARMOR_POLICY}" \
    --project="${PROJECT_ID}"
fi

echo "==> [7/8] Configuring Regional URL Map, Proxies, SSL Certificate & Forwarding Rules..."
if ! gcloud compute url-maps describe "${URL_MAP_NAME}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud compute url-maps create "${URL_MAP_NAME}" \
    --default-service="${BACKEND_NAME}" \
    --region="${REGION}" \
    --project="${PROJECT_ID}"
fi

if [[ -n "${CUSTOM_DOMAIN}" ]]; then
  # Create Regional DNS Authorization + Regional Google-Managed Certificate via Certificate Manager
  if ! gcloud certificate-manager dns-authorizations describe "${DNS_AUTH_NAME}" \
    --location="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud certificate-manager dns-authorizations create "${DNS_AUTH_NAME}" \
      --domain="${CUSTOM_DOMAIN}" \
      --location="${REGION}" \
      --project="${PROJECT_ID}"
  fi

  if ! gcloud certificate-manager certificates describe "${SSL_CERT_NAME}" \
    --location="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud certificate-manager certificates create "${SSL_CERT_NAME}" \
      --domains="${CUSTOM_DOMAIN}" \
      --dns-authorizations="${DNS_AUTH_NAME}" \
      --location="${REGION}" \
      --project="${PROJECT_ID}"
  fi

  CERT_FULL_URI="projects/${PROJECT_ID}/locations/${REGION}/certificates/${SSL_CERT_NAME}"

  if ! gcloud compute target-https-proxies describe "${HTTPS_PROXY_NAME}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute target-https-proxies create "${HTTPS_PROXY_NAME}" \
      --url-map="${URL_MAP_NAME}" \
      --certificate-manager-certificates="${CERT_FULL_URI}" \
      --region="${REGION}" \
      --project="${PROJECT_ID}"
  fi

  if ! gcloud compute forwarding-rules describe "${HTTPS_FWD_RULE}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute forwarding-rules create "${HTTPS_FWD_RULE}" \
      --load-balancing-scheme=EXTERNAL_MANAGED \
      --network-tier=STANDARD \
      --network=default \
      --address="${IP_NAME}" \
      --region="${REGION}" \
      --target-https-proxy="${HTTPS_PROXY_NAME}" \
      --target-https-proxy-region="${REGION}" \
      --ports=443 \
      --project="${PROJECT_ID}"
  fi

  # HTTP -> HTTPS 301 Redirect on port 80
  if ! gcloud compute url-maps describe "${HTTP_REDIRECT_MAP}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute url-maps import "${HTTP_REDIRECT_MAP}" --region="${REGION}" --project="${PROJECT_ID}" --quiet <<EOF
name: ${HTTP_REDIRECT_MAP}
defaultUrlRedirect:
  httpsRedirect: true
  redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
EOF
  fi

  if gcloud compute target-http-proxies describe "${HTTP_PROXY_NAME}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute target-http-proxies update "${HTTP_PROXY_NAME}" \
      --url-map="${HTTP_REDIRECT_MAP}" \
      --url-map-region="${REGION}" \
      --region="${REGION}" \
      --project="${PROJECT_ID}"
  else
    gcloud compute target-http-proxies create "${HTTP_PROXY_NAME}" \
      --url-map="${HTTP_REDIRECT_MAP}" \
      --url-map-region="${REGION}" \
      --region="${REGION}" \
      --project="${PROJECT_ID}"
  fi
else
  if ! gcloud compute target-http-proxies describe "${HTTP_PROXY_NAME}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
    gcloud compute target-http-proxies create "${HTTP_PROXY_NAME}" \
      --url-map="${URL_MAP_NAME}" \
      --url-map-region="${REGION}" \
      --region="${REGION}" \
      --project="${PROJECT_ID}"
  fi
fi

if ! gcloud compute forwarding-rules describe "${HTTP_FWD_RULE}" --region="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud compute forwarding-rules create "${HTTP_FWD_RULE}" \
    --load-balancing-scheme=EXTERNAL_MANAGED \
    --network-tier=STANDARD \
    --network=default \
    --address="${IP_NAME}" \
    --region="${REGION}" \
    --target-http-proxy="${HTTP_PROXY_NAME}" \
    --target-http-proxy-region="${REGION}" \
    --ports=80 \
    --project="${PROJECT_ID}"
fi

echo "==> [8/8] Locking Cloud Run ingress to 'internal-and-cloud-load-balancing'..."
gcloud run services update "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --ingress=internal-and-cloud-load-balancing

if [[ -n "${CUSTOM_DOMAIN}" ]]; then
  ACCESS_TOKEN="$(gcloud auth print-access-token)"
  CURRENT_DOMAINS="$(curl -fsS \
    -H "Authorization: Bearer ${ACCESS_TOKEN}" \
    -H "x-goog-user-project: ${PROJECT_ID}" \
    "https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config" \
    | jq -c '.authorizedDomains // []' 2>/dev/null || echo '[]')"
  if ! echo "${CURRENT_DOMAINS}" | jq -e --arg host "${CUSTOM_DOMAIN}" 'index($host) != null' >/dev/null 2>&1; then
    UPDATED_DOMAINS="$(echo "${CURRENT_DOMAINS}" | jq -c --arg host "${CUSTOM_DOMAIN}" '. + [$host] | unique')"
    curl -fsS -X PATCH \
      -H "Authorization: Bearer ${ACCESS_TOKEN}" \
      -H "x-goog-user-project: ${PROJECT_ID}" \
      -H "Content-Type: application/json" \
      -d "{\"authorizedDomains\": ${UPDATED_DOMAINS}}" \
      "https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config?updateMask=authorizedDomains" >/dev/null 2>&1 || true
  fi
fi

echo ""
echo "=============================================================================="
echo "✅ REGIONAL EXTERNAL APPLICATION LOAD BALANCER PROVISIONED (${REGION}, STANDARD TIER)!"
echo "   Regional Static IPv4: ${LB_IP}"
echo "   Cloud Armor Status:   ${ARMOR_ENABLED} (${ARMOR_POLICY})"
echo "   Cloud Run Ingress:    internal-and-cloud-load-balancing"
echo ""
if [[ -n "${CUSTOM_DOMAIN}" ]]; then
  echo "👉 Next step — configure Cloud DNS A record + SSL DNS authorization CNAME:"
  echo "   ./deploy/08-setup-cloud-dns.sh ${CUSTOM_DOMAIN}"
else
  echo "👉 Test over HTTP (allow ~2 min for Regional LB propagation):"
  echo "   http://${LB_IP}/api/health"
fi
echo "=============================================================================="
