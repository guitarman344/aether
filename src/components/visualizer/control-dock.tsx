import { useRef, type ReactNode } from "react";
import {
  Activity,
  AppWindow,
  AudioLines,
  AudioWaveform,
  CircleDot,
  FolderOpen,
  Maximize2,
  Mic,
  Minimize2,
  Orbit,
  Pause,
  Play,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { audioEngine } from "@/lib/visualizer/audio-engine";
import { THEMES } from "@/lib/visualizer/themes";
import { MODES, type VizMode } from "@/lib/visualizer/types";
import { useVizStore } from "@/lib/visualizer/store";
import { cn, formatTime } from "@/lib/utils";

const MODE_ICONS: Record<VizMode, typeof AudioLines> = {
  bars: AudioLines,
  halo: CircleDot,
  wave: AudioWaveform,
  orbit: Orbit,
};

function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

export function ControlDock() {
  const fileRef = useRef<HTMLInputElement>(null);
  const source = useVizStore((s) => s.source);
  const playing = useVizStore((s) => s.playing);
  const fileName = useVizStore((s) => s.fileName);
  const duration = useVizStore((s) => s.duration);
  const currentTime = useVizStore((s) => s.currentTime);
  const volume = useVizStore((s) => s.volume);
  const mode = useVizStore((s) => s.mode);
  const themeId = useVizStore((s) => s.themeId);
  const sensitivity = useVizStore((s) => s.sensitivity);
  const fullscreen = useVizStore((s) => s.fullscreen);
  const floating = useVizStore((s) => s.floating);
  const visible = useVizStore((s) => s.chromeVisible);
  const setMode = useVizStore((s) => s.setMode);
  const setThemeId = useVizStore((s) => s.setThemeId);
  const setSensitivity = useVizStore((s) => s.setSensitivity);
  const setVolume = useVizStore((s) => s.setVolume);
  const setFloating = useVizStore((s) => s.setFloating);

  if (source === "idle") return null;

  const showTransport = source === "file" || source === "demo";
  const canSeek = showTransport && duration > 0;

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[opacity,transform] duration-[var(--motion-fast)] ease-[var(--ease-smooth-out)]",
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3",
      )}
    >
      {fileName ? (
        <p className="mb-2 max-w-[min(36rem,100%)] truncate text-center text-xs font-medium tracking-wide text-muted">
          {source === "mic" ? "Listening — speak or make a sound" : fileName}
        </p>
      ) : source === "mic" ? (
        <p className="mb-2 text-center text-xs font-medium tracking-wide text-muted">
          Listening — speak or make a sound
        </p>
      ) : null}

      <div
        className={cn(
          "w-full max-w-3xl rounded-xl bg-surface/92 p-2 shadow-[var(--shadow-border)]",
          visible ? "pointer-events-auto" : "pointer-events-none",
        )}
      >
        {canSeek ? (
          <Slider
            min={0}
            max={1}
            step={0.001}
            value={[duration ? currentTime / duration : 0]}
            onValueChange={([v]) => audioEngine.seek(v ?? 0)}
            aria-label="Seek"
            className="mb-2 px-1"
          />
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-0.5 sm:gap-1">
          <Tip label="Microphone">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Use microphone"
              aria-pressed={source === "mic"}
              className={cn(source === "mic" && "bg-fg/10 text-accent")}
              onClick={() => void audioEngine.startMic()}
            >
              <Mic />
            </Button>
          </Tip>
          <Tip label="Open track">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open audio file"
              onClick={() => fileRef.current?.click()}
            >
              <FolderOpen />
            </Button>
          </Tip>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void audioEngine.loadFile(file);
              e.target.value = "";
            }}
          />

          {showTransport ? (
            <Tip label={playing ? "Pause" : "Play"}>
              <Button
                variant="ghost"
                size="icon"
                aria-label={playing ? "Pause" : "Play"}
                onClick={() => audioEngine.togglePlay()}
              >
                <span className="relative size-4">
                  <Play
                    className={cn(
                      "absolute inset-0 ml-px size-4 transition-[opacity,transform,filter] duration-[var(--motion-fast)] ease-[var(--ease-in-out)]",
                      playing
                        ? "scale-[0.25] opacity-0 blur-[4px]"
                        : "scale-100 opacity-100 blur-none",
                    )}
                  />
                  <Pause
                    className={cn(
                      "absolute inset-0 size-4 transition-[opacity,transform,filter] duration-[var(--motion-fast)] ease-[var(--ease-in-out)]",
                      playing
                        ? "scale-100 opacity-100 blur-none"
                        : "scale-[0.25] opacity-0 blur-[4px]",
                    )}
                  />
                </span>
              </Button>
            </Tip>
          ) : null}

          {source === "file" || source === "demo" ? (
            <span className="hidden min-w-16 px-1 text-xs tabular-nums text-muted sm:inline">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          ) : null}

          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />

          {MODES.map((m) => {
            const Icon = MODE_ICONS[m.id];
            const on = mode === m.id;
            return (
              <Tip key={m.id} label={m.label}>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={m.label}
                  aria-pressed={on}
                  className={cn(on && "bg-fg/10 text-accent")}
                  onClick={() => setMode(m.id)}
                >
                  <Icon />
                </Button>
              </Tip>
            );
          })}

          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />

          <div
            className="flex items-center px-1"
            role="radiogroup"
            aria-label="Color theme"
          >
            {THEMES.map((t) => {
              const on = themeId === t.id;
              return (
                <Tip key={t.id} label={t.name}>
                  <button
                    type="button"
                    aria-label={t.name}
                    aria-pressed={on}
                    onClick={() => setThemeId(t.id)}
                    className="relative size-8 transition-transform duration-[var(--motion-quick)] ease-[var(--ease-out)] active:scale-[0.96]"
                  >
                    <span
                      className={cn(
                        "absolute left-1/2 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full",
                        on &&
                          "size-3 ring-2 ring-fg ring-offset-2 ring-offset-surface",
                      )}
                      style={{ backgroundColor: t.swatch }}
                    />
                  </button>
                </Tip>
              );
            })}
          </div>

          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />

          <div className="flex h-11 w-24 items-center gap-2 px-1">
            <Activity className="size-3.5 shrink-0 text-muted" aria-hidden />
            <Slider
              min={0.4}
              max={2.4}
              step={0.05}
              value={[sensitivity]}
              onValueChange={([v]) => setSensitivity(v ?? 1)}
              aria-label="Sensitivity"
            />
          </div>

          {showTransport ? (
            <div className="flex h-11 w-20 items-center gap-2 px-1">
              <Volume2 className="size-3.5 shrink-0 text-muted" aria-hidden />
              <Slider
                min={0}
                max={1}
                step={0.01}
                value={[volume]}
                onValueChange={([v]) => {
                  const next = v ?? 0;
                  setVolume(next);
                  audioEngine.setVolume(next);
                }}
                aria-label="Volume"
              />
            </div>
          ) : null}

          <Tip label={floating ? "Fill screen" : "Floating window"}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={floating ? "Fill screen" : "Open floating window"}
              aria-pressed={floating}
              className={cn(floating && "bg-fg/10 text-accent")}
              onClick={() => setFloating(!floating)}
            >
              <AppWindow />
            </Button>
          </Tip>

          <Tip label={fullscreen ? "Exit fullscreen" : "Fullscreen"}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              onClick={() => {
                const root = document.getElementById("aether-root");
                if (!root) return;
                if (document.fullscreenElement) {
                  void document.exitFullscreen();
                } else {
                  void root.requestFullscreen().catch(() => undefined);
                }
              }}
            >
              {fullscreen ? <Minimize2 /> : <Maximize2 />}
            </Button>
          </Tip>
        </div>
      </div>
    </div>
  );
}
