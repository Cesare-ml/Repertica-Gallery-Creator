# Submit a room

Create a project with npm run new -- your-slug. Keep private work local. Validate it, tour it, and record any limitations in design.md. Export with npm run export -- your-slug.

Share the resulting ZIP privately with the Repertica maintainer or fork the public repo and open a PR containing only your own gallery directory, if you want the design public. A ZIP is a proposal, not authorization to publish or a finished exhibition. Do not include rights-restricted assets in a public PR.

Maintainer review:

Run `npm run review -- path/to/package.zip` to check the review manifest, declared data, referenced assets and hashes without extracting or executing the archive. This is only preliminary validation; do not treat a successful result as proof of safety or rights.
- Inspect the manifest, verify hashes and size limits, reject unexpected entries, symlinks, executable content and traversal paths. Do not extract untrusted ZIPs directly into the Gallery repo.
- Verify author permission, artwork rights, asset source and attribution. Inspect geometry, materials and textures in a sandbox.
- Validate the native room against Gallery's current schema; preview in the actual Gallery runtime and run its tests. Check layout, collision, performance on desktop/mobile and accessibility.
- If the concept contains unsupported features, agree on a native capability change or request revision; never silently publish a reduced design as if complete.
- Import the room definition separately from production artworks, and publish only through the existing authorized Gallery process after explicit owner approval.

The Creator repository contains no automatic publishing or live-service credentials. The separate Gallery administrator can import the native template or explicitly approve a Creator-mode design in Gestionale → Stanze → Gallerie della community. Code contributions (renderer/tooling) and room contributions are separate review tracks.

The HEART demo is fictional. Do not use it to imply endorsement. The owner of a submitted design retains its artwork and model rights unless they expressly license them; MIT only covers the Creator toolkit.

To inspect the full visual proposal, use `npm run import -- path/to/room.zip reviewed-room` in an isolated Creator checkout, then start the preview and open the new slug. It will refuse to overwrite existing galleries. This is separate from native Gallery approval.
