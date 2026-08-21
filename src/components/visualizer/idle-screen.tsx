import { useRef } from "react";
import { AudioWaveform, FolderOpen, LoaderCircle, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { audioEngine } from "@/lib/visualizer/audio-engine";
import { useVizStore } from "@/lib/visualizer/store";

export function IdleScreen() {
  const fileRef = useRef<HTMLInputElement>(null);
  const error = useVizStore((s) => s.error);
  const source = useVizStore((s) => s.source);
  const pending = useVizStore((s) => s.pending);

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
        <p className="stagger-in mt-4 max-w-xs text-pretty text-sm leading-relaxed text-muted">
          Tap pulse to hear it work. Then try a track — the mic needs browser
          permission and may be blocked in preview.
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
              <Mic className="size-4" />
              Microphone
            </Button>
          </div>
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
