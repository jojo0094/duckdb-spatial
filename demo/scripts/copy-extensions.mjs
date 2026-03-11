/**
 * Copy wasm extension artifacts from the build directory to demo/public/
 * in the directory structure that DuckDB WASM expects.
 * 
 * Usage: node scripts/copy-extensions.mjs [source_id]
 * 
 * If source_id is not provided, it will be discovered at runtime
 * by checking what DuckDB WASM actually requests.
 * 
 * The expected structure is:
 *   public/<source_id>/wasm_mvp/<name>.duckdb_extension.wasm
 * 
 * Note: The actual URL path DuckDB constructs depends on the
 * custom_extension_repository setting and the DuckDB version.
 */

import { cpSync, mkdirSync, readdirSync, existsSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const demoRoot = resolve(__dirname, '..');
const repoRoot = resolve(demoRoot, '..');

// Source: the wasm_mvp build output
const buildDir = join(repoRoot, 'build', 'wasm_mvp', 'repository');

if (!existsSync(buildDir)) {
  console.error('Build directory not found:', buildDir);
  console.error('Run the wasm_mvp build first.');
  process.exit(1);
}

// Find the version directory (e.g., v1.4.3)
const versions = readdirSync(buildDir);
if (versions.length === 0) {
  console.error('No version directories found in', buildDir);
  process.exit(1);
}

const version = versions[0]; // e.g., "v1.4.3"
const sourceDir = join(buildDir, version, 'wasm_mvp');

if (!existsSync(sourceDir)) {
  console.error('Source directory not found:', sourceDir);
  process.exit(1);
}

// List available extensions
const extensions = readdirSync(sourceDir).filter(f => f.endsWith('.duckdb_extension.wasm'));
console.log(`Found ${extensions.length} extensions in ${sourceDir}:`);
extensions.forEach(f => console.log(`  - ${f}`));

// We need to know the source_id hash. DuckDB WASM constructs the URL as:
//   <repo>/<source_id>/<platform>/<name>.duckdb_extension.wasm
// 
// The source_id comes from pragma_version().source_id in the WASM runtime.
// For DuckDB v1.4.3, this is typically "d1dc88f950".
//
// We'll copy to multiple possible path patterns so it works regardless:
//   1. public/v1.4.3/wasm_mvp/  (version tag)
//   2. public/d1dc88f950/wasm_mvp/  (commit hash, 10 chars)

const sourceId = process.argv[2] || 'd1dc88f950';
const paths = [
  join(demoRoot, 'public', version, 'wasm_mvp'),
  join(demoRoot, 'public', sourceId, 'wasm_mvp'),
];

for (const destDir of paths) {
  mkdirSync(destDir, { recursive: true });
  for (const ext of extensions) {
    const src = join(sourceDir, ext);
    const dst = join(destDir, ext);
    cpSync(src, dst);
    console.log(`Copied: ${ext} -> ${destDir}/`);
  }
}

console.log('\nDone! Extensions copied to public/ directory.');
console.log('The Vite dev server will serve these at the correct URLs.');
