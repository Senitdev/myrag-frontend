"use client";

import React, { useState, useRef, useEffect, FormEvent } from "react";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { Send, Bot, User, BookOpen, ChevronDown, ChevronUp, Loader2, Sparkles } from "lucide-react";
import { useUserSession } from "@/hooks/useUserSession";
import CopyButton from "./CopyButton";

export interface SourceCitation {
  filename: string;
  chunk_id: string;
  content: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceCitation[];
  isStreaming?: boolean;
}

interface ChatBoxProps {
  apiUrl?: string;
  activeSessionId?: string | null;
  initialMessages?: Message[];
  onSessionCreated?: (sessionId: string) => void;
}

export default function ChatBox({
  apiUrl = "http://localhost:8080/api",
  activeSessionId = null,
  initialMessages = [],
  onSessionCreated,
}: ChatBoxProps) {
  const { userIds: sessionUserId } = useUserSession();

  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [openSourcesId, setOpenSourcesId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Synchroniser les messages lorsque l'historique charge une nouvelle session
  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  // Auto-scroll vers le bas lors de l'arrivée de nouveaux messages/chunks
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Basculer l'affichage des sources pour un message donné
  const toggleSources = (messageId: string) => {
    setOpenSourcesId((prev) => (prev === messageId ? null : messageId));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading || !sessionUserId) return;

    const userMessageText = input.trim();
    setInput("");

    // 1. Générer des IDs uniques pour le message utilisateur et la réponse à venir
    const userMessageId = `user-${Date.now()}`;
    const assistantMessageId = `assistant-${Date.now()}`;

    const userMsg: Message = {
      id: userMessageId,
      role: "user",
      content: userMessageText,
    };

    // Message assistant temporaire pour le streaming
    const initialAssistantMsg: Message = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      sources: [],
      isStreaming: true,
    };

    // Préparer l'historique récent à envoyer au backend
    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg, initialAssistantMsg]);
    setIsLoading(true);

    try {
      let currentSessionId = activeSessionId;

      // 2. Si aucune session n'est active, en créer une nouvelle auprès de l'API Go
      if (!currentSessionId) {
        const sessionRes = await fetch(`${apiUrl}/chat/sessions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: sessionUserId,
            title: userMessageText.slice(0, 30),
          }),
        });

        if (sessionRes.ok) {
          const sessionData = await sessionRes.json();
          currentSessionId = sessionData.id;
          if (currentSessionId && onSessionCreated) {
            onSessionCreated(currentSessionId);
          }
        }
      }

      // 3. Connexion SSE via POST avec session_id et user_id
      await fetchEventSource(`${apiUrl}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          session_id: currentSessionId,
          user_id: sessionUserId,
          message: userMessageText,
          history: historyPayload,
        }),
        onmessage(ev) {
          // Réception des sources (si présent)
          if (ev.event === "sources") {
            try {
              const citations = JSON.parse(ev.data);
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMessageId ? { ...msg, sources: citations } : msg
                )
              );
            } catch (err) {
              console.error("Erreur parsing sources:", err);
            }
          }

          // Réception des chunks de texte (message)
          if (ev.event === "message") {
            let textChunk = "";
            try {
              const parsed = JSON.parse(ev.data);
              textChunk = parsed.content ?? "";
            } catch {
              textChunk = ev.data;
            }

            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMessageId
                  ? { ...msg, content: msg.content + textChunk }
                  : msg
              )
            );
          }

          // Fin de la génération
          if (ev.event === "done") {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMessageId ? { ...msg, isStreaming: false } : msg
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
    <div className="flex flex-col h-full w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 bg-slate-900/80 border-b border-slate-800 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600/20 rounded-lg border border-indigo-500/30">
            <Bot className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              Assistant RAG Go
              <Sparkles className="w-4 h-4 text-amber-400" />
            </h2>
            <p className="text-xs text-slate-400">Propulsé par pgvector & Ollama</p>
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

                {/* Contenu textuel */}
                <p className="whitespace-pre-wrap">{msg.content}</p>
                  {/* Bouton copier (affiché uniquement pour l'assistant) */}
      {msg.role === "assistant" && (
        <div className="flex justify-end pt-2 mt-2 border-t border-gray-200/60">
          <CopyButton text={msg.content} />
        </div>
      )}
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

                    {/* Contenu dépliable des extraits */}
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
        className="p-4 bg-slate-900/90 border-t border-slate-800 flex items-center gap-3 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Posez une question sur vos documents..."
          disabled={isLoading || !sessionUserId}
          className="flex-1 bg-slate-800/80 border border-slate-700/80 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim() || !sessionUserId}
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