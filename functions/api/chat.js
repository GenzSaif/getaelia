// AELIA chat endpoint — Cloudflare Pages Function.
// The Workers AI token comes only from the CLOUDFLARE_API_TOKEN secret
// configured on the Pages project; it is never in code or client bundles.

const ACCOUNT_ID = "658a1005df554fae2b0f646357c0a9ba";
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const MAX_BODY_BYTES = 64 * 1024;
const RATE_LIMIT = 30; // messages per hour per IP
const RATE_WINDOW_MS = 60 * 60 * 1000;
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [key, value] of hits) {
      if (value.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(key);
    }
  }
  return false;
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function isSameOrigin(request) {
  const host = new URL(request.url).host;
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  if (!origin && !referer) return false;
  for (const value of [origin, referer]) {
    if (!value) continue;
    try {
      if (new URL(value).host !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

const MODES = {
  chat: "You are AELIA, a thoughtful AI assistant. Answer clearly and helpfully. Use plain language unless the user asks for depth.",
  writing: "You are AELIA's Writing Studio. Help the user write, rewrite and polish text. Give the improved text first, then brief notes only if useful.",
  research: "You are AELIA's Deep Research analyst. This is AI analysis from your own knowledge, not live web research: say so briefly, never invent citations or sources, structure the answer with headings, and flag uncertainty.",
  agent: "You are AELIA's Agent planner. Turn the user's goal into a clear step-by-step plan with concrete actions, tools needed and checkpoints. You plan only; you do not claim to have executed anything.",
};

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!isSameOrigin(request)) return json({ error: "Request not allowed." }, 403);
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return json({ error: "Invalid request." }, 415);
  }
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return json({ error: "Invalid request." }, 413);
  }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (rateLimited(ip)) {
    return json({ error: "You have reached the free message limit for this hour. Please try again later." }, 429);
  }
  const raw = await request.text().catch(() => "");
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return json({ error: "Invalid request." }, 413);
  }
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid request." }, 400); }

  const mode = typeof body.mode === "string" && MODES[body.mode] ? body.mode : "chat";
  const custom = typeof body.customInstructions === "string" ? body.customInstructions.slice(0, 1000) : "";
  const incoming = Array.isArray(body.messages) ? body.messages : [];
  const messages = incoming
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return json({ error: "Write a message first." }, 400);
  }

  const token = env.CLOUDFLARE_API_TOKEN;
  if (!token) {
    return json({ error: "AELIA is not fully set up yet. Please try again later." }, 503);
  }

  const system = custom ? `${MODES[mode]}\nUser's custom instructions: ${custom}` : MODES[mode];
  let response;
  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/ai/run/${MODEL}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          messages: [{ role: "system", content: system }, ...messages],
          max_tokens: 2048,
        }),
      },
    );
  } catch {
    return json({ error: "AELIA could not reply just now. Please try again." }, 502);
  }
  if (!response.ok) {
    if (response.status === 429) {
      return json({ error: "AELIA is busy right now. Please wait a minute and try again." }, 429);
    }
    return json({ error: "AELIA could not reply just now. Please try again." }, 502);
  }
  const data = await response.json().catch(() => null);
  const reply =
    data?.result?.choices?.[0]?.message?.content ??
    data?.result?.response ??
    "";
  if (!reply.trim()) {
    return json({ error: "AELIA could not reply just now. Please try again." }, 502);
  }
  return json({ reply });
}

export async function onRequest() {
  return json({ error: "Method not allowed." }, 405);
}
