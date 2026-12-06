# OpenCASCADE for the STEP module, installed into its own prefix (DEPS_PREFIX, /work/deps-step) so
# the engine's dependency set and its caches stay as they are. Same version, options and patch as
# Orca's deps/OCCT/OCCT.cmake with SLIC3R_CAD off, plus the Emscripten flags of engine/deps.
# Configure via engine/scripts/build-step.sh (inside the toolchain container).
cmake_minimum_required(VERSION 3.24)
project(dolphin_step_deps NONE)
include(ExternalProject)

set(DEPS_PREFIX "" CACHE PATH "Install prefix")
set(DEPS_DOWNLOAD_DIR "" CACHE PATH "Shared download cache")
set(ORCA_SOURCE_DIR "" CACHE PATH "OrcaSlicer checkout (for the OCCT patch)")
if(NOT DEPS_PREFIX OR NOT DEPS_DOWNLOAD_DIR OR NOT ORCA_SOURCE_DIR OR NOT EMSCRIPTEN)
  message(FATAL_ERROR "Configure with emcmake, DEPS_PREFIX, DEPS_DOWNLOAD_DIR and ORCA_SOURCE_DIR")
endif()
include(ProcessorCount)
ProcessorCount(NPROC)
if(NOT "$ENV{DEPS_JOBS}" STREQUAL "")
  set(NPROC $ENV{DEPS_JOBS})
endif()

# The same exception-handling model as the module (engine/deps uses the same flags).
set(WASM_FLAGS "-fwasm-exceptions -sSUPPORT_LONGJMP=wasm")

ExternalProject_Add(dep_OCCT
  URL https://github.com/Open-Cascade-SAS/OCCT/archive/refs/tags/V8_0_1.zip
  URL_HASH SHA256=7c033d917ee8f040c0512d289dcc5f02c148889d5bac17c3e25639accb44f0da
  DOWNLOAD_DIR ${DEPS_DOWNLOAD_DIR}/OCCT
  DOWNLOAD_EXTRACT_TIMESTAMP ON
  INSTALL_DIR ${DEPS_PREFIX}
  # Orca's patch: BRepMesh triangulates cone faces whose seam pcurve is slightly tilted.
  # DEVIATION (ours, 0001): no signal conversion (setjmp) under Emscripten.
  PATCH_COMMAND patch -p1 -l -i ${ORCA_SOURCE_DIR}/deps/OCCT/0001-BRepMesh-seam-pcurve-at-edge-parameter.patch
        COMMAND patch -p1 -i ${CMAKE_CURRENT_SOURCE_DIR}/0001-OCCT-no-signal-conversion-under-Emscripten.patch
  CMAKE_ARGS
    -G Ninja
    -DCMAKE_TOOLCHAIN_FILE:FILEPATH=${CMAKE_TOOLCHAIN_FILE}
    -DCMAKE_BUILD_TYPE:STRING=Release
    -DCMAKE_INSTALL_PREFIX:PATH=${DEPS_PREFIX}
    -DCMAKE_POLICY_VERSION_MINIMUM=3.10
    -DCMAKE_C_FLAGS:STRING=${WASM_FLAGS}
    -DCMAKE_CXX_FLAGS:STRING=${WASM_FLAGS}
    -DCMAKE_C_COMPILER_LAUNCHER:STRING=ccache
    -DCMAKE_CXX_COMPILER_LAUNCHER:STRING=ccache
    -DCMAKE_CXX_STANDARD=17
    -DBUILD_LIBRARY_TYPE=Static
    -DINSTALL_DIR_LAYOUT=Unix -DINSTALL_DIR_BIN=bin/occt -DINSTALL_DIR_LIB=lib/occt
    -DINSTALL_DIR_INCLUDE=include/occt -DINSTALL_DIR_CMAKE=lib/cmake/occt
    -DUSE_TK=OFF -DUSE_TBB=OFF -DUSE_FREETYPE=OFF -DUSE_FFMPEG=OFF -DUSE_VTK=OFF
    -DBUILD_DOC_Overview=OFF -DBUILD_MODULE_ApplicationFramework=OFF -DBUILD_MODULE_Draw=OFF
    -DBUILD_MODULE_FoundationClasses=OFF -DBUILD_MODULE_ModelingAlgorithms=OFF
    -DBUILD_MODULE_ModelingData=OFF -DBUILD_MODULE_Visualization=OFF
    # DEVIATION: no OpenGL/GLES, RapidJSON, Draco or OpenVR (nothing in the module draws or
    # reads glTF; OCCT's WebAssembly build would look for them).
    -DUSE_OPENGL=OFF -DUSE_GLES2=OFF -DUSE_RAPIDJSON=OFF -DUSE_DRACO=OFF -DUSE_OPENVR=OFF
  BUILD_COMMAND   ${CMAKE_COMMAND} --build . -- -j${NPROC}
  INSTALL_COMMAND ${CMAKE_COMMAND} --build . --target install
)
