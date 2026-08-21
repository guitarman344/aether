import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { audioEngine } from "@/lib/visualizer/audio-engine";
import { formatCents, formatHz } from "@/lib/visualizer/spectrum";
import {
  pitchWindow,
  registersFor,
  voiceTracker,
  type VoiceReading,
} from "@/lib/visualizer/voice-register";
import { useVizStore } from "@/lib/visualizer/store";
import { cn } from "@/lib/utils";

export function VoicePanel() {
  const source = useVizStore((s) => s.source);
  const gender = useVizStore((s) => s.voiceGender);
  const setGender = useVizStore((s) => s.setVoiceGender);
  const [reading, setReading] = useState<VoiceReading>(() => voiceTracker.get());
  const genderRef = useRef(gender);
  genderRef.current = gender;

  useEffect(() => {
    voiceTracker.reset();
    setReading(voiceTracker.get());
  }, [gender, source]);

  useEffect(() => {
    if (source !== "mic") return;
    let raf = 0;
    let lastPaint = 0;
    const loop = (now: number) => {
      const { minHz, maxHz } = pitchWindow(genderRef.current);
      const pitch = audioEngine.readPitch(minHz, maxHz);
      const next = voiceTracker.push(pitch.hz, pitch.clarity, genderRef.current);
      if (now - lastPaint > 70) {
        lastPaint = now;
        setReading({ ...next });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [source]);

  if (source !== "mic") return null;

  const zones = registersFor(gender);
  const axisMin = Math.log2(zones[0]!.low);
  const axisMax = Math.log2(zones[zones.length - 1]!.high);
  const toPct = (hz: number) => {
    if (hz <= 0) return 0;
    return Math.min(100, Math.max(0, ((Math.log2(hz) - axisMin) / (axisMax - axisMin)) * 100));
  };
  const marker = reading.hz > 0 ? toPct(reading.hz) : null;
  const spanLeft = reading.lowHz > 0 ? toPct(reading.lowHz) : 0;
  const spanRight = reading.highHz > 0 ? toPct(reading.highHz) : 0;
  const waiting = reading.samples < 20;
  const confident = reading.confidence >= 0.45 && !!reading.register;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:justify-start">
      <section
        className="pointer-events-auto w-full max-w-sm rounded-xl bg-surface/92 p-3 shadow-[var(--shadow-border)] sm:w-80"
        aria-label="Voice register"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-[0.22em] text-muted">
            Voice
          </p>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Reset voice reading"
            onClick={() => {
              voiceTracker.reset();
              setReading(voiceTracker.get());
            }}
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>

        <div
          className="mt-2 grid grid-cols-2 gap-1 rounded-md bg-surface-2 p-1"
          role="radiogroup"
          aria-label="Voice type"
        >
          {(
            [
              { id: "man", label: "Man" },
              { id: "woman", label: "Woman" },
            ] as const
          ).map((opt) => {
            const on = gender === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setGender(opt.id)}
                className={cn(
                  "h-9 rounded-sm text-sm font-medium transition-[background-color,color,opacity] duration-[var(--motion-quick)] ease-[var(--ease-out)]",
                  on ? "bg-surface text-fg" : "text-muted hover:text-fg",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 min-h-16 text-center">
          {waiting ? (
            <>
              <p className="font-display text-2xl font-semibold tracking-wide text-fg">
                Listening
              </p>
              <p className="mt-1 text-xs text-muted">Speak or sing for a moment</p>
            </>
          ) : (
            <>
              <p className="font-display text-2xl font-semibold tracking-wide text-fg">
                {reading.register?.name ?? "—"}
              </p>
              <p className="mt-1 text-xs tabular-nums text-muted">
                {reading.note} · {formatHz(reading.hz)} Hz
                {reading.voiced ? ` · ${formatCents(reading.cents)}` : ""}
              </p>
            </>
          )}
        </div>

        <div className="mt-3">
          <div className="relative h-2 rounded-full bg-surface-2">
            {reading.lowHz > 0 ? (
              <span
                className="absolute top-0 h-2 rounded-full bg-fg/20"
                style={{
                  left: `${Math.min(spanLeft, spanRight)}%`,
                  width: `${Math.max(2, Math.abs(spanRight - spanLeft))}%`,
                }}
              />
            ) : null}
            {marker !== null ? (
              <span
                className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
                style={{ left: `${marker}%` }}
              />
            ) : null}
          </div>
          <div className="mt-1.5 flex justify-between text-xs uppercase tracking-wider text-subtle">
            {zones.map((z) => (
              <span key={z.id}>{z.name}</span>
            ))}
          </div>
        </div>

        <p className="mt-2 text-center text-xs text-subtle">
          {waiting
            ? "Pick man or woman, then keep the pitch steady"
            : confident
              ? `${reading.register?.blurb} tessitura · ${formatHz(reading.lowHz)}–${formatHz(reading.highHz)} Hz`
              : "Hold a note to lock the register"}
        </p>
      </section>
    </div>
  );
}
