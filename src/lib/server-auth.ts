/**
 * Server-side helpers to verify Firebase ID tokens via Identity Toolkit & Firestore REST.
 * Works natively on Cloud Run without needing a static service-account JSON key.
 */
export async function verifyUserRequest(
  request: Request
): Promise<
  | { ok: true; uid: string; email: string; idToken: string }
  | { ok: false; status: number; error: string }
> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;

  if (!projectId || !apiKey || apiKey === 'your-api-key') {
    return { ok: true, uid: 'preview-user', email: 'preview@masogames.cl', idToken: '' };
  }

  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { ok: false, status: 401, error: 'Falta token de autorización' };
  }
  const idToken = match[1].trim();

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
    return { ok: false, status: 401, error: 'Token de sesión inválido o expirado' };
  }

  const lookupData = (await lookupRes.json()) as {
    users?: Array<{ localId?: string; email?: string }>;
  };
  const user = lookupData.users?.[0];
  if (!user?.localId) {
    return { ok: false, status: 401, error: 'No se pudo verificar la identidad del usuario' };
  }

  return {
    ok: true,
    uid: user.localId,
    email: user.email || '',
    idToken,
  };
}

export async function verifyAdminRequest(
  request: Request
): Promise<{ ok: true; uid: string } | { ok: false; status: number; error: string }> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;

  if (!projectId || !apiKey || apiKey === 'your-api-key') {
    return { ok: true, uid: 'preview-admin' };
  }

  const userCheck = await verifyUserRequest(request);
  if (!userCheck.ok) return userCheck;

  const docRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/users/${encodeURIComponent(userCheck.uid)}`,
    {
      headers: { Authorization: `Bearer ${userCheck.idToken}` },
      cache: 'no-store',
    }
  );

  if (!docRes.ok) {
    return { ok: false, status: 403, error: 'No se pudo verificar el perfil de administrador' };
  }

  const docData = (await docRes.json()) as {
    fields?: { role?: { stringValue?: string } };
  };

  if (docData.fields?.role?.stringValue !== 'admin') {
    return { ok: false, status: 403, error: 'Se requiere rol de administrador' };
  }

  return { ok: true, uid: userCheck.uid };
}
