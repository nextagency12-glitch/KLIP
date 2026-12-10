import { ArrowRight, Bookmark as BookmarkIcon, CodeXml, ExternalLink, Folder, Globe2, Inbox, Lightbulb, MoreHorizontal, Plus, Sparkles, Star } from "lucide-react";
import { folderStyles, progressLabels, type Bookmark, type Collection, type Layout } from "./workspace";
import type { CSSProperties } from "react";

export const folderIcons = { unsorted: Inbox, coding: CodeXml, design: Lightbulb, tools: Sparkles, research: BookmarkIcon, watch: ExternalLink };

export function CollectionGrid({ collections, allCollections = collections, links, onOpen, onCreate }: {
  collections: Collection[];
  allCollections?: Collection[];
  links: Bookmark[];
  onOpen: (id: string) => void;
  onCreate: () => void;
}) {
  return <div className="folder-grid">
    {collections.map(collection => {
      const Icon = folderIcons[collection.style] ?? Folder;
      const count = links.filter(link => link.collection === collection.id).length;
      const children = allCollections.filter(item => item.parent === collection.id).length;
      return (
        <button key={collection.id} className="folder-card" style={{ "--folder-color": folderStyles[collection.style].color } as CSSProperties} onClick={() => onOpen(collection.id)}>
          <span className="folder-icon"><Icon size={24} /></span>
          <span className="folder-name">{collection.name}</span>
          <span className="folder-footer"><span>{count} {count === 1 ? "link" : "links"}{children > 0 && ` · ${children} ${children === 1 ? "folder" : "folders"}`}</span><ArrowRight size={19} /></span>
        </button>
      );
    })}
    {collections.length === 0 && <button className="button" onClick={onCreate}><Plus size={18} /> New collection</button>}
  </div>;
}

export function BookmarkList({ links, collections, onFavorite, onDetails, emptyMessage = "No links here yet.", layout = "list", openInNewTab = true }: {
  links: Bookmark[];
  collections: Collection[];
  onFavorite: (id: string) => void;
  onDetails: (id: string) => void;
  layout?: Layout;
  emptyMessage?: string;
  openInNewTab?: boolean;
}) {
  if (!links.length) return <p className="empty" role="status">{emptyMessage}</p>;
  const target = openInNewTab ? "_blank" : "_self";
  return <ul className={`bookmark-list layout-${layout}`}>{links.map(link => {
    const collection = collections.find(folder => folder.id === link.collection);
    return <li key={link.id}>
      <span className="bookmark-icon" style={{ background: collection ? folderStyles[collection.style].color : undefined }}><Globe2 size={18} /></span>
      {link.deletedAt
        ? <button className="bookmark-title" onClick={() => onDetails(link.id)}><strong>{link.title}</strong><small>{link.domain}</small></button>
        : <a className="bookmark-title" href={link.url} target={target} rel="noopener noreferrer"><strong>{link.title}</strong><small>{link.domain}</small></a>}
      {collection && <span className="bookmark-folder">{collection.name}</span>}
      {link.progress && <span className="progress-label">{progressLabels[link.progress]}</span>}
      {!link.deletedAt && <button className="icon-button favorite" onClick={() => onFavorite(link.id)} aria-label={`${link.favorite ? "Remove favorite" : "Favorite"}: ${link.title}`} aria-pressed={Boolean(link.favorite)}><Star size={19} fill={link.favorite ? "currentColor" : "none"} /></button>}
      <button className="icon-button" onClick={() => onDetails(link.id)} aria-label={`Manage ${link.title}`}><MoreHorizontal size={21} /></button>
    </li>;
  })}</ul>;
}
