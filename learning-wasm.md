# DuckDB Spatial — WASM Build & Demo

This document covers building the DuckDB spatial extension for WebAssembly (WASM)
and running it in a browser via a Vite dev server.

## Environment Snapshot

| Tool | Version | Notes |
|------|---------|-------|
| macOS | ARM64 (Apple Silicon) | |
| cmake | 4.2.0 | |
| ninja | 1.13.2 | |
| emsdk | 5.0.2 | Installed at `~/emsdk` |
| emcc | 5.0.2 | |
| vcpkg | 2025-11-19 | At `~/akk/learning/cpp/duckdb/vcpkg` |
| node | v22.20.0 | |
| pnpm | 10.26.2 | |
| DuckDB submodule | v1.4.3 (d1dc88f950) | **Pinned for npm compatibility** |
| @duckdb/duckdb-wasm | 1.32.0 | Embeds DuckDB v1.4.3 |

## Critical Version Compatibility Note

The `@duckdb/duckdb-wasm` npm package embeds a specific DuckDB version. The
extension ABI check requires an **exact match** between the core runtime and
the extension. If the versions don't match, `LOAD spatial` will fail with a
version mismatch error.

**Version mapping (npm → DuckDB):**

| npm @duckdb/duckdb-wasm | DuckDB version |
|-------------------------|----------------|
| 1.31.0 | v1.4.0 |
| 1.32.0 | v1.4.3 |
| 1.33.1-dev* | v1.5.0 |

There is **no published npm version for DuckDB v1.4.4**. That's why this wasm
branch pins the DuckDB submodule to v1.4.3 (the native branch uses v1.4.4).

## Prerequisites

### 1. Emscripten SDK (emsdk)

```bash
cd ~
git clone https://github.com/emscripten-core/emsdk.git
cd emsdk
./emsdk install latest
./emsdk activate latest
```

Before every wasm build session:
```bash
source ~/emsdk/emsdk_env.sh
```

### 2. vcpkg

Already set up at `~/akk/learning/cpp/duckdb/vcpkg`. The `VCPKG_TOOLCHAIN_PATH`
environment variable must point to `<vcpkg_root>/scripts/buildsystems/vcpkg.cmake`.

## Building WASM Extensions

### Quick Start

```bash
# From repo root
source ~/emsdk/emsdk_env.sh
./scripts/build-wasm.sh
```

### Manual Build Steps

```bash
# 1. Source emsdk
source ~/emsdk/emsdk_env.sh

# 2. Run cmake configure via the Makefile (sets all required flags)
VCPKG_TOOLCHAIN_PATH="$HOME/akk/learning/cpp/duckdb/vcpkg/scripts/buildsystems/vcpkg.cmake" \
  make wasm_mvp GEN=ninja

# The above will fail at the "emmake make" step because we're using Ninja.
# This is expected. The cmake configure step succeeded.

# 3. Run ninja directly to compile
ninja -C build/wasm_mvp
```

### Build Output

Extensions are produced at:
```
build/wasm_mvp/repository/v1.4.3/wasm_mvp/
├── core_functions.duckdb_extension.wasm
├── json.duckdb_extension.wasm
├── parquet.duckdb_extension.wasm
└── spatial.duckdb_extension.wasm    (~23 MB)
```

These are **extension-only** builds (`BUILD_EXTENSIONS_ONLY=1`). The DuckDB
core WASM runtime comes from the `@duckdb/duckdb-wasm` npm package.

### Build Targets

| Target | Description | Platform string |
|--------|-------------|-----------------|
| `wasm_mvp` | Minimum Viable Product WASM | `wasm_mvp` |
| `wasm_eh` | With exception handling | `wasm_eh` |
| `wasm_threads` | With threads (SharedArrayBuffer) | `wasm_threads` |

We use `wasm_mvp` for maximum browser compatibility.

### Why the Makefile Fails with GEN=ninja

The Makefile's `wasm_mvp` target does:
1. `emcmake cmake -G "Ninja" ...` — generates Ninja build files ✓
2. `emmake make -j8 -Cbuild/wasm_mvp` — tries to run `make`, but there's no
   Makefile in the build dir (only `build.ninja`) ✗

**Workaround**: Let step 1 run (ignore the step 2 error), then run
`ninja -C build/wasm_mvp` manually. The `scripts/build-wasm.sh` script
handles this automatically.

## Running the Demo

### Setup

```bash
cd demo
pnpm install

# Copy built extensions to the public directory
node scripts/copy-extensions.mjs
```

