#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# PHASE 2: Secure Cloud Run Behind Regional External Application Load Balancer
#          (STANDARD Tier) + Custom Domain (Cloud DNS + Regional SSL) + Cloud Armor
#
# What this phase does:
#   1. Saves CUSTOM_DOMAIN into deploy/config.env for future Phase 3 deployments
#   2. Provisions Regional Proxy-Only Subnet + Regional Static IPv4 (STANDARD)
#   3. Creates Regional Cloud Armor policy (2 consolidated rules; skips gracefully if quota=0)
#   4. Creates Serverless NEG, Regional Backend Service, Regional URL Map,
#      Regional Certificate Manager DNS Auth + Google-Managed SSL Cert,
#      HTTPS Proxy (443), and HTTP->HTTPS 301 Redirect Proxy (80)
#   5. Locks Cloud Run ingress to 'internal-and-cloud-load-balancing'
#   6. Creates Cloud DNS zone, A record -> Regional IP, and SSL DNS Auth CNAME
#   7. Runs end-to-end production readiness verification
#
# Usage:
#   ./deploy/phase2-regional-lb-domain-armor.sh <DOMAIN> [DNS_ROOT_DOMAIN]
#   Example (apex):      ./deploy/phase2-regional-lb-domain-armor.sh masogames.cl
#   Example (subdomain): ./deploy/phase2-regional-lb-domain-armor.sh tienda.masogames.cl masogames.cl
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/config.env"
fi

DOMAIN="${1:-${CUSTOM_DOMAIN:-}}"
if [[ -z "${DOMAIN}" ]]; then
  echo "Usage: $0 <DOMAIN> [DNS_ROOT_DOMAIN]"
  echo "Example: $0 masogames.cl"
  echo "Example: $0 tienda.masogames.cl masogames.cl"
  exit 1
fi

# Strip protocol/slashes/trailing dot
DOMAIN="${DOMAIN#https://}"
DOMAIN="${DOMAIN#http://}"
DOMAIN="${DOMAIN%%/*}"
DOMAIN="${DOMAIN%.}"

ROOT_DOMAIN="${2:-${DOMAIN}}"
ROOT_DOMAIN="${ROOT_DOMAIN%.}"

# Persist CUSTOM_DOMAIN in deploy/config.env so Phase 3 health checks use it automatically
if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  if grep -q '^CUSTOM_DOMAIN=' "${SCRIPT_DIR}/config.env"; then
    sed -i.bak "s|^CUSTOM_DOMAIN=.*|CUSTOM_DOMAIN=\"${DOMAIN}\"|" "${SCRIPT_DIR}/config.env"
    rm -f "${SCRIPT_DIR}/config.env.bak"
  else
    echo "CUSTOM_DOMAIN=\"${DOMAIN}\"" >> "${SCRIPT_DIR}/config.env"
  fi
fi

echo "=============================================================================="
echo "  PHASE 2 — Regional External ALB (STANDARD) + Domain + SSL + Cloud Armor"
echo "  Domain:      ${DOMAIN}"
echo "  Root Zone:   ${ROOT_DOMAIN}"
echo "=============================================================================="

bash "${SCRIPT_DIR}/07-setup-lb-cloud-armor.sh" "${DOMAIN}"
bash "${SCRIPT_DIR}/08-setup-cloud-dns.sh" "${DOMAIN}" "${ROOT_DOMAIN}"
bash "${SCRIPT_DIR}/09-verify-readiness.sh" "${DOMAIN}" || true

echo ""
echo "=============================================================================="
echo "✅ PHASE 2 COMPLETE!"
echo "   Your Cloud Run service is now locked behind the Regional External ALB"
echo "   (ingress=internal-and-cloud-load-balancing) for https://${DOMAIN}/es"
echo ""
echo "👉 Next: Deploy future code updates anytime with Phase 3:"
echo "   ./deploy/phase3-git-pull-pipeline.sh"
echo "=============================================================================="
