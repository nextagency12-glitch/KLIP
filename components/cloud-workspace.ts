import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Workspace } from "./workspace";
import { workspaceSchema } from "./workspace-schema";

const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase = projectUrl && publishableKey ? createClient(projectUrl, publishableKey) : null;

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
