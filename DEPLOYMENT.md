# Maso games — Step-by-Step Google Cloud & Firebase Deployment Guide

This guide deploys **Maso games** on a **100% serverless, scale-to-zero** Google Cloud architecture optimized to stay within or near the **Google Cloud & Firebase Free Tier** for low-to-moderate traffic.

> **Updated for the new Firebase Console UI** (Project Shortcuts + **All products** navigation, Blaze plan requirement for Cloud Storage, and both **Windows PowerShell** & **macOS/Linux Bash** CLI commands).

---

## Architecture & Cost-Optimization Summary

```text
Internet Users (HTTPS / HTTP->HTTPS 301)
   │
   ▼
Global Static External IPv4
   │
   ▼
Global External Application Load Balancer (EXTERNAL_MANAGED + Google-managed SSL)
   │
   ▼
Google Cloud Armor (Basic OWASP WAF: SQLi, XSS, LFI, RCE, Scanners, Protocol + 120 req/min Rate Limit)
   │
   ▼
Serverless NEG ──► Cloud Run (--ingress=internal-and-cloud-load-balancing, --min-instances=0)
                      ├── Cloud Firestore (Native Mode: Listings, Bids, Orders, Stores, Settings)
                      ├── Firebase Authentication (Email/Password + Google OAuth)
                      ├── Cloud Storage for Firebase (Compressed Product Photos)
                      ├── MercadoPago Chile Checkout Pro + Webhook
                      └── Gemini 3.8 Flash (Mobile Photo Scanner & PriceCharting Lookup)
```

| Component | Google Cloud Service | Configuration |
| :--- | :--- | :--- |
| **Edge Proxy & TLS** | **Global External Application Load Balancer** | `EXTERNAL_MANAGED`, Global Static IPv4, Google-managed SSL cert + HTTP→HTTPS 301 redirect |
| **WAF & DDoS Protection** | **Google Cloud Armor (Standard)** | Rate limiting (120 req/min/IP → 429) + OWASP ModSecurity CRS rules (SQLi, XSS, LFI, RCE, Scanners, Protocol Attacks) |
| **Web App (SSR + UI)** | **Cloud Run** | `--ingress=internal-and-cloud-load-balancing`, `--min-instances=0`, `--max-instances=5`, `--cpu=1`, `--memory=512Mi`, `--cpu-throttling` |
| **Database & Real-Time Bidding** | **Cloud Firestore (Native Mode)** | Pay-per-operation; 50K reads / 20K writes / 1 GiB storage free per day |
| **Authentication** | **Firebase Authentication** | Free for Email/Password & Google OAuth (up to 50,000 MAUs) |
| **Product Images** | **Cloud Storage for Firebase** | Client-side WebP/JPEG compression before upload + immutable CDN caching |
| **Container Registry** | **Artifact Registry** | Single regional repository (500 MB free/month) |

> **Cost Note:** Cloud Run itself scales to zero (`$0` when idle), while adding the **Global External Application Load Balancer + Cloud Armor Standard** introduces a fixed baseline cost (~`$18/month` for the first 5 forwarding rules + `$5/month` per Cloud Armor policy + `$1/month` per rule + low per-million-request fees). If you ever want `$0` idle cost for a dev environment, you can skip Step 5.4 / `07-setup-lb-cloud-armor.sh` and use the direct Cloud Run URL.

---

## Prerequisites

