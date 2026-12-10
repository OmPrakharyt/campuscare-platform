import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

const DEFAULT_SETTINGS = {
  language: "en",
  emailNotifications: true,
  smsNotifications: false,
};

const prefSchema = z.object({
  settings: z.record(z.unknown()),
});

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  let pref = await db.preference.findFirst({ where: { userId: auth.user.id } });
  if (!pref) {
    pref = await db.preference.create({
      data: { userId: auth.user.id, settings: DEFAULT_SETTINGS },
    });
  }
  return NextResponse.json({ preference: pref }, { status: 200 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = prefSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid settings object required." }, { status: 400 });
    }

    const existing = await db.preference.findFirst({ where: { userId: auth.user.id } });
    const settingsJson = parsed.data.settings as object;
    const preference = existing
      ? await db.preference.update({
          where: { id: existing.id },
          data: { settings: settingsJson },
        })
      : await db.preference.create({
          data: { userId: auth.user.id, settings: settingsJson },
        });

    return NextResponse.json({ preference }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Failed to update preferences." }, { status: 500 });
  }
}
