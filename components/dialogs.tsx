"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowUpRight, Link2, Search, X } from "lucide-react";
import { folderStyles, descendants, matchesLink, normalizedUrl, parseLink, progressLabels, type Bookmark, type Collection, type FolderStyle, type Progress } from "./workspace";
import { folderIcons } from "./cards";
import { getYouTubeVideoId } from "./youtube";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("[data-dialog-focus]")?.focus();
    return () => {
      dialog?.close();
      queueMicrotask(() => {
        if (previous instanceof HTMLElement && previous.isConnected &&
          !document.querySelector("dialog[open]") && document.activeElement === document.body) {
          previous.focus();
        }
      });
    };
  }, []);
  return <dialog ref={ref} className="modal" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="modal-header"><h2 id={titleId}>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={21} /></button></div>
    <div className="modal-body">{children}</div>
  </dialog>;
}

export function LinkForm({ initialUrl, collection, collections, links, bookmark, onSave }: {
  initialUrl: string;
  collection: string;
  collections: Collection[];
  links: Bookmark[];
  bookmark?: Bookmark;
  onSave: (bookmark: Bookmark) => Promise<void>;
}) {
  const [raw, setRaw] = useState(bookmark?.url ?? initialUrl);
  const [title, setTitle] = useState(bookmark?.title ?? "");
  const [notes, setNotes] = useState(bookmark?.notes ?? "");
  const [tags, setTags] = useState(bookmark?.tags?.join(", ") ?? "");
  const [progress, setProgress] = useState<Progress>(bookmark?.progress ?? "explore");
  const [target, setTarget] = useState(bookmark?.collection ?? collection);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [allowCopy, setAllowCopy] = useState(false);
  const [metadata, setMetadata] = useState<{ video: string; title: string }>();
  const video = !bookmark ? getYouTubeVideoId(raw.trim()) : undefined;
  const suggestedTitle = metadata?.video === video ? metadata?.title : undefined;
  useEffect(() => {
    if (!video) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/metadata?video=${encodeURIComponent(video)}`, { signal: controller.signal });
        if (response.status !== 200) return;
        const result = await response.json();
        if (typeof result.title === "string" && !controller.signal.aborted) setMetadata({ video, title: result.title });
      } catch {
        // A title can always be entered manually.
      }
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [video]);
  let parsed: ReturnType<typeof parseLink> | undefined;
  try { parsed = parseLink(raw); } catch { /* The submit handler displays the validation message. */ }
  const duplicate = parsed && links.find(link => !link.deletedAt && link.id !== bookmark?.id && normalizedUrl(link.url) === normalizedUrl(parsed.url) && (!bookmark || normalizedUrl(bookmark.url) !== normalizedUrl(parsed.url)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!parsed) {
      setError("Enter a valid link that starts with http:// or https://.");
      return;
    }
    if (duplicate && !allowCopy) return;
    setBusy(true);
    try {
      await onSave({
        ...bookmark, ...parsed, id: bookmark?.id ?? crypto.randomUUID(), title: title.trim() || suggestedTitle || parsed.domain,
        collection: target, createdAt: bookmark?.createdAt ?? new Date().toISOString(), notes: notes.trim(),
        tags: [...new Set(tags.split(",").map(tag => tag.trim().toLowerCase()).filter(Boolean))], progress,
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save changes.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="dialog-form" onSubmit={submit} noValidate>
    <label htmlFor="save-url">URL</label>
    <input id="save-url" data-dialog-focus={initialUrl ? undefined : ""} type="url" inputMode="url" value={raw} onChange={event => { setRaw(event.target.value); setAllowCopy(false); setError(""); }} placeholder="https://example.com" aria-invalid={Boolean(error) && !parsed} />
    {duplicate && <div className="duplicate">
      Already saved in {collections.find(item => item.id === duplicate.collection)?.name ?? "Unsorted"}.
      {" "}<a href={duplicate.url} target="_blank" rel="noopener noreferrer">Open existing link</a>
      <label><input type="checkbox" checked={allowCopy} onChange={event => setAllowCopy(event.target.checked)} /> Save a copy</label>
    </div>}
    <label htmlFor="save-title">Title <small>(optional)</small></label>
    <input id="save-title" data-dialog-focus={initialUrl ? "" : undefined} value={title} onChange={event => setTitle(event.target.value)} placeholder={suggestedTitle ?? parsed?.domain ?? "Give this link a name"} maxLength={160} />
    <label htmlFor="save-collection">Collection</label>
    <select id="save-collection" value={target} onChange={event => setTarget(event.target.value)}>{collections.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
    <label htmlFor="save-tags">Tags <small>(comma separated)</small></label>
    <input id="save-tags" maxLength={240} value={tags} onChange={event => setTags(event.target.value)} />
    <label htmlFor="save-progress">Progress</label>
    <select id="save-progress" value={progress} onChange={event => setProgress(event.target.value as Progress)}>{Object.entries(progressLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
    <label htmlFor="save-notes">Notes</label>
    <textarea id="save-notes" maxLength={4000} rows={3} value={notes} onChange={event => setNotes(event.target.value)} />
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary form-action" disabled={busy || (Boolean(duplicate) && !allowCopy)}><Link2 size={18} /> {bookmark ? "Save changes" : "Save link"}</button>
  </form>;
}

export function CollectionForm({ collections, existing, initialParent, onSave }: { collections: Collection[]; existing?: Collection; initialParent?: string; onSave: (collection: Collection) => Promise<void> }) {
  const [name, setName] = useState(existing?.name ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [parent, setParent] = useState((existing ? existing.parent : initialParent) ?? "");
  const blockedParents = existing ? descendants(collections, existing.id) : new Set<string>();
  const [style, setStyle] = useState<FolderStyle>(existing?.style ?? "coding");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const trimmedName = name.trim();
    if (!trimmedName) return setError("Enter a collection name.");
    if (blockedParents.has(parent)) return setError("Choose a parent outside this collection.");
    if (collections.some(item => item.id !== existing?.id && (item.parent ?? "") === parent && item.name.toLowerCase() === trimmedName.toLowerCase())) return setError("This folder already contains a collection with that name.");
    setBusy(true);
    try {
      await onSave({ ...existing, id: existing?.id ?? crypto.randomUUID(), name: trimmedName, style, description: description.trim(), parent: parent || undefined });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save changes.");
    } finally {
      setBusy(false);
    }
  }
  return <form className="dialog-form" onSubmit={submit}>
    <label htmlFor="folder-name">Name</label>
    <input id="folder-name" data-dialog-focus value={name} onChange={event => { setName(event.target.value); setError(""); }} maxLength={50} placeholder="e.g. Weekend recipes" />
    <label htmlFor="folder-description">Description</label>
    <textarea id="folder-description" maxLength={400} rows={2} value={description} onChange={event => setDescription(event.target.value)} />
    <label htmlFor="folder-parent">Parent collection</label>
    <select id="folder-parent" value={parent} onChange={event => setParent(event.target.value)}>
      <option value="">Top level</option>
      {collections.filter(item => item.id !== "unsorted" && !blockedParents.has(item.id)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    <fieldset className="palette"><legend>Folder style</legend>
    {Object.entries(folderStyles).map(([id, value]) => {
      const key = id as FolderStyle;
      const Icon = folderIcons[key];
      return <button key={id} type="button" className="color-option" style={{ background: value.color }} aria-label={value.label} aria-pressed={style === key} onClick={() => setStyle(key)}><Icon size={21} /></button>;
    })}</fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary form-action" disabled={busy}>{existing ? "Save changes" : "Create collection"}</button>
  </form>;
}

export function SearchLinks({ links, collections, openInNewTab }: { links: Bookmark[]; collections: Collection[]; openInNewTab: boolean }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const resultId = useId();
  const matches = links.filter(link => matchesLink(link, query, collections)).slice(0, 8);
  const target = openInNewTab ? "_blank" : "_self";
  const current = matches[active];

  return <div className="search-dialog">
    <div className="search-field">
      <Search size={20} aria-hidden="true" />
      <input data-dialog-focus role="combobox" aria-label="Search saved links"
        aria-autocomplete="list" aria-expanded={matches.length > 0} aria-controls={resultId}
        aria-activedescendant={current ? `${resultId}-${active}` : undefined}
        placeholder="Search by title, URL, or collection…" value={query}
        onChange={event => { setQuery(event.target.value); setActive(-1); }}
        onKeyDown={event => {
          if (!matches.length) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const last = matches.length - 1;
            const index = event.key === "ArrowDown" ? (active >= last ? 0 : active + 1) : (active <= 0 ? last : active - 1);
            setActive(index);
            document.getElementById(`${resultId}-${index}`)?.scrollIntoView({ block: "nearest" });
          } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            window.open((current ?? matches[0]).url, target, openInNewTab ? "noopener,noreferrer" : undefined);
          }
        }}
      />
    </div>
    {!matches.length && <p role="status" className="empty">No matching links.</p>}
    <ul id={resultId} role="listbox" aria-label="Matching links" hidden={!matches.length} className="search-results">
      {matches.map((link, index) => <li key={link.id} role="presentation">
        <a id={`${resultId}-${index}`} role="option" aria-selected={active === index} tabIndex={-1}
          className={active === index ? "highlight" : ""} href={link.url} target={target} rel="noopener noreferrer">
          <span><strong>{link.title}</strong><small>{link.domain}</small></span><ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </li>)}
    </ul>
  </div>;
}
