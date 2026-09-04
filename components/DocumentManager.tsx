"use client";

import React, { useState, useEffect, useCallback, ChangeEvent } from "react";
import { Upload, Trash2, FileText, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { useUserSession } from "@/hooks/useUserSession";

interface DocumentManagerProps {
  apiUrl?: string;
}

type MessageState = {
  type: "success" | "error";
  text: string;
} | null;

export default function DocumentManager({
  apiUrl = "http://localhost:8080/api/documents",
}: DocumentManagerProps) {
  const { userIds: sessionUserId } = useUserSession();

  const [documents, setDocuments] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [uploading, setUploading] = useState<boolean>(false);
  const [deletingFile, setDeletingFile] = useState<string | null>(null);
  const [message, setMessage] = useState<MessageState>(null);

  // 1. Charger la liste des documents
  const fetchDocuments = useCallback(async () => {
    if (!sessionUserId) return;

    try {
      setLoading(true);
      const res = await fetch(`${apiUrl}/list?user_id=${sessionUserId}`);
      if (!res.ok) throw new Error("Erreur de chargement des documents");

      const data = await res.json();
      setDocuments(data.documents || []);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Impossible de charger les documents";
      setMessage({ type: "error", text: errorMsg });
    } finally {
      setLoading(false);
    }
  }, [apiUrl, sessionUserId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // 2. Gérer l'upload de fichier
  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !sessionUserId) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("user_id", sessionUserId);

    try {
      setUploading(true);
      setMessage(null);

      const res = await fetch(`${apiUrl}/upload`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de l'upload");

      setMessage({ type: "success", text: `"${file.name}" indexé avec succès !` });
      fetchDocuments();
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Échec de l'upload";
      setMessage({ type: "error", text: errorMsg });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  // 3. Gérer la suppression
  const handleDelete = async (filename: string) => {
    if (!sessionUserId) return;
    if (!confirm(`Voulez-vous vraiment supprimer "${filename}" ?`)) return;

    try {
      setDeletingFile(filename);
      setMessage(null);

      const res = await fetch(
        `${apiUrl}/delete/${encodeURIComponent(filename)}?user_id=${sessionUserId}`,
        { method: "DELETE" }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de la suppression");

      setMessage({ type: "success", text: `Document "${filename}" supprimé.` });
      setDocuments((prev) => prev.filter((doc) => doc !== filename));
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Échec de la suppression";
      setMessage({ type: "error", text: errorMsg });
    } finally {
      setDeletingFile(null);
    }
  };

  return (
    <div className="w-full max-w-md bg-slate-900 text-slate-100 p-5 rounded-xl border border-slate-800 shadow-lg">
      <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <FileText className="w-5 h-5 text-indigo-400" />
        Gestion des Documents RAG
      </h2>

      {/* Zone de notification */}
      {message && (
        <div
          className={`p-3 rounded-lg mb-4 text-sm flex items-center gap-2 ${
            message.type === "success"
              ? "bg-emerald-950/60 text-emerald-300 border border-emerald-800"
              : "bg-rose-950/60 text-rose-300 border border-rose-800"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Bouton Upload */}
      <div className="mb-6">
        <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-lg cursor-pointer bg-slate-800/50 hover:bg-slate-800 transition-all">
          <div className="flex flex-col items-center justify-center pt-5 pb-6">
            {uploading ? (
              <>
                <Loader2 className="w-7 h-7 text-indigo-400 animate-spin mb-2" />
                <p className="text-xs text-slate-400">Ingestion et indexation en cours...</p>
              </>
            ) : (
              <>
                <Upload className="w-7 h-7 text-slate-400 mb-2" />
                <p className="text-sm text-slate-300 font-medium">
                  Cliquez ou glissez un fichier (PDF, TXT)
                </p>
                <p className="text-xs text-slate-500 mt-1">Sera découpé et vectorisé dans Go</p>
              </>
            )}
          </div>
          <input
            type="file"
            className="hidden"
            accept=".pdf,.txt,.md"
            onChange={handleFileUpload}
            disabled={uploading || !sessionUserId}
          />
        </label>
      </div>

      {/* Liste des documents indexés */}
      <div>
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Documents Indexés ({documents.length})
        </h3>

        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="w-5 h-5 text-slate-500 animate-spin" />
          </div>
        ) : documents.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center italic">
            Aucun document n'a été indexé pour le moment.
          </p>
        ) : (
          <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {documents.map((filename) => (
              <li
                key={filename}
                className="flex items-center justify-between p-2.5 bg-slate-800/60 rounded-lg border border-slate-700/50 text-sm group hover:border-slate-600 transition-all"
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate text-slate-200" title={filename}>
                    {filename}
                  </span>
                </div>

                <button
                  onClick={() => handleDelete(filename)}
                  disabled={deletingFile === filename}
                  className="text-slate-500 hover:text-rose-400 p-1 rounded-md hover:bg-rose-950/40 transition-colors shrink-0 disabled:opacity-50"
                  title="Supprimer du RAG"
                >
                  {deletingFile === filename ? (
                    <Loader2 className="w-4 h-4 animate-spin text-rose-400" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}