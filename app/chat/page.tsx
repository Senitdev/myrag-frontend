"use client";

import React, { useState, useRef, useEffect, FormEvent } from "react";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { Send, Bot, User, BookOpen, ChevronDown, ChevronUp, Loader2, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface SourceCitation {
  filename: string;
  chunk_id: string;
  content: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceCitation[];
  isStreaming?: boolean;
}

interface ChatBoxProps {
  userId?: string;
  apiUrl?: string;
}

export default function ChatBox({
  userId = "12",
  apiUrl = "http://localhost:8080/api/documents",
}: ChatBoxProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [openSourcesId, setOpenSourcesId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const toggleSources = (messageId: string) => {
    setOpenSourcesId((prev) => (prev === messageId ? null : messageId));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessageText = input.trim();
    setInput("");

    const userMessageId = `user-${Date.now()}`;
    const assistantMessageId = `assistant-${Date.now()}`;

    const userMsg: Message = {
      id: userMessageId,
      role: "user",
      content: userMessageText,
    };

    const initialAssistantMsg: Message = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      sources: [],
      isStreaming: true,
    };

    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg, initialAssistantMsg]);
    setIsLoading(true);

    try {
      await fetchEventSource(`${apiUrl}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: userId,
          message: userMessageText,
          history: historyPayload,
        }),

        onmessage(ev) {
          // A. Réception des sources citées
          if (ev.event === "sources") {
            try {
              const citations: SourceCitation[] = JSON.parse(ev.data);
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMessageId
                    ? { ...msg, sources: citations }
                    : msg
                )
              );
            } catch (err) {
              console.error("Erreur de parsing des sources:", err);
            }
          }

          // B. Réception des morceaux de texte (chunks LLM)
          if (ev.event === "message") {
            let chunkText = "";

            try {
              // Tente de parser le JSON si le backend envoie {"content": "..."}
              const parsed = JSON.parse(ev.data);
              chunkText = typeof parsed === "string" ? parsed : (parsed.content ?? parsed.text ?? ev.data);
            } catch {
              // Fallback si le backend envoie du texte brut
              chunkText = ev.data;
            }

            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMessageId
                  ? { ...msg, content: msg.content + chunkText }
                  : msg
              )
            );
          }

          // C. Fin du streaming
          if (ev.event === "done") {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMessageId
                  ? { ...msg, isStreaming: false }
                  : msg
              )
            );
          }
        },

        onerror(err) {
          console.error("Erreur SSE:", err);
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    content:
                      msg.content ||
                      "⚠️ Une erreur est survenue lors de la communication avec le serveur RAG.",
                    isStreaming: false,
                  }
                : msg
            )
          );
          setIsLoading(false);
          throw err;
        },

        onclose() {
          setIsLoading(false);
        },
      });
    } catch (error) {
      console.error("Échec du streaming SSE:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[650px] w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 bg-slate-900/80 border-b border-slate-800 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600/20 rounded-lg border border-indigo-500/30">
            <Bot className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              Assistant RAG Go
              <Sparkles className="w-4 h-4 text-amber-400" />
            </h2>
            <p className="text-xs text-slate-400">Propulsé par Chromem-Go & Ollama</p>
          </div>
        </div>
      </div>

      {/* Zone des messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-slate-800">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-slate-500">
            <BookOpen className="w-12 h-12 mb-3 text-slate-700" />
            <p className="text-sm font-medium text-slate-400">Aucune conversation démarrée</p>
            <p className="text-xs text-slate-600 max-w-xs mt-1">
              Posez une question sur vos documents indexés pour commencer la recherche vectorielle.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-4 ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {/* Avatar Assistant */}
              {msg.role === "assistant" && (
                <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="w-4 h-4 text-indigo-400" />
                </div>
              )}

              {/* Bulle de message */}
              <div
                className={`max-w-[80%] rounded-2xl p-4 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white rounded-br-none"
                    : "bg-slate-800/80 text-slate-200 border border-slate-700/60 rounded-bl-none"
                }`}
              >
                {/* Loader d'attente initial */}
                {msg.role === "assistant" && !msg.content && msg.isStreaming && (
                  <div className="flex items-center gap-2 text-slate-400 py-1">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                    <span className="text-xs">Recherche dans les documents...</span>
                  </div>
                )}

                {/* Contenu textuel avec preservation des espaces */}
                <div className="prose prose-invert max-w-none text-sm leading-relaxed whitespace-pre-wrap">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      code({ node, inline, className, children, ...props }: any) {
                        return inline ? (
                          <code className="bg-slate-950/70 text-indigo-300 px-1.5 py-0.5 rounded text-xs font-mono" {...props}>
                            {children}
                          </code>
                        ) : (
                          <pre className="bg-slate-950 p-3 rounded-lg overflow-x-auto text-xs font-mono text-slate-200 my-2 border border-slate-700/50">
                            <code {...props}>{children}</code>
                          </pre>
                        );
                      },
                      table({ children }) {
                        return (
                          <div className="overflow-x-auto my-3">
                            <table className="min-w-full divide-y divide-slate-700 border border-slate-700 rounded-lg text-xs">
                              {children}
                            </table>
                          </div>
                        );
                      },
                      thead({ children }) {
                        return <thead className="bg-slate-950/80">{children}</thead>;
                      },
                      th({ children }) {
                        return <th className="px-3 py-2 text-left font-semibold text-slate-200 border-b border-slate-700">{children}</th>;
                      },
                      td({ children }) {
                        return <td className="px-3 py-2 border-b border-slate-800 text-slate-300">{children}</td>;
                      },
                      ul({ children }) {
                        return <ul className="list-disc list-inside space-y-1 my-2">{children}</ul>;
                      },
                      ol({ children }) {
                        return <ol className="list-decimal list-inside space-y-1 my-2">{children}</ol>;
                      },
                      strong({ children }) {
                        return <strong className="font-semibold text-indigo-300">{children}</strong>;
                      },
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                </div>

                {/* Volet Accordéon des Sources Citées */}
                {msg.role === "assistant" && msg.sources && msg.sources.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-700/50">
                    <button
                      onClick={() => toggleSources(msg.id)}
                      className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>
                        {msg.sources.length} source{msg.sources.length > 1 ? "s" : ""} utilisée
                        {msg.sources.length > 1 ? "s" : ""}
                      </span>
                      {openSourcesId === msg.id ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {openSourcesId === msg.id && (
                      <div className="mt-3 space-y-2">
                        {msg.sources.map((src, idx) => (
                          <div
                            key={src.chunk_id || idx}
                            className="p-2.5 bg-slate-900/90 rounded-lg border border-slate-700/40 text-xs"
                          >
                            <span className="font-semibold text-indigo-300 block mb-1">
                              📄 {src.filename}
                            </span>
                            <p className="text-slate-400 italic line-clamp-3">
                              "{src.content}"
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Avatar Utilisateur */}
              {msg.role === "user" && (
                <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 mt-1">
                  <User className="w-4 h-4 text-slate-300" />
                </div>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Formulaire d'envoi */}
      <form
        onSubmit={handleSubmit}
        className="p-4 bg-slate-900/90 border-t border-slate-800 flex items-center gap-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Posez une question sur vos documents..."
          disabled={isLoading}
          className="flex-1 bg-slate-800/80 border border-slate-700/80 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="p-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-xl transition-all shadow-md shrink-0"
        >
          {isLoading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Send className="w-5 h-5" />
          )}
        </button>
      </form>
    </div>
  );
}