import { NextResponse } from "next/server";

const MESSAGES = {
  en: {
    noApiKey: "GEMINI_API_KEY is not set on the server. Add it to .env.local and restart the app.",
    badJson: "Invalid request.",
    titleTooShort: "Please enter a title of at least 3 characters.",
    apiError: (status, text) => `API error (${status}): ${text.slice(0, 300)}`,
    truncated: "The response was cut off. Please try again.",
    invalidJson: "Something went wrong generating your kit. Please try again.",
    incomplete: "The response was incomplete. Please try again.",
    timeout: "The request timed out. Please try again.",
    network: (msg) => "Network error: " + msg,
  },
  ru: {
    noApiKey: "На сервере не задан GEMINI_API_KEY. Добавь его в .env.local и перезапусти приложение.",
    badJson: "Некорректный запрос.",
    titleTooShort: "Заголовок должен быть не короче 3 символов.",
    apiError: (status, text) => `Ошибка API (${status}): ${text.slice(0, 300)}`,
    truncated: "Ответ обрезался. Попробуй ещё раз.",
    invalidJson: "Не удалось обработать ответ. Попробуй ещё раз.",
    incomplete: "Ответ пришёл неполным. Попробуй ещё раз.",
    timeout: "Запрос занял слишком много времени. Попробуй чуть позже.",
    network: (msg) => "Ошибка сети: " + msg,
  },
};

// Updated to current Gemini models (June 2026)
const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash-lite",
];

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: MESSAGES.en.badJson }, { status: 400 });
  }

  const { url, title, niche, context, lang } = body || {};
  const M = MESSAGES[lang === "ru" ? "ru" : "en"];

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: M.noApiKey }, { status: 500 });
  }

  if (!title || String(title).trim().length < 3) {
    return NextResponse.json({ error: M.titleTooShort }, { status: 400 });
  }

  const languageInstruction =
    lang === "ru"
      ? "Write ALL output text (titles, tags, description, shorts hooks/concepts, plan titles/rationale) in Russian. Keep the JSON keys in English exactly as specified, but every string value must be in natural, native Russian."
      : "Write ALL output text in English.";

  const prompt = `You are a YouTube growth strategist helping an independent creator plan their next upload.

${languageInstruction}

Video URL (context only): ${url || "not provided"}
Working title: ${title}
Channel niche: ${niche || "not specified, infer from title"}
Extra context (transcript snippet, notes, description draft): ${context || "none provided"}

Return ONLY a valid JSON object, no markdown fences, no commentary, with exactly this shape:
{
  "titles": [string, string, string, string, string],
  "tags": [string, ... 15 to 20 short tags],
  "description": string (a ready-to-paste YouTube description, 3-5 short paragraphs, include a natural call to action and 3 timestamps placeholders like 00:00 Intro),
  "shorts": [
    {"hook": string, "concept": string}
    ... 4 items, each a distinct 30-60s Shorts idea derived from the video
  ],
  "plan": [
    {"title": string, "format": string, "rationale": string}
    ... exactly 10 items, a sequence of the next 10 video ideas building on this one, format is one of "Tutorial","Story","List","Reaction","Vlog","Challenge","Deep Dive","Q&A","Comparison","Behind the Scenes"
  ]
}

Make the 5 titles genuinely different strategies (curiosity gap, number/listicle, bold claim, how-to/direct, emotional/personal). Keep tags lowercase, no hashtags. Keep everything specific to the topic, never generic placeholder text.`;

  // Try each model in order, fall back to next on failure
  let lastError = null;
  for (const model of GEMINI_MODELS) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);

      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      let response;
      try {
        response = await fetch(geminiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 4000,
              temperature: 0.7,
            },
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      // If model not found or quota exceeded, try next model
      if (response.status === 404 || response.status === 429) {
        const errText = await response.text();
        lastError = M.apiError(response.status, errText);
        continue;
      }

      if (!response.ok) {
        const errText = await response.text();
        return NextResponse.json({ error: M.apiError(response.status, errText) }, { status: 502 });
      }

      const data = await response.json();

      const rawText = (data.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || "")
        .join("\n")
        .replace(/```json|```/g, "")
        .trim();

      if (!rawText) {
        return NextResponse.json({ error: M.truncated }, { status: 502 });
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return NextResponse.json({ error: M.invalidJson }, { status: 502 });
      }

      const isValid =
        Array.isArray(parsed.titles) &&
        parsed.titles.length > 0 &&
        Array.isArray(parsed.tags) &&
        parsed.tags.length > 0 &&
        typeof parsed.description === "string" &&
        parsed.description.trim().length > 0 &&
        Array.isArray(parsed.shorts) &&
        parsed.shorts.length > 0 &&
        Array.isArray(parsed.plan) &&
        parsed.plan.length > 0;

      if (!isValid) {
        return NextResponse.json({ error: M.incomplete }, { status: 502 });
      }

      return NextResponse.json(parsed);
    } catch (err) {
      if (err.name === "AbortError") {
        return NextResponse.json({ error: M.timeout }, { status: 504 });
      }
      lastError = M.network(err.message);
      // Network error — no point trying next model
      return NextResponse.json({ error: lastError }, { status: 502 });
    }
  }

  // All models failed
  return NextResponse.json({ error: lastError || M.network("All models unavailable") }, { status: 502 });
}
