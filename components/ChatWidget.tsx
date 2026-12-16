"use client";

import {
  FormEvent,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { linkLabel } from "@/lib/chatbot/customer-voice";
import { parseReplyBlocks } from "@/lib/chatbot/reply-format";
import { shouldAnnounceSessionEnd } from "@/lib/chatbot/project-context";
import { SESSION_ENDED_MESSAGE } from "@/lib/chatbot/session-lifecycle";
import type { QuickReply } from "@/lib/chatbot/types";
import { parseSseChunk, type ChatStreamEvent } from "@/lib/chatbot/sse";
import { site } from "@/lib/site";

type MessageStatus = "sending" | "sent" | "failed";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: MessageStatus;
  error?: string;
};

const MAX_CHARS = 4000;
const INTRO_KEY = "vw-chat-intro";
const SIZE_KEY = "vw-chat-size";
const PANEL_MIN = { width: 300, height: 420 };

type PanelSize = { width: number; height: number };

function viewportLimit() {
  if (typeof window === "undefined") return { width: 376, height: 720 };
  return {
    width: Math.max(PANEL_MIN.width, window.innerWidth - 32),
    height: Math.max(PANEL_MIN.height, window.innerHeight - 112),
  };
}

function clampPanel(size: PanelSize): PanelSize {
  const limit = viewportLimit();
  return {
    width: Math.round(Math.min(limit.width, Math.max(PANEL_MIN.width, size.width))),
    height: Math.round(Math.min(limit.height, Math.max(PANEL_MIN.height, size.height))),
  };
}

function readStoredSize() {
  try {
    const raw = window.sessionStorage.getItem(SIZE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PanelSize>;
    if (!Number.isFinite(parsed.width) || !Number.isFinite(parsed.height)) return null;
    return clampPanel({ width: parsed.width as number, height: parsed.height as number });
  } catch {
    return null;
  }
}
const THREAD_KEY = "vw-chat-thread";
const GIVEN_NAME_KEY = "vw-chat-given-name";
const EPOCH_KEY = "vw-chat-epoch";
const NOTICE_KEY = "vw-chat-expiry-notice";
const WELCOME_OPTIONS = [
  { label: "Explore products", message: "What products does VezeWire manufacture?" },
  { label: "Request a quotation", message: "I would like to request a quotation." },
  { label: "Discuss technical requirements", message: "I want to discuss technical requirements." },
  { label: "Connect with sales", message: "I would like to connect with your sales team." },
  { label: "Business partnership", message: "I want to discuss a business partnership." },
  { label: "Customer support", message: "I need help with an existing order." },
];
const OTHER_PROMPT = "Other";

function uid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

class ChatRequestError extends Error {
  constructor(
    message: string,
    readonly code: "offline" | "timeout" | "empty" | "too_long" | "expired" | "unknown",
  ) {
    super(message);
    this.name = "ChatRequestError";
  }
}

type ChatApiResponse = {
  ok?: boolean;
  error?: string;
  reply?: string;
  retryable?: boolean;
  phoneCaptured?: boolean;
  leadEmailed?: boolean;
  leadStatus?: "none" | "sent" | "failed" | "pending";
  messages?: Array<{ id: string; role: "user" | "assistant"; content: string }>;
  onboarding?: "unknown" | "guest" | "registered";
  onboardingLead?: "none" | "sent" | "failed";
  firstName?: string | null;
  sessionExpired?: boolean;
  quickReplies?: QuickReply[];
  draftRevision?: number;
  activeProjectId?: string;
};

const APPROVED_LINK =
  /https:\/\/(?:www\.)?vezewire\.(?:com|us)(?:\/[^\s)]*)?|mailto:(?:sales|giri|mp)@vezewire\.com|https:\/\/wa\.me\/919880270087|(?:sales|giri|mp)@vezewire\.com/gi;

