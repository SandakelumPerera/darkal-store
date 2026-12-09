export function catalogImageSource(src?: string | null, host = process.env.NEXT_PUBLIC_CATALOG_IMAGE_HOST) {
  if (typeof src !== 'string' || !src || /[\s\\]/.test(src)) return undefined;
  if (src.startsWith('/') && !src.startsWith('//')) return src;
  if (!host) return undefined;
  try {
    const url = new URL(src);
    if (url.origin === `https://${host}` && /^\/f\/[^/]+$/.test(url.pathname) && !url.search && !url.hash
      && !url.username && !url.password) return url.href;
  } catch {
    return undefined;
  }
}
