"use client";

import { CameraOff, ScanQrCode } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ContentUnavailable } from "@/components/ui/ContentUnavailable";
import { Sheet, SheetButton } from "@/components/ui/overlay";
import { usernameOfFriendLink } from "@/lib/domain/friend-link";
import { t } from "@/lib/i18n";

// The Barcode Detection API (Chrome on Android and macOS, Edge), not yet in the DOM types of TypeScript. Browsers
// without it (Safari, Firefox) can't scan in the app: their camera app opens the link of the code instead.
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetector {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorConstructor {
  new (options: { formats: string[] }): BarcodeDetector;
  getSupportedFormats(): Promise<string[]>;
}

/** How often a frame of the camera is searched for a code */
const SCAN_INTERVAL_MS = 200;

type ScannerState =
  | { kind: "starting" }
  | { kind: "scanning" }
  | { kind: "unsupported" }
  | { kind: "failed"; title: string; message: string };

async function qrCodeDetector(): Promise<BarcodeDetector | null> {
  const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  if (!Detector) return null;
  try {
    return (await Detector.getSupportedFormats()).includes("qr_code") ? new Detector({ formats: ["qr_code"] }) : null;
  } catch {
    return null;
  }
}

function cameraFailure(error: unknown): { title: string; message: string } {
  if (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError")) {
    return { title: t`No access to the camera`, message: t`Allow the camera for this site in the settings of your browser.` };
  }
  if (error instanceof DOMException && (error.name === "NotFoundError" || error.name === "OverconstrainedError")) {
    return { title: t`No camera found`, message: t`This device has no camera to scan with.` };
  }
  return { title: t`Camera unavailable`, message: t`The camera could not be started. Try it again.` };
}

/**
 * Port of ScanQRCodeView.swift: the camera, which looks for the QR code of a friend link (MyQrCodeSheet) and passes
 * its username on. Other codes show a hint.
 */
export function ScanQrCodeSheet({
  open,
  onClose,
  onScan,
}: {
  open: boolean;
  onClose: () => void;
  onScan: (username: string) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={t`Scan QR code`} leading={<SheetButton onClick={onClose}>{t`Cancel`}</SheetButton>}>
      {open && <Scanner onScan={onScan} />}
    </Sheet>
  );
}

function Scanner({ onScan }: { onScan: (username: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<ScannerState>({ kind: "starting" });
  const [showsWrongCode, setShowsWrongCode] = useState(false);
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let wrongCodeTimer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    void (async () => {
      const detector = await qrCodeDetector();
      if (cancelled) return;
      if (!detector) {
        setState({ kind: "unsupported" });
        return;
      }
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("No camera API");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      } catch (error) {
        if (!cancelled) setState({ kind: "failed", ...cameraFailure(error) });
        return;
      }
      const video = videoRef.current;
      if (cancelled || !video) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      setState({ kind: "scanning" });

      let isDetecting = false;
      timer = setInterval(async () => {
        if (isDetecting || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
        isDetecting = true;
        try {
          const codes = await detector.detect(video);
          if (cancelled || codes.length === 0) return;
          const username = codes.map((code) => usernameOfFriendLink(code.rawValue)).find((name) => name !== null);
          if (username) {
            cancelled = true;
            clearInterval(timer);
            onScanRef.current(username);
          } else {
            setShowsWrongCode(true);
            clearTimeout(wrongCodeTimer);
            wrongCodeTimer = setTimeout(() => setShowsWrongCode(false), 2000);
          }
        } catch {
          // A frame that couldn't be read, the next one is tried
        } finally {
          isDetecting = false;
        }
      }, SCAN_INTERVAL_MS);
    })();

    return () => {
      cancelled = true;
      clearInterval(timer);
      clearTimeout(wrongCodeTimer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  if (state.kind === "unsupported") {
    return (
      <ContentUnavailable
        icon={ScanQrCode}
        title={t`Scanning isn't supported`}
        description={t`This browser can't scan QR codes. Scan the code with the camera app of your phone instead, it opens the friend's link.`}
        className="h-full"
      />
    );
  }
  if (state.kind === "failed") {
    return <ContentUnavailable icon={CameraOff} title={state.title} description={state.message} className="h-full" />;
  }

  return (
    <div className="flex flex-col items-center gap-5 px-4 pt-2">
      <div className="relative aspect-square w-full max-w-[420px] overflow-hidden rounded-[24px] bg-black">
        <video ref={videoRef} muted playsInline autoPlay className="h-full w-full object-cover" />
        {/* The viewfinder: four rounded corners in the middle */}
        <div className="pointer-events-none absolute inset-[18%]">
          {[
            "left-0 top-0 border-l-4 border-t-4 rounded-tl-[22px]",
            "right-0 top-0 border-r-4 border-t-4 rounded-tr-[22px]",
            "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-[22px]",
            "bottom-0 right-0 border-b-4 border-r-4 rounded-br-[22px]",
          ].map((corner) => (
            <div key={corner} className={`absolute h-[22%] w-[22%] border-white ${corner}`} />
          ))}
        </div>
        {showsWrongCode && (
          <div className="absolute inset-x-0 bottom-4 flex justify-center">
            <span className="rounded-full bg-black/70 px-3.5 py-1.5 text-subheadline font-medium text-white">
              {t`Not a Gym 2.0 friend code`}
            </span>
          </div>
        )}
      </div>
      <p className="max-w-sm text-center text-subheadline text-secondary-label">
        {t`Point the camera at the QR code of another user to find them and send a friend request. Everyone finds their own code with the QR code button in the friends.`}
      </p>
    </div>
  );
}
