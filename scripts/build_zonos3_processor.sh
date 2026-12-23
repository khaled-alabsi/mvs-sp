#!/usr/bin/env bash
# Builds Zyphra's ZONOS3-Mini server for the processor (servers/ggml of its source), for a Linux computer with no NVIDIA card.
# It needs curl, patch, a C++ compiler, cmake, ninja, Rust's cargo and git (Zyphra's build looks for git and calls it for nothing).
#
# Usage: scripts/build_zonos3_processor.sh <folder>
# Then set in settings/playbook.local.json, under narration.zonos3:
#   "sourceDir": "<folder>/source", "serverProgram": "<folder>/zonos3-server"
set -euo pipefail

[ $# -eq 1 ] || { echo "usage: $0 <folder>" >&2; exit 2; }
mkdir -p "$1"
target_dir="$(cd "$1" && pwd)"
source_dir="$target_dir/source"

# the commits the voice was tried with; ggml's and the text normaliser's are the ones Zyphra's source names
SOURCE_COMMIT=aaa1a9887046592759f950d60931141ff759a5ed
GGML_COMMIT=a05c9922613c6a2230dbb1d0de679519ecafb4f0
TEXTNORM_COMMIT=bc3157c0e213bed7ee608c36c4e102f76994383b

# fetch_archive <repository> <commit> <folder>: unpacks one commit of a GitHub repository into the folder
fetch_archive() {
  mkdir -p "$3"
  curl -fsSL "https://github.com/$1/archive/$2.tar.gz" | tar xz --strip-components=1 -C "$3"
}

fetch_archive Zyphra/ZONOS3-Mini "$SOURCE_COMMIT" "$source_dir"
fetch_archive ggml-org/ggml "$GGML_COMMIT" "$source_dir/servers/ggml/ggml"
fetch_archive Zyphra/zyphra-textnorm "$TEXTNORM_COMMIT" "$source_dir/third_party/zyphra-textnorm"

# Zyphra's patches add functions to ggml that a processor build calls too. Its own build applies them with git, which an
# unpacked archive has not, so they are applied here and taken away, and the build finds none left to apply.
for patch_path in "$source_dir"/servers/ggml/patches/*.patch; do
  patch -p1 -s -d "$source_dir/servers/ggml/ggml" < "$patch_path"
  rm "$patch_path"
done

# GGML_NATIVE=OFF: the program must also run on another computer than the one that builds it, so the instructions are named:
# AVX2, FMA, F16C and BMI2, which Intel's processors have since 2013 and AMD's since 2017
cmake -S "$source_dir/servers/ggml" -B "$target_dir/build" -G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF \
  -DGGML_NATIVE=OFF -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON -DGGML_BMI2=ON
cmake --build "$target_dir/build" --target zonos3-server
cp "$target_dir/build/zonos3-server" "$target_dir/zonos3-server"
rm -r "$target_dir/build"
echo "built $target_dir/zonos3-server"
