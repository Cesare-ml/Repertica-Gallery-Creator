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

Open the local address printed by Vite. Open a gallery by entering its slug. Use W/A/S/D or arrow keys to walk, drag to look around, and the room buttons to move between rooms. The default ART demo is fictional and not endorsed by any artist.

Ask your agent to read AGENTS.md, create a gallery with `npm run new -- my-gallery`, edit its JSON and local assets, run `npm run validate -- my-gallery`, then open the preview.

```sh
npm run validate -- art-demo
npm test
npm run build
npm run export -- art-demo
npm run review -- exports/art-demo.zip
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
