import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('access_token')?.value ||
                request.headers.get('authorization')?.split(' ')[1];

  const { pathname } = request.nextUrl;

  // Public paths
  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/students/login')
  ) {
    return NextResponse.next();
  }

  // Student pages redirect to student login
  if (pathname.startsWith('/students/') && !token) {
    const url = new URL('/students/login', request.url);
    return NextResponse.redirect(url);
  }

  // Protected paths
  if (!token) {
    const url = new URL('/login', request.url);
    url.searchParams.set('from', pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/teacher/:path*', '/student/:path*', '/students/:path*', '/admin/:path*'],
};