1. **Google Cloud CLI (`gcloud`)**: [Install Guide](https://cloud.google.com/sdk/docs/install)
2. **Firebase CLI (`firebase`)**: `npm install -g firebase-tools`
3. **Node.js 20+**: [nodejs.org](https://nodejs.org)

---

## Step 1: Create & Configure the Google Cloud Project

Choose a globally unique `PROJECT_ID` (lowercase letters, digits, hyphens).

### Windows PowerShell
```powershell
$PROJECT_ID = "maso-games-prod"
$REGION = "us-central1"
$SERVICE_NAME = "maso-games-marketplace"
$AR_REPO = "maso-games-repo"

gcloud auth login
gcloud auth application-default login

# Create project (skip if already created)
gcloud projects create $PROJECT_ID --name="Maso games Marketplace"
gcloud config set project $PROJECT_ID

# Link billing account (required for Cloud Run, Artifact Registry, and Firebase Storage)
gcloud billing accounts list
# Replace YOUR_BILLING_ACCOUNT_ID with the ACCOUNT_ID from the list above:
gcloud billing projects link $PROJECT_ID --billing-account="YOUR_BILLING_ACCOUNT_ID"

# Enable required APIs
gcloud services enable `
  run.googleapis.com `
  cloudbuild.googleapis.com `
  artifactregistry.googleapis.com `
  firestore.googleapis.com `
  firebase.googleapis.com `
  storage.googleapis.com
```

### macOS / Linux (Bash)
```bash
export PROJECT_ID="maso-games-prod"
export REGION="us-central1"
export SERVICE_NAME="maso-games-marketplace"
export AR_REPO="maso-games-repo"

gcloud auth login
gcloud auth application-default login

gcloud projects create "$PROJECT_ID" --name="Maso games Marketplace"
gcloud config set project "$PROJECT_ID"

gcloud billing accounts list
gcloud billing projects link "$PROJECT_ID" --billing-account="YOUR_BILLING_ACCOUNT_ID"

gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  firestore.googleapis.com \
  firebase.googleapis.com \
  storage.googleapis.com
```

---

## Step 2: Bind Firebase & Enable Auth, Firestore, and Storage (New Firebase Console UI)

> **How the new Firebase Console sidebar works:** Instead of a long static sidebar, the left navigation shows **Project shortcuts** (your recently used products) and an **All products** item. Whenever a product isn't pinned yet, click **All products** in the left sidebar and find it under the **Build** category.

### 2.1 Add Firebase to Your Google Cloud Project
1. Open the [Firebase Console](https://console.firebase.google.com/) and sign in with the same Google account used in Step 1.
2. Click **Create a new Firebase project** (or **Add project**).
3. On the project name screen, look toward the bottom and click **"Add Firebase to Google Cloud project"**.
4. Select your existing `$PROJECT_ID` from the dropdown list and click **Continue**.
5. Review the Firebase plan (because you linked billing in Step 1, it will confirm the **Blaze pay-as-you-go** plan — free-tier quotas still apply) and click **Continue**.
6. Google Analytics is optional — toggle it off if you want the fastest setup, then click **Add Firebase** → **Continue**.

### 2.2 Enable Firebase Authentication (Email/Password + Google OAuth)
1. In the left sidebar, click **All products** → under **Build**, select **Authentication**.
2. Click **Get started**.
3. Open the **Sign-in method** tab:
   - Click **Email/Password** → toggle **Enable** → **Save**.
   - Click **Add new provider** → **Google** → toggle **Enable**, pick a **Support email for project**, and click **Save**.

### 2.3 Create the Cloud Firestore Database (Native Mode)
You can create Firestore via CLI (fastest) or Console:
- **Via CLI:**
  ```bash
  gcloud firestore databases create --project="$PROJECT_ID" --location="$REGION" --type=firestore-native
  ```
- **Or via Firebase Console:**
  1. Click **All products** → under **Build**, select **Firestore Database**.
  2. Click **Create database**.
  3. Choose **Standard edition** (Native mode), pick location `us-central1` (or your preferred region), select **Start in production mode**, and click **Create**.

### 2.4 Enable Cloud Storage for Firebase
> **Important:** Cloud Storage for Firebase requires the **Blaze** plan (already enabled if you linked billing in Step 1; free tier quotas still apply).

1. Click **All products** → under **Build**, select **Storage**.
2. Click **Get started**.
3. Choose **Start in production mode** → **Next** → confirm your region (`us-central1`) → **Done**.
4. Your default bucket will be named `<PROJECT_ID>.firebasestorage.app`.

### 2.5 Register Your Web App & Populate `.env.local`
- **Via Firebase Console:**
  1. At the top-left of the sidebar next to **Project Overview**, click the **Gear icon (⚙️) → Project settings**.
  2. On the **General** tab, scroll down to **Your apps**.
  3. Click the **Web icon (`</>`)**, enter an app nickname (e.g. `maso-games-web`), leave Firebase Hosting unchecked (we deploy to Cloud Run), and click **Register app**.
  4. Copy the values from the `firebaseConfig` snippet.

- **Or via Firebase CLI (faster):**
  ```bash
  firebase login
  firebase use --add "$PROJECT_ID"
  firebase apps:create WEB "maso-games-web"
  firebase apps:sdkconfig WEB
  ```

- **Create `.env.local`** in the project root by copying `.env.example` and pasting your 6 values:
  ```env
  NEXT_PUBLIC_FIREBASE_API_KEY=...
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=maso-games-prod.firebaseapp.com
  NEXT_PUBLIC_FIREBASE_PROJECT_ID=maso-games-prod
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=maso-games-prod.firebasestorage.app
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
  NEXT_PUBLIC_FIREBASE_APP_ID=...
  ```

---

## Step 3: Deploy Firestore Rules, Composite Indexes & Storage Rules

```bash
firebase login
firebase use "$PROJECT_ID"
firebase deploy --only firestore:rules,firestore:indexes,storage
```

> **Note:** Composite indexes (such as the `bids` collectionGroup index used by the Buyer Dashboard) take 1–3 minutes to build in Firestore.

---

## Step 4: Seed Sample Bilingual Inventory (6 Listings)

Populate Firestore with 3 Direct Sales (`BUY_NOW`) and 3 Live Auctions (`AUCTION`) in both English and Spanish:

```bash
npm install
npm run seed
```

---

## Step 5: Build & Deploy to Google Cloud Run (Scale-to-Zero)

### 5.1 Create an Artifact Registry Repository
```bash
gcloud artifacts repositories create "$AR_REPO" \
  --repository-format=docker \
  --location="$REGION" \
  --description="Maso games Marketplace Docker images"
```
*(In PowerShell, replace `\` line continuations with backticks `` ` `` or run on one line.)*

### 5.2 Build the Multi-Stage Container Using `cloudbuild.yaml`

Because Next.js inlines `NEXT_PUBLIC_*` environment variables at build time, `cloudbuild.yaml` passes them cleanly as Docker `--build-arg` flags without requiring a local Docker daemon.

#### Windows PowerShell
```powershell
# Load .env.local into a hashtable
$envMap = @{}
Get-Content .env.local | ForEach-Object {
  if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
    $envMap[$matches[1].Trim()] = $matches[2].Trim()
  }
}

$IMAGE_URI = "$REGION-docker.pkg.dev/$PROJECT_ID/$AR_REPO/${SERVICE_NAME}:latest"

gcloud builds submit `
  --project=$PROJECT_ID `
  --region=$REGION `
  --config=cloudbuild.yaml `
  --substitutions="_IMAGE_URI=$IMAGE_URI,_NEXT_PUBLIC_FIREBASE_API_KEY=$($envMap['NEXT_PUBLIC_FIREBASE_API_KEY']),_NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=$($envMap['NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN']),_NEXT_PUBLIC_FIREBASE_PROJECT_ID=$($envMap['NEXT_PUBLIC_FIREBASE_PROJECT_ID']),_NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=$($envMap['NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET']),_NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=$($envMap['NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID']),_NEXT_PUBLIC_FIREBASE_APP_ID=$($envMap['NEXT_PUBLIC_FIREBASE_APP_ID'])" `
  .
```

#### macOS / Linux (Bash)
```bash
set -a && source .env.local && set +a
export IMAGE_URI="${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}:latest"

gcloud builds submit \
  --project="$PROJECT_ID" \
  --region="$REGION" \
  --config=cloudbuild.yaml \
  --substitutions="_IMAGE_URI=${IMAGE_URI},_NEXT_PUBLIC_FIREBASE_API_KEY=${NEXT_PUBLIC_FIREBASE_API_KEY},_NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=${NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN},_NEXT_PUBLIC_FIREBASE_PROJECT_ID=${NEXT_PUBLIC_FIREBASE_PROJECT_ID},_NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=${NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET},_NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=${NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID},_NEXT_PUBLIC_FIREBASE_APP_ID=${NEXT_PUBLIC_FIREBASE_APP_ID}" \
  .
```

### 5.3 Deploy to Cloud Run (Lowest-Cost Scale-to-Zero Tier)

#### Windows PowerShell
```powershell
gcloud run deploy $SERVICE_NAME `
  --image=$IMAGE_URI `
  --region=$REGION `
  --platform=managed `
  --allow-unauthenticated `
  --port=8080 `
  --cpu=1 `
  --memory=512Mi `
  --cpu-throttling `
  --min-instances=0 `
  --max-instances=5 `
  --concurrency=80 `
  --timeout=60
```

#### macOS / Linux (Bash)
```bash
gcloud run deploy "$SERVICE_NAME" \
  --image="$IMAGE_URI" \
  --region="$REGION" \
  --platform=managed \
  --allow-unauthenticated \
  --port=8080 \
  --cpu=1 \
  --memory=512Mi \
  --cpu-throttling \
  --min-instances=0 \
  --max-instances=5 \
  --concurrency=80 \
  --timeout=60
```

Cloud Run prints your live HTTPS URL (for example, `https://maso-games-marketplace-xxxxx-uc.a.run.app`).

### 5.4 Put Global External Application Load Balancer + Cloud Armor in Front of Cloud Run

Run the automated script in **Google Cloud Shell** (recommended):

```bash
# With a custom domain (provisions free Google-managed HTTPS SSL + HTTP->HTTPS redirect):
./deploy/07-setup-lb-cloud-armor.sh tienda.tudominio.cl

# Or without a domain yet (serves HTTP on a Global Static IP through Cloud Armor for testing):
./deploy/07-setup-lb-cloud-armor.sh
```

What this provisions automatically:
1. **Global Static External IPv4** (`maso-games-marketplace-lb-ip`).
2. **Cloud Armor Security Policy** (`maso-games-marketplace-armor-policy`) with:
   - **Priority 1000:** IP Rate Limiting (`120` req/min per IP → HTTP `429`)
   - **Priorities 2000–2005:** Preconfigured OWASP WAF rules (`sqli-v33-stable`, `xss-v33-stable`, `lfi-v33-stable`, `rce-v33-stable`, `scannerdetection-v33-stable`, `protocolattack-v33-stable` → HTTP `403`)
3. **Serverless NEG** targeting your Cloud Run service + **Global External Backend Service (`EXTERNAL_MANAGED`)** with Cloud Armor attached.
4. **URL Map, Google-managed SSL Certificate, HTTPS Proxy (443), and HTTP→HTTPS 301 Redirect Proxy (80)**.
5. **Cloud Run Ingress Lockdown (`--ingress=internal-and-cloud-load-balancing`)** so nobody can bypass Cloud Armor via the direct `*.a.run.app` URL.
6. **DNS Step:** Point an `A` record for your domain to the printed Global Static IPv4 address. Google-managed SSL provisioning completes automatically (~10–20 minutes after DNS propagates).

---

## Step 6: Authorize Your Cloud Run Domain for Google OAuth

1. Copy the hostname from your Cloud Run URL (without `https://`).
2. In the Firebase Console, open **All products → Build → Authentication**.
3. Click the **Settings** tab → select **Authorized domains** → click **Add domain**.
4. Paste your Cloud Run hostname (and any custom domain you map later) and click **Add**.

---

## Step 7: Promote the Store Owner Account to `admin`

All newly registered users default to `role: "buyer"`, and `firestore.rules` blocks users from self-escalating to `admin`.

1. Open your deployed site and sign in (or sign up) with your owner email or Google account.
2. In the Firebase Console, open **All products → Build → Firestore Database**.
3. On the **Data** tab, open the `users` collection and click your user document (`users/{your-uid}`).
4. Click the edit (pencil) icon next to the `role` field, change `"buyer"` to `"admin"`, and click **Update**.
5. Refresh the site — the **Admin** button will appear in the top navbar, granting access to `/en/admin` and `/es/admin`.

---

## Step 8: Verify Deployment & Set Budget Alerts

```powershell
# PowerShell
$SERVICE_URL = gcloud run services describe $SERVICE_NAME --region=$REGION --format="value(status.url)"
Invoke-RestMethod "$SERVICE_URL/api/health"
```

```bash
# Bash
SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" --region="$REGION" --format='value(status.url)')
curl -s "${SERVICE_URL}/api/health"
```

Expected response:
```json
{"status":"ok","service":"gamevault-marketplace","timestamp":"..."}
```

**Recommended:** In Google Cloud Console, go to **Billing → Budgets & alerts** and create a `$5/month` budget alert at 50%, 90%, and 100% to ensure zero billing surprises.
