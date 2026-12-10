import { useState, type FormEvent } from "react";
import { ArrowUpRight, Clipboard, Pencil } from "lucide-react";
import { progressLabels, type Bookmark, type Collection, type Layout, type Preferences } from "./workspace";

export const layouts: Record<Layout, string> = { list: "List", grid: "Grid", compact: "Compact" };

export function LinkDetails({ link, collection, openInNewTab, edit, copy, archive, remove, restore }: {
  link: Bookmark;
  collection?: Collection;
  openInNewTab: boolean;
  edit: () => void;
  copy: () => Promise<boolean>;
  archive: () => void;
  remove: () => void;
  restore: () => void;
}) {
  const [copyFailed, setCopyFailed] = useState(false);
  return <div className="detail">
    <label className="detail-url-label" htmlFor="detail-url">URL</label>
    <input className="detail-url" id="detail-url" value={link.url} readOnly />
    {copyFailed && <p role="status">Automatic copy was unavailable. Copy the selected URL manually.</p>}
    <p>{collection?.name ?? "Unsorted"} · {progressLabels[link.progress ?? "explore"]}</p>
    {Boolean(link.tags?.length) && <ul className="tags" aria-label="Tags">{link.tags?.map(tag => <li key={tag}>{tag}</li>)}</ul>}
    {link.notes && <div className="detail-notes"><strong>Notes</strong><p>{link.notes}</p></div>}
    <div className="action-group">
      {link.deletedAt ? <>
        <button className="button primary" onClick={restore}>Restore link</button>
        <button className="button danger" onClick={remove}>Delete permanently</button>
      </> : <>
        <a className="button primary" href={link.url} target={openInNewTab ? "_blank" : "_self"} rel="noopener noreferrer"><ArrowUpRight size={18} /> Open link</a>
        <button className="button" onClick={async () => { if (!await copy()) setCopyFailed(true); }}><Clipboard size={17} /> Copy URL</button>
        <button className="button" onClick={edit}><Pencil size={16} /> Edit link</button>
        <button className="button" onClick={archive}>{link.archivedAt ? "Unarchive" : "Archive"}</button>
        <button className="button danger" onClick={remove}>Move to trash</button>
      </>}
    </div>
  </div>;
}

export function Settings({ cloud, preferences, collections, save }: {
  cloud: boolean;
  preferences: Preferences;
  collections: Collection[];
  save: (preferences: Preferences) => Promise<boolean>;
}) {
  const [current, setCurrent] = useState(preferences);
  function submit(event: FormEvent) {
    event.preventDefault();
    save(current);
  }
  return <form className="dialog-form settings-form" onSubmit={submit}>
    <p>{cloud ? "Links, collections, and preferences are stored in your cloud account." : "Links, collections, and preferences are stored in this browser."}</p>
    <label htmlFor="settings-folder">Default collection</label>
    <select id="settings-folder" value={current.defaultCollection} onChange={event => setCurrent({ ...current, defaultCollection: event.target.value })}>
      {collections.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
    </select>
    <label htmlFor="settings-layout">Default link view</label>
    <select id="settings-layout" value={current.layout} onChange={event => setCurrent({ ...current, layout: event.target.value as Layout })}>
      {Object.entries(layouts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
    <label className="check"><input type="checkbox" checked={current.openInNewTab} onChange={event => setCurrent({ ...current, openInNewTab: event.target.checked })} /> Open links in a new tab</label>
    <button className="button primary form-action">Save preferences</button>
  </form>;
}
