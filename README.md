# Klip.

Klip is a personal workspace for saving and organizing links.

## Run the design preview

Prerequisites are Node.js 20.9 or later and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Use `npm run build` for a production build and `npm run typecheck` to check TypeScript.

## Phase 2 checkpoint

The preview includes a responsive dashboard, folder cards, recent links, URL validation, a save form, duplicate detection, collection creation, basic search, and favorites. Use Ctrl+K or Cmd+K to open search. Use the arrow keys and Enter to open a result.

Example links and collections appear on first load. New links, collections, and favorites are saved in browser local storage. Clearing that storage resets the preview. The clipboard button is subject to browser permission and direct paste is available.

The preview uses Next.js App Router, React, TypeScript, Tailwind CSS, Lucide, and locally bundled Space Grotesk and Inter. The folder colors identify collections, the black borders and offset shadows distinguish controls, and the mobile navigation keeps save and search within reach.

Supabase, accounts, metadata retrieval, editing and moving bookmarks, advanced collection management, archive/trash, import/export, and PWA support are later phases. The checkpoint has no deployed service.
