#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Master Deployment Entry Point (Delegates to the 3-Phase Deployment Workflow)
#
#   Phase 1: ./deploy/phase1-deploy-public-cloudrun.sh
#            Deploy the app & leave it publicly usable on Cloud Run.
#   Phase 2: ./deploy/phase2-regional-lb-domain-armor.sh <DOMAIN>
#            Move Cloud Run behind a Regional External ALB (STANDARD tier),
#            custom domain (Cloud DNS + Regional SSL), and Cloud Armor.
#   Phase 3: ./deploy/phase3-git-pull-pipeline.sh
#            Pull latest Git commits and roll out zero-downtime updates.
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

bash "${SCRIPT_DIR}/phase1-deploy-public-cloudrun.sh"

if [[ -f "${SCRIPT_DIR}/config.env" ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/config.env"
fi

if [[ -n "${CUSTOM_DOMAIN:-}" ]]; then
  bash "${SCRIPT_DIR}/phase2-regional-lb-domain-armor.sh" "${CUSTOM_DOMAIN}"
fi
