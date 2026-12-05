import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE_NAME,
  createSignedAdminToken,
  getAdminAuthSecrets,
  verifyAdminPassword,
} from "@/platform/auth/admin";
import {
  consumeUsageQuota,
  extractClientIdentifier,
} from "@/platform/auth/rate-limit";
import { RateLimitError, UnauthorizedError, ValidationError } from "@/platform/errors";
import { handleApiError } from "@/platform/http/api";

const loginSchema = z.object({
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Password is required");
    }

    const { cookieSecret, adminPassword, hourlyCap } = getAdminAuthSecrets();
    const clientKey = extractClientIdentifier(request.headers);

    const quota = await consumeUsageQuota(
      {
        action: "admin_login",
        clientKey,
        windowMs: 60 * 60 * 1000,
        maxPerClient: hourlyCap,
      },
      cookieSecret
    );

    if (!quota.allowed) {
      throw new RateLimitError(
        "Too many admin login attempts. Please wait and try again later.",
        3600
      );
    }

    if (!verifyAdminPassword(parsed.data.password, adminPassword)) {
      throw new UnauthorizedError("Invalid admin password");
    }

    const token = createSignedAdminToken(cookieSecret);
    const response = NextResponse.json({ authenticated: true }, { status: 200 });
    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
