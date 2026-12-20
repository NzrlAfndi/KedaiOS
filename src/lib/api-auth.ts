import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser, type StaffRole } from "./session";

export async function authorize(
  allowedRoles?: StaffRole[]
): Promise<{ user: SessionUser } | { error: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      error: NextResponse.json(
        { error: "Akses ditolak untuk peran Anda." },
        { status: 403 }
      ),
    };
  }
  return { user };
}
