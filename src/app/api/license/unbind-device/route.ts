import { NextRequest, NextResponse } from "next/server";
import { adminFirestore } from "@/utils/firebase-admin";
import { firestore } from "@/utils/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { licenseId, machineId, idToken } = body;

    const authHeader = req.headers.get("authorization");
    const token =
      idToken ||
      (authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "");

    if (!token || !licenseId || !machineId) {
      return NextResponse.json(
        { success: false, error: "Authentication token, licenseId, and machineId are required." },
        { status: 400 }
      );
    }

    // Verify Firebase ID token via Identity Toolkit so only the verified account owner can unbind
    const apiKey =
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
      "AIzaSyDzibjyt9Bun_gmONZTKK_HQ6E0jrrRIjo";
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
      }
    );
    const lookupData = await lookupRes.json();
    const verifiedEmail = lookupData?.users?.[0]?.email
      ? String(lookupData.users[0].email).trim().toLowerCase()
      : "";

    if (!lookupRes.ok || !verifiedEmail) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Invalid or expired session. Please sign in again." },
        { status: 401 }
      );
    }

    // Fetch license document
    let licData: any = null;
    if (adminFirestore) {
      const snap = await adminFirestore.collection("licenses").doc(licenseId).get();
      if (snap.exists) licData = snap.data();
    }
    if (!licData) {
      const snap = await getDoc(doc(firestore, "licenses", licenseId));
      if (snap.exists()) licData = snap.data();
    }

    if (!licData) {
      return NextResponse.json(
        { success: false, error: "License not found." },
        { status: 404 }
      );
    }

    // Strict ownership check
    const ownerEmail = String(licData.customerEmail || "").trim().toLowerCase();
    if (!ownerEmail || ownerEmail !== verifiedEmail) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Only the license owner can unbind devices." },
        { status: 403 }
      );
    }

    const currentDevices: any[] = Array.isArray(licData.devices)
      ? licData.devices
      : Array.isArray(licData.boundMachines)
      ? licData.boundMachines
      : [];

    const updatedDevices = currentDevices.filter((d: any) => {
      const dId = d.machineId || d.machineGuid || d.id;
      return dId !== machineId;
    });

    const payload = {
      devices: updatedDevices,
      boundMachines: updatedDevices,
      activatedMachines: updatedDevices.length,
    };

    if (adminFirestore) {
      await adminFirestore.collection("licenses").doc(licenseId).update(payload);
    } else {
      await updateDoc(doc(firestore, "licenses", licenseId), payload);
    }

    return NextResponse.json({
      success: true,
      devices: updatedDevices,
      activatedMachines: updatedDevices.length,
    });
  } catch (err: any) {
    console.error("unbind-device error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to unbind device." },
      { status: 500 }
    );
  }
}
