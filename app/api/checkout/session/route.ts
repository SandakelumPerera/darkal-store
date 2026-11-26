import { NextResponse, type NextRequest } from 'next/server';
import { issueGuestSession, readGuestSession, guestCheckoutCookie, guestCookieOptions } from '@/lib/guest-checkout-security';
import { consumeGuestLimit, guestNetworkIdentity } from '@/lib/guest-order-rate-limit';
import { OrderApiError } from '@/lib/order-errors';
import { assertGuestWriteOrigin, orderResponse, orderResponseHeaders } from '@/lib/order-http';

export function POST(request: NextRequest) {
  return orderResponse(async () => {
    assertGuestWriteOrigin(request);
    await consumeGuestLimit('checkout-session', guestNetworkIdentity(request), 120, 60 * 1000);
    try {
      const current = readGuestSession(request);
      return NextResponse.json({ authenticated: true, expiresAt: current.expiresAt }, { headers: orderResponseHeaders });
    } catch (error) {
      if (!(error instanceof OrderApiError && error.status === 401)) throw error;
    }
    const session = issueGuestSession();
    const response = NextResponse.json({ authenticated: true, expiresAt: session.expiresAt }, { headers: orderResponseHeaders });
    response.cookies.set(guestCheckoutCookie, session.token, guestCookieOptions);
    return response;
  });
}
