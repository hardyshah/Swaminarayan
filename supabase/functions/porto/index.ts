// PORTO's optional "smart answers" (Supabase Edge Function, Deno).
// The site works without this: PORTO then answers from the site's own books with its built-in search.
// With it, PORTO understands questions in any language, answers in that language, and turns a question
// into Gujarati search words so the books can be searched for it.
//
// Deploy:  supabase functions deploy porto
//          supabase secrets set ANTHROPIC_API_KEY=...  ALLOWED_ORIGIN=https://hardyshah.github.io
// Then set portoAI: true in site/collab/config.js. See supabase/README.md, "PORTO smart answers".
import Anthropic from "npm:@anthropic-ai/sdk";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY
const ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "https://hardyshah.github.io";
const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// A small per-instance limit, so one visitor cannot run up the bill.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now(), win = 60_000, max = 12;
  const list = (hits.get(ip) ?? []).filter((t) => now - t < win);
  list.push(now);
  hits.set(ip, list);
  return list.length > max;
}

const SYSTEM = `You are PORTO, the assistant on a Swaminarayan satsang website (Vachanamrut, Shikshapatri, Kaal Patrak, kirtans and bhajans, the library of books).
Answer the visitor in the language named in "lang" (use that script). Be warm, short and plain: at most 5 sentences.
Answer only from the page text and book passages you are given. When the passages do not answer the question, say so and suggest what to search for. Never invent quotations, page numbers, dates or references.
When you use a passage, name its book and page (they are given with each passage).
Respect the sampraday: refer to Shriji Maharaj / Bhagwan Swaminarayan with reverence.
Fill "search" with 1 to 4 Gujarati words or short phrases that would find the answer in Gujarati books (for example દર્શન, એકાંતિક ધર્મ), whatever language the visitor wrote in.
Fill "action" when the visitor asks PORTO to do something: "read_page" (read this page aloud), "open_book" or "read_book" (with "book" = the book's English name and "page" if given), "find" (search the books), "bhajan" (find a kirtan or bhajan), "feedback" (the visitor wants to leave feedback; put their words in "feedback"), "stop", or "none".`;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["answer", "search", "action", "book", "page", "feedback"],
  properties: {
    answer: { type: "string" },
    search: { type: "array", items: { type: "string" } },
    action: { type: "string", enum: ["none", "read_page", "open_book", "read_book", "find", "bhajan", "feedback", "stop"] },
    book: { type: "string" },
    page: { type: "integer" },
    feedback: { type: "string" },
  },
};

const clip = (s: unknown, n: number) => String(s ?? "").slice(0, n);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("POST only", { status: 405, headers: cors });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "?";
  if (limited(ip)) return Response.json({ error: "Too many questions in a minute. Please wait a little." }, { status: 429, headers: cors });

  let body: { q?: string; lang?: string; page?: { title?: string; url?: string; text?: string }; passages?: { book?: string; page?: string; text?: string }[]; books?: string[] };
  try { body = await req.json(); } catch { return Response.json({ error: "Bad request" }, { status: 400, headers: cors }); }
  const q = clip(body.q, 600).trim();
  if (!q) return Response.json({ error: "Empty question" }, { status: 400, headers: cors });

  const passages = (body.passages ?? []).slice(0, 8)
    .map((p, i) => `[${i + 1}] ${clip(p.book, 120)}, page ${clip(p.page, 20)}:\n${clip(p.text, 1200)}`).join("\n\n");
  const user = [
    `lang: ${clip(body.lang, 20) || "en"}`,
    `Visitor is on: ${clip(body.page?.title, 200)} (${clip(body.page?.url, 300)})`,
    `Books PORTO can open: ${(body.books ?? []).slice(0, 80).map((b) => clip(b, 80)).join("; ")}`,
    `Page text (start):\n${clip(body.page?.text, 6000)}`,
    passages ? `Book passages found for this question:\n${passages}` : "No book passages were found yet.",
    `Visitor: ${q}`,
  ].join("\n\n");

  try {
    const msg = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content: user }],
    });
    if (msg.stop_reason === "refusal") {
      return Response.json({ answer: "", search: [], action: "none", book: "", page: 0, feedback: "", refused: true }, { headers: cors });
    }
    const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return Response.json(JSON.parse(text), { headers: cors });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "PORTO is busy. Please try again in a minute." }, { status: 429, headers: cors });
    if (e instanceof Anthropic.APIError) return Response.json({ error: "PORTO could not answer just now." }, { status: 502, headers: cors });
    if (e instanceof SyntaxError) return Response.json({ error: "PORTO gave an answer it could not read." }, { status: 502, headers: cors });
    throw e;
  }
});
