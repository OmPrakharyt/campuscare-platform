import { NextRequest, NextResponse } from "next/server";

function getDashboardForRole(role: string): string {
  if (role === "admin") return "/admin";
  if (["staff", "department_staff", "counselor", "faculty"].includes(role)) return "/staff";
  return "/student";
}

function isStaffRole(role: string): boolean {
  return ["staff", "department_staff", "counselor", "faculty"].includes(role);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const protectedPrefixes = ["/student", "/staff", "/admin"];
  const matchedPrefix = protectedPrefixes.find((p) => pathname.startsWith(p));
  if (!matchedPrefix) return NextResponse.next();

  const cookie = req.cookies.get("campuscare_session")?.value;
  if (!cookie) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // Verify session via internal API call so HMAC + DB role are authoritative
  try {
    const sessionRes = await fetch(new URL("/api/auth/session", req.url), {
      headers: { cookie: `campuscare_session=${cookie}` },
      cache: "no-store",
    });
    if (!sessionRes.ok) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    const data = await sessionRes.json();
    const role: string = data?.user?.role || "";

    if (matchedPrefix === "/student" && role !== "student") {
      return NextResponse.redirect(new URL(getDashboardForRole(role), req.url));
    }
    if (matchedPrefix === "/staff" && !isStaffRole(role)) {
      return NextResponse.redirect(new URL(getDashboardForRole(role), req.url));
    }
    if (matchedPrefix === "/admin" && role !== "admin") {
      return NextResponse.redirect(new URL(getDashboardForRole(role), req.url));
    }

    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}

export const config = {
  matcher: ["/student/:path*", "/staff/:path*", "/admin/:path*"],
};
