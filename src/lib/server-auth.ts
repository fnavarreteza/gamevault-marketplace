/**
 * Server-side helper to verify that an incoming API request comes from an authenticated
 * Firebase user whose Firestore profile has role === "admin".
 * Uses Firebase Auth REST / Firestore REST with the caller's own ID token so it works
 * cleanly on Cloud Run without needing a static service-account JSON key.
 */
export async function verifyAdminRequest(
  request: Request
): Promise<{ ok: true; uid: string } | { ok: false; status: number; error: string }> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;

  // Allow local preview mode when Firebase is not configured
  if (!projectId || !apiKey || apiKey === 'your-api-key') {
    return { ok: true, uid: 'preview-admin' };
  }

  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { ok: false, status: 401, error: 'Missing Authorization Bearer token' };
  }
  const idToken = match[1].trim();

  // 1. Verify ID token via Firebase Auth Identity Toolkit
  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      cache: 'no-store',
    }
  );

  if (!lookupRes.ok) {
    return { ok: false, status: 401, error: 'Invalid or expired authentication token' };
  }

  const lookupData = (await lookupRes.json()) as {
    users?: Array<{ localId?: string }>;
  };
  const uid = lookupData.users?.[0]?.localId;
  if (!uid) {
    return { ok: false, status: 401, error: 'Could not resolve user identity' };
  }

  // 2. Verify role === "admin" in Firestore using the user's own ID token (allowed by firestore.rules)
  const docRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
    {
      headers: { Authorization: `Bearer ${idToken}` },
      cache: 'no-store',
    }
  );

  if (!docRes.ok) {
    return { ok: false, status: 403, error: 'Admin profile verification failed' };
  }

  const docData = (await docRes.json()) as {
    fields?: { role?: { stringValue?: string } };
  };

  if (docData.fields?.role?.stringValue !== 'admin') {
    return { ok: false, status: 403, error: 'Admin role required' };
  }

  return { ok: true, uid };
}
