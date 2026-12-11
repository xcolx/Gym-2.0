// Which documents the user has to accept (again), the logic of LegalService.swift

import type { LegalDocumentsDTO, UserDTO } from "@/lib/api/dto";

export interface OutdatedDocuments {
  tos: boolean;
  privacy: boolean;
}

/** Both times are from the server, so the clock of the device doesn't matter */
function isOutdated(acceptedAt: string | null | undefined, updatedAt: string): boolean {
  return !acceptedAt || Date.parse(acceptedAt) < Date.parse(updatedAt);
}

/** The documents that were updated after the user accepted them, or that the user never accepted. Null if there are none. */
export function outdatedDocuments(
  documents: LegalDocumentsDTO,
  user: Pick<UserDTO, "acceptedTos" | "acceptedPrivacy">,
): OutdatedDocuments | null {
  const tos = isOutdated(user.acceptedTos, documents.tosUpdatedAt);
  const privacy = isOutdated(user.acceptedPrivacy, documents.privacyUpdatedAt);
  return tos || privacy ? { tos, privacy } : null;
}
