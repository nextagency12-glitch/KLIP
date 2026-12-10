# Klip.

Klip is a personal workspace for saving and organizing links.

## Run the design preview

Prerequisites are Node.js 22 or later and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Use `npm run build` for a production build and `npm run typecheck` to check TypeScript.

## Phase 2 checkpoint

The preview includes a responsive dashboard, folder cards, recent links, URL validation, a save form, duplicate detection, collection creation, basic search, and favorites. Use Ctrl+K or Cmd+K to open search. Use the arrow keys and Enter to open a result.

A new browser workspace starts empty, with only the Unsorted collection. New links, collections, and favorites are saved in browser local storage. Clearing that storage resets the preview. The clipboard button is subject to browser permission and direct paste is available.

The preview uses Next.js App Router, React, TypeScript, Tailwind CSS, Lucide, and locally bundled Space Grotesk and Inter. The folder colors identify collections, the black borders and offset shadows distinguish controls, and the mobile navigation keeps save and search within reach.

The Phase 2 checkpoint had no deployed service. See the current capabilities below.

## Phase 3 workspace

The local workspace adds link editing and details, notes, tags, manual progress, collection nesting, filtered and sorted views, bulk moving, favorites, archive, trash with restore and permanent deletion, and saved list/grid/compact preferences. On mobile, Collections and Settings open screens with a workspace section selector.

Collection deletion can move its links to Unsorted or Trash. Its immediate subfolders move up one level. Link restoration preserves whether a link was previously archived. Phase 2 data is readable with no manual migration.

Settings cover display and link-opening preferences. Phase 4 adds optional cloud accounts.

## Phase 4 setup with Supabase

1. Create or select a Supabase project. Apply `supabase/migrations/202612100001_create_workspaces.sql` to that project with the SQL Editor or linked Supabase CLI.
2. Copy `.env.example` to `.env.local`. Fill in the project URL and publishable key. Keep service-role keys out of the application.
3. Enable the Email provider in Supabase Auth. Set the Auth Site URL and allowed redirects to the origins where Klip runs, including `http://localhost:3000` for local testing. For Google, configure the Google provider in Supabase and set `NEXT_PUBLIC_KLIP_GOOGLE_AUTH=true`.
4. Restart development or rebuild the deployment. Open Settings and select **Sign in to sync**.

Browser mode stays available before sign-in. A new cloud workspace starts empty except for Unsorted. When this browser already has a saved workspace, **Copy browser workspace** is available until the account makes its first cloud save. The copy is explicit and leaves the browser data in place. Use **Refresh from cloud** in Settings to pull changes from another session. A stale revision blocks saves until the latest copy is reloaded. Failed cloud writes keep the previous saved workspace and display an error. Cloud editing requires a connection.

Supabase stores links, folders, tags, and preferences together in a versioned JSONB document with one RLS-protected row per user. This supports atomic changes across the workspace and keeps the existing browser format. Individual searchable database tables and live subscriptions are future work. A workspace is limited to 4 MiB, 10,000 links, and 1,000 collections.

When saving a YouTube video, Klip can suggest its title using YouTube oEmbed. The server only accepts a video ID and requests a fixed provider origin, rejects redirects, and limits response size, time, and upstream requests per process. Other websites and unavailable videos use the editable domain fallback. Preview images and generic page metadata remain future work.

Run `npm test` to verify the migration against embedded PostgreSQL, including cross-account isolation and stale revisions.

## Phase 5 portability and PWA

Open **Settings → Import and export** to download Klip JSON, CSV, or browser bookmark HTML. JSON exports folder settings, link notes, tags, and progress. CSV keeps the folder path for each link and also exports notes, tags, favorites, and progress. HTML is intended for browser bookmark managers and keeps titles, URLs, and nested folder names. Trash is excluded from export. Imports merge into your current workspace, leave preferences in place, and skip duplicate URLs and invalid records. Preview counts appear before any change. The import file limit is 8 MiB.

In a production build on HTTPS or localhost, Klip installs a service worker to cache the app shell. After the first successful online visit, browser-mode links and collections remain available offline. Opening external websites and saving cloud workspaces still require a connection. Supabase requests and personal workspace data are outside the service worker cache. Use **Install Klip** in Settings if supported, or use your browser’s install menu.

Operating systems and browsers that support Web Share Target can send URLs to the installed app. Shared links open the save form for confirmation. Manual paste remains available. Use Ctrl+K or Cmd+K to search and Alt+N to open the save form.

## Phase 6 quality assurance

Run the production build and automated checks from a checkout without cloud configuration when testing the local workspace.

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm run build
npm run typecheck
npm test
npm run test:e2e
```

The browser suite checks keyboard navigation and focus, axe accessibility results on Home, Search, and Settings, bookmark archive and restore, and the import preview at 320 px. The service-worker offline test runs in Chromium. Select an engine with `npm run test:e2e -- --project=chromium`. The database test uses embedded PostgreSQL.

Cloud release verification requires a configured staging Supabase project and two test accounts. Verify sign-in, password reset, cross-account isolation, refresh on a second device, and a rejected stale write. Test PWA installation and sharing from the system share sheet on a compatible physical device.

## Phase 7 release review

The release build uses Node.js 22 or later. Build and run the production server to review the UI and service worker on localhost.

```sh
npm ci
npm run build
npm run start
```

For Vercel, connect this GitHub repository as a Next.js project. Use branch previews for review. Set the variables from `.env.example` for each enabled deployment environment and rebuild after changing them. Configure the matching HTTPS origins in Supabase Auth. Apply the included migration to staging first and verify the account flows using test accounts.

Verify the Home, Collections, All Links, Favorites, Archive, Trash, and Settings views in the preview. On a short mobile viewport, scroll Add Link to the save button and close the dialog while the main page stays in place. Check clipboard permissions, download/import, and mobile navigation. Check that the service worker controls the preview after an online visit, then reload offline. Test installation and sharing on a compatible physical device.

Production verification should cover the final HTTPS origin, account and redirect handling, two-account data isolation, a refresh on a second device, and saving and restoring a test bookmark. Keep the previous working deployment available for rollback. A code review or local test run alone does not verify the live deployment.
