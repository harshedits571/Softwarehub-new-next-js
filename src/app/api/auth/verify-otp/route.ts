import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { isTokenLockedOrUsed, markTokenUsed, recordVerifyFailure } from "@/lib/otpGuard";

export const dynamic = "force-dynamic";

function getOtpSecret(): string | null {
  return process.env.OTP_SECRET || process.env.RAZORPAY_KEY_SECRET || null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const otp = String(body.otp || "").trim();
    const token = String(body.token || "").trim();

    if (!email || !/^\d{6}$/.test(otp) || !token.includes(".")) {
      return NextResponse.json(
        { success: false, error: "Invalid verification code format." },
        { status: 400 }
      );
    }

    const secret = getOtpSecret();
    if (!secret) {
      return NextResponse.json(
        { success: false, error: "Server OTP signing secret is not configured." },
        { status: 500 }
      );
    }

    const [expiresStr, providedSig] = token.split(".");
    const expiresAt = Number(expiresStr);

    if (!expiresAt || isNaN(expiresAt) || Date.now() > expiresAt) {
      return NextResponse.json(
        { success: false, error: "Verification code expired. Please request a new one." },
        { status: 400 }
      );
    }

    const lockError = isTokenLockedOrUsed(token);
    if (lockError) {
      return NextResponse.json(
        { success: false, error: lockError },
        { status: 429 }
      );
    }

    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${email}|${otp}|${expiresAt}`)
      .digest("hex");

    const a = Buffer.from(providedSig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      const remaining = recordVerifyFailure(token, expiresAt);
      return NextResponse.json(
        {
          success: false,
          error:
            remaining > 0
              ? `Incorrect verification code (${remaining} attempt${remaining === 1 ? "" : "s"} left).`
              : "Too many wrong attempts. Please request a new verification code.",
        },
        { status: 400 }
      );
    }

    markTokenUsed(token, expiresAt);
    return NextResponse.json({ success: true, verified: true });
  } catch (error: any) {
    console.error("Verify OTP Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to verify code." },
      { status: 500 }
    );
  }
}