function LinkedText({ text }: { text: string }) {
  const parts: Array<{ text: string; href?: string }> = [];
  let last = 0;
  for (const match of text.matchAll(APPROVED_LINK)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ text: match[0], href: match[0] });
    last = start + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return (
    <>
      {parts.map((part, index) =>
        part.href ? (
          <a
            key={`${part.href}-${index}`}
            href={part.href.includes("@") && !part.href.startsWith("mailto:") ? `mailto:${part.href}` : part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {linkLabel(part.href.includes("@") && !part.href.startsWith("mailto:") ? `mailto:${part.href}` : part.href)}
          </a>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}

function ThinkingDots() {
  return (
    <div className="flex items-center gap-1.5 py-1" aria-label="VezeWire is thinking">
      <span className="chat-dot h-2 w-2 rounded-full bg-vw-red" />
      <span className="chat-dot chat-dot-2 h-2 w-2 rounded-full bg-vw-red" />
      <span className="chat-dot chat-dot-3 h-2 w-2 rounded-full bg-vw-red" />
    </div>
  );
}

function TypeCaret() {
  return <span className="ml-0.5 inline-block h-4 w-0.5 bg-vw-red align-middle motion-safe:animate-pulse" aria-hidden="true" />;
}

function MessageText({ content, caret }: { content: string; caret?: boolean }) {
  const blocks = parseReplyBlocks(content);
  return (
    <div className="space-y-2 break-words">
      {blocks.map((block, index) => {
        const end = caret && index === blocks.length - 1;
        if (block.type === "heading") {
          return (
            <p key={index} className="font-semibold text-vw-ink">
              <LinkedText text={block.text} />
              {end ? <TypeCaret /> : null}
            </p>
          );
        }
        if (block.type === "list") {
          const ListTag = block.ordered ? "ol" : "ul";
          return (
            <ListTag key={index} className={`${block.ordered ? "list-decimal" : "list-disc"} space-y-1 pl-5`}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className="pl-1">
                  <LinkedText text={item} />
                  {end && itemIndex === block.items.length - 1 ? <TypeCaret /> : null}
                </li>
              ))}
            </ListTag>
          );
        }
        return (
          <p key={index}>
            <LinkedText text={block.text} />
            {end ? <TypeCaret /> : null}
          </p>
        );
      })}
    </div>
  );
}

function writeLocalThread(messages: ChatMessage[]) {
  try {
    window.localStorage.setItem(
      THREAD_KEY,
      JSON.stringify(messages.filter((item) => item.status === "sent").map(({ id, role, content }) => ({ id, role, content }))),
    );
  } catch {
    /* private mode */
  }
}

async function streamChat(
  text: string,
  signal: AbortSignal,
  onEvent: (event: ChatStreamEvent) => void,
  extra?: { clientMessageId?: string; action?: { type: "submit"; draftRevision?: number; projectId?: string } },
) {
  const trimmed = text.trim();
  if (!trimmed) throw new ChatRequestError("Please type a message before sending.", "empty");
  if (trimmed.length > MAX_CHARS) throw new ChatRequestError(`Keep it under ${MAX_CHARS} characters.`, "too_long");
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new ChatRequestError("You appear to be offline. Check your connection and try again.", "offline");
  }

  let response: Response;
  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      credentials: "same-origin",
      signal,
      body: JSON.stringify({
        message: trimmed,
        page: window.location.pathname,
        stream: true,
        clientMessageId: extra?.clientMessageId,
        action: extra?.action,
      }),
    });
  } catch {
    if (signal.aborted) throw new ChatRequestError("Generation stopped.", "timeout");
    throw new ChatRequestError("You appear to be offline. Check your connection and try again.", "offline");
  }

  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/event-stream")) {
    const payload = (await response.json().catch(() => null)) as ChatApiResponse | null;
    if (payload?.sessionExpired) {
      throw new ChatRequestError(payload.error || SESSION_ENDED_MESSAGE, "expired");
    }
    if (!response.ok || !payload?.ok || !payload.reply) {
      throw new ChatRequestError(payload?.error || "Something went wrong. Please try again.", "unknown");
    }
    onEvent({
      type: "done",
      reply: payload.reply,
      rendering: "buffered",
      leadStatus: payload.leadStatus === "sent" || payload.leadStatus === "failed" ? payload.leadStatus : "none",
      phoneCaptured: Boolean(payload.phoneCaptured),
      leadEmailed: Boolean(payload.leadEmailed),
      messages: payload.messages ?? [],
      timing: { upstreamFirstDeltaMs: null, validatedMs: 0, totalMs: 0 },
    });
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) throw new ChatRequestError("Something went wrong. Please try again.", "unknown");
  const decoder = new TextDecoder();
  let buffer = "";
  let sawDone = false;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const parsed = parseSseChunk(buffer);
    buffer = parsed.rest;
    for (const event of parsed.events) {
      onEvent(event);
      if (event.type === "done") sawDone = true;
      if (event.type === "error") throw new ChatRequestError(event.message, "unknown");
      if (event.type === "cancelled") throw new ChatRequestError("Generation stopped.", "timeout");
    }
  }
  if (!sawDone) {
    throw new ChatRequestError(
      response.ok ? "The reply was interrupted. Please try again." : "Something went wrong. Please try again.",
      "unknown",
    );
  }
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
      <path
        d="M5 6.5h14v9.5H9.2L5 19.5V6.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 10h7M8.5 13h4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function ChatWidget() {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const stickRef = useRef(true);
  const turnRef = useRef(0);
  const phaseRef = useRef<"idle" | "generating">("idle");
  const sizedRef = useRef(false);
  const pendingRef = useRef<{ id: string; text: string; prompt: boolean } | null>(null);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState<"loading" | "unknown" | "guest" | "registered">("loading");
  const [firstName, setFirstName] = useState<string | null>(null);
  const [leadForm, setLeadForm] = useState({ name: "", email: "", organization: "", consent: false });
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadBusy, setLeadBusy] = useState(false);
  const [leadRetry, setLeadRetry] = useState(false);
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [offline, setOffline] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [cookiesUp, setCookiesUp] = useState(false);
  const [handshake, setHandshake] = useState(false);
  const closeReady = useRef(true);
  const checkRef = useRef(0);
  const suppressExpiryUntil = useRef(0);
  const skipRevealRef = useRef(false);
  const [historyReady, setHistoryReady] = useState(false);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [draftRevision, setDraftRevision] = useState(0);
  const [activeProjectId, setActiveProjectId] = useState("project-1");
  const [panelSize, setPanelSize] = useState<PanelSize>({ width: 376, height: 512 });

  const overLimit = draft.length > MAX_CHARS;
  const panelLimit = viewportLimit();
  const panelAtMin = panelSize.width <= PANEL_MIN.width + 1 && panelSize.height <= PANEL_MIN.height + 1;
  const panelAtMax = panelSize.width >= panelLimit.width - 1 && panelSize.height >= panelLimit.height - 1;
  const showPrompts = messages.filter((m) => m.role === "user").length === 0;
  const dock = cookiesUp ? "bottom-[10.5rem] sm:bottom-[9.75rem]" : "bottom-24";

  const persistIntro = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* private mode */
    }
  }, []);

  const markIntroSeen = useCallback(() => {
    persistIntro();
    setHandshake(false);
  }, [persistIntro]);

  function openChat() {
    markIntroSeen();
    setOpen(true);
  }

  useEffect(() => {
    const syncCookies = () =>
      setCookiesUp(!window.localStorage.getItem("vw-cookies"));
    syncCookies();
    window.addEventListener("vw-cookies-accepted", syncCookies);
    return () => window.removeEventListener("vw-cookies-accepted", syncCookies);
  }, []);

  useEffect(() => {
    const stored = readStoredSize();
    if (stored) {
      sizedRef.current = true;
      setPanelSize(stored);
    }
    const onResize = () => setPanelSize((current) => clampPanel(current));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (sizedRef.current) return;
    setPanelSize(
      clampPanel({
        width: Math.min(376, window.innerWidth - 24),
        height: Math.min(showLeadForm ? 704 : 512, window.innerHeight - 140),
      }),
    );
  }, [showLeadForm]);

  function rememberSize(next: PanelSize) {
    const clamped = clampPanel(next);
    sizedRef.current = true;
    setPanelSize(clamped);
    try {
      window.sessionStorage.setItem(SIZE_KEY, JSON.stringify(clamped));
    } catch {
      /* private mode */
    }
  }

  function stepPanel(direction: 1 | -1) {
    setPanelSize((current) => {
      const next = clampPanel({
        width: current.width + direction * 64,
        height: current.height + direction * 88,
      });
      sizedRef.current = true;
      try {
        window.sessionStorage.setItem(SIZE_KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
  }

  function onResizePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    const origin = { x: event.clientX, y: event.clientY, width: panelSize.width, height: panelSize.height };
    const move = (ev: PointerEvent) => {
      rememberSize({
        width: origin.width + (origin.x - ev.clientX),
        height: origin.height + (origin.y - ev.clientY),
      });
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  const clearConversation = useCallback((options: { notice: boolean; form: boolean }) => {
    abortRef.current?.abort();
    turnRef.current += 1;
    phaseRef.current = "idle";
    pendingRef.current = null;
    setBusy(false);
    setStreamingId(null);
    setMessages([]);
    setDraft("");
    setFirstName(null);
    setLeadForm({ name: "", email: "", organization: "", consent: false });
    setLeadError(null);
    setLeadRetry(false);
    setOnboarding("unknown");
    setShowLeadForm(options.form);
    setComposerError(null);
    setQuickReplies([]);
    try {
      window.localStorage.removeItem(THREAD_KEY);
      window.sessionStorage.removeItem(GIVEN_NAME_KEY);
      window.localStorage.setItem(EPOCH_KEY, String(Date.now()));
    } catch {
      /* private mode */
    }
    if (!options.notice) {
      setBanner(null);
      return;
    }
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(NOTICE_KEY) === "1";
      window.sessionStorage.setItem(NOTICE_KEY, "1");
    } catch {
      seen = false;
    }
    if (!seen) setBanner(SESSION_ENDED_MESSAGE);
  }, []);

  const applyPayload = useCallback((payload: ChatApiResponse) => {
    if (payload.sessionExpired) {
      if (shouldAnnounceSessionEnd({ expired: true, suppressUntil: suppressExpiryUntil.current, now: Date.now() })) {
        clearConversation({ notice: true, form: true });
      }
      return;
    }
    setQuickReplies(payload.quickReplies ?? []);
    if (typeof payload.draftRevision === "number") setDraftRevision(payload.draftRevision);
    if (payload.activeProjectId) setActiveProjectId(payload.activeProjectId);
    const restored = (payload.messages ?? []).map((item) => ({
      id: item.id,
      role: item.role,
      content: item.content,
      status: "sent" as const,
    }));
    setMessages((local) => {
      const serverIds = new Set(restored.map((item) => item.id));
      const remaining = new Map<string, number>();
      for (const item of restored) {
        const key = `${item.role}\0${item.content}`;
        remaining.set(key, (remaining.get(key) ?? 0) + 1);
      }
      const pending = local.filter((item) => {
        if (serverIds.has(item.id)) return false;
        const key = `${item.role}\0${item.content}`;
        const count = remaining.get(key) ?? 0;
        if (count > 0) {
          remaining.set(key, count - 1);
          return false;
        }
        return true;
      });
      return pending.length ? [...restored, ...pending] : restored;
    });
    if (payload.onboarding === "guest" || payload.onboarding === "registered") setOnboarding(payload.onboarding);
    else setOnboarding(restored.length ? "guest" : "unknown");
    setFirstName(payload.firstName ?? null);
    try {
      if (payload.firstName) window.sessionStorage.setItem(GIVEN_NAME_KEY, payload.firstName);
      else window.sessionStorage.removeItem(GIVEN_NAME_KEY);
    } catch {
      /* private mode */
    }
    if (payload.onboardingLead === "failed") setLeadRetry(true);
  }, [clearConversation]);

  const refreshSession = useCallback(async () => {
    if (phaseRef.current !== "idle") return;
    const token = ++checkRef.current;
    const turn = turnRef.current;
    try {
      const response = await fetch("/api/chat", { credentials: "same-origin", cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as ChatApiResponse | null;
      if (token !== checkRef.current || turn !== turnRef.current || phaseRef.current !== "idle" || !response.ok || !payload?.ok) {
        if (token === checkRef.current) setOnboarding((current) => (current === "loading" ? "unknown" : current));
        return;
      }
      applyPayload(payload);
    } catch {
      if (token === checkRef.current) setOnboarding((current) => (current === "loading" ? "unknown" : current));
    } finally {
      if (token === checkRef.current) setHistoryReady(true);
    }
  }, [applyPayload]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    if (open) void refreshSession();
  }, [open, refreshSession]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshSession();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === EPOCH_KEY) void refreshSession();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
    };
  }, [refreshSession]);

  useEffect(() => {
    if (!historyReady) return;
    writeLocalThread(messages);
  }, [historyReady, messages]);

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(INTRO_KEY) === "1";
    } catch {
      seen = true;
    }
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (seen) return;

    closeReady.current = false;
    const openTimer = window.setTimeout(
      () => {
        setHandshake(true);
        setOpen(true);
        persistIntro();
      },
      reduce ? 0 : 400,
    );
    const unlockTimer = window.setTimeout(
      () => {
        closeReady.current = true;
      },
      reduce ? 0 : 2400,
    );

    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(unlockTimer);
    };
  }, [persistIntro]);

  useEffect(() => {
    const syncOnline = () => {
      const on = navigator.onLine;
      setOffline(!on);
      if (on)
        setBanner((current) =>
          current?.toLowerCase().includes("offline") ? null : current,
        );
      else setBanner("You’re offline. Reconnect to send a message.");
    };
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!open || !stickRef.current) return;
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [open, messages, busy, streamingId, showLeadForm]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(
      () => inputRef.current?.focus(),
      handshake ? 1600 : 80,
    );
    return () => window.clearTimeout(t);
  }, [open, handshake]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        markIntroSeen();
        setOpen(false);
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!closeReady.current) return;
      const node = rootRef.current;
      if (node && !node.contains(event.target as Node)) {
        markIntroSeen();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, markIntroSeen]);

  function stopGenerating() {
    skipRevealRef.current = true;
    abortRef.current?.abort();
  }

  function revealTypedReply(full: string, turn: number, flush: (next: string, status: MessageStatus) => void) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const words = full.match(/\S+\s*/g) ?? [full];
    if (reduce || words.length < 2) {
      flush(full, "sent");
      return Promise.resolve();
    }
    const delay = 80;
    let index = 0;
    return new Promise<void>((resolve) => {
      const step = () => {
        if (turnRef.current !== turn) {
          resolve();
          return;
        }
        if (skipRevealRef.current) {
          flush(full, "sent");
          resolve();
          return;
        }
        index = Math.min(words.length, index + 1);
        const finished = index >= words.length;
        flush(words.slice(0, index).join(""), finished ? "sent" : "sending");
        if (finished) {
          resolve();
          return;
        }
        window.setTimeout(step, delay);
      };
      step();
    });
  }

  function supportGreeting() {
    return firstName ? `Hi ${firstName}, how can I help you today?` : "Hi, how can I help you today?";
  }

  function showPromptGreeting() {
    stickRef.current = true;
    setMessages((prev) => [...prev, { id: uid(), role: "assistant", content: supportGreeting(), status: "sent" }]);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  async function deliver(userId: string, text: string, options?: { greet?: boolean; action?: { type: "submit"; draftRevision?: number; projectId?: string } }) {
    const turn = ++turnRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 28000);
    const assistantId = uid();
    skipRevealRef.current = false;
    phaseRef.current = "generating";
    setBusy(true);
    setStreamingId(assistantId);
    setBanner(null);
    setQuickReplies([]);
    setMessages((prev) => [
      ...prev.filter((item) => item.id !== assistantId),
      ...(options?.greet ? [{ id: uid(), role: "assistant" as const, content: supportGreeting(), status: "sent" as const }] : []),
      { id: assistantId, role: "assistant", content: "", status: "sending" },
    ]);

    const flush = (next: string, status: MessageStatus) => {
      setMessages((prev) => prev.map((item) => (item.id === assistantId ? { ...item, content: next, status } : item)));
    };
    let reply = "";
    let leadFailed = false;

    try {
      await streamChat(text, controller.signal, (event) => {
        if (event.type === "done") {
          reply = event.reply;
          leadFailed = event.leadStatus === "failed";
          setQuickReplies(event.quickReplies ?? []);
          if (typeof event.draftRevision === "number") setDraftRevision(event.draftRevision);
          if (event.activeProjectId) setActiveProjectId(event.activeProjectId);
          setMessages((prev) => prev.map((item) => (item.id === userId ? { ...item, status: "sent" } : item)));
        }
      }, { clientMessageId: userId, action: options?.action });
      if (turnRef.current === turn && reply) await revealTypedReply(reply, turn, flush);
      if (turnRef.current === turn && leadFailed) {
        setBanner("Sales did not receive this enquiry. Use the contact page or sales@vezewire.com.");
      }
    } catch (error) {
      if (turnRef.current !== turn) return;
      const err = error instanceof ChatRequestError ? error : new ChatRequestError("Something went wrong. Please try again.", "unknown");
      setMessages((prev) =>
        prev
          .filter((item) => item.id !== assistantId || item.status === "sent")
          .map((item) => (item.id === userId ? { ...item, status: "failed" as const, error: err.message } : item)),
      );
      if (err.code === "expired") {
        if (shouldAnnounceSessionEnd({ expired: true, suppressUntil: suppressExpiryUntil.current, now: Date.now() })) {
          clearConversation({ notice: true, form: true });
        }
        return;
      }
      if (err.code === "offline") setBanner("You’re offline. Check your connection and retry.");
      else if (err.message === "Generation stopped.") setBanner("Generation stopped. You can send the question again.");
      else if (err.code === "timeout") setBanner("No response in time. Retry the last message.");
      else if (err.code !== "empty") setBanner(err.message);
    } finally {
      window.clearTimeout(timeout);
      if (turnRef.current === turn) {
        phaseRef.current = "idle";
        setBusy(false);
        setStreamingId(null);
      }
    }
  }

  useEffect(() => {
    const pending = pendingRef.current;
    if (!pending || onboarding === "loading") return;
    if (onboarding === "unknown") {
      setShowLeadForm(true);
      return;
    }
    if (showLeadForm) return;
    pendingRef.current = null;
    if (pending.prompt && pending.text === OTHER_PROMPT) {
      showPromptGreeting();
      return;
    }
    void deliver(pending.id, pending.text, { greet: pending.prompt });
  }, [onboarding, showLeadForm]);

  function submitText(raw: string, prompt = false, action?: { type: "submit"; draftRevision?: number; projectId?: string }) {
    const text = raw.trim();
    if (!historyReady || busy) return;
    if (!text) {
      setComposerError("Type a message to send.");
      inputRef.current?.focus();
      return;
    }
    if (text.length > MAX_CHARS) {
      setComposerError(`Trim the message to ${MAX_CHARS} characters.`);
      return;
    }
    if (offline) {
      setComposerError("You’re offline. Reconnect, then send.");
      return;
    }
    if (showLeadForm && onboarding !== "registered") return;
    if (onboarding === "unknown" || onboarding === "loading") {
      setComposerError(null);
      stickRef.current = true;
      const id = pendingRef.current?.id ?? uid();
      pendingRef.current = { id, text, prompt };
      setMessages((prev) => [
        ...prev.filter((item) => item.id !== id),
        { id, role: "user", content: text, status: "sent" },
      ]);
      setDraft("");
      if (onboarding === "unknown") setShowLeadForm(true);
      return;
    }

    setComposerError(null);
    stickRef.current = true;
    const id = uid();
    setMessages((prev) => [
      ...prev,
      { id, role: "user", content: text, status: "sent" },
    ]);
    setDraft("");
    if (prompt && text === OTHER_PROMPT) {
      showPromptGreeting();
      return;
    }
    void deliver(id, text, { greet: prompt, action });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submitText(draft);
  }

  function onComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitText(draft);
    }
  }

  function retry(message: ChatMessage) {
    if (message.role !== "user") return;
    stickRef.current = true;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === message.id ? { ...m, status: "sending", error: undefined } : m,
      ),
    );
    void deliver(message.id, message.content);
  }

  async function submitLead(mode: "contact" | "guest") {
    if (leadBusy) return;
    if (mode === "contact" && !leadForm.organization.trim()) {
      setLeadError("Enter your organization.");
      return;
    }
    setLeadBusy(true);
    setLeadError(null);
    try {
      const response = await fetch("/api/chat/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(
          mode === "guest"
            ? { mode: "guest" }
            : { name: leadForm.name, email: leadForm.email, organization: leadForm.organization, consent: leadForm.consent },
        ),
      });
      const payload = (await response.json().catch(() => null)) as ChatApiResponse & { message?: string; status?: string } | null;
      if (!response.ok || !payload?.ok) {
        setLeadError(payload?.message || payload?.error || "Check the name, email, organization, and consent box.");
        return;
      }
      setOnboarding(payload.onboarding === "guest" || payload.onboarding === "registered" ? payload.onboarding : "registered");
      if (payload.firstName) {
        setFirstName(payload.firstName);
        window.sessionStorage.setItem(GIVEN_NAME_KEY, payload.firstName);
      }
      if (payload.status === "failed") {
        setLeadRetry(true);
        setShowLeadForm(true);
        setBanner(payload.message || "The sales team did not receive these details. You can retry, or email sales@vezewire.com.");
      } else {
        setLeadRetry(false);
        setShowLeadForm(false);
        if (payload.status === "sent") setBanner(null);
      }
    } catch {
      setLeadError("The details were not sent. You can retry, continue as a guest, or email sales@vezewire.com.");
    } finally {
      setLeadBusy(false);
    }
  }

  async function resetThread() {
    suppressExpiryUntil.current = Date.now() + 4000;
    checkRef.current += 1;
    clearConversation({ notice: false, form: true });
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ reset: true }),
      });
      const payload = (await response.json().catch(() => null)) as ChatApiResponse | null;
      if (payload?.ok) applyPayload(payload);
    } catch {
      /* the local conversation is already cleared */
    }
    setShowLeadForm(true);
    inputRef.current?.focus();
  }

  return (
    <div ref={rootRef} className={`fixed right-4 z-[70] sm:right-5 ${dock}`}>
      {open ? (
        <section
          id={panelId}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${panelId}-title`}
          style={{ width: panelSize.width, height: panelSize.height }}
          className={`chat-panel-in relative flex max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden bg-white text-vw-ink shadow-lift ${handshake ? "chat-panel-glow" : "shadow-[0_24px_70px_rgba(247,35,51,0.18)]"}`}
        >
          <button
            type="button"
            aria-label="Drag to resize the chat"
            onPointerDown={historyReady ? onResizePointerDown : undefined}
            disabled={!historyReady}
            className="absolute left-0 top-0 z-10 h-8 w-8 cursor-nwse-resize touch-none text-white/80 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg viewBox="0 0 16 16" className="m-1.5 h-4 w-4" fill="none" aria-hidden="true">
              <path d="M3 10.5 10.5 3M3 6.5 6.5 3M6.5 13 13 6.5M10 13h3v-3" stroke="currentColor" strokeWidth="1.4" />
            </svg>
          </button>
          <header className="shrink-0 bg-vw-red px-3.5 py-3 pl-9 text-white">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85">
                  Live chat
                </p>
                <h2
                  id={`${panelId}-title`}
                  className="font-display text-xl font-semibold leading-none tracking-tight"
                >
                  VezeWire Support
                </h2>
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-white/90">
                  <span
                    className={`h-2 w-2 ${offline ? "bg-white/40" : "bg-emerald-300"}`}
                  />
                  {offline ? "Offline right now" : "Online in Bangalore"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => stepPanel(-1)}
                disabled={!historyReady || panelAtMin}
                className="grid h-8 w-8 shrink-0 place-items-center bg-black/15 text-white transition hover:bg-black/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Make chat smaller"
              >
                <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
                  <path d="M6 3H3v3M10 13h3v-3M3.5 3.5l3.2 3.2M12.5 12.5 9.3 9.3" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => stepPanel(1)}
                disabled={!historyReady || panelAtMax}
                className="grid h-8 w-8 shrink-0 place-items-center bg-black/15 text-white transition hover:bg-black/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Make chat larger"
              >
                <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
                  <path d="M9 3h4v4M7 13H3V9M12.5 3.5 9.2 6.8M3.5 12.5l3.3-3.3" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => {
                  markIntroSeen();
                  setOpen(false);
                }}
                className="grid h-8 w-8 shrink-0 place-items-center bg-black/15 text-white transition hover:bg-black/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                aria-label="Close chat"
              >
                <span aria-hidden="true" className="relative block h-4 w-4">
                  <span className="absolute left-0 top-[7px] h-0.5 w-full rotate-45 bg-current" />
                  <span className="absolute left-0 top-[7px] h-0.5 w-full -rotate-45 bg-current" />
                </span>
              </button>
            </div>
          </header>

          {banner ? (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 bg-[#FDECEE] px-3.5 py-2.5 text-sm leading-5 text-vw-ink"
            >
              <p>
                {banner}{" "}
                {leadRetry ? (
                  <button type="button" disabled={!historyReady} className="font-semibold underline disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setShowLeadForm(true)}>
                    Retry
                  </button>
                ) : null}
              </p>
              <button
                type="button"
                className="shrink-0 text-sm font-semibold text-vw-red hover:text-vw-red-dark"
                onClick={() => setBanner(null)}
              >
                Dismiss
              </button>
            </div>
          ) : null}

          <div
            ref={listRef}
            onScroll={() => {
              const node = listRef.current;
              if (!node) return;
              stickRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
            }}
            className="min-h-0 flex-1 overflow-y-auto bg-vw-paper px-3.5 py-3.5"
            aria-live="polite"
          >
            <div className="space-y-3">
              {!historyReady ? (
                <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 py-16" role="status" aria-live="polite">
                  <ThinkingDots />
                  <p className="text-sm text-vw-muted">Loading your conversation</p>
                </div>
              ) : null}
              {historyReady ? (
              <>
              <article className="mr-auto max-w-[95%]">
                <p className="mb-1 text-xs font-semibold text-vw-red">VezeWire</p>
                <div className="bg-white px-3.5 py-2.5 text-sm leading-6 text-vw-ink shadow-card">
                  {firstName
                    ? `Hi ${firstName}, I'm here to support you. Tell me how I can help you today.`
                    : "Hi, I'm here to support you. Tell me how I can help you today."}
                </div>
              </article>

              {showPrompts ? (
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-semibold text-vw-ink">
                    Quick questions
                  </p>
                  {WELCOME_OPTIONS.map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      disabled={!historyReady || busy || offline || (showLeadForm && onboarding !== "registered")}
                      onClick={() => submitText(option.message)}
                      className="w-full border border-vw-red bg-white px-3 py-2 text-left text-sm leading-5 text-vw-ink transition hover:bg-vw-red hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vw-red disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {option.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={!historyReady || busy || offline || (showLeadForm && onboarding !== "registered")}
                    onClick={() => submitText(OTHER_PROMPT, true)}
                    className="w-full border border-vw-red bg-white px-3 py-2 text-left text-sm leading-5 text-vw-ink transition hover:bg-vw-red hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vw-red disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {OTHER_PROMPT}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={resetThread}
                  disabled={!historyReady || busy}
                  className="text-sm font-semibold text-vw-red hover:text-vw-red-dark disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Start over
                </button>
              )}

              {messages.map((message) => (
                <article
                  key={message.id}
                  className={`max-w-[92%] ${message.role === "user" ? "ml-auto" : "mr-auto"}`}
                >
                  <p
                    className={`mb-1 text-xs font-semibold ${message.role === "user" ? "text-right text-vw-red" : "text-vw-red"}`}
                  >
                    {message.role === "user" ? "You" : "VezeWire"}
                  </p>
                  <div
                    className={`px-3.5 py-2.5 text-sm leading-6 ${
                      message.role === "user"
                        ? "bg-vw-red text-white"
                        : "bg-white text-vw-ink shadow-card"
                    } ${message.status === "failed" ? "ring-2 ring-vw-red" : ""} ${message.role === "user" && message.status === "sending" ? "opacity-70" : ""}`}
                  >
                    {message.role === "assistant" ? (
                      message.status === "sending" && !message.content ? (
                        <ThinkingDots />
                      ) : (
                        <MessageText content={message.content} caret={message.status === "sending" && streamingId === message.id} />
                      )
                    ) : (
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    )}
                    {message.status === "failed" ? (
                      <div className="mt-2 flex items-center justify-between gap-3 border-t border-white/30 pt-2">
                        <p className="text-sm">
                          {message.error ?? "Couldn’t send this message."}
                        </p>
                        <button
                          type="button"
                          disabled={!historyReady || busy}
                          onClick={() => retry(message)}
                          className="shrink-0 text-sm font-semibold underline disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Retry
                        </button>
                      </div>
                    ) : null}
                  </div>
                </article>
              ))}

              {!busy && !streamingId && !showPrompts && quickReplies.length ? (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested replies">
                  {quickReplies.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      disabled={!historyReady || offline || busy}
                      onClick={() => submitText(option.message, false, option.id === "submit-enquiry" ? { type: "submit", draftRevision, projectId: activeProjectId } : undefined)}
                      className={`border px-3 py-2 text-left text-sm leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vw-red disabled:cursor-not-allowed disabled:opacity-40 ${option.id === "submit-enquiry" ? "border-vw-red bg-vw-red text-white" : "border-vw-red bg-white text-vw-ink"}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : null}

              {busy && !streamingId ? (
                <div className="mr-auto">
                  <p className="mb-1 text-xs font-semibold text-vw-red">
                    VezeWire
                  </p>
                  <div className="bg-white px-3.5 py-2.5 shadow-card">
                    <ThinkingDots />
                  </div>
                </div>
              ) : null}
              </>
              ) : null}
            </div>
          </div>

          {showLeadForm ? (
            <form
              className="shrink-0 space-y-2 border-t border-vw-line bg-white px-3.5 py-3"
              onSubmit={(event) => {
                event.preventDefault();
                void submitLead("contact");
              }}
            >
              <h3 className="font-display text-lg font-semibold tracking-tight text-vw-ink">
                {onboarding === "registered" ? "Send your details" : "Before I answer"}
              </h3>
              <p className="text-sm leading-5 text-vw-ink">
                {onboarding === "registered"
                  ? "The sales team did not receive these details. You can try again."
                  : "Add your name, email, and organization, or continue as a guest."}
              </p>
              <label className="block text-sm font-semibold text-vw-ink" htmlFor={`${panelId}-name`}>
                Full name
                <input
                  id={`${panelId}-name`}
                  value={leadForm.name}
                  disabled={!historyReady || leadBusy}
                  autoComplete="name"
                  onChange={(event) => setLeadForm((form) => ({ ...form, name: event.target.value }))}
                  className="mt-1 w-full border border-vw-line bg-vw-paper px-3 py-2 text-sm font-normal outline-none focus:border-vw-red"
                />
              </label>
              <label className="block text-sm font-semibold text-vw-ink" htmlFor={`${panelId}-email`}>
                Email address
                <input
                  id={`${panelId}-email`}
                  type="email"
                  value={leadForm.email}
                  disabled={!historyReady || leadBusy}
                  autoComplete="email"
                  onChange={(event) => setLeadForm((form) => ({ ...form, email: event.target.value }))}
                  className="mt-1 w-full border border-vw-line bg-vw-paper px-3 py-2 text-sm font-normal outline-none focus:border-vw-red"
                />
              </label>
              <label className="block text-sm font-semibold text-vw-ink" htmlFor={`${panelId}-organization`}>
                Organization
                <input
                  id={`${panelId}-organization`}
                  value={leadForm.organization}
                  disabled={!historyReady || leadBusy}
                  autoComplete="organization"
                  onChange={(event) => setLeadForm((form) => ({ ...form, organization: event.target.value }))}
                  className="mt-1 w-full border border-vw-line bg-vw-paper px-3 py-2 text-sm font-normal outline-none focus:border-vw-red"
                />
              </label>
              <label className="flex items-start gap-2 text-sm leading-5 text-vw-ink">
                <input
                  type="checkbox"
                  checked={leadForm.consent}
                  disabled={!historyReady || leadBusy}
                  onChange={(event) => setLeadForm((form) => ({ ...form, consent: event.target.checked }))}
                  className="mt-1"
                />
                <span>I agree to share my contact details with VezeWire&apos;s sales team for enquiry-related follow-up.</span>
              </label>
              {leadError ? (
                <p role="alert" className="text-sm text-vw-red">
                  {leadError}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={!historyReady || leadBusy}
                className="w-full bg-vw-red px-3 py-2 font-display text-sm font-semibold uppercase tracking-[0.08em] text-white disabled:opacity-50"
              >
                {leadBusy ? "Sending" : "Continue"}
              </button>
              {onboarding === "registered" ? null : (
                <button
                  type="button"
                  disabled={!historyReady || leadBusy}
                  onClick={() => void submitLead("guest")}
                  className="w-full border border-vw-red px-3 py-2 text-sm font-semibold text-vw-ink"
                >
                  Continue as Guest
                </button>
              )}
            </form>
          ) : null}

          <form
            onSubmit={onSubmit}
            className="shrink-0 border-t border-vw-line bg-white p-3"
          >
            {composerError ? (
              <p role="alert" className="mb-2 text-sm text-vw-red">
                {composerError}
              </p>
            ) : null}
            <div className="flex items-end gap-1.5 border border-vw-red/40 bg-vw-paper focus-within:border-vw-red">
              <label htmlFor={`${panelId}-input`} className="sr-only">
                Message
              </label>
              <textarea
                id={`${panelId}-input`}
                ref={inputRef}
                rows={1}
                value={draft}
                maxLength={MAX_CHARS + 20}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (composerError) setComposerError(null);
                }}
                onKeyDown={onComposerKey}
                placeholder={
                  !historyReady ? "Loading your conversation" : offline ? "Reconnect to send" : "Type your question here"
                }
                disabled={!historyReady || busy}
                className="max-h-24 min-h-[42px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-vw-ink outline-none placeholder:text-vw-muted disabled:opacity-50"
              />
              <a
                href={historyReady ? site.social.whatsapp : undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!historyReady}
                tabIndex={historyReady ? 0 : -1}
                className={`mb-1.5 grid h-9 w-9 shrink-0 place-items-center text-[#1FA855] transition hover:bg-white ${historyReady ? "" : "pointer-events-none opacity-40"}`}
                aria-label="Message on WhatsApp"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.95L2 22l5.38-1.4a10 10 0 0 0 4.66 1.15h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2Zm5.76 14.05c-.24.67-1.4 1.28-1.95 1.36-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.2-4.97-4.4-.14-.2-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36h.55c.18 0 .42-.07.65.5.24.58.81 2 .88 2.14.07.15.12.32.02.51-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.3.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.3.14.46.12.64-.07.17-.2.74-.86.94-1.16.2-.29.4-.24.67-.14.27.1 1.72.81 2.01.96.3.14.5.22.57.34.07.13.07.74-.17 1.41Z" />
                </svg>
              </a>
              {busy ? (
                <button
                  type="button"
                  onClick={stopGenerating}
                  className="m-1.5 h-9 border border-vw-red px-3 font-display text-xs font-semibold uppercase tracking-[0.1em] text-vw-red"
                >
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!historyReady || offline || !draft.trim() || overLimit || (showLeadForm && onboarding !== "registered")}
                  className="m-1.5 h-9 bg-vw-red px-3.5 font-display text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-vw-red-dark disabled:cursor-not-allowed disabled:bg-vw-line disabled:text-vw-muted"
                >
                  Send
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-vw-muted">Press Enter to send</p>
          </form>
        </section>
      ) : null}

      {open ? null : (
        <div className="chat-launcher relative">
          <span aria-hidden="true" className="chat-ring opacity-70" />
          <button
            type="button"
            aria-expanded={false}
            aria-controls={panelId}
            onClick={openChat}
            className="relative z-[1] grid h-14 w-14 place-items-center bg-vw-red text-white shadow-lift transition hover:bg-vw-red-dark"
            aria-label="Open VezeWire support chat"
          >
            <ChatIcon />
          </button>
        </div>
      )}
    </div>
  );
}