### Run

```bash
pnpm dev
```

Open http://localhost:5173 in your browser. The app will:
1. Initialize DuckDB WASM (MVP bundle)
2. Set `allow_unsigned_extensions = true` (our build is not signed)
3. Set `custom_extension_repository` to the dev server origin
4. Load the spatial extension from the local server
5. Present a query editor with a default spatial query

### How Extension Loading Works

DuckDB WASM constructs extension URLs as:
```
<custom_extension_repository>/<version_dir>/<platform>/<name>.duckdb_extension.wasm
```

For our setup:
- `version_dir` = `v1.4.3` (from `GetVersionDirectoryName()` — uses the tag for release versions)
- `platform` = `wasm_mvp`
- Full URL example: `http://localhost:5173/v1.4.3/wasm_mvp/spatial.duckdb_extension.wasm`

The `copy-extensions.mjs` script places the build artifacts at `demo/public/v1.4.3/wasm_mvp/`
so Vite serves them at the correct URL.

### Vite Configuration

Key settings in `vite.config.js`:
- `optimizeDeps.exclude: ['@duckdb/duckdb-wasm']` — prevents Vite from pre-bundling the WASM package
- `Cross-Origin-Opener-Policy: same-origin` — required for SharedArrayBuffer
- `Cross-Origin-Embedder-Policy: require-corp` — required for SharedArrayBuffer
- Custom middleware logs extension `.wasm` requests for debugging

### Demo Architecture

```
demo/
├── index.html              — UI with query editor
├── src/main.js             — DuckDB WASM init + extension loading
├── scripts/
│   └── copy-extensions.mjs — Copies build artifacts to public/
├── public/
│   └── v1.4.3/
│       └── wasm_mvp/
│           ├── spatial.duckdb_extension.wasm
│           ├── json.duckdb_extension.wasm
│           ├── parquet.duckdb_extension.wasm
│           └── core_functions.duckdb_extension.wasm
├── package.json
└── vite.config.js
```

## Troubleshooting

### "Extension version mismatch"
The DuckDB version in `@duckdb/duckdb-wasm` doesn't match the extension build.
Ensure the DuckDB submodule is checked out to the tag matching the npm package.

### "Failed to fetch extension" (404)
DuckDB is requesting the extension at the wrong URL path. Check the browser
DevTools Network tab or the Vite terminal for the exact URL being requested.
Common causes:
- `version_dir` is wrong (dev build uses commit hash instead of tag)
- Platform mismatch (app uses `wasm_eh` but extensions are `wasm_mvp`)
- `custom_extension_repository` not set

### "Unsigned extension" error
Add `SET allow_unsigned_extensions = true` before `LOAD`. Our custom build
doesn't have the DuckDB signature.

### SharedArrayBuffer not available
The COOP/COEP headers must be set. Vite config handles this for dev. For
production, your server must set:
```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

### Extension file too large / slow to load
The spatial extension is ~23 MB uncompressed. For production, consider:
- Gzip or Brotli compression on your server
- A CDN with caching
- The `wasm_eh` target may produce slightly smaller files

## Pitfalls & Lessons Learned

1. **No npm package for every DuckDB version.** The npm release cadence doesn't
   match DuckDB releases. v1.4.4 has no corresponding npm package. Always check
   `npm view @duckdb/duckdb-wasm versions` first.

2. **`make wasm_mvp GEN=ninja` fails at the build step.** This is a known issue
   when using Ninja — the Makefile calls `emmake make` but cmake generated Ninja
   files. Use `ninja -C build/wasm_mvp` after the configure step.

3. **Force the MVP bundle in the demo app.** The `selectBundle()` function may
   choose `wasm_eh` if the browser supports exception handling. Since we only
   built `wasm_mvp` extensions, force the MVP bundle explicitly.

4. **Extension URL path uses the version tag, not the commit hash** (for release
   builds). For dev builds (containing "-dev"), it uses `SourceID()` (the commit hash).

5. **`INSTALL` is a no-op in WASM.** In the browser, `INSTALL` just records
   metadata. The actual fetch happens on `LOAD`. You can skip `INSTALL` and go
   straight to `LOAD`.

6. **The build only produces extensions, not the core runtime.** The
   `BUILD_EXTENSIONS_ONLY=1` flag means only extension `.wasm` files are built.
   The DuckDB core WASM runtime must come from the npm package or be built
   separately from the `duckdb/duckdb-wasm` repo.
