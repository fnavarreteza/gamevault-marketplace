# GameVault Marketplace — Step-by-Step Google Cloud Deployment Guide

This guide deploys **GameVault** on a **100% serverless, scale-to-zero** Google Cloud architecture designed to stay within or near the **Google Cloud & Firebase Free Tier** for low-to-moderate traffic.

---

## Architecture & Cost-Optimization Summary

| Component | Google Cloud Service | Cost-Optimization Configuration |
| :--- | :--- | :--- |
| **Web App (SSR + UI)** | **Cloud Run** | `--min-instances=0`, `--max-instances=5`, `--cpu=1`, `--memory=512Mi`, `--cpu-throttling` (billed only while handling requests) |
| **Database & Real-Time Bidding** | **Cloud Firestore (Native Mode)** | Pay-per-operation; 50K reads / 20K writes / 1 GiB storage free per day |
| **Authentication** | **Firebase Authentication** | Free for Email/Password & Google OAuth (up to 50,000 MAUs) |
| **Product Images** | **Firebase Storage (GCS)** | Client-side WebP/JPEG compression before upload + immutable CDN caching |
| **Container Registry** | **Artifact Registry** | Single regional repository (500 MB free/month) |

---

## Prerequisites

Install and authenticate the following CLI tools:

1. **Google Cloud CLI (`gcloud`)**: [Install Guide](https://cloud.google.com/sdk/docs/install)
2. **Firebase CLI (`firebase`)**: `npm install -g firebase-tools`
3. **Node.js 20+**: [nodejs.org](https://nodejs.org)

---

## Step 1: Create & Configure the Google Cloud Project

```bash
# 1. Set your variables (choose a globally unique PROJECT_ID)
export PROJECT_ID="gamevault-marketplace-prod"
export REGION="us-central1"
export SERVICE_NAME="gamevault-marketplace"
export AR_REPO="gamevault-repo"

# 2. Authenticate with Google Cloud
gcloud auth login
gcloud auth application-default login

# 3. Create the project (skip if you already created one in Firebase Console)
gcloud projects create $PROJECT_ID --name="GameVault Marketplace"
gcloud config set project $PROJECT_ID

# 4. Link a billing account (required for Cloud Run & Artifact Registry; Free Tier still applies)
gcloud billing accounts list
# Replace YOUR_BILLING_ACCOUNT_ID with the ID returned above:
gcloud billing projects link $PROJECT_ID --billing-account=YOUR_BILLING_ACCOUNT_ID

# 5. Enable required Google Cloud APIs
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  firestore.googleapis.com \
  firebase.googleapis.com \
  storage.googleapis.com
```

---

## Step 2: Initialize Firebase Services (Auth, Firestore, Storage)

1. Open the [Firebase Console](https://console.firebase.google.com/) and click **Add Project** → select your existing Google Cloud project (`$PROJECT_ID`).
2. **Enable Firebase Authentication**:
   - Go to **Build → Authentication → Get Started**.
   - Enable **Email/Password**.
   - Enable **Google** (select a support email and save).
3. **Create Firestore Database (Native Mode)**:
   ```bash
   gcloud firestore databases create \
     --project=$PROJECT_ID \
     --location=$REGION \
     --type=firestore-native
   ```
4. **Enable Firebase Storage**:
   - In Firebase Console, go to **Build → Storage → Get Started** and choose the same region (`us-central1`).
5. **Register a Web App & Copy Credentials**:
   - In Firebase Console, go to **Project Settings (gear icon) → General → Your apps → Web (`</>`)**.
   - Register the app (e.g. `gamevault-web`) and copy the `firebaseConfig` values.
   - Create `.env.local` in the project root from `.env.example`:
     ```bash
     cp .env.example .env.local
     ```
   - Fill in `NEXT_PUBLIC_FIREBASE_*` values in `.env.local`.

---

## Step 3: Deploy Firestore Rules, Composite Indexes & Storage Rules

```bash
# Authenticate Firebase CLI
firebase login

# Bind local repo to your Firebase project
firebase use --add $PROJECT_ID

# Deploy Firestore security rules, composite indexes, and Storage rules
firebase deploy --only firestore:rules,firestore:indexes,storage
```

> **Note:** Composite indexes (such as the `bids` collectionGroup index used by the Buyer Dashboard) take 1–3 minutes to finish building in Firestore.

---

## Step 4: Seed Sample Bilingual Inventory (6 Listings)

Run the included seed script to populate Firestore with 3 Direct Sale (`BUY_NOW`) items and 3 Live Auctions (`AUCTION`) in both English and Spanish:

```bash
npm install
npm run seed
```

---

## Step 5: Build & Deploy to Google Cloud Run (Scale-to-Zero)

### 5.1 Create an Artifact Registry Repository

```bash
gcloud artifacts repositories create $AR_REPO \
  --repository-format=docker \
  --location=$REGION \
  --description="GameVault Marketplace Docker images"
```

### 5.2 Build the Multi-Stage Container with Cloud Build

Because Next.js inlines `NEXT_PUBLIC_*` environment variables into the client bundle at build time, pass them as Docker `--build-arg` values. Load your `.env.local` first:

```bash
# Load NEXT_PUBLIC_FIREBASE_* variables from .env.local
set -a && source .env.local && set +a

export IMAGE_URI="${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}:latest"

# Build remotely with Cloud Build (no local Docker daemon required)
gcloud builds submit \
  --project=$PROJECT_ID \
  --region=$REGION \
  --config=- . <<EOF
steps:
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'build'
      - '-t'
      - '${IMAGE_URI}'
      - '--build-arg'
      - 'NEXT_PUBLIC_FIREBASE_API_KEY=${NEXT_PUBLIC_FIREBASE_API_KEY}'
      - '--build-arg'
      - 'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=${NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN}'
      - '--build-arg'
      - 'NEXT_PUBLIC_FIREBASE_PROJECT_ID=${NEXT_PUBLIC_FIREBASE_PROJECT_ID}'
      - '--build-arg'
      - 'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=${NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}'
      - '--build-arg'
      - 'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=${NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID}'
      - '--build-arg'
      - 'NEXT_PUBLIC_FIREBASE_APP_ID=${NEXT_PUBLIC_FIREBASE_APP_ID}'
      - '.'
images:
  - '${IMAGE_URI}'
EOF
```

### 5.3 Deploy to Cloud Run (Lowest-Cost Scale-to-Zero Tier)

```bash
gcloud run deploy $SERVICE_NAME \
  --image=$IMAGE_URI \
  --region=$REGION \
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

Once deployed, Cloud Run outputs your live HTTPS URL (e.g. `https://gamevault-marketplace-xxxxx-uc.a.run.app`).

---

## Step 6: Authorize Your Cloud Run Domain for Google OAuth

1. Copy the hostname from your Cloud Run URL (without `https://`).
2. In **Firebase Console → Authentication → Settings → Authorized domains**, click **Add domain** and add your Cloud Run hostname (and custom domain if applicable).

---

## Step 7: Promote the Business Owner Account to `admin`

By design, all newly registered accounts default to `role: "buyer"`, and `firestore.rules` blocks users from self-escalating to `admin`.

1. Open your deployed site and sign up / sign in with your owner email or Google account.
2. Open **Firebase Console → Firestore Database → `users` collection**.
3. Locate your user document (`users/{your-uid}`) and change the `role` field from `"buyer"` to `"admin"`.
4. Refresh the site — the **Admin** button will now appear in the top navbar, granting access to `/en/admin` and `/es/admin`.

---

## Step 8: Verify Deployment & Health Check

```bash
# Replace with your actual Cloud Run URL
export SERVICE_URL=$(gcloud run services describe $SERVICE_NAME --region=$REGION --format='value(status.url)')

# Health check
curl -s "${SERVICE_URL}/api/health"
# Expected: {"status":"ok","service":"gamevault-marketplace","timestamp":"..."}
```

Visit `${SERVICE_URL}/en` and `${SERVICE_URL}/es` to verify:
- Bilingual language switcher persists across routes.
- Live auction countdown timers and real-time `onSnapshot` bid updates work.
- Admin dashboard (`/en/admin`) can upload compressed multi-photo listings.
- Buyer dashboard (`/en/account`) tracks active bids (*Winning* vs *Outbid*), won auctions, and orders.

---

## Optional: Set Up Budget Alerts

To guarantee no unexpected charges:
1. Go to **Google Cloud Console → Billing → Budgets & alerts**.
2. Create a budget (e.g., `$5/month`) with email alerts at 50%, 90%, and 100%.
