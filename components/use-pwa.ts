import { useEffect, useState } from "react";
import { parseLink } from "./workspace";

type InstallEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };

export function usePwa() {
  const [offline, setOffline] = useState(false);
  const [install, setInstall] = useState<InstallEvent>();
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    function updateConnection() { setOffline(!navigator.onLine); }
    function onInstall(event: Event) {
      event.preventDefault();
      setInstall(event as InstallEvent);
    }
    function onInstalled() {
      setInstall(undefined);
      setIsInstalled(true);
    }
    updateConnection();
    if (window.matchMedia("(display-mode: standalone)").matches || (window.navigator as Navigator & { standalone?: boolean }).standalone) setIsInstalled(true);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", onInstalled);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Browsers can disable service workers and still use the app online.
      });
    }
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return { offline, installed: isInstalled, install: install ? async () => {
    setInstall(undefined);
    try { await install.prompt(); } catch { /* The browser may close its prompt. */ }
  } : undefined };
}

export function takeSharedLink() {
  const address = new URL(window.location.href);
  const shared = ["shared-url", "shared-text", "shared-title"];
  if (!shared.some(key => address.searchParams.has(key))) return;
  const url = address.searchParams.get("shared-url");
  const text = address.searchParams.get("shared-text");
  for (const key of shared) address.searchParams.delete(key);
  window.history.replaceState(window.history.state, "", address.href);
  for (const raw of [url, text, text?.match(/https?:\/\/[^\s<>"']+/i)?.[0]]) {
    if (!raw) continue;
    try { return parseLink(raw).url; } catch { /* Try the next share field. */ }
  }
  return null;
}
