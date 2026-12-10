"use client";

import Link from "next/link";
import { useSession } from "@/components/auth/SessionProvider";

export function RoleNavbar() {
  const { user, logout } = useSession();

  const role = user?.role ?? "";
  const isStaff = ["staff", "department_staff", "counselor", "faculty"].includes(role);

  return (
    <header className="w-full border-b border-slate-200 bg-white px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <Link href="/" className="font-bold text-slate-900 text-lg">
          CampusCare AI
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium text-slate-600">
          {role === "student" && (
            <>
              <Link href="/student" className="hover:text-blue-600">My Dashboard</Link>
              <Link href="/appointments" className="hover:text-blue-600">Appointments</Link>
              <Link href="/resources" className="hover:text-blue-600">Resources</Link>
            </>
          )}
          {isStaff && (
            <>
              <Link href="/staff" className="hover:text-blue-600">Staff Queue</Link>
              <Link href="/appointments" className="hover:text-blue-600">Appointments</Link>
            </>
          )}
          {role === "admin" && (
            <>
              <Link href="/admin" className="hover:text-blue-600">Admin Overview</Link>
              <Link href="/staff" className="hover:text-blue-600">Queue</Link>
            </>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-4 text-sm">
        {user ? (
          <>
            <span className="text-slate-700 font-medium">
              {user.name} <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{user.role}</span>
            </span>
            <button
              onClick={logout}
              className="px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-700"
            >
              Logout
            </button>
          </>
        ) : (
          <Link href="/login" className="px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold">
            Login
          </Link>
        )}
      </div>
    </header>
  );
}
