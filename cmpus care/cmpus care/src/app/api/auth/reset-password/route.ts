import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const resetSchema = z.object({
  email: z.string().trim().email(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email required." }, { status: 400 });
    }

    const user = await db.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      select: { id: true, email: true },
    });

    if (user) {
      const token = crypto.randomBytes(24).toString("hex");
      console.info(`[PasswordReset] Stub token generated for ${user.email}: ${token}`);
    }

    return NextResponse.json({
      success: true,
      message: "If an account exists for that email, a reset token has been generated.",
    });
  } catch {
    return NextResponse.json({ error: "Unable to process reset request." }, { status: 500 });
  }
}
