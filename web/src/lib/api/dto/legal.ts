// Mirrors ios/Gym 2.0/Core/Networking/DTOs/LegalDTOs.swift and backend/app/schemas/legal.py

import type { ISODateString } from "./common";

/** When the terms of use (/tos) and the privacy policy (/privacy) were last updated */
export interface LegalDocumentsDTO {
  tosUpdatedAt: ISODateString;
  privacyUpdatedAt: ISODateString;
}

/** Which of the current documents the user accepts. False leaves the stored acceptance as it is. */
export interface LegalAcceptance {
  acceptedTos: boolean;
  acceptedPrivacy: boolean;
}
