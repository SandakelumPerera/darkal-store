import { NextResponse } from 'next/server';
import { quoteCart } from '@/lib/cart-pricing';
import { readCartQuotationJson } from '@/lib/cart-quotation-http';
import { CartQuotationError } from '@/lib/cart-validation';

const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request) {
  try {
    const quotation = await quoteCart(await readCartQuotationJson(request));
    return NextResponse.json({ quotation }, { headers });
  } catch (error) {
    if (error instanceof CartQuotationError) {
      return NextResponse.json(
        {
          code: error.issues[0]?.code ?? 'invalidRequest',
          error: error.message,
          issues: error.issues,
        },
        { status: error.status, headers },
      );
    }
    return NextResponse.json(
      { code: 'requestFailed', error: 'Cart quotation failed.' },
      { status: 500, headers },
    );
  }
}
