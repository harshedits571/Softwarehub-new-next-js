import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import dns from "dns/promises";
import nodemailer from "nodemailer";
import { checkSendOtpLimit } from "@/lib/otpGuard";

export const dynamic = "force-dynamic";

const BLOCKED_EMAIL_DOMAINS = new Set([
  "localhost",
  "localhost.com",
  "localhost.localdomain",
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "invalid",
  "mailinator.com",
  "yopmail.com",
  "tempmail.com",
  "temp-mail.org",
  "10minutemail.com",
  "guerrillamail.com",
  "sharklasers.com",
  "trashmail.com",
  "dispostable.com",
  "getnada.com",
  "throwawaymail.com",
]);

async function hasValidMailServer(email: string): Promise<boolean> {
  const domain = email.split("@")[1]?.toLowerCase() || "";
  if (!domain || !domain.includes(".") || BLOCKED_EMAIL_DOMAINS.has(domain)) {
    return false;
  }
  try {
    const mx = await dns.resolveMx(domain);
    return Array.isArray(mx) && mx.length > 0;
  } catch {
    return false;
  }
}

function getOtpSecret(): string | null {
  return process.env.OTP_SECRET || process.env.RAZORPAY_KEY_SECRET || null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "Creator")
      .replace(/[\r\n<>"]/g, "")
      .trim()
      .slice(0, 80) || "Creator";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const domainValid = await hasValidMailServer(email);
    if (!domainValid) {
      return NextResponse.json(
        {
          success: false,
          error: "Please use a real personal email address (fake or temporary domains are not allowed).",
        },
        { status: 400 }
      );
    }

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const rateCheck = checkSendOtpLimit(email, clientIp);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many OTP requests. Please wait ${Math.ceil((rateCheck.retryAfterSec || 60) / 60)} minute(s) and try again.`,
        },
        { status: 429 }
      );
    }

    const secret = getOtpSecret();
    if (!secret) {
      return NextResponse.json(
        { success: false, error: "Server OTP signing secret is not configured." },
        { status: 500 }
      );
    }

    const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD;
    const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
    const smtpPort = Number(process.env.SMTP_PORT || 465);

    if (!smtpUser || !smtpPass) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Email service is not configured yet. Add GMAIL_USER and GMAIL_APP_PASSWORD (or SMTP_HOST, SMTP_USER, SMTP_PASS) to your environment variables.",
        },
        { status: 500 }
      );
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
    const signature = crypto
      .createHmac("sha256", secret)
      .update(`${email}|${otp}|${expiresAt}`)
      .digest("hex");

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: `"HarshEdits" <${smtpUser}>`,
      to: email,
      subject: `${otp} is your HarshEdits verification code`,
      text: `Hi ${name},\n\nYour HarshEdits verification code is: ${otp}\n\nThis code expires in 10 minutes.\n\nIf you didn't request this, you can safely ignore this email.`,
      html: `
        <div style="background:#141415;color:#ededed;padding:32px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
          <div style="max-width:460px;margin:0 auto;background:#19191b;border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:28px;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:20px;">
              <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#4f8df5;"></span>
              <strong style="font-size:15px;color:#ededed;">HarshEdits</strong>
              <span style="margin-left:auto;font-size:11px;color:#85858b;">softwarehubs.in</span>
            </div>
            <h2 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#ededed;">Verify your email</h2>
            <p style="margin:0 0 22px;font-size:13px;line-height:1.6;color:#a1a1a6;">
              Hi ${name.replace(/[<>&"]/g, "")}, enter this 6-digit code to finish creating your HarshEdits account:
            </p>
            <div style="background:#141415;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:18px;text-align:center;margin-bottom:20px;">
              <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:8px;color:#4f8df5;">${otp}</span>
            </div>
            <p style="margin:0;font-size:12px;color:#85858b;">
              This code expires in 10 minutes. If you did not request it, you can ignore this email.
            </p>
          </div>
        </div>
      `,
    });

    return NextResponse.json({
      success: true,
      token: `${expiresAt}.${signature}`,
    });
  } catch (error: any) {
    console.error("Send OTP Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to send verification email. Please try again." },
      { status: 500 }
    );
  }
}
