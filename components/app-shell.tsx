import { Archive, ArrowUpRight, Clock, Download, Folder, House, Inbox, Plus, Search, Settings2, Star, Trash2, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";

export type View = "home" | "all" | "collections" | "favorites" | "unsorted" | "recent" | "archive" | "trash" | "settings";

export const navigation = [
  { id: "home", label: "Home", Icon: House },
  { id: "all", label: "All Links", Icon: ArrowUpRight },
  { id: "collections", label: "Collections", Icon: Folder },
  { id: "favorites", label: "Favorites", Icon: Star },
  { id: "unsorted", label: "Unsorted", Icon: Inbox },
  { id: "recent", label: "Recently Added", Icon: Clock },
  { id: "archive", label: "Archive", Icon: Archive },
  { id: "trash", label: "Trash", Icon: Trash2 },
  { id: "settings", label: "Settings", Icon: Settings2 },
] as const;

type Props = {
  cloud: boolean;
  view: View;
  go: (view: View) => void;
  onAdd: () => void;
  onSearch: () => void;
  onProfile: () => void;
  onInstall?: () => void;
  installed?: boolean;
  children: ReactNode;
};

export function AppShell({ cloud, view, go, onAdd, onSearch, onProfile, onInstall, installed, children }: Props) {
  const [showHint, setShowHint] = useState(false);
  const [hintKind, setHintKind] = useState<"ios" | "other">("other");
  const brand = <button className="brand" onClick={() => go("home")} aria-label="Klip home"><span><img className="brand-mark" src="/icons/klip-192.png" alt="" /></span>Klip.</button>;
  function handleInstall() {
    if (onInstall) {
      setShowHint(false);
      onInstall();
      return;
    }
    setHintKind(/iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios" : "other");
    setShowHint(true);
  }
  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar">
        {brand}
        <p className="nav-caption">Workspace</p>
        <nav aria-label="Workspace">{navigation.map(({ id, Icon, label }) => (
          <button key={id} className="nav-item" aria-current={view === id ? "page" : undefined} onClick={() => go(id)}>
            <Icon size={19} /> {label}
          </button>
        ))}</nav>
        <button className="workspace-profile" onClick={onProfile}>
          <span className="avatar"><UserRound size={18} /></span><span><strong>Personal workspace</strong><small>{cloud ? "Cloud storage" : "Local storage"}</small></span>
        </button>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="top-location">{navigation.find(item => item.id === view)?.label}</span>
          <div className="mobile-brand">{brand}</div>
          <div className="toolbar">
            <button className="search-trigger" onClick={onSearch} aria-keyshortcuts="Control+K Meta+K"><Search size={19} /><span>Search your links</span><kbd aria-hidden="true">Ctrl K</kbd></button>
            {!installed && (
              <span className="install-wrap">
                <button className="button install-button" onClick={handleInstall}><Download size={19} /> <span>Install Klip</span></button>
                {showHint && (
                  <span className="install-hint" role="status">
                    <strong>Install Klip</strong>
                    <span>{hintKind === "ios" ? "On iPhone or iPad, tap Share, then Add to Home Screen." : "Open your browser menu, then choose Install app or Add to Home screen."}</span>
                    <button className="text-button" onClick={() => setShowHint(false)}>Close</button>
                  </span>
                )}
              </span>
            )}
            <button className="button primary desktop-add" onClick={onAdd}><Plus size={19} /> Add link</button>
            <button className="avatar" aria-label="Workspace settings" onClick={onProfile}><UserRound size={18} /></button>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="content">{children}</main>
      </div>
      <nav className="bottom-nav" aria-label="Mobile workspace">
        <button onClick={() => go("home")} aria-current={view === "home" ? "page" : undefined}><House size={21} /> Home</button>
        <button onClick={() => go("collections")} aria-current={view === "collections" ? "page" : undefined}><Folder size={21} /> Collections</button>
        <button className="mobile-add" onClick={onAdd}><Plus size={23} /> Add</button>
        <button onClick={onSearch}><Search size={21} /> Search</button>
        <button onClick={onProfile} aria-current={view === "settings" ? "page" : undefined}><Settings2 size={21} /> Settings</button>
      </nav>
    </div>
  );
}
