"use client";

import React, { useState } from "react";
import DocumentManager from "../components/DocumentManager";
import ChatBox, { Message } from "../components/ChatBox";
import ChatHistoryManager, { ChatMessage} from "@/components/ChatHistoryManager";

export default function Home() {
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // Sélectionner une session dans l'historique
  const handleSelectSession = (sessionId: string, loadedMessages: ChatMessage[]) => {
    setActiveSessionId(sessionId);
    setMessages(loadedMessages);
  };

  // Réinitialiser pour créer une nouvelle conversation
  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
  };

  return (
    <main className="h-screen w-full bg-slate-950 flex p-6 gap-6 items-start overflow-hidden">
      {/* Sidebar : Historique + Gestion des documents */}
      <aside className="w-80 shrink-0 h-full flex flex-col gap-4 overflow-y-auto pr-1">
        <ChatHistoryManager
          apiUrl="http://localhost:8080/api/chats"
          activeSessionId={activeSessionId}
          onSelectSession={handleSelectSession}
          onNewChat={handleNewChat}
        />

        <DocumentManager apiUrl="http://localhost:8080/api/documents" />
      </aside>

      {/* Zone principale : Chat RAG SSE */}
      <section className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl p-6 h-full flex flex-col overflow-hidden shadow-2xl">
        <h1 className="text-xl font-bold text-slate-100 mb-4 shrink-0">
          Chat RAG Enterprise
        </h1>

        <div className="flex-1 h-full overflow-hidden">
          <ChatBox
            apiUrl="http://localhost:8080/api"
            activeSessionId={activeSessionId}
            initialMessages={messages}
            onSessionCreated={(id) => setActiveSessionId(id)}
          />
        </div>
      </section>
    </main>
  );
}