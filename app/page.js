"use client";

import { useState, useRef, useEffect } from "react";
import {
  Play,
  Tags,
  FileText,
  Film,
  CalendarDays,
  Loader2,
  Copy,
  Check,
  AlertCircle,
  Link as LinkIcon,
  ChevronRight,
} from "lucide-react";

const TABS_EN = [
  { id: "titles", label: "Titles", icon: Play },
  { id: "tags", label: "Tags", icon: Tags },
  { id: "description", label: "Description", icon: FileText },
  { id: "shorts", label: "Shorts ideas", icon: Film },
  { id: "plan", label: "Content plan", icon: CalendarDays },
];

const TABS_RU = [
  { id: "titles", label: "Заголовки", icon: Play },
  { id: "tags", label: "Теги", icon: Tags },
  { id: "description", label: "Описание", icon: FileText },
  { id: "shorts", label: "Идеи для Shorts", icon: Film },
  { id: "plan", label: "План контента", icon: CalendarDays },
];

const STRINGS = {
  en: {
    brandName: "Reelhand",
    brandTagline: "YouTube release kit",
    heroTitle: "Everything you need to publish your next video",
    heroBody:
      "Enter your video title and get optimized titles, tags, a full description, Shorts ideas, and a 10-video content plan — all in one click.",
    urlLabel: "YouTube URL",
    urlPlaceholder: "https://youtube.com/watch?v=...",
    optional: "Optional",
    pullTitle: "Fetch title",
    pulling: "Fetching…",
    pulledFrom: "Fetched title:",
    titleLabel: "Video title",
    titlePlaceholder: "e.g. I tested the $5 vs $500 espresso machine",
    nicheLabel: "Channel topic",
    nichePlaceholder: "e.g. coffee gear reviews",
    notesLabel: "Notes or transcript",
    notesPlaceholder: "Paste a few lines or describe what happens in the video",
    required: "Required",
    submitIdle: "Generate kit",
    submitLoading: "Generating…",
    loadingMsg: "This usually takes 10–20 seconds",
    errorTitle: "Something went wrong",
    copy: "Copy",
    copied: "Copied!",
    copyFailed: "Copy failed",
    hookLabel: "Hook",
    conceptLabel: "Concept",
    footer: `© ${new Date().getFullYear()} Reelhand`,
  },
  ru: {
    brandName: "Reelhand",
    brandTagline: "Релиз-кит для YouTube",
    heroTitle: "Всё нужное для публикации следующего видео",
    heroBody:
      "Введи название видео и получи оптимизированные заголовки, теги, готовое описание, идеи для Shorts и план на 10 видео — одним нажатием.",
    urlLabel: "Ссылка на YouTube",
    urlPlaceholder: "https://youtube.com/watch?v=...",
    optional: "Необязательно",
    pullTitle: "Загрузить название",
    pulling: "Загружаем…",
    pulledFrom: "Загруженное название:",
    titleLabel: "Название видео",
    titlePlaceholder: "Например: Эспрессо за $5 против машины за $500",
    nicheLabel: "Тема канала",
    nichePlaceholder: "Например: обзоры кофейного оборудования",
    notesLabel: "Заметки или транскрипт",
    notesPlaceholder: "Вставь несколько строк или опиши, о чём видео",
    required: "Обязательно",
    submitIdle: "Сгенерировать",
    submitLoading: "Генерируем…",
    loadingMsg: "Обычно занимает 10–20 секунд",
    errorTitle: "Произошла ошибка",
    copy: "Копировать",
    copied: "Скопировано!",
    copyFailed: "Ошибка копирования",
    hookLabel: "Хук",
    conceptLabel: "Концепция",
    footer: `© ${new Date().getFullYear()} Reelhand`,
  },
};

// FIX 3: clipboard.writeText with proper error handling + fallback for HTTP
function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text);
  }
  // Fallback for HTTP / older browsers
  return new Promise((resolve, reject) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error("execCommand failed"));
    } catch (e) {
      document.body.removeChild(ta);
      reject(e);
    }
  });
}

function CopyBtn({ text, copyLabel, copiedLabel, failLabel }) {
  const [state, setState] = useState("idle"); // idle | copied | failed
  return (
    <button
      onClick={() => {
        copyToClipboard(text).then(
          () => {
            setState("copied");
            setTimeout(() => setState("idle"), 1600);
          },
          () => {
            setState("failed");
            setTimeout(() => setState("idle"), 2000);
          }
        );
      }}
      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#1E293B] transition-colors"
      aria-label="Copy to clipboard"
      type="button"
    >
      {state === "copied" ? (
        <Check size={13} className="text-green-500" />
      ) : state === "failed" ? (
        <AlertCircle size={13} className="text-red-500" />
      ) : (
        <Copy size={13} />
      )}
      {state === "copied" ? copiedLabel : state === "failed" ? failLabel : copyLabel}
    </button>
  );
}

