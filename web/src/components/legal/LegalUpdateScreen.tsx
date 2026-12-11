"use client";

import { ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthCheckbox, AuthMessage, AuthPage } from "@/components/auth/AuthParts";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { errorMessage } from "@/lib/api";
import { acceptLegalDocuments, logout, UNPUSHED_CHANGES_MESSAGE } from "@/lib/auth";
import { PRIVACY_ROUTE, TERMS_ROUTE } from "@/lib/auth/routes";
import type { OutdatedDocuments } from "@/lib/domain/legal";

/**
 * Port of LegalUpdateView.swift: shown over the whole app until the user accepts the documents that changed since they
 * were last accepted. The only other way out is logging out, which warns about changes that aren't uploaded yet like
 * the one of the settings.
 */
export function LegalUpdateScreen({ outdated }: { outdated: OutdatedDocuments }) {
  const [acceptsTermsOfUse, setAcceptsTermsOfUse] = useState(false);
  const [acceptsPrivacyPolicy, setAcceptsPrivacyPolicy] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [hasUnpushedChanges, setHasUnpushedChanges] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBusy = isSaving || isLoggingOut;
  const canSubmit = (!outdated.tos || acceptsTermsOfUse) && (!outdated.privacy || acceptsPrivacyPolicy) && !isBusy;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    setIsSaving(true);
    setError(null);
    try {
      await acceptLegalDocuments({ acceptedTos: outdated.tos, acceptedPrivacy: outdated.privacy });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  };

  const doLogout = async (force: boolean) => {
    setIsLoggingOut(true);
    setError(null);
    try {
      const result = await logout({ force });
      if (!result.loggedOut) setHasUnpushedChanges(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <AuthPage
      icon={ShieldCheck}
      title="Updated terms"
      subtitle="Please read and accept the current version to keep using Gym 2.0."
      onSubmit={(event) => void submit(event)}
      bottom={
        <>
          <PrimaryButton type="submit" isLoading={isSaving} disabled={!canSubmit}>
            Accept and continue
          </PrimaryButton>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void doLogout(hasUnpushedChanges)}
            className="text-subheadline font-semibold text-app hover:underline active:opacity-50 disabled:opacity-40"
          >
            {hasUnpushedChanges ? "Log out anyway" : "Log out"}
          </button>
        </>
      }
    >
      {outdated.tos && (
        <AuthCheckbox checked={acceptsTermsOfUse} onChange={setAcceptsTermsOfUse}>
          I accept the{" "}
          <a href={TERMS_ROUTE} target="_blank" rel="noopener noreferrer" className="text-app hover:underline">
            Terms of Use
          </a>
        </AuthCheckbox>
      )}
      {outdated.privacy && (
        <AuthCheckbox checked={acceptsPrivacyPolicy} onChange={setAcceptsPrivacyPolicy}>
          I accept the{" "}
          <a href={PRIVACY_ROUTE} target="_blank" rel="noopener noreferrer" className="text-app hover:underline">
            Privacy Policy
          </a>
        </AuthCheckbox>
      )}

      {hasUnpushedChanges && <AuthMessage text={UNPUSHED_CHANGES_MESSAGE} style="error" />}
      {error && <AuthMessage text={error} style="error" />}
    </AuthPage>
  );
}
