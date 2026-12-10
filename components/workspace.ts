export const folderStyles = {
  unsorted: { label: "Unsorted", color: "#ddd9d1" },
  coding: { label: "Coding Tutorials", color: "#c1ed74" },
  design: { label: "Design Inspiration", color: "#ff9cbc" },
  tools: { label: "AI & Tools", color: "#c8b6ff" },
  research: { label: "Learning & Research", color: "#a3def8" },
  watch: { label: "Watch Later", color: "#ffce69" },
} as const;

export type FolderStyle = keyof typeof folderStyles;
export type Collection = { id: string; name: string; style: FolderStyle; description?: string; parent?: string; pinned?: boolean };
export const progressLabels = { explore: "To explore", progress: "In progress", completed: "Completed" } as const;
export type Progress = keyof typeof progressLabels;
export type Layout = "list" | "grid" | "compact";
export type Preferences = { layout: Layout; defaultCollection: string; openInNewTab: boolean };
export const defaultPreferences: Preferences = { layout: "list", defaultCollection: "unsorted", openInNewTab: true };

export type Bookmark = { id: string; url: string; domain: string; title: string; collection: string; createdAt: string; favorite?: boolean; notes?: string; tags?: string[]; progress?: Progress; archivedAt?: string; deletedAt?: string };
export type Workspace = { collections: Collection[]; links: Bookmark[]; preferences?: Preferences };

const sampleLinks = [
  ["The Anatomy of a Design System", "https://www.figma.com/resource-library/design-systems/", "design"],
  ["React: Learn the Fundamentals", "https://react.dev/learn", "coding"],
  ["A Field Guide to the Web", "https://developer.mozilla.org/en-US/docs/Learn_web_development", "research"],
  ["freeCodeCamp Video Tutorials", "https://www.youtube.com/@freecodecamp", "watch"],
  ["Awwwards — Website Inspiration", "https://www.awwwards.com/", "design"],
  ["Hugging Face", "https://huggingface.co/", "tools"],
  ["Web Platform Features", "https://web.dev/", "unsorted"],
  ["Patterns for Building the Web", "https://www.patterns.dev/", "coding"],
] as const;

export const initialWorkspace: Workspace = {
  collections: Object.entries(folderStyles).map(([id, style]) => ({ id, name: style.label, style: id as FolderStyle })),
  links: sampleLinks.map(([title, url, collection], index) => ({
    id: `sample-${index}`, title, url, collection,
    domain: new URL(url).hostname.replace(/^www\./, ""),
    createdAt: new Date(Date.UTC(2026, 11, 9 - index)).toISOString(),
  })),
};

const storageKey = "klip-dashboard-v1";

export function readSavedWorkspace(): Workspace | null {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return null;
    const saved: Workspace | null = JSON.parse(stored);
    if (!Array.isArray(saved?.collections) || !Array.isArray(saved?.links)) return null;
    return {
      ...saved,
      collections: saved.collections.map(folder => folder.parent === folder.id ? { ...folder, parent: undefined } : folder),
    };
  } catch {
    return null;
  }
}

export function readWorkspace(): Workspace {
  return readSavedWorkspace() ?? initialWorkspace;
}

export function writeWorkspace(workspace: Workspace) {
  localStorage.setItem(storageKey, JSON.stringify(workspace));
}

export function parseLink(raw: string) {
  const url = new URL(raw.trim());
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Enter a valid HTTP or HTTPS link.");
  }
  return { url: url.href, domain: url.hostname.replace(/^www\./, "") };
}

export function normalizedUrl(raw: string) {
  const url = new URL(raw);
  url.hash = "";
  return url.href;
}

export function matchesLink(link: Bookmark, query: string, collections: Collection[]) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  const folder = collections.find(collection => collection.id === link.collection);
  const text = [link.title, link.url, link.domain, folder?.name, link.notes, ...(link.tags ?? [])].join(" ").toLowerCase();
  return terms.every(term => text.includes(term));
}

export function descendants(collections: Collection[], id: string) {
  const found = new Set([id]);
  for (const parent of found) {
    for (const collection of collections) {
      if (collection.parent === parent) found.add(collection.id);
    }
  }
  return found;
}