export default function Page() {
  // FIX 7: persist lang in localStorage
  const [lang, setLang] = useState("en");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [context, setContext] = useState("");
  const [niche, setNiche] = useState("");
  const [status, setStatus] = useState("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState("titles");
  const [pulling, setPulling] = useState(false);
  const pullingRef = useRef(false); // Bug fix: ref-lock against race condition on fast double-click
  const [pulledTitle, setPulledTitle] = useState(""); // FIX 1: renamed from pulledAuthor
  const [pullError, setPullError] = useState("");

  const resultRef = useRef(null);
  const T = STRINGS[lang];
  const TABS = lang === "ru" ? TABS_RU : TABS_EN;

  // FIX 7: load lang from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("rh_lang");
      if (saved === "en" || saved === "ru") setLang(saved);
    } catch {}
  }, []);

  // FIX 7: save lang to localStorage on change
  function handleLangChange(l) {
    setLang(l);
    try { localStorage.setItem("rh_lang", l); } catch {}
  }

  // FIX: update document lang attribute when user switches language
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // FIX: scroll whenever result changes (not just status), so re-generating works correctly
  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  const canSubmit = title.trim().length > 2 && status !== "loading";

  async function handlePullTitle() {
    if (!url.trim() || pullingRef.current) return; // Bug fix: ref check is synchronous, prevents race
    pullingRef.current = true;
    setPulling(true);
    setPulledTitle("");
    setPullError("");
    try {
      const res = await fetch("/api/fetch-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, lang }),
      });
      // FIX: safe JSON parse — non-JSON error bodies (Next.js 500 HTML) would throw cryptic error
      let data;
      try { data = await res.json(); } catch { throw new Error("Unexpected server response. Please try again."); }
      if (!res.ok) throw new Error(data.error || "Lookup failed");
      if (data.title) {
        setTitle(data.title);
        setPulledTitle(data.title); // FIX 1: show fetched title, not author
      }
    } catch (err) {
      setPullError(err.message);
    } finally {
      pullingRef.current = false;
      setPulling(false);
    }
  }

  async function handleGenerate(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setStatus("loading");
    setErrorMsg("");
    setResult(null);
    setPullError(""); // FIX 4: clear pullError on submit
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, title, niche, context, lang }),
      });
      // FIX: safe JSON parse — non-JSON error bodies would throw cryptic error
      let data;
      try { data = await res.json(); } catch { throw new Error("Unexpected server response. Please try again."); }
      if (!res.ok) throw new Error(data.error || "Request failed");
      setResult(data);
      setStatus("done");
      setActiveTab("titles");
    } catch (err) {
      setErrorMsg(err.message || "Something went wrong.");
      setStatus("error");
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      {/* Header */}
      <header className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-[#2563EB] flex items-center justify-center">
              <Play size={13} fill="white" className="text-white" />
            </div>
            <span className="font-semibold text-[15px] text-[#1E293B]">{T.brandName}</span>
          </div>
          <div className="flex items-center gap-3">
            {/* FIX 8: aria-label on language buttons */}
            <div className="flex rounded-md border border-[#E2E8F0] bg-white overflow-hidden" role="group" aria-label="Language selector">
              {[{ id: "en", label: "EN" }, { id: "ru", label: "RU" }].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleLangChange(opt.id)}
                  aria-label={`Switch to ${opt.id === "en" ? "English" : "Russian"}`}
                  aria-pressed={lang === opt.id}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    lang === opt.id
                      ? "bg-[#2563EB] text-white"
                      : "text-[#64748B] hover:text-[#1E293B] hover:bg-[#F1F5F9]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        {/* Hero */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] leading-tight mb-2">
            {T.heroTitle}
          </h1>
          <p className="text-[#64748B] text-[15px] leading-relaxed max-w-2xl">{T.heroBody}</p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-6">
          <form onSubmit={handleGenerate}>
            <div className="space-y-5">
              {/* URL row */}
              <div>
                <label className="block text-sm font-medium text-[#374151] mb-1.5">
                  {T.urlLabel}
                  <span className="ml-2 text-xs font-normal text-[#9CA3AF]">{T.optional}</span>
                </label>
                <div className="flex gap-2">
                  <input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder={T.urlPlaceholder}
                    className="flex-1 rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition bg-white"
                  />
                  <button
                    type="button"
                    onClick={handlePullTitle}
                    disabled={!url.trim() || pulling || status === "loading"}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#374151] bg-white hover:bg-[#F9FAFB] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {pulling ? <Loader2 size={14} className="animate-spin" /> : <LinkIcon size={14} />}
                    {pulling ? T.pulling : T.pullTitle}
                  </button>
                </div>
                {/* FIX 1: show fetched title, not author */}
                {pulledTitle && (
                  <p className="mt-1.5 text-xs text-green-600">{T.pulledFrom} <span className="font-medium">{pulledTitle}</span></p>
                )}
                {pullError && <p className="mt-1.5 text-xs text-red-500">{pullError}</p>}
              </div>

              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-[#374151] mb-1.5">
                  {T.titleLabel}
                  <span className="ml-2 text-xs font-normal text-red-500">{T.required}</span>
                </label>
                {/* FIX 5: maxLength */}
                <input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    // Bug fix: hide "Fetched title" banner when user edits manually
                    if (pulledTitle && e.target.value !== pulledTitle) setPulledTitle("");
                  }}
                  placeholder={T.titlePlaceholder}
                  maxLength={200}
                  className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition bg-white"
                />
              </div>

              {/* Niche + Notes */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#374151] mb-1.5">{T.nicheLabel}</label>
                  {/* FIX 5: maxLength */}
                  <input
                    value={niche}
                    onChange={(e) => setNiche(e.target.value)}
                    placeholder={T.nichePlaceholder}
                    maxLength={100}
                    className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition bg-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#374151] mb-1.5">{T.notesLabel}</label>
                  {/* FIX 2: textarea instead of input */}
                  <textarea
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    placeholder={T.notesPlaceholder}
                    maxLength={2000}
                    rows={3}
                    className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition bg-white resize-y"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end mt-5 pt-5 border-t border-[#F1F5F9]">
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center gap-2 bg-[#2563EB] text-white font-medium text-sm px-5 py-2.5 rounded-lg hover:bg-[#1D4ED8] disabled:bg-[#93C5FD] disabled:cursor-not-allowed transition-colors"
              >
                {status === "loading" ? (
                  <><Loader2 size={15} className="animate-spin" />{T.submitLoading}</>
                ) : (
                  <>{T.submitIdle}<ChevronRight size={15} /></>
                )}
              </button>
            </div>
          </form>

          {status === "loading" && (
            <div className="mt-4 flex items-center gap-2 text-sm text-[#64748B] bg-[#F8FAFC] rounded-lg px-4 py-3 border border-[#E2E8F0]">
              <Loader2 size={14} className="animate-spin text-[#2563EB]" />
              {T.loadingMsg}
            </div>
          )}

          {status === "error" && (
            <div className="mt-4 flex items-start gap-3 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
              <AlertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-red-700">{T.errorTitle}</p>
                <p className="text-sm text-red-600 mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}
        </div>

        {/* Results */}
        {status === "done" && result && (
          <div ref={resultRef} className="mt-6">
            <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
              {/* Tabs */}
              <div className="flex border-b border-[#E2E8F0] overflow-x-auto">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 min-w-fit flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors border-b-2 ${
                        active
                          ? "border-[#2563EB] text-[#2563EB] bg-[#EFF6FF]"
                          : "border-transparent text-[#64748B] hover:text-[#1E293B] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <Icon size={14} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab content */}
              <div className="p-5 sm:p-6">
                {activeTab === "titles" && (
                  <div className="space-y-2">
                    {result.titles?.map((t, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3"
                      >
                        <p className="text-sm leading-snug text-[#1E293B]">{t}</p>
                        <CopyBtn text={t} copyLabel={T.copy} copiedLabel={T.copied} failLabel={T.copyFailed} />
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "tags" && (
                  <div>
                    <div className="flex flex-wrap gap-2 mb-4">
                      {result.tags?.map((tag, i) => (
                        <span
                          key={i}
                          className="text-xs px-3 py-1.5 rounded-full bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <CopyBtn
                      text={(result.tags || []).join(", ")}
                      copyLabel={T.copy}
                      copiedLabel={T.copied}
                      failLabel={T.copyFailed}
                    />
                  </div>
                )}

                {activeTab === "description" && (
                  <div>
                    <div className="flex justify-end mb-3">
                      <CopyBtn text={result.description || ""} copyLabel={T.copy} copiedLabel={T.copied} failLabel={T.copyFailed} />
                    </div>
                    <pre className="whitespace-pre-wrap text-sm leading-relaxed text-[#374151] bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] p-4 font-[inherit]">
                      {result.description}
                    </pre>
                  </div>
                )}

                {activeTab === "shorts" && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {result.shorts?.map((s, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                      >
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB] mb-1">
                          {T.hookLabel}
                        </p>
                        <p className="text-sm font-medium text-[#1E293B] leading-snug mb-3">{s.hook}</p>
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#9CA3AF] mb-1">
                          {T.conceptLabel}
                        </p>
                        <p className="text-sm text-[#64748B] leading-relaxed">{s.concept}</p>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "plan" && (
                  <div className="divide-y divide-[#F1F5F9]">
                    {result.plan?.map((p, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-4 py-3.5 first:pt-0 last:pb-0"
                      >
                        <span className="text-xs font-mono text-[#9CA3AF] pt-0.5 w-5 shrink-0 text-right">
                          {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-medium text-[#1E293B]">{p.title}</p>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]">
                              {p.format}
                            </span>
                          </div>
                          <p className="text-sm text-[#64748B] mt-1 leading-relaxed">{p.rationale}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="max-w-4xl mx-auto px-4 sm:px-6 py-8 mt-4 border-t border-[#E2E8F0]">
        <p className="text-xs text-[#9CA3AF]">{T.footer}</p>
      </footer>
    </div>
  );
}
