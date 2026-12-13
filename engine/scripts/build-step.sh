#!/usr/bin/env bash
# Build the STEP module: ./build-step.sh → .work/build-step/dist/step.{mjs,wasm}
# OpenCASCADE goes into .work/deps-step (engine/step/deps), built once.
source "$(dirname "$0")/common.sh"
fetch_orca
ensure_toolchain_image
in_toolchain "
  set -e
  if [ ! -f /work/deps-step/lib/cmake/occt/OpenCASCADEConfig.cmake ]; then
    emcmake cmake -S engine/step/deps -B /work/build-deps-step -G Ninja \
      -DDEPS_PREFIX=/work/deps-step -DDEPS_DOWNLOAD_DIR=/work/dl -DORCA_SOURCE_DIR=/work/orca-src
    cmake --build /work/build-deps-step
  fi
  emcmake cmake -S engine/step -B /work/build-step -G Ninja -DCMAKE_BUILD_TYPE=Release \
    -DDEPS_PREFIX=/work/deps-step -DCMAKE_CXX_COMPILER_LAUNCHER=ccache
  cmake --build /work/build-step -- -j\${ENGINE_JOBS:-6}
"
