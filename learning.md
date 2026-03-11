# DuckDB Spatial Build Notes (vcpkg + Ninja)

## Environment snapshot
- DuckDB CLI: v1.4.4 (Andium) 6ddac802ff
- Built DuckDB (repo submodule): v1.4.4-dev175 a56ccd8040
- CMake: 4.2.0
- Ninja: 1.13.2
- Clang: Apple clang 16.0.0
- vcpkg: 2025-11-19-da1f056dc0775ac651bea7e3fbbf4066146a55f3

## New machine checklist (macOS)
- Install Xcode Command Line Tools: `xcode-select --install`
- Install vcpkg and set `VCPKG_ROOT`
- Install CMake and Ninja
- Confirm `clang` is available (`clang --version`)
- If using Homebrew OpenSSL, export `OPENSSL_ROOT_DIR=$(brew --prefix openssl)`

## New machine checklist (Linux)
- Install build tools: `build-essential`, `cmake`, `ninja-build`, `clang`
- Install vcpkg and set `VCPKG_ROOT`
- Install OpenSSL dev headers (`libssl-dev` on Debian/Ubuntu)

## Standard build (native)
```bash
./scripts/build.sh
```

## Where outputs land
- Built DuckDB: `build/release/duckdb`
- Loadable spatial extension: `build/release/extension/spatial/spatial.duckdb_extension`
- compile_commands.json: `build/release/compile_commands.json`

## Common issues
- Missing `VCPKG_ROOT`: set it to your vcpkg install root.
- Missing CLT or clang: install Xcode CLT (macOS) or clang package (Linux).
- OpenSSL not found on macOS: set `OPENSSL_ROOT_DIR` to brew prefix.

## Compatibility notes
- Extension loadability depends on DuckDB version/commit compatibility.
- Current CLI: v1.4.4 (Andium) 6ddac802ff
- Built DuckDB: v1.4.4-dev175 a56ccd8040
- `duckpgq` community extension failed to download for `a56ccd8040` (404).
- If load fails, align build to the exact DuckDB commit for the CLI.
