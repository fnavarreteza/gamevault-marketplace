import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip Next.js internals, API routes, and static assets
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Redirect any legacy /en or /en/* routes to /es
  if (pathname === '/en' || pathname.startsWith('/en/')) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(/^\/en/, '/es');
    return NextResponse.redirect(url);
  }

  if (pathname === '/es' || pathname.startsWith('/es/')) {
    return NextResponse.next();
  }

  // Redirect root and any unprefixed paths to /es
  const url = request.nextUrl.clone();
  url.pathname = `/es${pathname === '/' ? '' : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next|api|.*\\..*).*)'],
};
