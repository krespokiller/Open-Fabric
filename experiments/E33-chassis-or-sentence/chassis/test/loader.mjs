// Lets Node run the TypeScript of the example as Next.js resolves it: "@/", no extensions, packages of the example.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../example/', import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (/^(@\/|\.)/.test(specifier) && !/\.(ts|mjs|js|json)$/.test(specifier) && !context.parentURL?.includes('/node_modules/')) {
      const base = specifier.startsWith('@/') ? new URL(specifier.slice(2), root) : new URL(specifier, context.parentURL);
      const file = [`${base}.ts`, `${base}/index.ts`].find((url) => existsSync(fileURLToPath(url)));
      if (file) return next(file, context);
    }
    if (/^[a-z]/.test(specifier) && !specifier.startsWith('node:') && context.parentURL && !context.parentURL.includes('/example/')) {
      return next(specifier, { ...context, parentURL: new URL('package.json', root).href });
    }
    return next(specifier, context);
  },
});
