#!/usr/bin/env bash
set -euo pipefail

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
build_type="${BUILD_TYPE:-Release}"
build_dir="${BUILD_DIR:-${root_dir}/build/${build_type}}"
make_target="release"
if [[ "${build_type}" == "Debug" ]]; then
  make_target="debug"
elif [[ "${build_type}" == "RelWithDebInfo" ]]; then
  make_target="relassert"
fi

require_cmd() {
  local name="$1"
  if ! command -v "$name" >/dev/null 2>&1; then
    echo "Missing required tool: ${name}" >&2
    return 1
  fi
}

require_cmd cmake
require_cmd ninja
require_cmd clang
require_cmd vcpkg

if [[ -z "${VCPKG_ROOT:-}" ]]; then
  if command -v vcpkg >/dev/null 2>&1; then
    vcpkg_path="$(command -v vcpkg)"
    VCPKG_ROOT="$(cd "$(dirname "${vcpkg_path}")/.." && pwd)"
    export VCPKG_ROOT
  fi
fi

if [[ -z "${VCPKG_ROOT:-}" ]]; then
  echo "VCPKG_ROOT is not set; set it to your vcpkg install root." >&2
  exit 1
fi

toolchain_file="${VCPKG_ROOT}/scripts/buildsystems/vcpkg.cmake"
if [[ ! -f "${toolchain_file}" ]]; then
  echo "vcpkg toolchain not found at: ${toolchain_file}" >&2
  exit 1
fi

if [[ ! -d "${root_dir}/duckdb/.git" || ! -d "${root_dir}/extension-ci-tools/.git" ]]; then
  echo "Initializing submodules..."
  git -C "${root_dir}" submodule update --init --recursive
fi

if [[ -n "${DUCKDB_GIT_VERSION:-}" ]]; then
  echo "Checking out DuckDB ${DUCKDB_GIT_VERSION}"
  git -C "${root_dir}/duckdb" checkout "${DUCKDB_GIT_VERSION}"
fi

mkdir -p "${build_dir}"

make -C "${root_dir}" ${make_target} \
  GEN=ninja \
  VCPKG_TOOLCHAIN_PATH="${toolchain_file}"

echo "Build complete: ${root_dir}/build/${make_target}"
echo "compile_commands.json: ${root_dir}/build/${make_target}/compile_commands.json"
