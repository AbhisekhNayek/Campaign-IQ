import { NextResponse, type NextRequest } from "next/server";
import { accessMode } from "@/lib/access-mode";

export function middleware(request: NextRequest) {
  if (accessMode() === "demo") {
    const destination = request.nextUrl.clone();
    destination.pathname = "/demo";
    destination.search = "";
    return NextResponse.redirect(destination);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/workspace/:path*"] };
