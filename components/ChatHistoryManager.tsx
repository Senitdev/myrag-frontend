"use client";

import React, { useState, useEffect, useCallback } from "react";
import { MessageSquare, Trash2, Edit2, Check, X, Loader2, PlusCircle } from "lucide-react";
import { useUserSession } from "@/hooks/useUserSession";

export interface ChatSession {
  id: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Array<{
    filename: string;
    chunk_id: string;
    content: string;
  }>;
}

interface ChatHistoryManagerProps {
  apiUrl?: string;
  activeSessionId: string | null;
  onSelectSession: (sessionId: string, messages: ChatMessage[]) => void;
  onNewChat: () => void;
}

export default function ChatHistoryManager({
  apiUrl = "http://localhost:8080/api/chats",
  activeSessionId,
  onSelectSession,
  onNewChat,
}: ChatHistoryManagerProps) {
  const { userIds: sessionUserId } = useUserSession();

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState<string>("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // 1. Charger la liste des sessions du chat
  const fetchSessions = useCallback(async () => {
    if (!sessionUserId) return;

    try {
      setLoading(true);
      const res = await fetch(`${apiUrl}?user_id=${sessionUserId}`);
     
      if (!res.ok) throw new Error("Erreur de chargement des sessions");
      const data = await res.json();
       console.log("fetchSessions response:", data);
      setSessions(data|| []);
    } catch (err) {
      console.error("Erreur lors de la récupération de l'historique:", err);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionUserId]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // 2. Charger les messages d'une session et notifier le composant parent
  const handleSelectSession = async (sessionId: string) => {
    if (sessionId === activeSessionId) return;

    try {
      setActionLoading(sessionId);
      const res = await fetch(`${apiUrl}/session/${sessionId}/messages?user_id=${sessionUserId}`);
      if (!res.ok) throw new Error("Erreur de chargement des messages");
  
      const data = await res.json();
      console.log("handleSelectSession response:", data);

    // FIX : Si data est directement le tableau (Postman), on l'utilise directement.
    const messagesList = Array.isArray(data) ? data : (data.messages || []);
      onSelectSession(sessionId, messagesList);
    } catch (err) {
      console.error("Erreur lors du chargement des messages:", err);
    } finally {
      setActionLoading(null);
    }
  };

  // 3. Renommer une session
  const handleRename = async (sessionId: string) => {
    if (!newTitle.trim() || !sessionUserId) return;

    try {
      setActionLoading(sessionId);
      const res = await fetch(`${apiUrl}/session/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), user_id: sessionUserId }),
      });

      if (!res.ok) throw new Error("Échec du renommage");

      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, title: newTitle.trim() } : s))
      );
      setEditingSessionId(null);
    } catch (err) {
      console.error("Erreur lors du renommage:", err);
    } finally {
      setActionLoading(null);
    }
  };

  // 4. Supprimer une session
  const handleDelete = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (!sessionUserId) return;
    if (!confirm("Voulez-vous vraiment supprimer cette conversation ?")) return;

    try {
      setActionLoading(sessionId);
      const res = await fetch(`${apiUrl}/session/${sessionId}?user_id=${sessionUserId}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Échec de la suppression");

      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        onNewChat();
      }
    } catch (err) {
      console.error("Erreur lors de la suppression:", err);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="w-full max-w-md bg-slate-900 text-slate-100 p-5 rounded-xl border border-slate-800 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-indigo-400" />
          Historique
        </h2>
        <button
          onClick={onNewChat}
          className="flex items-center gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-500 text-white py-1.5 px-3 rounded-lg font-medium transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Nouveau Chat
        </button>
      </div>

      <div>
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="w-5 h-5 text-slate-500 animate-spin" />
          </div>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center italic">
            Aucun historique de conversation.
          </p>
        ) : (
          <ul className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {sessions.map((session) => {
              const isActive = session.id === activeSessionId;
              const isEditing = session.id === editingSessionId;

              return (
                <li
                  key={session.id}
                  onClick={() => !isEditing && handleSelectSession(session.id)}
                  className={`flex items-center justify-between p-2.5 rounded-lg border text-sm group transition-all cursor-pointer ${
                    isActive
                      ? "bg-indigo-950/40 border-indigo-700/60 text-slate-100"
                      : "bg-slate-800/60 border-slate-700/50 text-slate-300 hover:border-slate-600 hover:bg-slate-800"
                  }`}
                >
                  <div className="flex items-center gap-2.5 overflow-hidden flex-1 mr-2">
                    <MessageSquare className="w-4 h-4 text-slate-400 shrink-0" />

                    {isEditing ? (
                      <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRename(session.id);
                          if (e.key === "Escape") setEditingSessionId(null);
                        }}
                        className="bg-slate-950 border border-indigo-500 rounded px-2 py-0.5 text-xs text-slate-100 w-full focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      <span className="truncate font-medium" title={session.title}>
                        {session.title || "Nouvelle conversation"}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {actionLoading === session.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                    ) : isEditing ? (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRename(session.id);
                          }}
                          className="p-1 hover:text-emerald-400 transition-colors"
                          title="Valider"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingSessionId(null);
                          }}
                          className="p-1 hover:text-rose-400 transition-colors"
                          title="Annuler"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingSessionId(session.id);
                            setNewTitle(session.title);
                          }}
                          className="text-slate-500 hover:text-indigo-400 p-1 rounded-md opacity-0 group-hover:opacity-100 transition-all"
                          title="Renommer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(e, session.id)}
                          className="text-slate-500 hover:text-rose-400 p-1 rounded-md opacity-0 group-hover:opacity-100 transition-all"
                          title="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}