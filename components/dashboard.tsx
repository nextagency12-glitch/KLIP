"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { useWorkspace } from "./use-workspace";
import { takeSharedLink, usePwa } from "./use-pwa";
import { TransferPanel } from "./transfer-panel";
import { ArrowLeft, ArrowRight, Clipboard, Link2, Paperclip, Plus } from "lucide-react";
import { AppShell, navigation, type View } from "./app-shell";
import { BookmarkList, CollectionGrid } from "./cards";
import { CollectionForm, LinkForm, Modal, SearchLinks } from "./dialogs";
import { layouts, LinkDetails, Settings } from "./library-controls";
import { defaultPreferences, matchesLink, parseLink, progressLabels, type Layout, type Workspace } from "./workspace";

type Overlay = "link" | "collection" | "search" | "details" | "confirm" | "folder-delete";

export function Dashboard({ cloudUser, onSignIn, onSignOut }: {
  cloudUser?: User;
  onSignIn?: () => void;
  onSignOut?: () => Promise<void>;
}) {
  const { workspace, commit, loadState, saving, conflict, reload, importable } = useWorkspace(cloudUser?.id);
  const pwa = usePwa();
  const [view, setView] = useState<View>("home");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [linkId, setLinkId] = useState<string>();
  const [editingFolder, setEditingFolder] = useState(false);
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState("");
  const [sort, setSort] = useState("recent");
  const [selection, setSelection] = useState<string[]>([]);
  const [bulk, setBulk] = useState(false);
  const [destination, setDestination] = useState("unsorted");
  const [folderDeleteMode, setFolderDeleteMode] = useState("unsorted");
  const [draft, setDraft] = useState("");
  const [quickUrl, setQuickUrl] = useState("");
  const [quickError, setQuickError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const shared = takeSharedLink();
    if (shared) {
      setDraft(shared);
      setOverlay("link");
    } else if (shared === null) {
      setNotice("This share did not contain an HTTP or HTTPS link.");
    }
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && (!overlay || overlay === "search")) {
        event.preventDefault();
        setOverlay("search");
      } else if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === "KeyN" && !overlay &&
        !(event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches("input, textarea, select")))) {
        event.preventDefault();
        setLinkId(undefined);
        setDraft("");
        setOverlay("link");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [overlay]);

  function go(next: View) {
    setView(next);
    setFolderId(null);
    setQuery("");
    setProgress("");
    setSort("recent");
    setBulk(false);
    setSelection([]);
    setDestination("unsorted");
    window.scrollTo({ top: 0, behavior: "instant" });
    document.getElementById("main")?.focus({ preventScroll: true });
  }
  function openFolder(id: string) {
    go(id === "unsorted" ? "unsorted" : "collections");
    setFolderId(id);
  }
  function add(initial = "") {
    setLinkId(undefined);
    setDraft(initial);
    setOverlay("link");
  }
  function quickSave(event: FormEvent) {
    event.preventDefault();
    try {
      const parsed = parseLink(quickUrl);
      setQuickError("");
      add(parsed.url);
    } catch {
      setQuickError("Enter a valid link that starts with http:// or https://.");
    }
  }
  async function paste() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      setQuickUrl(text);
      setQuickError(text ? "" : "Copy a URL to your clipboard first.");
    } catch {
      setQuickError("Paste the URL directly into the field.");
    }
    document.getElementById("quick-url")?.focus();
  }
  async function favorite(id: string) {
    const favorite = !workspace.links.find(link => link.id === id)?.favorite;
    try {
      await commit({ ...workspace, links: workspace.links.map(link => link.id === id ? { ...link, favorite } : link) });
      setNotice(favorite ? "Added to favorites." : "Removed from favorites.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save changes.");
    }
  }

  const { collections, links } = workspace;
  const preferences = workspace.preferences ?? defaultPreferences;
  const activeLinks = links.filter(link => !link.archivedAt && !link.deletedAt);
  const selectedLink = links.find(link => link.id === linkId);
  const selectedFolder = collections.find(item => item.id === (view === "unsorted" ? "unsorted" : folderId));
  const rootFolders = collections.filter(item => !item.parent).sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  const childFolders = selectedFolder ? collections.filter(item => item.parent === selectedFolder.id) : [];
  const parentFolder = collections.find(item => item.id === selectedFolder?.parent);
  const showFolders = !selectedFolder && (view === "collections" || view === "home");
  const showLinks = view !== "settings" && (view !== "collections" || selectedFolder);
  const title = selectedFolder?.name ?? navigation.find(item => item.id === view)?.label;
  const sourceLinks = view === "trash" ? links.filter(link => link.deletedAt)
    : view === "archive" ? links.filter(link => link.archivedAt && !link.deletedAt)
    : activeLinks;
  const matchingLinks = sourceLinks.filter(link =>
    (!selectedFolder || link.collection === selectedFolder.id) &&
    (view !== "favorites" || link.favorite) &&
    (!progress || (link.progress ?? "explore") === progress) &&
    matchesLink(link, query, collections));
  matchingLinks.sort((a, b) => sort === "title" ? a.title.localeCompare(b.title)
    : sort === "oldest" ? a.createdAt.localeCompare(b.createdAt)
    : b.createdAt.localeCompare(a.createdAt));
  const visibleLinks = view === "home" ? matchingLinks.slice(0, 3) : view === "recent" ? matchingLinks.slice(0, 25) : matchingLinks;
  const visibleSelection = selection.filter(id => visibleLinks.some(link => link.id === id));

  async function save(updated: Workspace, message: string) {
    try {
      await commit(updated);
      setNotice(message);
      setOverlay(null);
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save changes.");
      setOverlay(null);
      return false;
    }
  }

  function newCollection() {
    setEditingFolder(false);
    setOverlay("collection");
  }

  function details(id: string) {
    setLinkId(id);
    setOverlay("details");
  }

  function updateSelectedLink(changes: Partial<NonNullable<typeof selectedLink>>, message: string) {
    save({ ...workspace, links: links.map(link => link.id === linkId ? { ...link, ...changes } : link) }, message);
  }

  async function deleteCollection() {
    if (!selectedFolder || selectedFolder.id === "unsorted") return;
    const deletedAt = new Date().toISOString();
    const updated = {
      ...workspace,
      preferences: preferences.defaultCollection === selectedFolder.id ? { ...preferences, defaultCollection: "unsorted" } : preferences,
      collections: collections.filter(folder => folder.id !== selectedFolder.id).map(folder =>
        folder.parent === selectedFolder.id ? { ...folder, parent: selectedFolder.parent } : folder),
      links: links.map(link => link.collection === selectedFolder.id
        ? { ...link, collection: "unsorted", deletedAt: link.deletedAt ?? (folderDeleteMode === "trash" ? deletedAt : undefined) }
        : link),
    };
    if (await save(updated, "Collection removed.")) go("collections");
  }

  if (loadState !== "ready") return <main className="content auth-page">
    <section className="settings-form auth-panel">
      <h1>Cloud workspace</h1>
      {loadState === "loading" ? <p role="status">Loading your workspace…</p> : <>
        <p className="error" role="alert">{pwa.offline ? "Connect to the internet to load your cloud workspace." : "Could not load your workspace."}</p>
        <div className="action-group">
          <button className="button primary" onClick={reload}>Try again</button>
          <button className="button" onClick={() => onSignOut?.().catch(() => setNotice("Could not sign out."))}>Sign out</button>
        </div>
        {notice && <p role="alert">{notice}</p>}
      </>}
    </section>
  </main>;

  return <AppShell cloud={Boolean(cloudUser)} view={view} go={go} onAdd={() => add()} onSearch={() => setOverlay("search")} onProfile={() => go("settings")} onInstall={pwa.install} installed={pwa.installed}>
    {pwa.offline && <p className="offline-banner" role="status">{cloudUser ? "You’re offline. Cloud changes need a connection." : "You’re offline. Changes are saved in this browser."}</p>}
    {saving && <p className="cloud-controls" role="status">Saving to cloud…</p>}
    {conflict && <div className="cloud-controls">
      <p role="alert">This workspace changed on another device.</p>
      <button className="button" onClick={() => { setOverlay(null); go("home"); reload(); }}>Reload cloud workspace</button>
    </div>}
    {cloudUser && importable && view === "home" && <section className="cloud-controls" aria-label="Browser data">
      <p>Start with this device’s existing links and collections, or build a new workspace.</p>
      <button className="button" disabled={saving || conflict} onClick={() => save(importable, "Browser workspace copied to your account.")}>Copy browser workspace</button>
    </section>}
    {view === "home" ? (
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-art" aria-hidden="true"><i></i><i></i><Paperclip size={108} strokeWidth={1.7} /></div>
        <div className="hero-copy">
          <h1 id="hero-title">Save now.<br />Find anytime.</h1>
          <p>A place for the links you want to keep.</p>
          <form className="quick-save" onSubmit={quickSave} noValidate>
            <div className="quick-field">
              <Link2 size={21} aria-hidden="true" />
              <input id="quick-url" type="url" inputMode="url" placeholder="Paste a link to save…" aria-label="Link to save" aria-describedby={quickError ? "quick-error" : undefined} aria-invalid={Boolean(quickError)} value={quickUrl} onChange={event => { setQuickUrl(event.target.value); setQuickError(""); }} />
              <button type="button" className="icon-button paste" onClick={paste} aria-label="Paste from clipboard" title="Paste from clipboard"><Clipboard size={19} /></button>
            </div>
            <button className="button quick-add" aria-label="Add link from URL"><Plus size={24} /><span>Add</span></button>
          </form>
          {quickError && <p id="quick-error" className="error" role="alert">{quickError}</p>}
        </div>
      </section>
    ) : <div className="page-heading">
      {selectedFolder && <button className="text-button collection-back" onClick={() => parentFolder ? openFolder(parentFolder.id) : go("collections")}><ArrowLeft size={17} /> {parentFolder?.name ?? "All collections"}</button>}
      <div className="section-heading workspace-heading">
        <h1>{title}</h1>
        {showFolders && <button className="button" onClick={newCollection}><Plus size={17} /> New collection</button>}
        {showLinks && view !== "archive" && view !== "trash" && <button className="button primary" onClick={() => add()}><Plus size={17} /> Add link</button>}
        {view === "trash" && sourceLinks.length > 0 && <button className="button danger" onClick={() => { setLinkId(undefined); setOverlay("confirm"); }}>Empty trash</button>}
      </div>
      {selectedFolder?.description && <p className="collection-description">{selectedFolder.description}</p>}
      {selectedFolder && selectedFolder.id !== "unsorted" && <div className="action-group">
        <button className="button" onClick={newCollection}><Plus size={17} /> Subfolder</button>
        <button className="button" onClick={() => { setEditingFolder(true); setOverlay("collection"); }}>Edit collection</button>
        <button className="button" onClick={() => save({ ...workspace, collections: collections.map(item => item.id === selectedFolder.id ? { ...item, pinned: !item.pinned } : item) }, selectedFolder.pinned ? "Collection unpinned." : "Collection pinned.")}>{selectedFolder.pinned ? "Unpin" : "Pin"}</button>
        <button className="button danger" onClick={() => { setFolderDeleteMode("unsorted"); setOverlay("folder-delete"); }}>Delete collection</button>
      </div>}
    </div>}

    {view !== "home" && !selectedFolder && <label className="mobile-sections">Workspace section<select value={view} onChange={event => go(event.target.value as View)}>{navigation.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>}
    {view === "settings" && <>
      <Settings cloud={Boolean(cloudUser)} preferences={preferences} collections={collections} save={updated => save({ ...workspace, preferences: updated }, "Preferences saved.")} />
      {(cloudUser || onSignIn) && <section className="cloud-controls" aria-label="Account">
        {cloudUser ? <>
          <p>Signed in as <strong>{cloudUser.email}</strong></p>
          <div className="action-group">
            <button className="button" disabled={saving} onClick={reload}>Refresh from cloud</button>
            <button className="button" disabled={saving} onClick={() => onSignOut?.().catch(() => setNotice("Could not sign out."))}>Sign out</button>
          </div>
        </> : onSignIn && <button className="button primary" onClick={onSignIn}>Sign in to sync</button>}
      </section>}
      {pwa.install && <button className="button" onClick={pwa.install}>Install Klip</button>}
      <TransferPanel workspace={workspace} disabled={saving || conflict || Boolean(cloudUser && pwa.offline)} onImport={save} />
    </>}

    {(showFolders || childFolders.length > 0) && <section className="dashboard-section" aria-label={showFolders ? "My collections" : "Subfolders"}>
      {view === "home" && <div className="section-heading"><h2>My Collections</h2><button className="button" onClick={newCollection}><Plus size={17} /> New collection</button></div>}
      {childFolders.length > 0 && <div className="section-heading"><h2>Subfolders</h2></div>}
      <CollectionGrid collections={showFolders ? rootFolders : childFolders} allCollections={collections} links={activeLinks} onOpen={openFolder} onCreate={newCollection} />
    </section>}

    {showLinks && <section className="dashboard-section recent" aria-label={view === "home" ? "Recently saved" : "Links"}>
      {view === "home" ? <div className="section-heading"><h2>Recently Saved</h2><button className="text-button" onClick={() => go("recent")}>View all <ArrowRight size={18} /></button></div> : <>
        <div className="filter-bar">
          <input type="search" aria-label="Filter links" placeholder="Filter links…" value={query} onChange={event => setQuery(event.target.value)} />
          <select aria-label="Filter by progress" value={progress} onChange={event => setProgress(event.target.value)}>
            <option value="">Any progress</option>
            {Object.entries(progressLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
          <select aria-label="Sort links" value={sort} onChange={event => setSort(event.target.value)}>
            <option value="recent">Newest first</option><option value="oldest">Oldest first</option><option value="title">By title</option>
          </select>
          <select aria-label="Link layout" value={preferences.layout} onChange={event => save({ ...workspace, preferences: { ...preferences, layout: event.target.value as Layout } }, "View saved.")}>
            {Object.entries(layouts).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </div>
        {view !== "trash" && visibleLinks.length > 0 && <button className="text-button" aria-expanded={bulk} onClick={() => { setBulk(!bulk); setSelection([]); }}>{bulk ? "Done selecting" : "Select links to move"}</button>}
      </>}
      {bulk && visibleLinks.length > 0 ? <div className="bulk-panel">
        {visibleLinks.map(link => <label className="check" key={link.id}><input type="checkbox" checked={selection.includes(link.id)} onChange={event => setSelection(event.target.checked ? [...selection, link.id] : selection.filter(id => id !== link.id))} /> {link.title}</label>)}
        <div className="action-group">
          <select aria-label="Destination collection" value={destination} onChange={event => setDestination(event.target.value)}>{collections.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select>
          <button className="button primary" disabled={!visibleSelection.length} onClick={async () => {
            if (await save({ ...workspace, links: links.map(link => visibleSelection.includes(link.id) ? { ...link, collection: destination } : link) }, visibleSelection.length === 1 ? "1 link moved." : `${visibleSelection.length} links moved.`)) {
              setSelection([]);
              setBulk(false);
            }
          }}>Move selected</button>
        </div>
      </div> : <BookmarkList links={visibleLinks} collections={collections} onFavorite={favorite} onDetails={details} emptyMessage={query.trim() || progress ? "No links match these filters." : undefined} layout={view === "home" ? "list" : preferences.layout} openInNewTab={preferences.openInNewTab} />}
    </section>}

    {overlay === "link" && <Modal title={selectedLink ? "Edit link" : "Save a link"} onClose={() => setOverlay(null)}><LinkForm initialUrl={draft} collection={selectedFolder?.id ?? preferences.defaultCollection} collections={collections} links={links} bookmark={selectedLink} onSave={async bookmark => {
      await commit({ ...workspace, links: selectedLink ? links.map(link => link.id === bookmark.id ? bookmark : link) : [bookmark, ...links] });
      setQuickUrl("");
      setQuickError("");
      setOverlay(null);
      setNotice(selectedLink ? "Link updated." : "Link saved.");
    }} /></Modal>}
    {overlay === "collection" && <Modal title={editingFolder ? "Edit collection" : "New collection"} onClose={() => setOverlay(null)}><CollectionForm collections={collections} existing={editingFolder ? selectedFolder : undefined} initialParent={selectedFolder?.id} onSave={async collection => {
      await commit({ ...workspace, collections: editingFolder ? collections.map(item => item.id === collection.id ? collection : item) : [...collections, collection] });
      setOverlay(null);
      setNotice(editingFolder ? "Collection updated." : "Collection created.");
    }} /></Modal>}
    {overlay === "folder-delete" && <Modal title="Delete collection?" onClose={() => setOverlay(null)}>
      <p>{parentFolder ? "Subfolders move up to the parent collection." : "Subfolders move to the top level."} Choose what happens to the links in this collection.</p>
      <label className="check"><input type="radio" name="folder-delete" checked={folderDeleteMode === "unsorted"} onChange={() => setFolderDeleteMode("unsorted")} /> Move links to Unsorted</label>
      <label className="check"><input type="radio" name="folder-delete" checked={folderDeleteMode === "trash"} onChange={() => setFolderDeleteMode("trash")} /> Move links to Trash</label>
      <div className="action-group confirm-actions">
        <button className="button" onClick={() => setOverlay(null)}>Cancel</button>
        <button className="button danger" disabled={saving} onClick={deleteCollection}>Delete collection</button>
      </div>
    </Modal>}
    {overlay === "search" && <Modal title="Search links" onClose={() => setOverlay(null)}><SearchLinks links={links.filter(link => !link.deletedAt)} collections={collections} openInNewTab={preferences.openInNewTab} /></Modal>}
    {overlay === "details" && selectedLink && <Modal title={selectedLink.title} onClose={() => setOverlay(null)}>
      <LinkDetails link={selectedLink} collection={collections.find(item => item.id === selectedLink.collection)} openInNewTab={preferences.openInNewTab}
        edit={() => { setDraft(""); setOverlay("link"); }}
        copy={async () => {
          try { await navigator.clipboard.writeText(selectedLink.url); setOverlay(null); setNotice("URL copied."); }
          catch {
            const input = document.getElementById("detail-url");
            if (input instanceof HTMLInputElement) {
              input.focus();
              input.select();
            }
            return false;
          }
          return true;
        }}
        archive={() => updateSelectedLink({ archivedAt: selectedLink.archivedAt ? undefined : new Date().toISOString() }, selectedLink.archivedAt ? "Link unarchived." : "Link archived.")}
        remove={() => selectedLink.deletedAt ? setOverlay("confirm") : updateSelectedLink({ deletedAt: new Date().toISOString() }, "Link moved to trash.")}
        restore={() => updateSelectedLink({ deletedAt: undefined }, selectedLink.archivedAt ? "Link restored to Archive." : "Link restored.")}
      />
    </Modal>}
    {overlay === "confirm" && <Modal title={selectedLink ? "Permanently delete this link?" : "Empty trash?"} onClose={() => setOverlay(null)}>
      <p>{selectedLink ? "This link will be permanently deleted." : "All links in Trash will be permanently deleted."}</p>
      <div className="action-group confirm-actions">
        <button className="button" onClick={() => setOverlay(null)}>Cancel</button>
        <button className="button danger" onClick={() => save({ ...workspace, links: links.filter(link => selectedLink ? link.id !== selectedLink.id : !link.deletedAt) }, selectedLink ? "Link deleted." : "Trash emptied.")}>Delete permanently</button>
      </div>
    </Modal>}
    <div className={notice ? "toast visible" : "toast"} role="status">{notice}</div>
  </AppShell>;
}
