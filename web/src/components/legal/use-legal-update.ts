"use client";

import { useEffect, useState } from "react";

import { legalApi, type LegalDocumentsDTO } from "@/lib/api";
import { refreshCurrentUser, sessionStore, useSession } from "@/lib/auth";
import { outdatedDocuments, type OutdatedDocuments } from "@/lib/domain/legal";

/**
 * The documents the signed-in user has to accept before using the app again, null if there are none (LegalService.swift).
 * Checked once the session is confirmed and whenever the page is shown again. Without a connection nothing is asked, so
 * the app keeps working offline.
 */
export function useLegalUpdate(): OutdatedDocuments | null {
  const { status, currentUser } = useSession();
  const [documents, setDocuments] = useState<LegalDocumentsDTO | null>(null);
  const isSignedIn = status === "signedIn";

  useEffect(() => {
    if (!isSignedIn) return;
    let cancelled = false;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const newest = await legalApi.documents();
        const user = sessionStore.get().currentUser;
        // Maybe accepted on another device since the profile was loaded
        if (!cancelled && user && outdatedDocuments(newest, user)) await refreshCurrentUser();
        if (!cancelled) setDocuments(newest);
      } catch {
        // Offline or a server error: checked again the next time
      }
    };
    const onShow = () => void check();
    onShow();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [isSignedIn]);

  return isSignedIn && documents && currentUser ? outdatedDocuments(documents, currentUser) : null;
}
