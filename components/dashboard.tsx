"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Clipboard, Link2, Paperclip, Plus } from "lucide-react";
import { AppShell, navigation, type View } from "./app-shell";
import { BookmarkList, CollectionGrid } from "./cards";
import { CollectionForm, LinkForm, Modal, SearchLinks } from "./dialogs";
import { layouts, LinkDetails, Settings } from "./library-controls";
import { defaultPreferences, initialWorkspace, matchesLink, parseLink, progressLabels, readWorkspace, writeWorkspace, type Layout, type Workspace } from "./workspace";

type Overlay = "link" | "collection" | "search" | "details" | "confirm" | "folder-delete";

export function Dashboard() {
  const [workspace, setWorkspace] = useState(initialWorkspace);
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

  useEffect(() => { setWorkspace(readWorkspace()); }, []);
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
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [overlay]);

  function commit(updated: Workspace) {
    writeWorkspace(updated);
    setWorkspace(updated);
  }
  function go(next: View) {
    setView(next);
    setFolderId(null);
    setQuery("");
    setProgress("");
    setSort("recent");
    setBulk(false);
    setSelection([]);
    window.scrollTo(0, 0);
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
  function favorite(id: string) {
    try {
      commit({ ...workspace, links: workspace.links.map(link => link.id === id ? { ...link, favorite: !link.favorite } : link) });
    } catch {
      setNotice("Could not save changes to this browser.");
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

  function save(updated: Workspace, message: string) {
    try {
      commit(updated);
      setNotice(message);
      setOverlay(null);
      return true;
    } catch {
      setNotice("Could not save changes to this browser.");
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

  function deleteCollection() {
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
    if (save(updated, "Collection removed.")) go("collections");
  }

  return <AppShell view={view} go={go} onAdd={() => add()} onSearch={() => setOverlay("search")} onProfile={() => go("settings")}>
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
      {selectedFolder && <button className="text-button" onClick={() => parentFolder ? openFolder(parentFolder.id) : go("collections")}><ArrowLeft size={17} /> {parentFolder?.name ?? "All collections"}</button>}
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
    {view === "settings" && <Settings preferences={preferences} collections={collections} save={updated => save({ ...workspace, preferences: updated }, "Preferences saved.")} />}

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
          <button className="button primary" disabled={!visibleSelection.length} onClick={() => {
            if (save({ ...workspace, links: links.map(link => visibleSelection.includes(link.id) ? { ...link, collection: destination } : link) }, `${visibleSelection.length} links moved.`)) {
              setSelection([]);
              setBulk(false);
            }
          }}>Move selected</button>
        </div>
      </div> : <BookmarkList links={visibleLinks} collections={collections} onFavorite={favorite} onDetails={details} layout={view === "home" ? "list" : preferences.layout} openInNewTab={preferences.openInNewTab} />}
    </section>}

    {overlay === "link" && <Modal title={selectedLink ? "Edit link" : "Save a link"} onClose={() => setOverlay(null)}><LinkForm initialUrl={draft} collection={selectedFolder?.id ?? preferences.defaultCollection} collections={collections} links={links} bookmark={selectedLink} onSave={bookmark => {
      commit({ ...workspace, links: selectedLink ? links.map(link => link.id === bookmark.id ? bookmark : link) : [bookmark, ...links] });
      setQuickUrl("");
      setQuickError("");
      setOverlay(null);
      setNotice(selectedLink ? "Link updated." : "Link saved.");
    }} /></Modal>}
    {overlay === "collection" && <Modal title={editingFolder ? "Edit collection" : "New collection"} onClose={() => setOverlay(null)}><CollectionForm collections={collections} existing={editingFolder ? selectedFolder : undefined} initialParent={selectedFolder?.id} onSave={collection => {
      commit({ ...workspace, collections: editingFolder ? collections.map(item => item.id === collection.id ? collection : item) : [...collections, collection] });
      setOverlay(null);
      setNotice(editingFolder ? "Collection updated." : "Collection created.");
    }} /></Modal>}
    {overlay === "folder-delete" && <Modal title="Delete collection?" onClose={() => setOverlay(null)}>
      <p>Subfolders move to the parent when this collection is removed.</p>
      <label className="check"><input type="radio" name="folder-delete" checked={folderDeleteMode === "unsorted"} onChange={() => setFolderDeleteMode("unsorted")} /> Move links to Unsorted</label>
      <label className="check"><input type="radio" name="folder-delete" checked={folderDeleteMode === "trash"} onChange={() => setFolderDeleteMode("trash")} /> Move links to Trash</label>
      <button className="button danger" onClick={deleteCollection}>Delete collection</button>
    </Modal>}
    {overlay === "search" && <Modal title="Search links" onClose={() => setOverlay(null)}><SearchLinks links={links.filter(link => !link.deletedAt)} collections={collections} openInNewTab={preferences.openInNewTab} /></Modal>}
    {overlay === "details" && selectedLink && <Modal title={selectedLink.title} onClose={() => setOverlay(null)}>
      <LinkDetails link={selectedLink} collection={collections.find(item => item.id === selectedLink.collection)} openInNewTab={preferences.openInNewTab}
        edit={() => { setDraft(""); setOverlay("link"); }}
        copy={async () => {
          try { await navigator.clipboard.writeText(selectedLink.url); setOverlay(null); setNotice("URL copied."); }
          catch { setOverlay(null); setNotice("Clipboard is unavailable. Open the link to copy its URL."); }
        }}
        archive={() => updateSelectedLink({ archivedAt: selectedLink.archivedAt ? undefined : new Date().toISOString() }, selectedLink.archivedAt ? "Link unarchived." : "Link archived.")}
        remove={() => selectedLink.deletedAt ? setOverlay("confirm") : updateSelectedLink({ deletedAt: new Date().toISOString() }, "Link moved to trash.")}
        restore={() => updateSelectedLink({ deletedAt: undefined }, selectedLink.archivedAt ? "Link restored to Archive." : "Link restored.")}
      />
    </Modal>}
    {overlay === "confirm" && <Modal title={selectedLink ? "Permanently delete this link?" : "Empty trash?"} onClose={() => setOverlay(null)}>
      <p>This removes {selectedLink ? "the selected link" : "all links in Trash"} permanently.</p>
      <div className="action-group confirm-actions">
        <button className="button" onClick={() => setOverlay(null)}>Cancel</button>
        <button className="button danger" onClick={() => save({ ...workspace, links: links.filter(link => selectedLink ? link.id !== selectedLink.id : !link.deletedAt) }, selectedLink ? "Link deleted." : "Trash emptied.")}>Delete permanently</button>
      </div>
    </Modal>}
    <div className={notice ? "toast visible" : "toast"} role="status">{notice}</div>
  </AppShell>;
}
