# Creative design tools

The browser is the preview, not a mandatory editor. The AI edits the gallery data. The user can explore and request changes in natural language.

- Native room dimensions and finishes live in space.json.
- In preview.json, kind "architecture" or "prop" describes fixed architecture/dressing; "painting" and "sculpture" describe trial exhibition content. These remain review proposals. Every object can set an optional color, roughness, metalness, and (for non-paintings) shape, yM, rotationDeg and solid. A model asset overrides the shape. Shapes: box, cylinder, sphere, cone, torus, arch. Dimensions are meters; yM is elevation of the base. Rotated geometry has a conservative collision footprint. Do not use solid:false for an obstacle a visitor must not walk through.
- Optional roomProfiles is an array of {room, ceiling, floorColor, wallColor, lightColor, lightIntensity, skylight}. ceiling and skylight are booleans; colors are six-digit hex; lightIntensity is 0–5. Skylight approximates natural light, not a solar simulation. An open ceiling works for a cutaway concept. Room profiles are preview-only.
- Neighboring rooms have a passage in the back/front wall; enter it on foot to transition to the adjacent room. Room buttons are also available. Walls, furniture and solid objects have collision bounds. Free-form models may represent curved walls or custom scenery but the walking area remains rectangular and single-level per room. Design multi-level concepts as separate rooms with stairs as visual geometry; actual elevation navigation requires a further engine capability.
- npm run model -- <gallery> <name> <shape> <widthM> <heightM> <depthM> generates an ASCII STL in assets/. Use the same dimensions in preview.json and record your actual rights/credit. STL is geometry only; for full materials prefer a self-contained uncompressed GLB. The generator does not require Blender or external APIs.
- The screenshot button saves a PNG of the current view. For visual QA use eye-level and overview shots of every room. Browser tests check basic rendering and controls, not architectural quality.
- Gallery's administrator can choose native-only import or approve Creator-mode fixed architecture and lighting/material profiles (non-sample architecture/prop items). Creator-mode uses the same pinned rendering engine and approved real paintings; preview paintings, sculptures and sample decor are excluded. Live visits, the virtual guide Heart, official sculpture artworks, genuinely arbitrary walkable geometry and multi-level navigation require further native/renderer capabilities. Nothing is published automatically.

## Visitor review
The default third-person cutaway uses a temporary luminous route and a destination ring, computed from the actual collision-safe path. All paintings and sculptures in the room remain selectable through the artwork list even when their wall is cut away. The observation dialog shows the decoded painting image without cropping and the declared dimensions; sculpture entries show dimensions, not a separate 3D inspection view. This is a local review interface, not a new package feature. Production may use a separately licensed canonical avatar while the public toolkit uses its original procedural visitor.

New projects can use the experience v2 profile; see [EXPERIENCE-V2.md](EXPERIENCE-V2.md) for connected indoor/outdoor scenes, separate layouts and interactions.

## Reviewing a project in the browser

Use **Choose project** to list local galleries by name, folder and room count. The development server refreshes this list when you open it. A built preview contains the projects present when it was built. A standalone HTML release includes only its bundled examples. To diagnose a missing entry during development, enter the folder name manually and review the reported errors.

- Use the language switch to choose English or Italian. Room names use the translations in the project. Exhibition titles, artwork titles and book contents appear as written by the author.
- Select a room to jump there. To follow the route on foot, click a door in third person or walk through it with WASD or the arrow keys. Select **First person** and drag to turn. On touch screens use the on-screen arrows in first person. **Overview** pauses walking.
- In version 2 projects, compare the empty template with each named layout. The artwork list counts the works that loaded in the current room. Review any loading warnings and the credits for supplied files.
- During local development, links preserve the project, room (starting at 1), view, language and layout. For example, open `/?gallery=experience-demo&layout=first-exhibition&room=2&view=third&lang=it` to review the garden. The recipient needs the same local files.
- A new room or an opened ZIP stays in memory. Choose the interface language before opening it. Save the ZIP before refreshing, switching projects or closing the page.
