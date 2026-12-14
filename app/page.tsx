"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Section =
  | "home" | "chat" | "discover" | "create" | "research"
  | "agents" | "workspace" | "library" | "voice" | "settings";
type Mode = "chat" | "writing" | "research" | "agent";
type Msg = { id: string; role: "user" | "assistant"; content: string; failed?: boolean };

const NAV: { id: Section; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "chat", label: "Chat" },
  { id: "discover", label: "Discover" },
  { id: "create", label: "Create" },
  { id: "research", label: "Deep Research" },
  { id: "agents", label: "AI Agents" },
  { id: "workspace", label: "Workspace" },
  { id: "library", label: "Library" },
  { id: "voice", label: "Voice" },
  { id: "settings", label: "Settings" },
];

const STARTERS = [
  "Explain how Wi-Fi works, simply",
  "Write a short poem about the monsoon",
  "Help me plan a study routine",
  "Give me a business idea for a small town",
];

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 34 A18 18 0 0 1 40 14" fill="none" stroke="#9b8cff" strokeWidth="3" strokeLinecap="round" />
      <path d="M8 40 A24 24 0 0 1 42 8" fill="none" stroke="#69ddeb" strokeWidth="3" strokeLinecap="round" opacity=".65" />
      <rect x="19" y="19" width="10" height="10" transform="rotate(45 24 24)" fill="#9b8cff" />
    </svg>
  );
}

