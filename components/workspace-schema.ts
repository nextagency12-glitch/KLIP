import { z } from "zod";
import { parseLink } from "./workspace";

const id = z.string().min(1).max(100);
const timestamp = z.iso.datetime();
const collectionSchema = z.object({
  id,
  name: z.string().min(1).max(50),
  style: z.enum(["unsorted", "coding", "design", "tools", "research", "watch"]),
  description: z.string().max(400).optional(),
  parent: id.optional(),
  pinned: z.boolean().optional(),
});
const bookmarkSchema = z.object({
  id,
  url: z.string().max(8192).refine(value => {
    try { parseLink(value); return true; } catch { return false; }
  }),
  domain: z.string().min(1).max(253),
  title: z.string().min(1).max(253),
  collection: id,
  createdAt: timestamp,
  favorite: z.boolean().optional(),
  notes: z.string().max(4000).optional(),
  tags: z.array(z.string().min(1).max(240)).max(120).optional(),
  progress: z.enum(["explore", "progress", "completed"]).optional(),
  archivedAt: timestamp.optional(),
  deletedAt: timestamp.optional(),
});

export const workspaceSchema = z.object({
  collections: z.array(collectionSchema).max(1000),
  links: z.array(bookmarkSchema).max(10000),
  preferences: z.object({
    layout: z.enum(["list", "grid", "compact"]),
    defaultCollection: id,
    openInNewTab: z.boolean(),
  }).optional(),
}).refine(workspace => {
  const folders = new Map(workspace.collections.map(folder => [folder.id, folder.parent]));
  if (!folders.has("unsorted") || folders.get("unsorted") || folders.size !== workspace.collections.length) return false;
  if (workspace.preferences && !folders.has(workspace.preferences.defaultCollection)) return false;
  const linkIds = new Set(workspace.links.map(link => link.id));
  if (linkIds.size !== workspace.links.length || workspace.links.some(link => !folders.has(link.collection))) return false;
  for (const [folder] of folders) {
    const visited = new Set<string>();
    for (let current: string | undefined = folder; current; current = folders.get(current)) {
      if (visited.has(current) || !folders.has(current)) return false;
      visited.add(current);
    }
  }
  return true;
});
