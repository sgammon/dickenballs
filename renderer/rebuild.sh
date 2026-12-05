#!/bin/sh
# Rebuild the checked-in module with Zig 0.15.2.
set -eu
cd "$(dirname "$0")"
scratch=$(mktemp -d)
trap 'rm -f "$scratch/minih264e.h" "$scratch/minimp4.h"; rmdir "$scratch"' EXIT
curl -fsSL https://raw.githubusercontent.com/lieff/minih264/fb3fa2faf21d588b39ab68999a919940abe301a5/minih264e.h -o "$scratch/minih264e.h"
curl -fsSL https://raw.githubusercontent.com/lieff/minimp4/741a704744895416258daef4a789965c528130c2/minimp4.h -o "$scratch/minimp4.h"
zig cc -target wasm32-wasi -O3 -DNDEBUG -I"$scratch" -mexec-model=reactor -Wl,--strip-all -Wl,--export=begin -Wl,--export=encode -Wl,--export=finish -Wl,--export=output -Wl,--max-memory=67108864 encoder.c mux.c -o encoder.wasm
