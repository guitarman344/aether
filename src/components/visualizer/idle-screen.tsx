import { useRef } from "react";
import { AudioWaveform, AppWindow, ExternalLink, FolderOpen, LoaderCircle, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { audioEngine } from "@/lib/visualizer/audio-engine";
import { isEmbedded } from "@/lib/visualizer/mic-access";
import { useVizStore } from "@/lib/visualizer/store";

const MIC_OPEN_TAB_CODES = new Set([
  "mic-embed",
  "mic-timeout",
  "mic-insecure",
  "mic-denied",
]);

export function IdleScreen() {
  const fileRef = useRef<HTMLInputElement>(null);
  const error = useVizStore((s) => s.error);
  const errorCode = useVizStore((s) => s.errorCode);
  const source = useVizStore((s) => s.source);
  const pending = useVizStore((s) => s.pending);
  const floating = useVizStore((s) => s.floating);
  const setFloating = useVizStore((s) => s.setFloating);
  const framed = typeof window !== "undefined" && isEmbedded();
  const showOpenTab = framed || MIC_OPEN_TAB_CODES.has(errorCode ?? "");
  const href = typeof window !== "undefined" ? window.location.href : "/";

  if (source !== "idle") return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6">
      <div className="pointer-events-auto flex max-w-md flex-col items-center text-center">
        <p className="stagger-in text-xs font-medium uppercase tracking-[0.38em] text-muted">
          Visualizer
        </p>
        <h1 className="stagger-in font-display mt-3 text-5xl font-semibold tracking-[0.18em] text-fg sm:text-6xl">
          AETHER
        </h1>
        <p className="stagger-in mt-4 max-w-sm text-pretty text-sm leading-relaxed text-muted">
          Pulse always works here. The microphone needs a browser permission
          prompt — if it never appears, open Aether in a new tab.
        </p>

        <div className="stagger-in mt-8 flex flex-col items-stretch gap-2">
          <Button
            variant="default"
            className="min-w-56"
            disabled={pending}
            onClick={() => void audioEngine.startDemo()}
          >
            {pending ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <AudioWaveform className="size-4" />
            )}
            Play a pulse
          </Button>
          <div className="flex flex-col items-stretch gap-2 sm:flex-row">
            <Button
              variant="secondary"
              className="min-w-44 flex-1"
              disabled={pending}
              onClick={() => fileRef.current?.click()}
            >
              <FolderOpen className="size-4" />
              Open track
            </Button>
            <Button
              variant="secondary"
              className="min-w-44 flex-1"
              disabled={pending}
              onClick={() => void audioEngine.startMic()}
            >
              {pending ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Mic className="size-4" />
              )}
              Microphone
            </Button>
          </div>
          {showOpenTab ? (
            <Button asChild variant={error ? "default" : "outline"} className="min-w-56">
              <a href={href} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" />
                {error ? "Open in new tab for microphone" : "Open in new tab"}
              </a>
            </Button>
          ) : null}
          {floating ? null : (
            <Button
              variant="ghost"
              className="min-w-56"
              onClick={() => setFloating(true)}
            >
              <AppWindow className="size-4" />
              Floating window
            </Button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void audioEngine.loadFile(file);
            e.target.value = "";
          }}
        />
        {error ? (
          <p className="mt-4 max-w-sm text-pretty text-sm text-muted" role="alert">
            {error}
          </p>
        ) : (
          <p className="mt-6 text-xs text-subtle">Drop an audio file anywhere</p>
        )}
      </div>
    </div>
  );
}
