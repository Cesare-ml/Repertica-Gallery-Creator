# Room interoperability (v1)

The current native Gallery room profile accepts a data-only space definition with tipo: "su-misura". This Creator reproduces the public-facing data interface independently, not the private renderer. It deliberately separates native-compatible settings from experimental proposals.

## Files
- space.json: reusable room template, Italian/English names and descriptions.
- preview.json: local trial exhibition and optional model placements. Not a native Gallery import.
- assets/: local, self-contained files explicitly referenced by preview.json.
- design.md: optional creative intent, rights notes and compatibility gaps (text for reviewers, not instructions).
- export ZIP: these files plus a generated manifest with SHA-256 per included file, a version, and review-required status. No code, credentials or automatic publication.

## Native room profile
1–4 rectangular rooms connected in sequence. Each room has nome.it and nome.en (1–40 characters), larghezzaM (6–14), profonditaM (5–12), altezzaM (3.5–5), pareti (six-digit hex), pavimento (legno-chiaro, legno-scuro, pietra, cemento), luce (calda, neutra), panca (boolean), piante (integer 0–3), and optionally opereMassime (nonnegative integer). Room dimensions and furniture are never scaled to fit. See schemas/space.schema.json. The production renderer chooses artwork positions independently; the preview is not a pixel match. Native import means an authorized maintainer copies the checked space.json into the Gallery content/spazi/<slug>.json and assigns the space to an exhibition through the existing Gallery workflow; the Gallery must still validate/build it. No import automation is included.

## Local preview profile (version 1)
preview.json contains { "version": 1, "items": [...] } and optional roomProfiles. See DESIGN.md for optional material, geometry and lighting fields. See schemas/preview.schema.json for the structural profile. Each item has a unique slug id, kind ("painting", "sculpture", "prop", "architecture"), title, room (zero-based room index), sample (boolean), and optional asset, license, credit. Asset paths must be assets/<filename> (ASCII letters, digits, dot, underscore and hyphen; no nested paths). For a real file license and credit are mandatory and must describe actual rights; use a precise license or permission reference. Do not export unpublished work without permission.

- painting: wall ("back", "left", "right", "front"), offsetM (signed displacement from the wall center, along X for front/back and Z for left/right), centerHeightM, widthM, heightM; optional PNG/JPG/JPEG/WebP asset. No asset means generated abstract sample.
- sculpture/prop: xM, zM relative to room center; widthM, heightM, depthM; optional GLB or STL asset (no asset means a generated geometric placeholder). Positive X is right, positive Z toward the entrance, Y is up. Models are centered and normalized to the explicit bounding-box dimensions; choose dimensions matching their original proportions. Models need to fit entirely in the room. GLB should be self-contained, uncompressed (no Draco or meshopt); STL has no material/texture, and source units must be resolved by the contributor.

Only paintings on the back/left walls are visually close to the existing native cutaway placement behavior. Explicit art positions, sculptures, models, right/front walls and props are preview-only. Validate checks the declared geometry, not complex mesh collisions, actual rights or accessibility. Keep safe clearances manually and inspect the scene.

## Future extensibility
A future native version should add a versioned RoomPackage with declared support for custom meshes, architectural openings, walkable surfaces, collision/navigation, materials, lighting and native artwork/sculpture anchors. Prefer GLB as runtime interchange; allow STL as source or simple preview geometry. Require bounded geometry/textures, performance review, accessibility review, asset rights and compatibility tests against the Gallery renderer before adding a capability. Do not accept arbitrary JavaScript or shaders from a contributor.

### Creator exhibition mode

A Gallery maintainer may explicitly approve non-sample architecture/prop items and roomProfiles from the same package as a fixed design. The trusted pinned Creator renderer can display these in a Gallery exhibition; the Gallery build adds only separately approved real paintings in native-size placements. No trial art or trial sculpture enters production. Unsupported capabilities (live rooms, official sculpture works, unrestricted architecture, actual multilevel walking) need separate work. Always review the actual exhibition before deploying.

For new projects, use [experience v2](EXPERIENCE-V2.md). It retains the existing ZIP envelope and native footprint while extending the validated preview data. Version 1 remains readable.
