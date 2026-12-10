import { Archive, ArrowUpRight, Clock, Folder, House, Inbox, Paperclip, Plus, Search, Settings2, Star, Trash2, UserRound } from "lucide-react";
import type { ReactNode } from "react";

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
  children: ReactNode;
};

export function AppShell({ cloud, view, go, onAdd, onSearch, onProfile, children }: Props) {
  const brand = <button className="brand" onClick={() => go("home")} aria-label="Klip home"><span><Paperclip size={24} /></span>Klip.</button>;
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
