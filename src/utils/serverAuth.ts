import { NextRequest } from "next/server";
import { adminAuth, adminFirestore } from "./firebase-admin";

export interface VerifiedCaller {
  uid: string;
  email: string;
  idToken: string;
}

export async function verifyBearerUser(req: Request | NextRequest): Promise<VerifiedCaller | null> {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  // 1. Prefer Firebase Admin SDK when configured
  if (adminAuth) {
    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      return {
        uid: decoded.uid,
        email: (decoded.email || "").toLowerCase(),
        idToken,
      };
    } catch {
      return null;
    }
  }

  // 2. Fallback to Firebase Identity Toolkit token lookup
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const user = data?.users?.[0];
    if (!user?.localId) return null;

    return {
      uid: user.localId,
      email: (user.email || "").toLowerCase(),
      idToken,
    };
  } catch {
    return null;
  }
}

export async function getCallerProfile(uid: string, idToken?: string): Promise<Record<string, any> | null> {
  if (adminFirestore) {
    try {
      const snap = await adminFirestore.collection("users").doc(uid).get();
      return snap.exists ? snap.data() || null : null;
    } catch {
      return null;
    }
  }

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return null;

  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`,
      {
        headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const docData = await res.json();
    const fields = docData?.fields;
    if (!fields) return null;

    const purchasedMap: Record<string, boolean> = {};
    const purchasedFields = fields.purchased?.mapValue?.fields;
    if (purchasedFields) {
      for (const [k, v] of Object.entries<any>(purchasedFields)) {
        purchasedMap[k] = Boolean(v?.booleanValue);
      }
    }

    return {
      role: fields.role?.stringValue || "customer",
      isCreatorApproved: Boolean(fields.isCreatorApproved?.booleanValue),
      isPaid: Boolean(fields.isPaid?.booleanValue),
      isBanned: Boolean(fields.isBanned?.booleanValue),
      purchased: purchasedMap,
    };
  } catch {
    return null;
  }
}

export async function requireAdmin(req: Request | NextRequest): Promise<VerifiedCaller | null> {
  const caller = await verifyBearerUser(req);
  if (!caller) return null;

  const adminEnvEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEnvEmail && caller.email === adminEnvEmail) {
    return caller;
  }

  const profile = await getCallerProfile(caller.uid, caller.idToken);
  if (profile?.role === "admin" || profile?.role === "sub-admin") {
    return caller;
  }

  return null;
}

export async function requireCreatorOrAdmin(req: Request | NextRequest): Promise<VerifiedCaller | null> {
  const caller = await verifyBearerUser(req);
  if (!caller) return null;

  const adminEnvEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEnvEmail && caller.email === adminEnvEmail) {
    return caller;
  }

  const profile = await getCallerProfile(caller.uid, caller.idToken);
  if (profile?.role === "admin" || (profile?.role === "creator" && profile?.isCreatorApproved)) {
    return caller;
  }

  return null;
}
