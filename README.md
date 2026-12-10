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

The Phase 2 checkpoint had no deployed service. See the current capabilities below.

## Phase 3 workspace

The local workspace adds link editing and details, notes, tags, manual progress, collection nesting, filtered and sorted views, bulk moving, favorites, archive, trash with restore and permanent deletion, and saved list/grid/compact preferences. On mobile, Collections and Profile open screens with a workspace section selector.

Collection deletion can move its links to Unsorted or Trash. Its immediate subfolders move up one level. Link restoration preserves whether a link was previously archived. Phase 2 data is readable with no manual migration.

Settings currently cover local display and link-opening preferences. Supabase, sign-in, cloud synchronization, automatic metadata and PWA support remain future work.
