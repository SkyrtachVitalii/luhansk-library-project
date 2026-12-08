import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const APP_MANIFEST_ROOT = path.resolve(process.cwd(), '.next', 'server', 'app');

const MANAGER_ACCESSIBLE_ROUTES = new Set([
  '/admin/page',
  '/admin/all-posts/page',
  '/admin/add-post/page',
  '/admin/edit-post/[id]/page',
  '/admin/media/page',
  '/admin/calendar/page',
]);

function collectManifestFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectManifestFiles(fullPath));
    } else if (entry.name.endsWith('_client-reference-manifest.js')) {
      files.push(fullPath);
    }
  }

  return files;
}

function normalizeChunkPath(chunk) {
  const raw = typeof chunk === 'string' ? chunk : chunk?.path;
  if (typeof raw !== 'string') return null;
  return raw.replace(/^\/_next\//, '');
}

function collectEntryChunks(entryMap) {
  const chunks = new Set();
  if (!entryMap || typeof entryMap !== 'object') return chunks;

  for (const list of Object.values(entryMap)) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const normalized = normalizeChunkPath(item);
      if (normalized) chunks.add(normalized);
    }
  }

  return chunks;
}

function loadRouteManifest(filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  sandbox.__RSC_MANIFEST = {};

  vm.runInNewContext(code, sandbox, { filename: filePath });

  const entries = Object.entries(sandbox.__RSC_MANIFEST || {});
  if (entries.length === 0) {
    throw new Error(`Manifest ${filePath} did not register any route entry`);
  }

  const [routeKey, manifest] = entries[0];
  return { routeKey, manifest };
}

function main() {
  if (!fs.existsSync(APP_MANIFEST_ROOT)) {
    console.error(
      `[check:bundle-isolation] Missing ${APP_MANIFEST_ROOT}. Run "npm run build" first.`,
    );
    process.exit(1);
  }

  const manifestFiles = collectManifestFiles(APP_MANIFEST_ROOT);
  if (manifestFiles.length === 0) {
    console.error(
      '[check:bundle-isolation] No *_client-reference-manifest.js files found.',
    );
    process.exit(1);
  }

  const routes = manifestFiles.map(loadRouteManifest);
  const publicRoutes = [];
  const adminRoutes = [];
  const managerRoutes = [];

  const nonAdminClientChunks = new Set();
  const adminFeatureChunks = new Set();

  for (const route of routes) {
    const isAdminRoute = route.routeKey.startsWith('/admin');
    if (isAdminRoute) {
      adminRoutes.push(route);
      if (MANAGER_ACCESSIBLE_ROUTES.has(route.routeKey)) {
        managerRoutes.push(route);
      }
    } else {
      publicRoutes.push(route);
    }

    const clientModules = route.manifest?.clientModules || {};
    for (const [moduleId, meta] of Object.entries(clientModules)) {
      const isAdminModule = moduleId.includes('features/admin');
      const chunks = Array.isArray(meta?.chunks) ? meta.chunks : [];

      for (const rawChunk of chunks) {
        const chunk = normalizeChunkPath(rawChunk);
        if (!chunk) continue;

        if (isAdminModule) {
          adminFeatureChunks.add(chunk);
        } else {
          nonAdminClientChunks.add(chunk);
        }
      }
    }
  }

  const adminExclusiveChunks = new Set(
    [...adminFeatureChunks].filter((chunk) => !nonAdminClientChunks.has(chunk)),
  );

  const violations = [];

  for (const route of publicRoutes) {
    const clientModules = route.manifest?.clientModules || {};
    for (const moduleId of Object.keys(clientModules)) {
      if (moduleId.includes('features/admin')) {
        violations.push(
          `[Public route ${route.routeKey}] includes admin client module: ${moduleId}`,
        );
      }
    }

    const entryJs = collectEntryChunks(route.manifest?.entryJSFiles);
    const entryCss = collectEntryChunks(route.manifest?.entryCSSFiles);

    for (const chunk of [...entryJs, ...entryCss]) {
      if (adminExclusiveChunks.has(chunk)) {
        violations.push(
          `[Public route ${route.routeKey}] references admin-exclusive chunk: ${chunk}`,
        );
      }
    }
  }

  for (const route of managerRoutes) {
    const clientModules = route.manifest?.clientModules || {};
    for (const moduleId of Object.keys(clientModules)) {
      if (moduleId.includes('features/admin/users')) {
        violations.push(
          `[Manager route ${route.routeKey}] includes admin-only users module: ${moduleId}`,
        );
      }
    }
  }

  if (violations.length > 0) {
    console.error('[check:bundle-isolation] Bundle isolation violations found:');
    for (const violation of violations) {
      console.error(`  - ${violation}`);
    }
    process.exit(1);
  }

  console.log(
    `[check:bundle-isolation] OK — verified ${publicRoutes.length} public routes, ${managerRoutes.length} manager routes, ${adminRoutes.length} total admin routes (${adminExclusiveChunks.size} admin-exclusive chunks isolated, 0 leaks).`,
  );
}

main();
