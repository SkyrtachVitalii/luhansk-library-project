/** @jest-environment node */

import fs from 'node:fs';
import path from 'node:path';
import { headerMenuItems } from '@/config/menus';
// eslint-disable-next-line no-restricted-imports
import {
  adminMenuItems,
  managerMenuItems,
} from '@/features/admin/config/admin-menus';

const SRC_ROOT = path.resolve(process.cwd(), 'src');

function collectTsFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(fullPath));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

function extractImportSpecifiers(content: string): string[] {
  const specifiers: string[] = [];
  const staticImportRegex =
    /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynamicImportRegex =
    /(?:import|require|jest\.mock)\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

  for (const regex of [staticImportRegex, dynamicImportRegex]) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(content)) !== null) {
      specifiers.push(match[1]);
    }
  }

  return specifiers;
}

function toPosixRelative(filePath: string): string {
  return path.relative(SRC_ROOT, filePath).split(path.sep).join('/');
}

function resolvesInside(
  fromFile: string,
  specifier: string,
  targetSubpath: string,
): boolean {
  if (specifier.startsWith(`@/${targetSubpath}`)) {
    return true;
  }

  if (specifier.startsWith('.')) {
    const resolved = path.resolve(path.dirname(fromFile), specifier);
    const rel = path.relative(SRC_ROOT, resolved).split(path.sep).join('/');
    return rel === targetSubpath || rel.startsWith(`${targetSubpath}/`);
  }

  return false;
}

describe('Admin panel architecture boundaries', () => {
  const allSourceFiles = collectTsFiles(SRC_ROOT).filter(
    (file) => toPosixRelative(file) !== 'architecture.boundary.test.ts',
  );

  it('prevents public and shared files from importing features/admin', () => {
    const violations: string[] = [];

    for (const file of allSourceFiles) {
      const rel = toPosixRelative(file);
      const isAdminZone =
        rel.startsWith('app/admin/') || rel.startsWith('features/admin/');
      if (isAdminZone) continue;

      const content = fs.readFileSync(file, 'utf8');
      for (const specifier of extractImportSpecifiers(content)) {
        if (resolvesInside(file, specifier, 'features/admin')) {
          violations.push(`${rel} -> ${specifier}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('prevents manager and shared admin files from importing features/admin/users', () => {
    const violations: string[] = [];
    const managerOrSharedPrefixes = [
      'features/admin/shared/',
      'features/admin/content/',
      'features/admin/media/',
      'features/admin/calendar/',
      'features/admin/config/',
      'features/admin/store/',
      'app/admin/all-posts/',
      'app/admin/add-post/',
      'app/admin/edit-post/',
      'app/admin/media/',
      'app/admin/calendar/',
    ];
    const managerExactFiles = new Set([
      'app/admin/layout.tsx',
      'app/admin/page.tsx',
    ]);

    for (const file of allSourceFiles) {
      const rel = toPosixRelative(file);
      const isRestricted =
        managerExactFiles.has(rel) ||
        managerOrSharedPrefixes.some((prefix) => rel.startsWith(prefix));
      if (!isRestricted) continue;

      const content = fs.readFileSync(file, 'utf8');
      for (const specifier of extractImportSpecifiers(content)) {
        if (resolvesInside(file, specifier, 'features/admin/users')) {
          violations.push(`${rel} -> ${specifier}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('disables background prefetching for admin links and excludes user management from managerMenuItems', () => {
    const headerAdminItem = headerMenuItems.find((item) => item.id === 'admin');
    expect(headerAdminItem).toBeDefined();
    expect(headerAdminItem?.prefetch).toBe(false);
    expect(headerAdminItem?.allowedRoles).toEqual(['admin', 'manager']);

    for (const item of [...adminMenuItems, ...managerMenuItems]) {
      expect(item.prefetch).toBe(false);
    }

    const managerHasUserRoutes = managerMenuItems.some(
      (item) =>
        item.href.startsWith('/admin/all-users') ||
        item.href.startsWith('/admin/edit-user'),
    );
    expect(managerHasUserRoutes).toBe(false);
  });
});
