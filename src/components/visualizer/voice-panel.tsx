import { useEffect, useRef, useState } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { audioEngine } from "@/lib/visualizer/audio-engine";
import { formatHz, hzToNote } from "@/lib/visualizer/spectrum";
import {
  STEP_COPY,
  pitchWindow,
  registersFor,
  voiceExam,
  type ExamSnapshot,
  type ExamStep,
} from "@/lib/visualizer/voice-register";
import { useVizStore } from "@/lib/visualizer/store";
import { cn } from "@/lib/utils";

function noteOf(hz: number): string {
  return hz > 0 ? hzToNote(hz).name : "—";
}

const STEP_INDEX: Record<ExamStep, number> = { speak: 0, low: 1, high: 2 };
const STEP_ORDER: ExamStep[] = ["speak", "low", "high"];

export function VoicePanel() {
  const source = useVizStore((s) => s.source);
  const gender = useVizStore((s) => s.voiceGender);
  const setGender = useVizStore((s) => s.setVoiceGender);
  const [snap, setSnap] = useState<ExamSnapshot>(() => voiceExam.snapshot());
  const genderRef = useRef(gender);
  genderRef.current = gender;

  useEffect(() => {
    voiceExam.reset();
    setSnap(voiceExam.snapshot());
  }, [gender, source]);

  useEffect(() => {
    if (source !== "mic") return;
    let raf = 0;
    let lastPaint = 0;
    const loop = (now: number) => {
      const listening = voiceExam.mode === "listen";
      const { minHz, maxHz } = pitchWindow(
        genderRef.current,
        listening ? voiceExam.step : null,
      );
      const pitch = audioEngine.readPitch(minHz, maxHz);
      const next = voiceExam.push(pitch.hz, pitch.clarity);
      if (now - lastPaint > 70) {
        lastPaint = now;
        setSnap({ ...next });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [source]);

  if (source !== "mic") return null;

  const copy = STEP_COPY[snap.step];
  const zones = registersFor(gender);
  const axisMin = Math.log2(zones[0]!.low * 0.92);
  const axisMax = Math.log2(zones[zones.length - 1]!.high * 1.05);
  const toPct = (hz: number) => {
    if (hz <= 0) return 0;
    return Math.min(100, Math.max(0, ((Math.log2(hz) - axisMin) / (axisMax - axisMin)) * 100));
  };

  const result = snap.result;
  const lowHz = result?.lowHz ?? 0;
  const highHz = result?.highHz ?? 0;
  const markerHz = snap.capture?.medianHz || snap.liveHz || result?.speakHz || 0;
  const stepIndex = snap.mode === "ready" ? -1 : snap.mode === "done" ? 3 : STEP_INDEX[snap.step];
  const captured = snap.capture;
  const liveLabel = snap.voiced ? snap.liveNote : "—";

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4 pb-28 pt-8">
      <div className="absolute inset-0 bg-bg/80" aria-hidden />
      <section
        className="pointer-events-auto relative w-full max-w-lg rounded-xl bg-surface p-6 shadow-[var(--shadow-border)]"
        aria-label="Voice register"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium uppercase tracking-[0.22em] text-muted">
            {snap.mode === "ready" || snap.mode === "done" ? "Voice test" : copy.n}
          </p>
          {snap.mode !== "ready" ? (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Restart voice test"
              onClick={() => {
                voiceExam.reset();
                setSnap(voiceExam.snapshot());
              }}
            >
              <RotateCcw className="size-4" />
            </Button>
          ) : null}
        </div>

        <div
          className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1"
          role="radiogroup"
          aria-label="Voice type"
        >
          {(
            [
              { id: "man" as const, label: "Man" },
              { id: "woman" as const, label: "Woman" },
            ]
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
                  "h-11 rounded-md text-base font-medium transition-[background-color,color,opacity] duration-[var(--motion-quick)] ease-[var(--ease-out)]",
                  on ? "bg-surface text-fg" : "text-muted hover:text-fg",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {snap.mode === "ready" ? (
          <div className="mt-8 text-center">
            <p className="font-display text-4xl font-semibold tracking-wide text-fg text-balance sm:text-5xl">
              Voice test
            </p>
            <p className="mx-auto mt-3 max-w-sm text-base leading-relaxed text-muted text-pretty">
              Three steps, with a pause between each: speak, lowest note, highest note.
            </p>
            <Button
              variant="default"
              size="lg"
              className="mt-8 w-full"
              onClick={() => setSnap({ ...voiceExam.continue(gender) })}
            >
              Begin test
            </Button>
          </div>
        ) : null}

        {snap.mode === "brief" ? (
          <div className="mt-8 text-center">
            <p className="font-display text-4xl font-semibold tracking-wide text-fg text-balance sm:text-5xl">
              {copy.title}
            </p>
            <p className="mx-auto mt-3 max-w-sm text-base leading-relaxed text-muted text-pretty">
              {copy.brief}
            </p>
            <p className="mt-3 text-sm text-subtle">{snap.status}</p>
            <Button
              variant="default"
              size="lg"
              className="mt-8 w-full"
              onClick={() => setSnap({ ...voiceExam.startListen() })}
            >
              Start listening
            </Button>
          </div>
        ) : null}

        {snap.mode === "listen" ? (
          <div className="mt-8 text-center">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted">
              {copy.title}
            </p>
            <p className="mt-4 font-display text-6xl font-semibold tabular-nums tracking-wide text-fg sm:text-7xl">
              {liveLabel}
            </p>
            <p className="mt-2 text-lg tabular-nums text-muted">
              {snap.voiced ? `${formatHz(snap.liveHz)} Hz` : "Waiting for voice"}
            </p>
            <p className="mx-auto mt-4 max-w-sm text-base leading-relaxed text-muted text-pretty">
              {copy.listen}
            </p>
            <div className="mt-6 h-2 rounded-full bg-surface-2">
              <div
                className={cn(
                  "h-2 rounded-full transition-[width] duration-[var(--motion-quick)] ease-[var(--ease-out)]",
                  snap.locked || snap.step === "speak" ? "bg-accent" : "bg-fg/30",
                )}
                style={{ width: `${Math.round(snap.progress * 100)}%` }}
              />
            </div>
            <p className="mt-3 text-sm text-subtle">{snap.status}</p>
          </div>
        ) : null}

        {snap.mode === "review" ? (
          <div className="mt-8 text-center">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted">
              Captured
            </p>
            <p className="mt-4 font-display text-6xl font-semibold tracking-wide text-fg sm:text-7xl">
              {captured ? noteOf(captured.medianHz) : copy.title}
            </p>
            <p className="mt-2 text-lg tabular-nums text-muted">
              {captured ? `${formatHz(captured.medianHz)} Hz` : snap.status}
            </p>
            <p className="mx-auto mt-4 max-w-sm text-base leading-relaxed text-muted text-pretty">
              {copy.review}
            </p>
            <div className="mt-8 flex gap-2">
              <Button
                variant="secondary"
                size="lg"
                className="flex-1"
                onClick={() => setSnap({ ...voiceExam.retryStep() })}
              >
                Retry
              </Button>
              <Button
                variant="default"
                size="lg"
                className="flex-1"
                onClick={() => setSnap({ ...voiceExam.continue(gender) })}
              >
                Continue
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        ) : null}

        {snap.mode === "done" && result ? (
          <div className="mt-8">
            <p className="text-center font-display text-4xl font-semibold tracking-wide text-fg text-balance sm:text-5xl">
              {result.headline}
            </p>
            <p className="mt-3 text-center text-lg tabular-nums text-muted">
              {result.lowHz && result.highHz
                ? `${noteOf(result.lowHz)} – ${noteOf(result.highHz)}`
                : "Range"}
            </p>
            {result.speakSits ? (
              <p className="mt-1 text-center text-sm text-subtle">
                Speaking sits with {result.speakSits.name}
              </p>
            ) : null}
            <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
              {(
                [
                  ["Speak", result.speakHz],
                  ["Low", result.lowHz],
                  ["High", result.highHz],
                ] as const
              ).map(([label, hz]) => (
                <div key={label} className="rounded-lg bg-surface-2 px-2 py-3">
                  <dt className="text-xs uppercase tracking-wider text-subtle">{label}</dt>
                  <dd className="mt-1 text-sm font-medium tabular-nums text-fg">
                    {hz ? `${noteOf(hz)} · ${formatHz(hz)}` : "—"}
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="mt-6 space-y-3">
              {result.coverage.map((row) => (
                <li key={row.register.id} className="flex items-center gap-3">
                  <span
                    className={cn(
                      "w-28 shrink-0 text-sm",
                      row.label === "yes" ? "text-fg" : "text-muted",
                    )}
                  >
                    {row.register.name}
                  </span>
                  <span className="h-2 min-w-0 flex-1 rounded-full bg-surface-2">
                    <span
                      className={cn(
                        "block h-2 rounded-full",
                        row.label === "yes"
                          ? "bg-accent"
                          : row.label === "partial"
                            ? "bg-fg/40"
                            : "bg-fg/15",
                      )}
                      style={{ width: `${Math.round(row.coverage * 100)}%` }}
                    />
                  </span>
                  <span className="w-12 shrink-0 text-right text-sm text-subtle">
                    {row.label === "yes" ? "yes" : row.label === "partial" ? "part" : "no"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm leading-relaxed text-subtle text-pretty">
              {result.extensionNote ??
                "Bars show how much of each typical range your low-to-high span covers — not a winner."}
            </p>
            <Button
              variant="secondary"
              size="lg"
              className="mt-6 w-full"
              onClick={() => {
                voiceExam.reset();
                setSnap(voiceExam.snapshot());
              }}
            >
              Retake
            </Button>
          </div>
        ) : null}

        <div className="mt-8">
          <div className="relative h-2.5 rounded-full bg-surface-2">
            {lowHz > 0 && highHz > 0 ? (
              <span
                className="absolute top-0 h-2.5 rounded-full bg-fg/25"
                style={{
                  left: `${Math.min(toPct(lowHz), toPct(highHz))}%`,
                  width: `${Math.max(2, Math.abs(toPct(highHz) - toPct(lowHz)))}%`,
                }}
              />
            ) : null}
            {markerHz > 0 ? (
              <span
                className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
                style={{ left: `${toPct(markerHz)}%` }}
              />
            ) : null}
          </div>
          <div className="mt-2 flex justify-between text-xs uppercase tracking-wider text-subtle">
            {zones.map((z) => (
              <span key={z.id}>{z.name}</span>
            ))}
          </div>
        </div>

        <div className="mt-6 flex justify-center gap-8" aria-hidden>
          {STEP_ORDER.map((id, i) => (
            <span
              key={id}
              className={cn(
                "text-sm font-medium",
                snap.mode === "done" || i < stepIndex
                  ? "text-fg"
                  : i === stepIndex
                    ? "text-accent"
                    : "text-subtle",
              )}
            >
              {STEP_COPY[id].title}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
