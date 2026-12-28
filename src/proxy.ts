import { NextResponse, type NextRequest } from "next/server";
import {
  DOOR_COOKIE,
  doorCookieOptions,
  doorPass,
  ENTRY_PATH,
  isDoorPass,
  isEntryKey,
} from "@/lib/server/admin-door";
import { findAccessToken } from "@/lib/server/auth";
import { hasDatabase } from "@/lib/server/db";

/** Hides the admin panel: strangers get the same 404 as for any unknown address. */
export async function proxy(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const pathname = decoded(request.nextUrl.pathname);
  if (!/^\/admin(?![\w-])/i.test(pathname)) return NextResponse.next();

  if (pathname.startsWith(ENTRY_PATH) && isEntryKey(pathname.slice(ENTRY_PATH.length))) {
    const response = NextResponse.redirect(new URL("/admin/login", request.url));
    response.cookies.set(DOOR_COOKIE, doorPass()!, doorCookieOptions);
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }

  if (isDoorPass(request.cookies.get(DOOR_COOKIE)?.value)) return NextResponse.next();

  // Invited admins arrive from the email and have not been here before.
  if (pathname === "/admin/set-password" && (await isLiveLink(searchParams.get("token")))) {
    return NextResponse.next();
  }

  // No such page exists, so Next.js answers as it does for any mistyped address.
  return NextResponse.rewrite(new URL("/page-not-found", request.url));
}

/** "/%61dmin" reaches the same page as "/admin". */
function decoded(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

async function isLiveLink(token: string | null): Promise<boolean> {
  if (!token || token.length > 100 || !hasDatabase()) return false;
  try {
    return (await findAccessToken(token)) !== null;
  } catch (err) {
    console.error("[admin] link not checked:", (err as { code?: string }).code ?? "unknown error");
    return false;
  }
}

// Browsers can download this pattern with the site's scripts, so it must not name
// the panel. It leaves out the home page, API, assets and project photos for speed.
export const config = { matcher: "/((?!api/|_next/|projects/).+)" };
