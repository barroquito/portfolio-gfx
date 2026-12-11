#!/usr/bin/env bash
# Raw Blender GLB -> web GLB: KTX2 textures (UASTC only for normals) + Meshopt geometry.
# Needs the `ktx` CLI (KTX-Software 4.4+). Usage: tools/compress-turntable.sh RAW.glb OUT.glb
set -euo pipefail
G="npx -y @gltf-transform/cli@4.5.1"
tmp=$(mktemp -d)
$G optimize "$1" "$tmp/a.glb" --compress false --texture-compress false --join false --flatten false  # keep PLATTER / TONEARM_PIVOT animatable
# roughness/metal and groove normals read fine at lower res; this is most of the byte budget
$G resize "$tmp/a.glb" "$tmp/a1.glb" --pattern "turntable_orm" --width 1024 --height 1024
$G resize "$tmp/a1.glb" "$tmp/a2.glb" --pattern "vinyl_normal" --width 512 --height 512
$G uastc "$tmp/a2.glb" "$tmp/b.glb" --slots normalTexture --level 2 --rdo
$G etc1s "$tmp/b.glb" "$tmp/c.glb" --slots "{baseColorTexture,metallicRoughnessTexture}" --quality 255
$G meshopt "$tmp/c.glb" "$2"
rm -rf "$tmp"
