#!/usr/bin/env bash
# build-wasm.sh — Build DuckDB spatial extension for WebAssembly (wasm_mvp)
#
# Prerequisites:
#   - emsdk installed at ~/emsdk (or set EMSDK env var)
#   - vcpkg installed (set VCPKG_ROOT or VCPKG_TOOLCHAIN_PATH)
#   - cmake, ninja
#
# Usage:
#   ./scripts/build-wasm.sh
#
# Environment variables:
#   EMSDK             — emsdk root directory (default: ~/emsdk)
#   VCPKG_ROOT        — vcpkg root directory (default: ~/akk/learning/cpp/duckdb/vcpkg)
#   VCPKG_TOOLCHAIN_PATH — vcpkg cmake toolchain file (derived from VCPKG_ROOT)
#   WASM_TARGET       — wasm_mvp, wasm_eh, or wasm_threads (default: wasm_mvp)

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# --- Configuration ---
EMSDK="${EMSDK:-$HOME/emsdk}"
VCPKG_ROOT="${VCPKG_ROOT:-$HOME/akk/learning/cpp/duckdb/vcpkg}"
VCPKG_TOOLCHAIN_PATH="${VCPKG_TOOLCHAIN_PATH:-$VCPKG_ROOT/scripts/buildsystems/vcpkg.cmake}"
WASM_TARGET="${WASM_TARGET:-wasm_mvp}"

echo "=== DuckDB Spatial WASM Build ==="
echo "Repo root:          $REPO_ROOT"
echo "emsdk:              $EMSDK"
echo "vcpkg toolchain:    $VCPKG_TOOLCHAIN_PATH"
echo "WASM target:        $WASM_TARGET"
echo ""

# --- Validate environment ---
if [ ! -f "$EMSDK/emsdk_env.sh" ]; then
  echo "ERROR: emsdk not found at $EMSDK"
  echo "Install emsdk or set EMSDK environment variable."
  exit 1
fi

if [ ! -f "$VCPKG_TOOLCHAIN_PATH" ]; then
  echo "ERROR: vcpkg toolchain not found at $VCPKG_TOOLCHAIN_PATH"
  echo "Install vcpkg or set VCPKG_ROOT/VCPKG_TOOLCHAIN_PATH."
  exit 1
fi

command -v cmake >/dev/null 2>&1 || { echo "ERROR: cmake not found"; exit 1; }
command -v ninja >/dev/null 2>&1 || { echo "ERROR: ninja not found"; exit 1; }

# --- Source emsdk ---
echo "Sourcing emsdk..."
source "$EMSDK/emsdk_env.sh" 2>/dev/null || source "$EMSDK/emsdk_env.sh"
echo "emcc version: $(emcc --version | head -1)"
echo ""

# --- Initialize submodules ---
cd "$REPO_ROOT"
if [ ! -f "duckdb/CMakeLists.txt" ]; then
  echo "Initializing git submodules..."
  git submodule update --init --recursive
fi

# --- Verify DuckDB version ---
DUCKDB_VERSION=$(git -C duckdb describe --tags 2>/dev/null || git -C duckdb rev-parse --short HEAD)
echo "DuckDB submodule version: $DUCKDB_VERSION"
echo ""

# --- Run cmake configure via Makefile ---
# The Makefile sets many required flags (EXTENSION_STATIC_BUILD, WASM_LOADABLE_EXTENSIONS, etc.)
# The `emmake make` step will fail when using GEN=ninja, but the cmake configure succeeds.
echo "Running cmake configure for $WASM_TARGET..."
VCPKG_TOOLCHAIN_PATH="$VCPKG_TOOLCHAIN_PATH" \
  make "$WASM_TARGET" GEN=ninja 2>&1 || true

# Check that the build directory was created with ninja files
if [ ! -f "build/$WASM_TARGET/build.ninja" ]; then
  echo "ERROR: cmake configure failed — build.ninja not found"
  echo "Check the output above for cmake errors."
  exit 1
fi

echo ""
echo "cmake configure succeeded. Running ninja build..."
echo ""

# --- Build with ninja ---
ninja -C "build/$WASM_TARGET"

echo ""
echo "=== Build complete! ==="

# --- Show output ---
REPO_DIR="build/$WASM_TARGET/repository"
if [ -d "$REPO_DIR" ]; then
  echo "Extension artifacts:"
  find "$REPO_DIR" -name "*.duckdb_extension.wasm" -exec ls -lh {} \;
else
  echo "WARNING: No repository directory found at $REPO_DIR"
  echo "Check build/$WASM_TARGET/extension/ for .wasm files."
fi
