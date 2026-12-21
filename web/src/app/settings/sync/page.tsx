"use client";

import { TriangleAlert } from "lucide-react";
import { useState } from "react";

import { SETTINGS_BACK } from "@/components/settings/SaveButton";
import { SyncStatusText } from "@/components/settings/SettingsSections";
import { ButtonRow, FormPage, FormRow, FormSection, LabeledRow, LinkRow } from "@/components/ui/Form";
import { formatRelativeNamed } from "@/lib/domain/relative-date";
import { changeCountText, unpushedChangesFooter } from "@/lib/domain/sync-status";
import { isBackgroundPushSupported } from "@/lib/pwa/background-sync";
import { useStoredLastSyncDate, useUnpushedChangeCount } from "@/lib/repo/hooks";
import { resync, syncStore, useSyncProblems, useSyncState } from "@/lib/sync";
import { useNow } from "@/lib/use-now";
import { t } from "@/lib/i18n";

/** Port of SyncView (SettingsView.swift): the state of the sync, the manual resync and what is out of sync */
export default function SyncPage() {
  const status = useSyncState();
  const problems = useSyncProblems();
  const unpushedChanges = useUnpushedChangeCount() ?? 0;
  // The engine only knows the date while it runs, e.g. not after the app was opened offline
  const storedLastSyncDate = useStoredLastSyncDate();
  const lastSyncDate = status.lastSyncDate ?? storedLastSyncDate ?? null;
  // The time since the last sync moves on while the page is open
  const now = useNow(30_000);
  const [isResyncing, setIsResyncing] = useState(false);
  const [didFinish, setDidFinish] = useState(false);
  /** The failure of the resync, null if it succeeded */
  const [failure, setFailure] = useState<string | null>(null);

  const start = async () => {
    setIsResyncing(true);
    setDidFinish(false);
    await resync();
    const after = syncStore.get();
    setFailure(after.state === "failed" ? after.failureMessage : null);
    setIsResyncing(false);
    setDidFinish(true);
  };

  return (
    <FormPage title={t`Sync`} inline back={SETTINGS_BACK}>
      <FormSection footer={unpushedChanges > 0 ? unpushedChangesFooter(unpushedChanges, isBackgroundPushSupported()) : undefined}>
        <LabeledRow label={t`Status`} value={<SyncStatusText countsChanges={false} />} />
        {lastSyncDate && <LabeledRow label={t`Last synced`} value={formatRelativeNamed(lastSyncDate, new Date(now))} />}
        {unpushedChanges > 0 && <LabeledRow label={t`Not uploaded`} value={changeCountText(unpushedChanges)} />}
        {status.state === "failed" && status.failureMessage && (
          <FormRow>
            <span className="text-footnote text-[#ff3b30]">{status.failureMessage}</span>
          </FormRow>
        )}
      </FormSection>

      {problems.length > 0 && (
        <FormSection>
          <LinkRow
            href="/settings/sync/problems"
            label={
              <span className="flex items-center gap-3 text-[#ff3b30]">
                <TriangleAlert size={20} className="w-6 shrink-0" fill="currentColor" stroke="var(--cell-bg)" aria-hidden />
                {t`Sync problems`}
              </span>
            }
            value={<span className="text-[#ff3b30]">{problems.length}</span>}
          />
        </FormSection>
      )}

      <FormSection
        footer={
          didFinish && failure !== null ? (
            <span className="text-[#ff3b30]">{t`The resync failed: ${failure}`}</span>
          ) : didFinish ? (
            t`Everything was reloaded from the server.`
          ) : (
            t`Uploads all changes that are not on the server yet and then loads everything again. Use it if something seems out of sync.`
          )
        }
      >
        <ButtonRow onClick={() => void start()} disabled={isResyncing} isLoading={isResyncing}>
          {t`Resync everything`}
        </ButtonRow>
      </FormSection>
    </FormPage>
  );
}