export default function Page() {
  const [section, setSection] = useState<Section>("home");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [saved, setSaved] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState<Mode>("chat");
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const t = localStorage.getItem("aelia-theme");
      if (t === "light" || t === "dark") setTheme(t);
      const m = localStorage.getItem("aelia-messages");
      if (m) setMessages(JSON.parse(m));
      const s = localStorage.getItem("aelia-saved");
      if (s) setSaved(JSON.parse(s));
      const c = localStorage.getItem("aelia-custom");
      if (c) setCustom(c);
    } catch { /* fresh start */ }
    loaded.current = true;
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    if (loaded.current) localStorage.setItem("aelia-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (loaded.current) localStorage.setItem("aelia-messages", JSON.stringify(messages.slice(-100)));
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  useEffect(() => {
    if (loaded.current) localStorage.setItem("aelia-saved", JSON.stringify(saved.slice(-100)));
  }, [saved]);

  const send = useCallback(async (text: string, useMode: Mode, history: Msg[]) => {
    const userMsg: Msg = { id: crypto.randomUUID(), role: "user", content: text };
    const next = [...history, userMsg];
    setMessages(next);
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          mode: useMode,
          customInstructions: custom,
          messages: next.filter((m) => !m.failed).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.reply) {
        throw new Error(data?.error || "AELIA could not reply just now. Please try again.");
      }
      setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", content: data.reply }]);
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setMessages((prev) => [...prev, {
          id: crypto.randomUUID(), role: "assistant",
          content: "Stopped. Ask me anything else whenever you are ready.",
        }]);
      } else {
        setMessages((prev) => [...prev, {
          id: crypto.randomUUID(), role: "assistant", failed: true,
          content: (err as Error).message || "AELIA could not reply just now. Please try again.",
        }]);
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }, [custom]);

  function submit() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    void send(text, mode, messages);
  }

  function retry(failedId: string) {
    const idx = messages.findIndex((m) => m.id === failedId);
    const before = messages.slice(0, idx).filter((m) => !m.failed);
    const lastUser = [...before].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    const history = before.slice(0, before.lastIndexOf(lastUser));
    setMessages(history);
    void send(lastUser.content, mode, history);
  }

  function go(next: Section, nextMode?: Mode) {
    setSection(next);
    if (nextMode) setMode(nextMode);
    window.scrollTo({ top: 0 });
  }

  const chatLike = section === "chat" || section === "research" || section === "agents" || section === "create";

  return (
    <div className="sans">
      <header className="topbar">
        <div className="brand"><Mark />AELIA</div>
        <span className="model-label">Llama 3.3 70B on Cloudflare</span>
        <div className="spacer" />
        <button className="theme-btn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? "Light" : "Dark"}
        </button>
      </header>

      <main>
        {section === "home" && (
          <>
            <div className="hero">
              <div className="eyebrow">Next-generation AI platform</div>
              <h1>Think clearly.<br /><em>Create freely.</em></h1>
              <p>
                AELIA brings chat, writing, research and planning into one calm,
                beautiful workspace — free to use, no account needed.
              </p>
            </div>
            <div className="cards">
              <button className="card" onClick={() => go("chat", "chat")}>
                <span className="tag">Live</span><h3>Chat</h3>
                <p>Ask anything. Clear, thoughtful answers in seconds.</p>
              </button>
              <button className="card" onClick={() => go("create", "writing")}>
                <span className="tag">Live</span><h3>Writing Studio</h3>
                <p>Drafts, rewrites and polish for school, work and everything between.</p>
              </button>
              <button className="card" onClick={() => go("research", "research")}>
                <span className="tag">Live</span><h3>Deep Research</h3>
                <p>Structured AI analysis that is honest about what it knows.</p>
              </button>
              <button className="card" onClick={() => go("agents", "agent")}>
                <span className="tag">Live</span><h3>AI Agents</h3>
                <p>Turn a goal into a clear, step-by-step plan.</p>
              </button>
            </div>
            <div className="starters">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => { go("chat", "chat"); void send(s, "chat", messages); }}>{s}</button>
              ))}
            </div>
          </>
        )}

        {chatLike && (
          <>
            <h2 className="section-title">
              {section === "chat" && "Chat"}
              {section === "create" && "Writing Studio"}
              {section === "research" && "Deep Research"}
              {section === "agents" && "AI Agents"}
            </h2>
            <p className="section-sub">
              {section === "chat" && "Ask anything — AELIA replies in full, right here."}
              {section === "create" && "Describe what you want written, or paste text to improve it."}
              {section === "research" && "AI analysis from AELIA's own knowledge — honest, structured, no invented sources."}
              {section === "agents" && "Describe your goal and AELIA builds the plan, step by step."}
            </p>
            {messages.length === 0 && (
              <div className="empty">
                Nothing here yet. Write below to begin.
                <div className="starters">
                  {STARTERS.map((s) => (
                    <button key={s} onClick={() => void send(s, mode, messages)}>{s}</button>
                  ))}
                </div>
              </div>
            )}
            <div className="messages">
              {messages.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="msg-user">{m.content}</div>
                ) : m.failed ? (
                  <div key={m.id} className="fail-card">
                    <p>{m.content}</p>
                    <button className="btn" onClick={() => retry(m.id)}>Try again</button>
                  </div>
                ) : (
                  <div key={m.id} className="msg-ai">
                    <div className="who">AELIA</div>
                    {m.content}
                    <div style={{ marginTop: 10 }}>
                      <button className="btn btn-ghost" style={{ padding: "6px 16px", fontSize: 12.5 }}
                        onClick={() => setSaved((prev) => [...prev, m])}>
                        Save to Library
                      </button>
                    </div>
                  </div>
                ),
              )}
              {busy && <div className="msg-ai thinking"><div className="who">AELIA</div>Thinking…</div>}
              <div ref={bottomRef} />
            </div>
          </>
        )}

        {section === "discover" && (
          <>
            <h2 className="section-title">Discover</h2>
            <p className="section-sub">Ideas to explore with AELIA. Tap one to start.</p>
            <div className="cards">
              {[
                ["Learn", "Explain quantum computing like I am five"],
                ["Create", "Write a product description for handmade soap"],
                ["Plan", "Plan a 3-day trip to Sylhet on a small budget"],
                ["Study", "Quiz me on English reported speech, one question at a time"],
                ["Business", "How can a small shop get more customers on Facebook?"],
                ["Write", "Write a polite application for leave from college"],
              ].map(([tag, prompt]) => (
                <button key={prompt} className="card" onClick={() => { go("chat", "chat"); void send(prompt, "chat", messages); }}>
                  <span className="tag">{tag}</span><h3>{prompt}</h3>
                </button>
              ))}
            </div>
          </>
        )}

        {section === "workspace" && (
          <>
            <h2 className="section-title">Workspace</h2>
            <p className="section-sub">Your conversation lives only in this browser — nobody else can see it.</p>
            <div className="cards">
              <div className="card"><span className="tag">This device</span><h3>{messages.length} messages</h3>
                <p>Stored locally on your phone or computer.</p></div>
              <div className="card"><span className="tag">Library</span><h3>{saved.length} saved replies</h3>
                <p>Replies you chose to keep.</p></div>
            </div>
            <div style={{ marginTop: 24, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button className="btn" onClick={() => go("chat", "chat")}>Continue chatting</button>
              <button className="btn btn-ghost" onClick={() => setMessages([])}>Clear conversation</button>
            </div>
          </>
        )}

        {section === "library" && (
          <>
            <h2 className="section-title">Library</h2>
            <p className="section-sub">Replies you saved, kept only in this browser.</p>
            {saved.length === 0 && <div className="empty">Nothing saved yet. Use “Save to Library” under any reply.</div>}
            {saved.map((m) => (
              <div key={m.id} className="list-item">
                <div>{m.content.slice(0, 140)}{m.content.length > 140 ? "…" : ""}
                  <small>Saved reply</small></div>
                <button className="btn btn-ghost" style={{ padding: "7px 16px", fontSize: 12.5 }}
                  onClick={() => setSaved((prev) => prev.filter((x) => x.id !== m.id))}>Remove</button>
              </div>
            ))}
          </>
        )}

        {section === "voice" && (
          <>
            <h2 className="section-title">Voice</h2>
            <p className="section-sub">Talking with AELIA by voice is coming soon. For now, typing works beautifully — Bangla, Banglish or English.</p>
            <div className="cards">
              <div className="card soon"><span className="tag">Coming soon</span><h3>Voice chat</h3>
                <p>Speak naturally and hear AELIA reply.</p></div>
              <div className="card soon"><span className="tag">Coming soon</span><h3>Image studio</h3>
                <p>Create and edit images inside AELIA.</p></div>
              <div className="card soon"><span className="tag">Coming soon</span><h3>Connectors</h3>
                <p>Connect your apps so AELIA can work with your files.</p></div>
            </div>
          </>
        )}

        {section === "settings" && (
          <>
            <h2 className="section-title">Settings</h2>
            <p className="section-sub">Saved only in this browser.</p>
            <div className="field">
              <label>Theme</label>
              <select value={theme} onChange={(e) => setTheme(e.target.value as "dark" | "light")}>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </div>
            <div className="field">
              <label>Custom instructions for AELIA</label>
              <textarea rows={4} value={custom} maxLength={1000}
                placeholder="Example: Always answer simply, in Banglish."
                onChange={(e) => {
                  setCustom(e.target.value);
                  localStorage.setItem("aelia-custom", e.target.value);
                }} />
            </div>
            <button className="btn btn-ghost" onClick={() => { setMessages([]); setSaved([]); }}>
              Clear all my data on this device
            </button>
          </>
        )}

        <footer>
          AELIA · Llama 3.3 70B on Cloudflare Workers AI<br />
          Your conversations stay in your browser.
        </footer>
      </main>

      <nav className="pillnav" aria-label="AELIA sections">
        {NAV.map((n) => (
          <button key={n.id} className={section === n.id ? "active" : ""}
            onClick={() => go(n.id, n.id === "research" ? "research" : n.id === "agents" ? "agent" : n.id === "create" ? "writing" : n.id === "chat" ? "chat" : undefined)}>
            {n.label}
          </button>
        ))}
      </nav>

      {chatLike && (
        <div className="composer-wrap">
          <div className="composer">
            <textarea
              rows={2}
              value={input}
              placeholder="Message AELIA…"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
              }}
            />
            <div className="composer-row">
              <span className="hint">Enter to send · Shift+Enter for a new line</span>
              {busy ? (
                <button className="stop-btn" onClick={() => abortRef.current?.abort()}>Stop</button>
              ) : (
                <button className="send-btn" disabled={!input.trim()} onClick={submit}>Send</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
