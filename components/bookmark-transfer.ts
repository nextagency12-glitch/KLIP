import Papa from "papaparse";
import { parseFragment, type DefaultTreeAdapterMap } from "parse5";
import { normalizedUrl, parseLink, type Bookmark, type Collection, type Workspace } from "./workspace";
import { workspaceSchema } from "./workspace-schema";

export type TransferFormat = "json" | "csv" | "html";
type FolderPath = string[];
type ImportFolder = { path: FolderPath; template?: Pick<Collection, "style" | "description" | "pinned"> };
type ImportLink = Omit<Bookmark, "id" | "collection"> & { path: FolderPath };
export type BookmarkImport = { links: ImportLink[]; folders: ImportFolder[]; invalid: number };
export const maxTransferBytes = 8 * 1024 * 1024;
const maxLinks = 10_000;
const maxFolders = 1000;
const maxDepth = 30;

export function transferFormat(filename: string): TransferFormat {
  const extension = filename.split(".").pop()?.toLowerCase();
  if (extension === "htm" || extension === "html") return "html";
  if (extension === "csv" || extension === "json") return extension;
  throw new Error("Choose a JSON, CSV, or bookmark HTML file.");
}

function folderPaths(collections: Collection[]) {
  const folders = new Map(collections.map(folder => [folder.id, folder]));
  const paths = new Map<string, FolderPath>([["unsorted", []]]);
  for (const { id } of collections) {
    if (paths.has(id)) continue;
    const visited = new Set<string>();
    const chain: Collection[] = [];
    let current = folders.get(id);
    while (current && !paths.has(current.id) && !visited.has(current.id)) {
      visited.add(current.id);
      chain.push(current);
      current = current.parent ? folders.get(current.parent) : undefined;
    }
    let path = (current && paths.get(current.id)) || [];
    for (const folder of chain.reverse()) {
      path = [...path, folder.name];
      paths.set(folder.id, path);
    }
  }
  return paths;
}

function readJson(text: string): BookmarkImport {
  const value: unknown = JSON.parse(text);
  if (value && typeof value === "object" && "version" in value && value.version !== 1) {
    throw new Error("This Klip export version is unsupported.");
  }
  const document = value && typeof value === "object" && "workspace" in value ? value.workspace : value;
  const parsed = workspaceSchema.safeParse(document);
  if (!parsed.success) throw new Error("This JSON file does not contain a supported Klip workspace.");
  const { links, collections } = parsed.data;
  const paths = folderPaths(collections);
  return {
    links: links.filter(link => !link.deletedAt).map(link => ({ ...link, path: paths.get(link.collection) ?? [] })),
    folders: collections.filter(folder => folder.id !== "unsorted").map(({ id, style, description, pinned }) => ({
      path: paths.get(id) ?? [], template: { style, description, pinned },
    })).sort((a, b) => a.path.length - b.path.length),
    invalid: links.filter(link => link.deletedAt).length,
  };
}

function makeLink(raw: string, title: string, path: FolderPath, timestamp?: string): ImportLink {
  if (raw.length > 8192 || path.length > maxDepth) throw new Error("Bookmark exceeds import limits.");
  const parsed = parseLink(raw);
  const date = timestamp ? new Date(timestamp) : new Date();
  return { ...parsed, title: title.trim().slice(0, 160) || parsed.domain, path, createdAt: Number.isNaN(date.valueOf()) ? new Date().toISOString() : date.toISOString() };
}

function readCsv(text: string): BookmarkImport {
  const { data, meta, errors } = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: heading => heading.trim().toLowerCase(),
  });
  if (!meta.fields?.includes("url") || errors.some(error => error.code === "MissingQuotes")) {
    throw new Error("CSV needs a URL column and correctly quoted rows.");
  }
  const links: ImportLink[] = [];
  const damagedRows = new Set(errors.flatMap(error => error.row === undefined ? [] : [error.row]));
  let invalid = 0;
  for (const [index, row] of data.entries()) {
    try {
      if (damagedRows.has(index)) throw new Error();
      const local = row.klip_version === "1";
      const clean = (value = "") => local ? value.replace(/^'(?=[=+\-@\t\r])/, "") : value;
      const value: unknown = row.folder_path ? JSON.parse(row.folder_path) : row.collection ? [clean(row.collection)] : [];
      if (!Array.isArray(value) || !value.every(part => typeof part === "string" && part.trim())) throw new Error();
      const link = makeLink(clean(row.url), clean(row.title), value.map(part => part.trim().slice(0, 50)), row.created_at);
      link.notes = clean(row.notes).slice(0, 4000);
      link.tags = [...new Set(clean(row.tags).slice(0, 240).split(",").map(tag => tag.trim()).filter(Boolean))];
      link.favorite = row.favorite === "true";
      if (row.progress === "explore" || row.progress === "progress" || row.progress === "completed") link.progress = row.progress;
      if (row.archived_at && !Number.isNaN(Date.parse(row.archived_at))) link.archivedAt = new Date(row.archived_at).toISOString();
      links.push(link);
    } catch {
      invalid++;
    }
  }
  return { links, folders: [], invalid };
}

