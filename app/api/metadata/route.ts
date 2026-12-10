import { z } from "zod";

const videoId = z.string().length(11).regex(/^[a-zA-Z0-9_-]{11}$/);
const metadata = z.object({ title: z.string().trim().min(1) });
const maxBytes = 16_384;
const answers = new Map<string, { title: string; expiresAt: number }>();
const pending = new Map<string, Promise<string | null>>();
let windowEndsAt = 0;
let requests = 0;

async function getTitle(id: string) {
  const endpoint = new URL("https://www.youtube.com/oembed");
  endpoint.searchParams.set("url", `https://www.youtube.com/watch?v=${id}`);
  endpoint.searchParams.set("format", "json");

  try {
    const response = await fetch(endpoint, { redirect: "error", signal: AbortSignal.timeout(3500), cache: "no-store" });
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json") || Number(response.headers.get("content-length")) > maxBytes || !response.body) {
      await response.body?.cancel();
      return null;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let body = "";
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    const parsed = metadata.safeParse(JSON.parse(body + decoder.decode()));
    return parsed.success ? parsed.data.title.slice(0, 160) : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const id = videoId.safeParse(new URL(request.url).searchParams.get("video"));
  if (!id.success) return Response.json({ error: "Invalid video ID" }, { status: 400 });

  const now = Date.now();
  const cached = answers.get(id.data);
  if (cached && cached.expiresAt > now) return Response.json({ title: cached.title });
  let lookup = pending.get(id.data);
  if (!lookup) {
    if (now >= windowEndsAt) {
      windowEndsAt = now + 60_000;
      requests = 0;
    }
    if (requests >= 40) return new Response(null, { status: 429, headers: { "Retry-After": String(Math.ceil((windowEndsAt - now) / 1000)) } });
    requests++;
    lookup = getTitle(id.data).then(title => {
      if (title) {
        if (answers.size >= 128) {
          const oldest = answers.keys().next();
          if (!oldest.done) answers.delete(oldest.value);
        }
        answers.set(id.data, { title, expiresAt: Date.now() + 300_000 });
      }
      return title;
    }).finally(() => pending.delete(id.data));
    pending.set(id.data, lookup);
  }
  const title = await lookup;
  return title ? Response.json({ title }) : new Response(null, { status: 204 });
}
