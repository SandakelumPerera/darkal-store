import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { uploadThingImageHost } from './config/uploadthing';

const withNextIntl = createNextIntlPlugin('./utils/i18n/request.ts');
const imageHost = uploadThingImageHost();

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_CATALOG_IMAGE_HOST: imageHost ?? '' },
  images: {
    remotePatterns: imageHost ? [{ protocol: 'https', hostname: imageHost, pathname: '/f/*', search: '' }] : [],
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
      // Observe deployment-configured maps and legacy remote catalog images before enforcement.
      { key: 'Content-Security-Policy-Report-Only', value: [
        "default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'none'",
        "form-action 'self'", "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'"),
        "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:" + (imageHost ? ` https://${imageHost}` : ''), "font-src 'self'",
        "connect-src 'self'" + (process.env.NODE_ENV === 'production' ? '' : ' ws://localhost:3000 ws://127.0.0.1:3000'),
        'frame-src https://www.google.com https://maps.google.com',
      ].join('; ') },
    ] }];
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default withNextIntl(nextConfig);