function readHtml(text: string): BookmarkImport {
  type Node = DefaultTreeAdapterMap["childNode"];
  const root = parseFragment(text);
  const result: BookmarkImport = { links: [], folders: [], invalid: 0 };
  function textOf(node: Node): string {
    if ("value" in node) return node.value;
    return "childNodes" in node ? node.childNodes.map(textOf).join("") : "";
  }
  function visit(nodes: Node[], path: FolderPath, state: { pending?: string }) {
    if (path.length > maxDepth) throw new Error("Bookmark folders are nested too deeply.");
    for (const node of nodes) {
      if (!("tagName" in node)) continue;
      if (node.tagName === "h3") {
        state.pending = textOf(node).trim().slice(0, 50) || undefined;
      } else if (node.tagName === "dl") {
        const next = state.pending ? [...path, state.pending] : path;
        if (state.pending) result.folders.push({ path: next });
        state.pending = undefined;
        visit(node.childNodes, next, {});
      } else if (node.tagName === "a") {
        if (result.links.length >= maxLinks) throw new Error("Import supports up to 10,000 bookmarks at a time.");
        const href = node.attrs.find(attr => attr.name === "href")?.value;
        const added = node.attrs.find(attr => attr.name === "add_date")?.value;
        const seconds = Number(added);
        const date = added && Number.isSafeInteger(seconds) && seconds > 0 && seconds < 253402300800
          ? new Date(seconds * 1000).toISOString() : undefined;
        try { result.links.push(makeLink(href ?? "", textOf(node), path, date)); }
        catch { result.invalid++; }
      } else if (["dt", "dd", "p", "div", "body"].includes(node.tagName)) {
        visit(node.childNodes, path, state);
      }
    }
  }
  visit(root.childNodes, [], {});
  return result;
}

export function parseBookmarkFile(text: string, format: TransferFormat): BookmarkImport {
  const source = text.replace(/^\uFEFF/, "");
  const result = format === "json" ? readJson(source) : format === "csv" ? readCsv(source) : readHtml(source);
  if (result.links.length > maxLinks || result.folders.length > maxFolders) throw new Error("Import exceeds the workspace size limit.");
  return result;
}

export function planBookmarkImport(workspace: Workspace, incoming: BookmarkImport, generateId = () => crypto.randomUUID()) {
  const known = new Set(workspace.links.filter(link => !link.deletedAt).map(link => normalizedUrl(link.url)));
  const collections = [...workspace.collections];
  const folders = new Map(collections.map(folder => [JSON.stringify([folder.parent ?? "", folder.name.toLowerCase()]), folder.id]));
  const links: Bookmark[] = [];
  let duplicates = 0;

  function resolveFolder(path: FolderPath, template?: ImportFolder["template"]) {
    if (path.length > maxDepth) throw new Error("Bookmark folders are nested too deeply.");
    let parent: string | undefined;
    for (const [index, name] of path.entries()) {
      if (!parent && name.toLowerCase() === "unsorted") continue;
      const key = JSON.stringify([parent ?? "", name.toLowerCase()]);
      const existing = folders.get(key);
      if (existing) {
        parent = existing;
        continue;
      }
      if (collections.length >= maxFolders) throw new Error("The workspace supports up to 1,000 collections.");
      const id = generateId();
      collections.push({ id, name, parent, style: "coding", ...(index === path.length - 1 ? template : undefined) });
      folders.set(key, id);
      parent = id;
    }
    return parent ?? "unsorted";
  }

  for (const folder of incoming.folders) resolveFolder(folder.path, folder.template);
  for (const { path, ...link } of incoming.links) {
    const key = normalizedUrl(link.url);
    if (known.has(key)) {
      duplicates++;
      continue;
    }
    known.add(key);
    links.push({ ...link, id: generateId(), collection: resolveFolder(path) });
  }
  if (workspace.links.length + links.length > maxLinks) throw new Error("The workspace supports up to 10,000 links.");
  return { workspace: { ...workspace, collections, links: [...links, ...workspace.links] },
    added: links.length, newFolders: collections.length - workspace.collections.length, duplicates, invalid: incoming.invalid };
}

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function asHtml(workspace: Workspace, links: Bookmark[]) {
  const visited = new Set<string>();
  function list(parent?: string, depth = 0): string {
    if (depth > maxDepth) throw new Error("Bookmark folders are nested too deeply for HTML export.");
    const items = links.filter(link => parent ? link.collection === parent : link.collection === "unsorted")
      .map(link => `<DT><A HREF="${escapeHtml(parseLink(link.url).url)}" ADD_DATE="${Math.floor(Date.parse(link.createdAt) / 1000)}">${escapeHtml(link.title)}</A>`);
    for (const folder of workspace.collections) {
      if (folder.id === "unsorted" || folder.parent !== parent || visited.has(folder.id)) continue;
      visited.add(folder.id);
      items.push(`<DT><H3>${escapeHtml(folder.name)}</H3>\n${list(folder.id, depth + 1)}`);
    }
    return `<DL><p>\n${items.join("\n")}\n</DL><p>`;
  }
  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n${list()}\n`;
}

export function exportBookmarks(workspace: Workspace, format: TransferFormat) {
  const links = workspace.links.filter(link => !link.deletedAt);
  if (format === "json") return { mime: "application/json", content: JSON.stringify({ version: 1, workspace: { ...workspace, links } }, null, 2) };
  if (format === "html") return { mime: "text/html", content: asHtml(workspace, links) };
  const paths = folderPaths(workspace.collections);
  const fields = ["klip_version", "url", "title", "folder_path", "notes", "tags", "favorite", "progress", "created_at", "archived_at"];
  const data = links.map(link => [
    "1", link.url, link.title, JSON.stringify(paths.get(link.collection) ?? []),
    link.notes ?? "", link.tags?.join(",") ?? "", String(Boolean(link.favorite)),
    link.progress ?? "", link.createdAt, link.archivedAt ?? "",
  ]);
  const content = Papa.unparse({ fields, data }, { escapeFormulae: true });
  return { mime: "text/csv", content };
}
