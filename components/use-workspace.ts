import { useEffect, useRef, useState } from "react";
import { emptyWorkspace, loadCloudWorkspace, persistCloudWorkspace, WorkspaceConflict } from "./cloud-workspace";
import { initialWorkspace, readSavedWorkspace, readWorkspace, writeWorkspace, type Workspace } from "./workspace";

export function useWorkspace(userId?: string) {
  const [workspace, setWorkspace] = useState(userId ? emptyWorkspace : initialWorkspace);
  const [revision, setRevision] = useState(0);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">(userId ? "loading" : "ready");
  const [reloadCount, setReloadCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [localCopy, setLocalCopy] = useState<Workspace | null>(null);
  const pending = useRef(false);
  const revisionRef = useRef(0);

  useEffect(() => {
    if (!userId) {
      setWorkspace(readWorkspace());
      return;
    }
    const controller = new AbortController();
    setLocalCopy(readSavedWorkspace());
    loadCloudWorkspace(userId, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setWorkspace(result.workspace);
      revisionRef.current = result.revision;
      setRevision(result.revision);
      setConflict(false);
      setLoadState("ready");
    }).catch(() => {
      if (!controller.signal.aborted) setLoadState("error");
    });
    return () => controller.abort();
  }, [userId, reloadCount]);

  async function commit(updated: Workspace) {
    if (!userId) {
      writeWorkspace(updated);
      setWorkspace(updated);
      return;
    }
    if (loadState !== "ready" || pending.current) throw new Error("Wait for the current cloud operation to finish.");
    if (conflict) throw new Error("Reload the latest workspace before saving again.");
    pending.current = true;
    setSaving(true);
    try {
      const nextRevision = await persistCloudWorkspace(userId, revisionRef.current, updated);
      revisionRef.current = nextRevision;
      setRevision(nextRevision);
      setWorkspace(updated);
    } catch (error) {
      if (error instanceof WorkspaceConflict) {
        setConflict(true);
        throw new Error("Another device saved changes. Reload the cloud workspace before trying again.");
      }
      throw error;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function reload() {
    if (pending.current) return;
    setLoadState("loading");
    setReloadCount(count => count + 1);
  }

  return { workspace, commit, loadState, saving, conflict, reload, importable: revision === 0 ? localCopy : null };
}
