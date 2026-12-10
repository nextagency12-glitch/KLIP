import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { parseLink, type Workspace } from "./workspace";

const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase = projectUrl && publishableKey ? createClient(projectUrl, publishableKey) : null;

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

const workspaceSchema = z.object({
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

export const emptyWorkspace: Workspace = {
  collections: [{ id: "unsorted", name: "Unsorted", style: "unsorted" }],
  links: [],
};

export async function loadCloudWorkspace(userId: string, signal: AbortSignal) {
  if (!supabase) throw new Error("Cloud storage is unavailable.");
  const { data, error } = await supabase.from("klip_workspaces").select("document,revision").eq("user_id", userId).abortSignal(signal).maybeSingle();
  if (error) throw new Error("Could not load your cloud workspace.");
  return data ? { workspace: workspaceSchema.parse(data.document), revision: z.number().int().positive().parse(data.revision) }
    : { workspace: emptyWorkspace, revision: 0 };
}

export class WorkspaceConflict extends Error {}

export async function persistCloudWorkspace(userId: string, revision: number, workspace: Workspace) {
  if (!supabase) throw new Error("Cloud storage is unavailable.");
  const checked = workspaceSchema.safeParse(workspace);
  if (!checked.success) throw new Error("This workspace contains unsupported data or exceeds a storage limit.");
  const values = { document: checked.data, revision: revision + 1 };
  const table = supabase.from("klip_workspaces");
  const response = revision === 0
    ? await table.insert({ ...values, user_id: userId }).select("revision").single()
    : await table.update(values).eq("user_id", userId).eq("revision", revision).select("revision").maybeSingle();
  if (response.error?.code === "23505" || (!response.error && !response.data)) {
    throw new WorkspaceConflict("Another device updated this workspace.");
  }
  if (response.error) throw new Error("Could not save to Supabase. Check your connection and try again.");
  return z.number().int().positive().parse(response.data?.revision);
}
