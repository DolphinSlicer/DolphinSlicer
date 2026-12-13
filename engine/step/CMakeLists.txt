# The STEP module: OpenCASCADE's STEP reader and mesher → step.{mjs,wasm} in ${CMAKE_BINARY_DIR}/dist.
# Single-threaded; loaded by the app only when a STEP file is opened.
# Configure via engine/scripts/build-step.sh (inside the toolchain container).
cmake_minimum_required(VERSION 3.24)
project(dolphin_step CXX)

set(DEPS_PREFIX "" CACHE PATH "OpenCASCADE prefix (engine/step/deps)")
if(NOT DEPS_PREFIX OR NOT EMSCRIPTEN)
  message(FATAL_ERROR "Configure with emcmake and DEPS_PREFIX")
endif()
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
# Must match engine/deps (the same exception-handling model in every object).
string(APPEND CMAKE_CXX_FLAGS " -fwasm-exceptions -sSUPPORT_LONGJMP=wasm")
list(APPEND CMAKE_FIND_ROOT_PATH ${DEPS_PREFIX})

set(OpenCASCADE_DIR ${DEPS_PREFIX}/lib/cmake/occt)
find_package(OpenCASCADE REQUIRED)

add_executable(step step_module.cpp)
set_target_properties(step PROPERTIES SUFFIX ".mjs" RUNTIME_OUTPUT_DIRECTORY ${CMAKE_BINARY_DIR}/dist)
target_include_directories(step SYSTEM PRIVATE ${OpenCASCADE_INCLUDE_DIR})
# The toolkits libslic3r links for STEP (Orca's src/libslic3r/CMakeLists.txt), less the ones
# only SVG import and the CAD tab use; the linker drops what step_module.cpp never reaches.
target_link_libraries(step PRIVATE TKDESTEP TKDE TKXCAF TKXSBase TKVCAF TKCAF TKLCAF TKCDF TKMesh
                      TKBRep TKTopAlgo TKGeomAlgo TKGeomBase TKG3d TKG2d TKMath TKernel TKShHealing
                      TKBO TKPrim TKBool TKService)
target_link_options(step PRIVATE
  -O3 -fwasm-exceptions -sSUPPORT_LONGJMP=wasm
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createStepModule -sENVIRONMENT=web,worker,node
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sMAXIMUM_MEMORY=4GB -sABORTING_MALLOC=0
  -sSTACK_SIZE=8MB -sFORCE_FILESYSTEM=1
  "-sEXPORTED_FUNCTIONS=_step_read,_step_size,_step_error,_malloc,_free"
  "-sEXPORTED_RUNTIME_METHODS=FS,ccall,UTF8ToString,HEAPU8"
)
