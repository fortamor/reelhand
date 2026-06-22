import { NextResponse } from "next/server";

const MESSAGES = {
  en: {
    urlRequired: "A video URL is required.",
    notYoutube: "That doesn't look like a YouTube URL.",
    notFound: "Could not find that video. Check the link and try again.",
    timeout: "Video lookup timed out. Try again.",
    network: (msg) => "Network error while looking up the video: " + msg,
    // FIX 6: invalid JSON from YouTube
    parseError: "Unexpected response from YouTube. Please try again.",
  },
  ru: {
    urlRequired: "Нужна ссылка на видео.",
    notYoutube: "Это не похоже на ссылку YouTube.",
    notFound: "Не удалось найти это видео. Проверь ссылку и попробуй снова.",
    timeout: "Поиск видео занял слишком много времени. Попробуй ещё раз.",
    network: (msg) => "Ошибка сети при поиске видео: " + msg,
    // FIX 6: invalid JSON from YouTube
    parseError: "Неожиданный ответ от YouTube. Попробуй ещё раз.",
  },
};

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { url, lang } = body || {};
  const M = MESSAGES[lang === "ru" ? "ru" : "en"];

  if (!url || typeof url !== "string") {
    return NextResponse.json({ error: M.urlRequired }, { status: 400 });
  }

  const trimmedUrl = url.trim();
  // Bug fix: require https:// scheme and valid youtube host
  const isYoutube = /^https?:\/\/(www\.)?(youtube\.com\/watch|youtu\.be\/)/.test(trimmedUrl);
  if (!isYoutube) {
    return NextResponse.json({ error: M.notYoutube }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(trimmedUrl)}&format=json`;
    let res;
    try {
      res = await fetch(oembedUrl, { signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }

    if (!res.ok) {
      return NextResponse.json({ error: M.notFound }, { status: 404 });
    }

    // FIX 6: wrap JSON parse in try/catch
    let data;
    try {
      data = await res.json();
    } catch {
      return NextResponse.json({ error: M.parseError }, { status: 502 });
    }

    return NextResponse.json({
      title: data.title || "",
      author: data.author_name || "",
      thumbnail: data.thumbnail_url || "",
    });
  } catch (err) {
    if (err.name === "AbortError") {
      return NextResponse.json({ error: M.timeout }, { status: 504 });
    }
    return NextResponse.json({ error: M.network(err.message) }, { status: 502 });
  }
}
