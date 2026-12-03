"use client";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  FormEvent,
  KeyboardEvent,
} from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Send,
  Square,
  RotateCcw,
  CheckCheck,
  AlertCircle,
  Search,
  MessageSquare,
  Clock,
  Award,
  Sparkles,
  ArrowUpRight,
  SlidersHorizontal,
} from "lucide-react";
import { ACADEMY_CONFIG } from "@/config/academy";

interface RagSource {
  id: string;
  title: string;
  category: string;
  score: number;
  mode: "embedding" | "keyword-fallback";
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  shortTime: string;
  fullTime: string;
  sources?: RagSource[];
}

interface QuickCard {
  id: string;
  category: "programs" | "technique" | "hours";
  author: string;
  role: string;
  title: string;
  timeLabel?: string;
  preview: string;
  prompt: string;
  accent?: "green-bars" | "court-badge";
}

const QUICK_CARDS: QuickCard[] = [
  {
    id: "card-programs",
    category: "programs",
    author: "Academy Desk",
    role: "Programs & Clinics",
    title: "What coaching programs do you offer?",
    timeLabel: "Junior & Adult Pathways",
    preview:
      "Explore Red/Orange/Green ball pathways, High-Performance Clay Squad, and Adult Mastery Clinics.",
    prompt: "What coaching programs do you offer?",
    accent: "court-badge",
  },
  {
    id: "card-serve",
    category: "technique",
    author: "Head Pro",
    role: "Technique Tip",
    title: "How do I improve my kick serve?",
    preview:
      "Get step-by-step cues on continental grip, 12-to-6 brush angle, and topspin height over the net.",
    prompt: "How do I improve my kick serve?",
  },
  {
    id: "card-hours",
    category: "hours",
    author: "Court Concierge",
    role: "Hours & Booking",
    title: "Court hours & booking info",
    timeLabel: "06:30 AM – 10:30 PM",
    preview:
      "Red clay, indoor hard, and outdoor hard court rates, peak hours, and 24-hour cancellation rules.",
    prompt: "Court hours & booking info",
    accent: "green-bars",
  },
  {
    id: "card-clinics",
    category: "programs",
    author: "Academy Desk",
    role: "Clinic Comparison",
    title: "Junior vs. Adult clinics",
    preview:
      "Compare schedules, coach-to-player ratios, NTRP/UTR levels, and monthly vs. drop-in pricing.",
    prompt: "Junior vs. Adult clinics",
  },
];

function getFormattedTimestamps(): { shortTime: string; fullTime: string } {
  const now = new Date();
  const hours24 = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const shortTime = `${String(hours24).padStart(2, "0")}:${minutes}`;

  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  const fullTime = `${String(hours12).padStart(2, "0")}:${minutes}${period}`;

  return { shortTime, fullTime };
}

function TennisBallMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d="M5.6 5.6c2.6 2.6 2.6 10.2 0 12.8" />
      <path d="M18.4 5.6c-2.6 2.6-2.6 10.2 0 12.8" />
    </svg>
  );
}

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<
    "all" | "programs" | "technique" | "hours"
  >("all");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const idCounterRef = useRef(0);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [input]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    idCounterRef.current += 1;
    const userId = `user-${idCounterRef.current}`;
    idCounterRef.current += 1;
    const assistantId = `assistant-${idCounterRef.current}`;

    const userTs = getFormattedTimestamps();
    const userMessage: Message = {
      id: userId,
      role: "user",
      content: trimmed,
      shortTime: userTs.shortTime,
      fullTime: userTs.fullTime,
    };

    const assistantTs = getFormattedTimestamps();
    const nextMessages = [...messages, userMessage];
    setMessages([
      ...nextMessages,
      {
        id: assistantId,
        role: "assistant",
        content: "",
        shortTime: assistantTs.shortTime,
        fullTime: assistantTs.fullTime,
      },
    ]);
    setInput("");
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          data.error || `Request failed with status ${response.status}`
        );
      }

      if (!response.body) {
        throw new Error("No response stream received from server.");
      }

      const rawSources = response.headers.get("X-Rag-Sources");
      let parsedSources: RagSource[] | undefined;
      if (rawSources) {
        try {
          parsedSources = JSON.parse(decodeURIComponent(rawSources)) as RagSource[];
        } catch {
          parsedSources = undefined;
        }
      }

      if (parsedSources && parsedSources.length > 0) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, sources: parsedSources } : m
          )
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunkText = decoder.decode(value, { stream: true });
        if (chunkText) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: m.content + chunkText }
                : m
            )
          );
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.";
      setError(message);
      setMessages((prev) =>
        prev.filter((m) => !(m.id === assistantId && m.content === ""))
      );
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
      textareaRef.current?.focus();
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  };

  const handleClearChat = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setMessages([]);
    setError(null);
    setInput("");
    textareaRef.current?.focus();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const filteredCards = QUICK_CARDS.filter((card) => {
    const matchesCategory =
      activeFilter === "all" || card.category === activeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      card.title.toLowerCase().includes(q) ||
      card.preview.toLowerCase().includes(q) ||
      card.role.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="h-screen w-full bg-[#F3F5F8] p-2 sm:p-4">
      {/* Outer App Shell inspired by the reference UI */}
      <div className="mx-auto flex h-full max-w-6xl gap-3.5 rounded-[28px] bg-[#F7F8FA] p-2.5 shadow-[0_8px_36px_rgba(15,23,42,0.06)] ring-1 ring-black/[0.04] sm:p-3.5">
        {/* Left Slim Icon Rail */}
        <aside className="hidden w-14 shrink-0 flex-col items-center justify-between py-1 sm:flex">
          <button
            type="button"
            onClick={() => setActiveFilter("all")}
            title={ACADEMY_CONFIG.name}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-xs ring-1 ring-black/[0.05] transition-transform hover:scale-105"
          >
            <Image
              src="/tennis-ball.png"
              alt={ACADEMY_CONFIG.name}
              width={26}
              height={26}
              className="h-6.5 w-6.5 object-contain"
              priority
            />
          </button>

          <nav
            aria-label="Quick topic filters"
            className="flex flex-col items-center gap-2.5"
          >
            <button
              type="button"
              onClick={() => setActiveFilter("all")}
              title="All Topics"
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-all ${
                activeFilter === "all"
                  ? "bg-[#18181B] text-white shadow-md"
                  : "bg-white text-gray-600 shadow-[0_2px_8px_rgba(15,23,42,0.06)] hover:text-[#1F2937] hover:shadow-md"
              }`}
            >
              <MessageSquare className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("programs")}
              title="Coaching Programs"
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-all ${
                activeFilter === "programs"
                  ? "bg-[#18181B] text-white shadow-md"
                  : "bg-white text-gray-600 shadow-[0_2px_8px_rgba(15,23,42,0.06)] hover:text-[#1F2937] hover:shadow-md"
              }`}
            >
              <Award className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("hours")}
              title="Court Hours & Rates"
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-all ${
                activeFilter === "hours"
                  ? "bg-[#18181B] text-white shadow-md"
                  : "bg-white text-gray-600 shadow-[0_2px_8px_rgba(15,23,42,0.06)] hover:text-[#1F2937] hover:shadow-md"
              }`}
            >
              <Clock className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("technique")}
              title="Technique & Drills"
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-all ${
                activeFilter === "technique"
                  ? "bg-[#18181B] text-white shadow-md"
                  : "bg-white text-gray-600 shadow-[0_2px_8px_rgba(15,23,42,0.06)] hover:text-[#1F2937] hover:shadow-md"
              }`}
            >
              <Sparkles className="h-4 w-4" />
            </button>
          </nav>

          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={handleClearChat}
              disabled={messages.length === 0 && !error}
              title="Clear Chat"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-600 shadow-[0_2px_8px_rgba(15,23,42,0.06)] transition-all hover:text-[#1F2937] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <div
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white shadow-xs ring-1 ring-black/[0.06]"
              title="Player"
            >
              <Image
                src="/user-avatar.jpg"
                alt="User avatar"
                width={40}
                height={40}
                className="h-full w-full scale-[1.85] object-cover"
              />
            </div>
          </div>
        </aside>

        {/* Middle Quick-Prompts Feed Column (Desktop) */}
        <section
          aria-label="Quick academy prompts"
          className="hidden w-80 shrink-0 flex-col gap-3 lg:flex"
        >
          {/* Search / Filter Pill */}
          <div className="flex items-center gap-2 rounded-full bg-white px-3.5 py-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
            <Search className="h-4 w-4 shrink-0 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics..."
              aria-label="Search academy topics"
              className="w-full bg-transparent text-xs text-[#1F2937] placeholder:text-gray-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setActiveFilter("all");
              }}
              title="Reset filter"
              className="text-gray-400 transition-colors hover:text-gray-700"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Stacked Prompt Cards */}
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-1.5 -m-1.5">
            {filteredCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => sendMessage(card.prompt)}
                className="group flex w-full flex-col rounded-2xl border border-transparent border-l-0 bg-white p-4 text-left shadow-[0_2px_10px_rgba(15,23,42,0.06)] transition-all hover:border-[#8AC219]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8AC219]/20 text-[#4D7008]">
                      <TennisBallMark className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-gray-700">
                        {card.author}
                      </p>
                      <p className="truncate text-[11px] text-gray-400">
                        {card.role}
                      </p>
                    </div>
                  </div>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F3F4F6] text-gray-500 transition-colors group-hover:bg-[#8AC219] group-hover:text-[#1F2937]">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>

                <h3 className="mt-3 text-sm font-semibold leading-snug text-[#1F2937]">
                  {card.title}
                </h3>
                {card.timeLabel && (
                  <p className="mt-0.5 text-[11px] font-medium text-gray-400">
                    {card.timeLabel}
                  </p>
                )}
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-gray-500">
                  {card.preview}
                </p>

                {card.accent === "court-badge" && (
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F6F7F5] px-3 py-2 text-[11px]">
                    <span className="font-medium text-gray-700">
                      10 Red Clay • 8 Hard Courts
                    </span>
                    <span className="rounded-full bg-[#18181B] px-2 py-0.5 text-[10px] font-medium text-white">
                      Explore
                    </span>
                  </div>
                )}

                {card.accent === "green-bars" && (
                  <div className="mt-3 flex items-center gap-1.5">
                    <span className="h-2.5 w-10 rounded-full bg-[#8AC219]/50" />
                    <span className="h-2.5 flex-1 rounded-full bg-[#E6F9EC]" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Right Main Conversation Card */}
        <main className="flex min-w-0 flex-1 flex-col rounded-2xl bg-[#FFFFFF] shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
          {/* Top Bar inside Chat Card */}
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8AC219]/20 sm:hidden">
                <Image
                  src="/tennis-ball.png"
                  alt={ACADEMY_CONFIG.name}
                  width={22}
                  height={22}
                  className="h-5.5 w-5.5 object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-sm font-semibold text-[#1F2937] sm:text-base">
                    {ACADEMY_CONFIG.name}
                  </h1>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#E6F9EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#06492D]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#8AC219]" />
                    {ACADEMY_CONFIG.statusLabel}
                  </span>
                </div>
                <p className="truncate text-xs text-gray-500">
                  {ACADEMY_CONFIG.tagline}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClearChat}
              disabled={messages.length === 0 && !error}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-gray-600 transition-colors hover:border-[#8AC219] hover:text-[#4D7008] focus:outline-none focus:ring-2 focus:ring-[#8AC219]/40 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear Chat</span>
            </button>
          </header>

          {/* Scrollable Message Thread */}
          <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center py-6">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F5F8] p-2.5">
                  <Image
                    src="/tennis-ball.png"
                    alt={ACADEMY_CONFIG.name}
                    width={40}
                    height={40}
                    className="h-9 w-9 object-contain"
                  />
                </div>
                <h2 className="text-lg font-semibold text-[#1F2937] sm:text-xl">
                  Academy Coach &amp; Concierge
                </h2>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-gray-500 sm:text-sm">
                  Select a card on the left or ask anything below about court
                  hours, coaching tiers, clinics, or tennis technique.
                </p>

                {/* Mobile/Tablet Starter Chips (visible below lg) */}
                <div className="mt-5 grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2 lg:hidden">
                  {ACADEMY_CONFIG.starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] px-3.5 py-2.5 text-left text-xs font-medium text-[#1F2937] transition-colors hover:border-[#8AC219] hover:bg-[#E6F9EC]/50"
                    >
                      <span>{prompt}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {messages.map((message) => {
                  const isUser = message.role === "user";

                  if (isUser) {
                    return (
                      <div key={message.id} className="flex flex-col items-end">
                        <div className="flex max-w-[85%] items-end justify-end gap-2.5 sm:max-w-[78%]">
                          <div className="w-full rounded-xl bg-[#F3F4F6] p-4 text-[#1F2937]">
                            <div className="mb-2 flex items-center justify-between gap-4">
                              <span className="text-xs font-semibold text-[#1F2937]">
                                You
                              </span>
                              <CheckCheck
                                className="h-3.5 w-3.5 shrink-0 text-gray-500"
                                aria-label="Sent"
                              />
                            </div>
                            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1F2937]">
                              {message.content}
                            </p>
                          </div>

                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-black/[0.06]"
                            aria-hidden="true"
                          >
                            <Image
                              src="/user-avatar.jpg"
                              alt="You"
                              width={32}
                              height={32}
                              className="h-full w-full scale-[1.85] object-cover"
                            />
                          </div>
                        </div>
                        <span className="mt-1.5 mr-[42px] text-[11px] text-gray-400">
                          Message Sent {message.fullTime}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div key={message.id} className="flex flex-col items-start">
                      <div className="flex max-w-[88%] items-end justify-start gap-2.5 sm:max-w-[82%]">
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8AC219] text-[#1F2937]"
                          aria-hidden="true"
                        >
                          <TennisBallMark className="h-4 w-4" />
                        </div>

                        <div className="w-full rounded-xl bg-[#E6F9EC] p-4 text-[#1F2937]">
                          <div className="mb-2 flex items-center justify-between gap-4">
                            <span className="text-xs font-semibold text-[#1F2937]">
                              Academy Coach
                            </span>
                            <span className="text-xs text-gray-500">
                              {message.shortTime}
                            </span>
                          </div>

                          {message.content ? (
                            <div className="coach-markdown text-sm text-[#1F2937]">
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {message.content}
                              </ReactMarkdown>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 py-1">
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8AC219] [animation-delay:-0.3s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8AC219] [animation-delay:-0.15s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8AC219]" />
                            </div>
                          )}

                          {message.sources && message.sources.length > 0 && (
                            <div className="mt-3 border-t border-[#06492D]/10 pt-2.5">
                              <p className="mb-1.5 text-[10px] font-semibold tracking-wide text-[#06492D]/80 uppercase">
                                Retrieved Context (RAG)
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {message.sources.map((src) => (
                                  <span
                                    key={src.id}
                                    title={`${src.category} (${src.mode})`}
                                    className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-medium text-[#1F2937] ring-1 ring-[#06492D]/15"
                                  >
                                    <span>{src.title}</span>
                                    <span className="text-[10px] text-gray-500">
                                      {Math.round(src.score * 100)}%
                                    </span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="mt-1.5 ml-[42px] text-[11px] text-gray-400">
                        Message Received {message.fullTime}
                      </span>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}

            {error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div>
                  <p className="font-medium">Unable to reach Academy Coach</p>
                  <p className="mt-0.5 text-xs text-red-700">{error}</p>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Composer inside Card */}
          <footer className="shrink-0 border-t border-[#E5E7EB] px-4 py-3.5 sm:px-6">
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-2 rounded-2xl bg-[#F3F4F6] p-3 focus-within:ring-2 focus-within:ring-[#8AC219]"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Start typing your message here..."
                aria-label="Start typing your message here"
                className="max-h-34 w-full resize-none border-0 bg-transparent text-sm text-[#1F2937] placeholder:text-gray-400 focus:outline-none"
              />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => sendMessage("What coaching programs do you offer?")}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium text-gray-600 shadow-2xs transition-colors hover:text-[#1F2937]"
                  >
                    Programs
                  </button>
                  <button
                    type="button"
                    onClick={() => sendMessage("Court hours & booking info")}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium text-gray-600 shadow-2xs transition-colors hover:text-[#1F2937]"
                  >
                    Court Hours
                  </button>
                </div>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    aria-label="Stop generating"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#18181B] text-white transition-opacity hover:opacity-90"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    aria-label="Send message"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#18181B] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </div>
            </form>
          </footer>
        </main>
      </div>
    </div>
  );
}
