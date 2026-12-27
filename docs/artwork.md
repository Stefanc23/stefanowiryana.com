# Study artwork

The finished room and handheld compositions use the built-in Imagegen tool. The website supplies all interface copy, time, input, motion and interactions separately. The reference video and extracted hand frames stay outside the project. Only the resulting original illustrations ship with the site. The left grip is inferred from the right hand.

| Website asset | Use |
| --- | --- |
| `public/art/study.webp` | Wide desk and empty perch |
| `public/art/study-left.webp`, `public/art/study-right.webp` | Library and hearth beyond the desk on ultrawide displays |
| `public/art/phone-tall.webp` | Extended ceiling and desk for rotated ultrawide displays |
| `public/art/phone.webp` | Phone in portrait |
| `public/art/sideways.webp` | Phone in landscape |
| `public/art/slate.webp` | Tablet in portrait |
| `public/art/horizontal.webp` | Tablet in landscape |
| `public/art/readingNook.webp` | Character texture and social preview artwork |
| `public/art/stefano.webp` | Existing profile photo from the previous site |
| `public/logo.png` | Original unmodified signature |
| `public/art/silk.webp` | Frame rendered from the site's ribbon shader |
| `public/art/models/*.webp` | WebGL renders for thumbnails, social cards and static views |

## Project illustrations

The [model library](../src/components/terminal/objects.ts) builds geometry in Three.js. [Parts](../src/components/terminal/model-parts.ts) batches surfaces by material and gives moving assemblies their own local coordinates. The [viewer](../src/components/terminal/object-viewer.ts) controls the camera, rotation and reversible actions. The identity shield, rack, gear train and brick box are defined in [project-models.ts](../src/components/terminal/project-models.ts).

In Studio, clear the uploaded cover to display a project's selected model. Visitors can drag or press the arrow keys to rotate, click the model or its action button to interact, and press Home to reset. Reduced motion and paused scenes show the resulting pose immediately. When changing geometry, refresh the matching WebP from the resting canvas with motion paused.

## Emberwing

[Emberwing.blend](../artwork/Emberwing.blend) contains the editable sculpt, packed texture, portrait camera and 31-joint armature. The camera faces the book perch. The silhouette, horns, eye sockets, wings, articulated legs and curled tail were modeled against the younger dragon portrait. The texture uses that view for visible detail. The hidden side of the head reflects the near side across the skull plane. A depth test assigns underlying colors to surfaces hidden in the portrait. The model is optimized for the camera angles in the study.

The browser loads [emberwing.glb](../public/art/emberwing.glb) and animates the skeleton in [dragon](../src/components/terminal/dragon). The walk, jumps, tail, blinks and response to touch run in the browser. There are no baked animation tracks in the Blender file. The shader varies the lamp, window and screen light along the path. Projected shadows follow the paws and tail.

To regenerate the original sculpt from the repository root, use an isolated Python 3.13 environment with Blender’s `bpy==5.3.1` module and the `gltfpack` 1.3.0 executable. The command writes a fresh Blender file to a temporary directory so it preserves hand edits in the project. Copy that file to `artwork/` if you intend to replace the editable model.

```bash
out=$(mktemp -d)
EMBER_OUT="$out" EMBER_PREVIEW=1 python3 artwork/emberwing.py
gltfpack -cc -ce ext -kn -kv -vpf -vtf -vt 15 -i "$out/emberwing.glb" -o public/art/emberwing.glb
```
