import { NextResponse, type NextRequest } from "next/server";

/** Barreira leve: sem cookie de sessão, vai para /login. A verificação assinada ocorre no servidor (exigirSessao). */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/login") || pathname.startsWith("/_next") || pathname === "/favicon.ico") return NextResponse.next();
  if (!req.cookies.get("sessao")) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}
export const config = { matcher: ["/((?!api).*)"] };
