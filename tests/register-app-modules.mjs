import { registerHooks } from 'node:module';

// Node's test runner needs the same source alias and static image shape as Next.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') {
      return nextResolve('next/dist/compiled/server-only/empty.js', context);
    }
    if (specifier === 'next/server') {
      return nextResolve('next/server.js', context);
    }
    if (specifier === 'next/cache') {
      return nextResolve(new URL('./helpers/next-cache.mjs', import.meta.url).href, context);
    }
    if (specifier.startsWith('@/')) {
      const path = specifier.slice(2);
      const url = new URL('../' + (path.endsWith('.webp') ? path : path + '.ts'), import.meta.url);
      return { url: url.href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.webp')) {
      return { format: 'module', source: 'export default { src: ' + JSON.stringify(url) + ' };', shortCircuit: true };
    }
    if (url.endsWith('.ts')) return nextLoad(url, { ...context, format: 'module-typescript' });
    return nextLoad(url, context);
  },
});
