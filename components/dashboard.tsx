"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Clipboard, Link2, Paperclip, Plus } from "lucide-react";
import { AppShell, type View } from "./app-shell";
import { BookmarkList, CollectionGrid } from "./cards";
import { CollectionForm, LinkForm, Modal, SearchLinks } from "./dialogs";
import { initialWorkspace, parseLink, readWorkspace, writeWorkspace, type Workspace } from "./workspace";

type Overlay = "link" | "collection" | "search" | "profile";

export function Dashboard() {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [view, setView] = useState<View>("home");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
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
    window.scrollTo(0, 0);
  }
  function openFolder(id: string) {
    go(id === "unsorted" ? "unsorted" : "collections");
    setFolderId(id);
  }
  function add(initial = "") {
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
  const selectedFolder = collections.find(item => item.id === (view === "unsorted" ? "unsorted" : folderId));
  const visibleLinks = selectedFolder ? links.filter(link => link.collection === selectedFolder.id) : view === "favorites" ? links.filter(link => link.favorite) : links;
  const title = selectedFolder?.name ?? (view === "favorites" ? "Favorites" : view === "collections" ? "My Collections" : "All Links");
  const showFolders = !selectedFolder && (view === "collections" || view === "home");

  return <AppShell view={view} go={go} onAdd={() => add()} onSearch={() => setOverlay("search")} onProfile={() => setOverlay("profile")}>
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
      {selectedFolder && <button className="text-button" onClick={() => go("collections")}><ArrowLeft size={17} /> All collections</button>}
      <div className="section-heading">
        <h1>{title}</h1>
        {showFolders ? <button className="button" onClick={() => setOverlay("collection")}><Plus size={17} /> New collection</button> : <button className="button primary" onClick={() => add()}><Plus size={17} /> Add link</button>}
      </div>
    </div>}

    {showFolders && <section className="dashboard-section" aria-label="My collections">
      {view === "home" && <div className="section-heading"><h2>My Collections</h2><button className="button" onClick={() => setOverlay("collection")}><Plus size={17} /> New collection</button></div>}
      <CollectionGrid collections={collections} links={links} onOpen={openFolder} onCreate={() => setOverlay("collection")} />
    </section>}

    {view !== "collections" || selectedFolder ? <section className="dashboard-section recent" aria-label={view === "home" ? "Recently saved" : "Links"}>
      {view === "home" && <div className="section-heading"><h2>Recently Saved</h2><button className="text-button" onClick={() => go("all")}>View all <ArrowRight size={18} /></button></div>}
      <BookmarkList links={view === "home" ? links.slice(0, 3) : visibleLinks} collections={collections} onFavorite={favorite} />
    </section> : null}

    {overlay === "link" && <Modal title="Save a link" onClose={() => setOverlay(null)}><LinkForm initialUrl={draft} collection={selectedFolder?.id ?? "unsorted"} collections={collections} links={links} onSave={bookmark => {
      commit({ ...workspace, links: [bookmark, ...links] });
      setQuickUrl("");
      setQuickError("");
      setOverlay(null);
      setNotice("Link saved.");
    }} /></Modal>}
    {overlay === "collection" && <Modal title="New collection" onClose={() => setOverlay(null)}><CollectionForm collections={collections} onSave={collection => {
      commit({ ...workspace, collections: [...collections, collection] });
      setOverlay(null);
      setNotice("Collection created.");
    }} /></Modal>}
    {overlay === "search" && <Modal title="Search links" onClose={() => setOverlay(null)}><SearchLinks links={links} collections={collections} /></Modal>}
    {overlay === "profile" && <Modal title="Personal workspace" onClose={() => setOverlay(null)}><p className="profile-copy">This preview stores links and collections in this browser.</p></Modal>}
    <div className={notice ? "toast visible" : "toast"} role="status">{notice}</div>
  </AppShell>;
}
