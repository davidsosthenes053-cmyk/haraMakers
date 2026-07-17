import { useState, useRef, useEffect } from "react";
import { supabase } from "../supabaseClient";

export default function AiHelper() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("chat"); // "chat" | "list"
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);

  useEffect(() => { if (open) loadConversations(); }, [open]);
  useEffect(() => { if (activeId) loadMessages(activeId); }, [activeId]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function loadConversations() {
    const { data } = await supabase
      .from("chat_conversations")
      .select("id, title, created_at")
      .order("created_at", { ascending: false });
    setConversations(data || []);
    // if nothing active yet, open the most recent, else start fresh
    if (!activeId && data && data.length) setActiveId(data[0].id);
  }

  async function loadMessages(cid) {
    const { data } = await supabase
      .from("chat_messages")
      .select("role, content, created_at")
      .eq("conversation_id", cid)
      .order("created_at", { ascending: true });
    setMessages((data || []).map((m) => ({ role: m.role, content: m.content })));
  }

  function newChat() {
    setActiveId(null);
    setMessages([]);
    setError("");
    setView("chat");
  }

  async function switchTo(cid) {
    setActiveId(cid);
    setView("chat");
  }

  async function deleteConversation(cid, e) {
    e.stopPropagation();
    if (!confirm("Delete this chat? Its messages are removed permanently.")) return;
    await supabase.from("chat_conversations").delete().eq("id", cid);
    if (cid === activeId) { setActiveId(null); setMessages([]); }
    loadConversations();
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setError("");
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-chat", {
        body: { message: text, conversation_id: activeId },
      });
      if (error || data?.error) {
        setError(data?.error || error.message);
      } else {
        setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
        if (!activeId && data.conversation_id) {
          setActiveId(data.conversation_id);
          loadConversations();
        }
      }
    } catch (e) {
      setError("Could not reach the assistant. Try again.");
    }
    setLoading(false);
  }

  const BotIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="8" width="18" height="12" rx="2" />
      <path d="M12 8V4" />
      <circle cx="12" cy="3" r="1" />
      <path d="M8 20v2" /><path d="M16 20v2" />
      <circle cx="9" cy="14" r="1.2" fill="currentColor" />
      <circle cx="15" cy="14" r="1.2" fill="currentColor" />
    </svg>
  );

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 right-6 z-50 h-14 w-14 rounded-full bg-brand text-white shadow-lg flex items-center justify-center hover:opacity-90 transition"
        aria-label="AI Assistant"
      >
        {open ? <span className="text-xl">✕</span> : BotIcon}
      </button>

      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-[92vw] max-w-sm h-[70vh] max-h-[560px] bg-white rounded-2xl border border-gray-200 shadow-2xl flex flex-col overflow-hidden">
          {/* header */}
          <div className="px-4 py-3 bg-brand text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              {view === "list" ? (
                <button onClick={() => setView("chat")} className="text-lg leading-none">←</button>
              ) : (
                <span className="opacity-90">{BotIcon}</span>
              )}
              <div>
                <p className="font-semibold text-sm">Hara Makers Assistant</p>
                <p className="text-[11px] opacity-80">{view === "list" ? "Your chats" : "Ask about your data or the app"}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {view === "chat" && <button onClick={() => { setView("list"); loadConversations(); }} className="text-[11px] underline opacity-90 hover:opacity-100">Chats</button>}
              {view === "chat" && <button onClick={newChat} className="text-[11px] underline opacity-90 hover:opacity-100">New</button>}
            </div>
          </div>

          {/* conversation list view */}
          {view === "list" ? (
            <div className="flex-1 overflow-y-auto p-2 bg-gray-50">
              <button onClick={newChat} className="w-full text-left px-3 py-2 mb-2 rounded-lg bg-brand text-white text-sm font-medium">+ New chat</button>
              {conversations.length === 0 ? (
                <p className="text-xs text-ink-faint text-center mt-6">No chats yet.</p>
              ) : conversations.map((c) => (
                <div key={c.id} onClick={() => switchTo(c.id)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg mb-1 cursor-pointer text-sm ${c.id === activeId ? "bg-brand-light text-brand" : "bg-white border border-gray-100 text-ink hover:border-brand"}`}>
                  <span className="truncate flex-1">{c.title}</span>
                  <button onClick={(e) => deleteConversation(c.id, e)} className="text-red-500 hover:underline text-xs ml-2 shrink-0">Delete</button>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* messages */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3 bg-gray-50">
                {messages.length === 0 && !loading && (
                  <p className="text-xs text-ink-faint text-center mt-6">
                    Ask me things like "how much LDPE did we process?", "what did batch A-2026-147 weigh?", or "how do I record a sale?"
                  </p>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap ${m.role === "user" ? "bg-brand text-white rounded-br-sm" : "bg-white border border-gray-200 text-ink rounded-bl-sm"}`}>
                      {m.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start">
                    <div className="px-3 py-2 rounded-2xl bg-white border border-gray-200 text-ink-faint text-sm">Thinking…</div>
                  </div>
                )}
                {error && <p className="text-xs text-red-500 text-center">{error}</p>}
              </div>

              {/* input */}
              <div className="p-3 border-t border-gray-100 flex gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder="Type your question…"
                  className="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-brand focus:ring-1 focus:ring-brand outline-none text-ink text-sm"
                />
                <button onClick={send} disabled={loading} className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:opacity-90 disabled:opacity-50">
                  Send
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}