// Site voice: text-to-speech for the site's read-aloud (Supabase Edge Function, Deno).
// Voices "krea:<id>" use Krea's Seed TTS 3.0 (secret KREA_API_KEY); the others use Cartesia Sonic 3.6 (secret CARTESIA_API_KEY).
// The site's default read-aloud voice. site/voice.js sends {text, lang, speed} here and plays the MP3 it gets back.
// The Cartesia API key stays in this function's secrets and never reaches visitors' browsers.
// Without the key (or if Cartesia fails) this answers 503 and the site reads with the device's own voice instead.
//
// Deploy:  supabase functions deploy tts --no-verify-jwt
//          supabase secrets set CARTESIA_API_KEY=sk_car_...
// Optional secrets:
//   CARTESIA_VOICE_ID   the default voice, for every language (default: the first Hindi voice in Cartesia's library;
//                       set it to the project's own cloned voice once it is made)
//   CARTESIA_VOICE_ID_MALE / CARTESIA_VOICE_ID_FEMALE   the Indian male / female options (default: the first Hindi
//                       masculine / feminine voice in Cartesia's library)
//   CARTESIA_MODEL      default sonic-3.6
//   CARTESIA_PRONUNCIATION_DICT_ID   a pronunciation dictionary made in the Cartesia playground (optional)
//   ALLOWED_ORIGINS     comma separated, default https://hardyshah.github.io
//   TTS_PER_MINUTE      requests per visitor per minute, default 40
const KEY = Deno.env.get("CARTESIA_API_KEY") ?? "";
const KREA = Deno.env.get("KREA_API_KEY") ?? "";
// Krea Seed TTS 3.0 voices the site offers: a male and a female voice for USA, UK and Indian English and for Gujarati.
// en = the accent code used for English text; say = extra delivery instruction. Pin another voice with a secret
// such as KREA_VOICE_GU_M=<voice_id> after listening on voices.html.
const KREA_VOICES: Record<string, { id: string; en: string; say?: string; style?: string }> = {
  "us-m": { id: "owen_en", en: "en" },
  "us-f": { id: "kayla_en", en: "en" },
  "uk-m": { id: "alistair_en", en: "en-GB" },
  "uk-f": { id: "imogen_en", en: "en-GB" },
  "in-m": { id: "dean_en", en: "en", say: "Speak English with a natural, warm Indian accent, like an educated Gujarati man." },
  // "Vani": the named site voice (skill vani-voice). Keep id, accent and instruction unchanged so Vani sounds the same everywhere.
  "in-f": { id: "meera_gu", en: "en", say: "Speak English with a natural, warm Indian accent." },
  "gu-m": { id: "dean_en", en: "en", say: "Read as a native Gujarati man would, with natural Gujarati pronunciation." },
  // meera_gu with the expressive "katha" style: about twice the pitch movement of hetal_gu (11 vs 6 semitones), which sounded flat
  "gu-f": { id: "meera_gu", en: "en", style: "katha" },
};
// delivery styles (voice_instruction). "katha" = expressive storytelling, so the voice is not flat.
const STYLES: Record<string, string> = {
  calm: "Calm, warm and unhurried, like reading scripture aloud to a family.",
  katha: "Expressive katha storyteller reading to a family. Let the pitch rise and fall naturally through each sentence, give key words a little extra stress and loudness, soften at the end of sentences, take short breaths at commas and a fuller pause at full stops, rise on questions, and articulate every Gujarati syllable clearly. Warm and devotional, never flat or robotic.",
  katha2: "Lively, engaging narrator with rich intonation: clear ups and downs in pitch, varied loudness, slight slowing on important phrases, natural pauses at commas and full stops, crisp articulation. Warm, devotional and alive, like a sant giving katha.",
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function krea(choice: string, text: string, lang: string, speed: number, style: string): Promise<Response> {
  const v = KREA_VOICES[choice];
  const id = Deno.env.get("KREA_VOICE_" + choice.replace("-", "_").toUpperCase()) ?? v.id;
  const code = lang === "en" ? v.en : lang;
  const say = [v.say, STYLES[v.style ?? style] ?? ""].filter(Boolean).join(" ");
  const h = { "Authorization": `Bearer ${KREA}`, "Content-Type": "application/json" };
  const r = await fetch("https://api.krea.ai/generate/audio/bytedance/seed-tts-3.0", {
    method: "POST", headers: h,
    body: JSON.stringify({ prompt: text, voice_id: id, language_code: code, speed: Math.min(2, Math.max(0.5, speed)), ...(say ? { voice_instruction: say } : {}) }),
  });
  if (!r.ok) throw new Error(`krea ${r.status} ${(await r.text()).slice(0, 200)}`);
  const job = await r.json();
  for (let i = 0; i < 80; i++) {
    const j = await (await fetch(`https://api.krea.ai/jobs/${job.job_id}`, { headers: h })).json();
    if (j.status === "completed") {
      const url = j.result?.urls?.[0];
      if (!url) throw new Error("krea: no audio");
      return await fetch(url);
    }
    if (j.status === "failed" || j.status === "cancelled") throw new Error(`krea job ${j.status}`);
    await sleep(i < 10 ? 300 : 700);
  }
  throw new Error("krea: timed out");
}
const MODEL = Deno.env.get("CARTESIA_MODEL") ?? "sonic-3.6";
const VERSION = "2026-08-14";
const API = "https://api.cartesia.ai";
const ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? Deno.env.get("ALLOWED_ORIGIN") ?? "https://hardyshah.github.io")
  .split(",").map((s) => s.trim()).filter(Boolean);
