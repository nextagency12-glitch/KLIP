import { ArrowRight, ArrowUpRight, Bookmark as BookmarkIcon, CodeXml, ExternalLink, Folder, Globe2, Inbox, Lightbulb, Plus, Sparkles, Star } from "lucide-react";
import { folderStyles, type Bookmark, type Collection } from "./workspace";
import type { CSSProperties } from "react";

export const folderIcons = { unsorted: Inbox, coding: CodeXml, design: Lightbulb, tools: Sparkles, research: BookmarkIcon, watch: ExternalLink };

export function CollectionGrid({ collections, links, onOpen, onCreate }: {
  collections: Collection[];
  links: Bookmark[];
  onOpen: (id: string) => void;
  onCreate: () => void;
}) {
  return <div className="folder-grid">
    {collections.map(collection => {
      const Icon = folderIcons[collection.style] ?? Folder;
      const count = links.filter(link => link.collection === collection.id).length;
      return (
        <button key={collection.id} className="folder-card" style={{ "--folder-color": folderStyles[collection.style].color } as CSSProperties} onClick={() => onOpen(collection.id)}>
          <span className="folder-icon"><Icon size={24} /></span>
          <span className="folder-name">{collection.name}</span>
          <span className="folder-footer"><span>{count} {count === 1 ? "link" : "links"}</span><ArrowRight size={19} /></span>
        </button>
      );
    })}
    {collections.length === 0 && <button className="button" onClick={onCreate}><Plus size={18} /> New collection</button>}
  </div>;
}

export function BookmarkList({ links, collections, onFavorite }: {
  links: Bookmark[];
  collections: Collection[];
  onFavorite: (id: string) => void;
}) {
  if (!links.length) return <p className="empty">No links here yet.</p>;
  return <ul className="bookmark-list">{links.map(link => {
    const collection = collections.find(folder => folder.id === link.collection);
    return <li key={link.id}>
      <span className="bookmark-icon" style={{ background: collection ? folderStyles[collection.style].color : undefined }}><Globe2 size={18} /></span>
      <a className="bookmark-title" href={link.url} target="_blank" rel="noopener noreferrer"><strong>{link.title}</strong><small>{link.domain}</small></a>
      {collection && <span className="bookmark-folder">{collection.name}</span>}
      <button className="icon-button favorite" onClick={() => onFavorite(link.id)} aria-label={`${link.favorite ? "Remove favorite" : "Favorite"}: ${link.title}`} aria-pressed={Boolean(link.favorite)}><Star size={19} fill={link.favorite ? "currentColor" : "none"} /></button>
      <a className="icon-button external" href={link.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${link.title} in a new tab`}><ArrowUpRight size={20} /></a>
    </li>;
  })}</ul>;
}
