export function getYouTubeVideoId(raw: string): string | undefined {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return;
  }

  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return;
  const host = url.hostname.replace(/^www\\./, "");
  const [, section, segment] = url.pathname.split("/");
  let candidate: string | null | undefined;
  if (host === "youtu.be") {
    candidate = section;
  } else if (host === "youtube.com" || host === "m.youtube.com") {
    candidate = section === "watch" ? url.searchParams.get("v")
      : ["shorts", "live", "embed"].includes(section) ? segment : undefined;
  }
  return candidate?.length === 11 && /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : undefined;
}
