# Repertica Gallery Creator

An AI-first, local-first toolkit for designing virtual exhibition spaces for Repertica Gallery. Describe your room to an AI coding agent (Codex, Claude Code or another), iterate in a navigable browser preview, and submit a portable room package for human review.

The public Creator is independent from the private Gallery implementation. No Repertica account, server credentials, or AI API key is required by the toolkit. Your chosen AI assistant may require its own subscription.

## Open Creator on your computer

Download the **HTML file** from the [latest release](https://github.com/Cesare-ml/Repertica-Gallery-Creator/releases/latest) and open it in a WebGL 2 browser. It works offline. Choose **New room** to set dimensions, wall colour, flooring and lighting. Optionally add up to three authorised images with credit and permission details. The first layout uses a shared width and preserves image proportions. The empty model remains available.

Use **Save ZIP** to keep your work. **Open ZIP** checks file integrity locally and asks you to preview the project. Open only projects you trust. **Edit current room** changes a copy, keeping the other rooms, assets and layouts. Room names are edited in the active language. Use the source toolkit below for more complex architecture or editing artwork positions. ZIPs contain original images, including metadata. Review them before sharing.

### In italiano

Scarica il **file HTML** dalla [pagina della release](https://github.com/Cesare-ml/Repertica-Gallery-Creator/releases/latest) e aprilo nel browser. Scegli **Nuova sala**, imposta le misure e prova fino a tre immagini autorizzate. Con **Salva ZIP** conservi il progetto sul dispositivo. Per riprenderlo, scegli **Apri ZIP** e poi **Modifica sala**. Le immagini inserite sono opere di prova. Il file ZIP include gli originali con i metadati. Controllali prima di condividerlo.

## Develop and author projects

Requires Git and Node.js 22.12+ (or a newer supported LTS).

```sh
git clone https://github.com/Cesare-ml/Repertica-Gallery-Creator.git
cd Repertica-Gallery-Creator
npm ci
npm run dev
```

Open the local address printed by Vite. Open a gallery by entering its slug. The default visitor view is third-person, with an elevated room camera, cutaway walls and a 1.75 m animated preview mannequin. Click the floor to walk around obstacles, an artwork to approach it, or an opening to change rooms. A luminous dotted trail marks the planned route and disappears when walking finishes or is cancelled. Select any artwork from the room list (including cutaway walls), then use Observe artwork to inspect its image and physical dimensions. W/A/S/D and arrow keys also work. Switch to first person or overview for design inspection. The default HEART demo is fictional and not endorsed by any artist.

Ask your agent to read AGENTS.md, create a gallery with `npm run new -- my-gallery`, edit its JSON and local assets, run `npm run validate -- my-gallery`, then open the preview.

```sh
npm run validate -- heart-demo
npm test
npm run portable
npm run export -- heart-demo
npm run review -- exports/heart-demo.zip
```

The portable build produces a self-contained HTML file in `exports/` with the two bundled examples. The regular Vite output in `dist/` also includes your local projects. Keep that folder private. Run `npm run portable` before the browser tests.

The export is a review ZIP in exports/. space.json is a candidate for the existing native Gallery room format. The maintainer can also explicitly approve fixed architecture, props and room profiles for the separate Creator renderer; trial artworks and sculptures are never automatically published. A room package never deploys anything. See docs/FORMAT.md and docs/CONTRIBUTING.md.

## Design principles

- AI-first: structured, documented data and CLI tools rather than a required visual editor.
- Real-world scale: meters in the scene, explicit sizes for every artwork and sculpture.
- Local preview: no login, telemetry or external art/asset URL.
- Separate reusable room templates from temporary exhibitions and sample artworks.
- Human approval, asset rights and compatibility review before publication.
- New architectural features must be integrated and tested in Gallery, not smuggled in as executable contributor code.

The Creator renderer and public navigation/visitor modules are intended to be pinned together in Gallery's Creator exhibition mode. The original native Gallery renderer remains distinct. The preview mannequin is original MIT-licensed procedural geometry, not the private Gallery avatar asset; the third-person camera uses the native Gallery room-view convention rather than an over-the-shoulder camera. Trial artworks are replaced by approved exhibition works.

## First experiment: HEART

The HEART demo is only a fictional technical example, not David's actual project and not the Gallery's virtual guide named Heart. Start the real design in a new gallery named heart.

Give your coding assistant this prompt:

> Read AGENTS.md and docs/FORMAT.md. Create my HEART gallery in a separate project called heart. Ask me about my artistic vision, build a first navigable local preview, then iterate with me. Create original geometry and sample artworks where needed. Do not copy the demo as my final design. Validate the package and show me the preview before exporting.

## Advanced design tools

The preview supports parameterized architectural objects, custom GLB/STL geometry, material colors and finish, room lighting, openings and walk-through transitions. The native Gallery profile is still intentionally narrower. The reviewed Creator exhibition mode supports the fixed architecture and room profiles of this version. All other experimental items remain review proposals.

Generate original geometry with e.g. `npm run model -- heart column cylinder 0.6 3.5 0.6`. See docs/DESIGN.md. Use the screenshot button to save the current view locally. To run the browser tests, install Chromium with `npx playwright install chromium` and run `npm run test:browser`.

MIT applies to the toolkit code and documentation, not automatically to contributed art, third-party models, project identities or trademarks.

To open a received ZIP locally without overwriting an existing design: `npm run import -- path/to/room.zip received-room`. Review it first, then open `/?gallery=received-room` in the local preview. Never open untrusted models outside a sandbox.

**Privacy:** the local build includes every gallery under public/galleries/. Do not upload or deploy dist/ if it contains private trial artworks or designs. Only share the specific reviewed package.

## Gallery experience v2

The new authoring profile supports an empty reusable template, named exhibition layouts, paired doors, outdoor scenes, interactive objects, freely placed sculptures and reviewed artwork purchase/contact links. See [the v2 contract](docs/EXPERIENCE-V2.md). Use `/?gallery=experience-demo` for the working example. Existing HEART projects remain compatible. Codex handles all commands; creators need only describe the design and inspect it in the browser.
