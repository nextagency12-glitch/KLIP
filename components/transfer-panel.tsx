import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Download, Upload } from "lucide-react";
import { exportBookmarks, maxTransferBytes, parseBookmarkFile, planBookmarkImport, transferFormat, type BookmarkImport, type TransferFormat } from "./bookmark-transfer";
import type { Workspace } from "./workspace";

export function TransferPanel({ workspace, disabled, onImport }: {
  workspace: Workspace;
  disabled: boolean;
  onImport: (next: Workspace, message: string) => Promise<boolean>;
}) {
  const [format, setFormat] = useState<TransferFormat>("json");
  const [incoming, setIncoming] = useState<BookmarkImport | null>(null);
  const [filename, setFilename] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const readId = useRef(0);
  const { plan, planError } = useMemo(() => {
    try {
      return { plan: incoming ? planBookmarkImport(workspace, incoming) : undefined, planError: "" };
    } catch (failure) {
      return { plan: undefined, planError: failure instanceof Error ? failure.message : "Could not prepare this import." };
    }
  }, [workspace, incoming]);

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const request = ++readId.current;
    setFilename(file.name);
    setError("");
    setResult("");
    setIncoming(null);
    try {
      if (file.size > maxTransferBytes) throw new Error("Choose a file no larger than 8 MiB.");
      const type = transferFormat(file.name);
      const text = await file.text();
      if (request === readId.current) setIncoming(parseBookmarkFile(text, type));
    } catch (failure) {
      if (request === readId.current) setError(failure instanceof Error ? failure.message : "Could not read this bookmark file.");
    }
  }

  function download() {
    setError("");
    try {
      const { mime, content } = exportBookmarks(workspace, format);
      const address = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
      const link = document.createElement("a");
      link.href = address;
      link.download = `klip-bookmarks.${format}`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(address), 1000);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not export bookmarks.");
    }
  }

  async function apply() {
    if (!plan || busy || disabled) return;
    setBusy(true);
    const links = `${plan.added} ${plan.added === 1 ? "link" : "links"}`;
    const folders = `${plan.newFolders} ${plan.newFolders === 1 ? "collection" : "collections"}`;
    const message = plan.newFolders ? `Imported ${links} and created ${folders}.` : `Imported ${links}.`;
    try {
      if (await onImport(plan.workspace, message)) {
        setIncoming(null);
        setFilename("");
        setResult(message);
      }
    } finally {
      setBusy(false);
    }
  }

  return <section className="settings-form transfer-panel" aria-labelledby="transfer-heading">
    <h2 id="transfer-heading">Import and export</h2>
    <div className="action-group">
      <label htmlFor="export-format">Export format</label>
      <select id="export-format" value={format} onChange={event => setFormat(event.target.value as TransferFormat)}>
        <option value="json">Klip JSON</option><option value="csv">CSV</option><option value="html">Bookmark HTML</option>
      </select>
      <button className="button" onClick={download}><Download size={17} /> Download</button>
    </div>
    <label className="transfer-file" htmlFor="bookmark-file"><Upload size={17} /> Import a bookmark file</label>
    <input id="bookmark-file" type="file" accept=".json,.csv,.html,.htm" onChange={readFile} disabled={busy} />
    <p>Preview a JSON, CSV, or browser bookmark HTML file before importing it.</p>
    {(error || planError) && <p role="alert" className="error">{error || planError}</p>}
    {result && <p role="status">{result}</p>}
    {plan && <div className="import-preview">
      <h3>{filename}</h3>
      <dl>
        <div><dt>New links</dt><dd>{plan.added}</dd></div>
        <div><dt>New collections</dt><dd>{plan.newFolders}</dd></div>
        <div><dt>Duplicates skipped</dt><dd>{plan.duplicates}</dd></div>
        <div><dt>Invalid or excluded</dt><dd>{plan.invalid}</dd></div>
      </dl>
      <div className="action-group">
        <button className="button primary" onClick={apply} disabled={disabled || busy || (!plan.added && !plan.newFolders)}>Confirm import</button>
        <button className="button" disabled={busy} onClick={() => { setIncoming(null); setFilename(""); }}>Cancel</button>
      </div>
    </div>}
  </section>;
}
