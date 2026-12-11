// The requests of ios/Gym 2.0/Core/Services/LegalService.swift. Accepting the documents is `acceptLegalDocuments()` of
// lib/auth, which also updates the session.

import { send } from "../client";
import type { LegalDocumentsDTO } from "../dto";

export const legalApi = {
  /** When the terms of use and the privacy policy were last updated. Needs no session. */
  documents: () => send<LegalDocumentsDTO>({ method: "GET", path: "/legal" }),
};
