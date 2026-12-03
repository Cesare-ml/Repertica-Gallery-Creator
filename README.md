# Repertica Gallery Creator

An AI-first, local-first toolkit for designing virtual exhibition spaces for Repertica Gallery. Describe your room to an AI coding agent (Codex, Claude Code or another), iterate in a navigable browser preview, and submit a portable room package for human review.

The public Creator is independent from the private Gallery implementation. No Repertica account, server credentials, or AI API key is required by the toolkit. Your chosen AI assistant may require its own subscription.

## Quick start

Requires Git and Node.js 22.12+ (or a newer supported LTS).

```sh
git clone https://github.com/Cesare-ml/Repertica-Gallery-Creator.git
cd Repertica-Gallery-Creator
npm install
npm run dev
```

Open the local address printed by Vite. Open a gallery by entering its slug. Use W/A/S/D or arrow keys to walk, drag to look around, and the room buttons to move between rooms. The default HEART demo is fictional and not endorsed by any artist.

Ask your agent to read AGENTS.md, create a gallery with `npm run new -- my-gallery`, edit its JSON and local assets, run `npm run validate -- my-gallery`, then open the preview.

```sh
npm run validate -- heart-demo
npm test
npm run build
npm run export -- heart-demo
npm run review -- exports/heart-demo.zip
```

The export is a review ZIP in exports/. Only space.json is a candidate for the existing native Gallery room format; preview art, sculpture and custom props are proposals, not automatically supported in production. A room package never deploys anything. See docs/FORMAT.md and docs/CONTRIBUTING.md.

## Design principles

- AI-first: structured, documented data and CLI tools rather than a required visual editor.
- Real-world scale: meters in the scene, explicit sizes for every artwork and sculpture.
- Local preview: no login, telemetry or external art/asset URL.
- Separate reusable room templates from temporary exhibitions and sample artworks.
- Human approval, asset rights and compatibility review before publication.
- New architectural features must be integrated and tested in Gallery, not smuggled in as executable contributor code.

The creator's standalone renderer is a design preview, not a pixel-identical copy of the Gallery runtime.

## First experiment: HEART

The HEART demo is only a fictional technical example, not David's actual project and not the Gallery's virtual guide named Heart. Start the real design in a new gallery named heart.

Give your coding assistant this prompt:

> Read AGENTS.md and docs/FORMAT.md. Create my HEART gallery in a separate project called heart. Ask me about my artistic vision, build a first navigable local preview, then iterate with me. Create original geometry and sample artworks where needed. Do not copy the demo as my final design. Validate the package and show me the preview before exporting.

## Advanced design tools

The preview supports parameterized architectural objects, custom GLB/STL geometry, material colors and finish, room lighting, openings and walk-through transitions. The native Gallery profile is still intentionally narrower. Experimental items are included in the review ZIP and never silently installed as native features.

Generate original geometry with e.g. `npm run model -- heart column cylinder 0.6 3.5 0.6`. See docs/DESIGN.md. Use the screenshot button to save the current view locally. To run the browser tests, install Chromium with `npx playwright install chromium` and run `npm run test:browser`.

MIT applies to the toolkit code and documentation, not automatically to contributed art, third-party models, project identities or trademarks.

To open a received ZIP locally without overwriting an existing design: `npm run import -- path/to/room.zip received-room`. Review it first, then open `/?gallery=received-room` in the local preview. Never open untrusted models outside a sandbox.
