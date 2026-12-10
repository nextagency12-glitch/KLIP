export const folderStyles = {
  unsorted: { label: "Unsorted", color: "#ddd9d1" },
  coding: { label: "Coding Tutorials", color: "#c1ed74" },
  design: { label: "Design Inspiration", color: "#ff9cbc" },
  tools: { label: "AI & Tools", color: "#c8b6ff" },
  research: { label: "Learning & Research", color: "#a3def8" },
  watch: { label: "Watch Later", color: "#ffce69" },
} as const;

export type FolderStyle = keyof typeof folderStyles;
export type Collection = { id: string; name: string; style: FolderStyle };
export type Bookmark = { id: string; url: string; domain: string; title: string; collection: string; createdAt: string; favorite?: boolean };
export type Workspace = { collections: Collection[]; links: Bookmark[] };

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

export function readWorkspace(): Workspace {
  try {
    const stored = localStorage.getItem(storageKey);
    return stored ? JSON.parse(stored) : initialWorkspace;
  } catch {
    return initialWorkspace;
  }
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