const PER_MIN = +(Deno.env.get("TTS_PER_MINUTE") ?? "40") || 40;
const MAX_CHARS = 600; // the site sends one sentence or paragraph at a time
// tones the site may ask for (devotional reading: calm by default)
const EMOTIONS = new Set(["calm", "content", "peaceful", "serene", "neutral", "grateful", "contemplative", "happy"]);
const LANGS = new Set(["en", "gu", "hi", "mr", "bn", "ta", "te", "kn", "ml", "pa", "ur", "ne", "sa", "fr", "de", "es", "pt", "it", "nl", "ja", "zh", "ko", "ru", "ar", "pl", "tr", "sv"]);

const allowed = (origin: string | null) =>
  !!origin && (ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
function corsFor(origin: string | null): Record<string, string> {
  const ok = allowed(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin! : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Vary": "Origin",
  };
}

// a small per-instance limit, so one visitor cannot run up the bill
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > PER_MIN;
}

// voice choices the site may ask for: "default" (the project's voice), "male", "female" (Indian voices from Cartesia's library)
const VOICES: Record<string, { env: string; gender?: string }> = {
  default: { env: "CARTESIA_VOICE_ID" },
  male: { env: "CARTESIA_VOICE_ID_MALE", gender: "masculine" },
  female: { env: "CARTESIA_VOICE_ID_FEMALE", gender: "feminine" },
};
const voiceIds = new Map<string, string>();
async function voiceFor(choice: string): Promise<string> {
  const key = Object.hasOwn(VOICES, choice) ? choice : "default";
  const v = VOICES[key];
  const known = voiceIds.get(key) ?? Deno.env.get(v.env);
  if (known) return known;
  const g = v.gender ? `&gender=${v.gender}` : "";
  const r = await fetch(`${API}/voices?language=hi&limit=20${g}`, {
    headers: { "Authorization": `Bearer ${KEY}`, "Cartesia-Version": VERSION },
  });
  if (!r.ok) throw new Error(`voices ${r.status}`);
  const j = await r.json();
  const list: { id: string }[] = j.data ?? [];
  if (!list.length) throw new Error("no voices");
  voiceIds.set(key, list[0].id);
  return list[0].id;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const cors = corsFor(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  // GET = is the voice switched on? (the site asks once per visit before it relies on it)
  if (req.method === "GET") return Response.json({ model: MODEL, on: !!(KEY || KREA), cartesia: !!KEY, krea: !!KREA }, { headers: cors });
  if (req.method !== "POST") return new Response("POST only", { status: 405, headers: cors });
  if (origin && !allowed(origin)) return new Response("Not allowed", { status: 403, headers: cors });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "?";
  if (limited(ip)) return Response.json({ error: "too many" }, { status: 429, headers: cors });

  let body: { text?: string; lang?: string; speed?: number; voice?: string; emotion?: string; style?: string };
  try { body = await req.json(); } catch { return Response.json({ error: "bad request" }, { status: 400, headers: cors }); }
  const text = String(body.text ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_CHARS);
  if (!text) return Response.json({ error: "no text" }, { status: 400, headers: cors });
  const base = String(body.lang ?? "en").toLowerCase().slice(0, 2);
  const lang = LANGS.has(base) ? base : "en";
  const speed = Math.min(1.5, Math.max(0.6, +(body.speed ?? 1.2) || 1.2));
  const emotion = EMOTIONS.has(String(body.emotion)) ? String(body.emotion) : "calm";
  const dict = Deno.env.get("CARTESIA_PRONUNCIATION_DICT_ID");
  const choice = String(body.voice ?? "default");

  if (choice.startsWith("krea:")) {
    const k = choice.slice(5);
    if (!Object.hasOwn(KREA_VOICES, k)) return Response.json({ error: "unknown voice" }, { status: 400, headers: cors });
    if (!KREA) return Response.json({ error: "voice not set up" }, { status: 503, headers: cors });
    try {
      const st = Object.hasOwn(STYLES, String(body.style)) ? String(body.style)
        : (emotion === "calm" || emotion === "peaceful" || emotion === "serene") ? "calm" : "";
      const a = await krea(k, text, lang, speed, st);
      if (!a.ok) throw new Error(`krea audio ${a.status}`);
      return new Response(a.body, {
        headers: { ...cors, "Content-Type": /^audio\//.test(a.headers.get("content-type") ?? "") ? a.headers.get("content-type")! : "audio/mpeg", "Cache-Control": "public, max-age=604800" },
      });
    } catch (e) {
      console.error(e);
      return Response.json({ error: "voice service error" }, { status: 503, headers: cors });
    }
  }
  if (!KEY) return Response.json({ error: "voice not set up" }, { status: 503, headers: cors });

  try {
    const r = await fetch(`${API}/tts/bytes`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${KEY}`, "Cartesia-Version": VERSION, "Content-Type": "application/json" },
      body: JSON.stringify({
        model_id: MODEL,
        transcript: text,
        voice: { id: await voiceFor(choice) },
        language: lang,
        output_format: { container: "mp3", sample_rate: 44100, bit_rate: 128000 },
        generation_config: { speed, emotion },
        ...(dict ? { pronunciation_dict_id: dict } : {}),
      }),
    });
    if (!r.ok) {
      console.error("cartesia", r.status, (await r.text()).slice(0, 300));
      return Response.json({ error: "voice service error" }, { status: 503, headers: cors });
    }
    return new Response(r.body, {
      headers: { ...cors, "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=604800" },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "voice service error" }, { status: 503, headers: cors });
  }
});
