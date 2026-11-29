import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest } from '@/lib/admin-auth';

import { routing } from './utils/i18n/routing';

const internationalize = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (
    !/^\/(?:en|ar)\/admin(?:\/|$)/.test(pathname) &&
    await isAdminRequest(request)
  ) {
    const locale = pathname.startsWith('/ar') ? 'ar' : 'en';
    const destination = request.nextUrl.clone();
    destination.pathname = `/${locale}/admin`;
    destination.search = '';
    destination.searchParams.set(
      'signoutTo',
      `${pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(destination);
  }
  return internationalize(request);
}

export const config = {
  matcher: ['/((?!api|trpc|_next|_vercel|.*\\..*).*)'],
};
