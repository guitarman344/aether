import { useEffect, useRef } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { VisualizerCanvas } from "@/components/visualizer/visualizer-canvas";
import { ControlDock } from "@/components/visualizer/control-dock";
import { IdleScreen } from "@/components/visualizer/idle-screen";
import { VoicePanel } from "@/components/visualizer/voice-panel";
import { FloatFrame } from "@/components/visualizer/float-frame";
import { audioEngine, isAudioFile } from "@/lib/visualizer/audio-engine";
import { MODES, type VizMode } from "@/lib/visualizer/types";
import { THEMES } from "@/lib/visualizer/themes";
import { useVizStore } from "@/lib/visualizer/store";
import { cn } from "@/lib/utils";

export function VisualizerApp() {
  const hideTimer = useRef<number>(0);
  const source = useVizStore((s) => s.source);
  const setChromeVisible = useVizStore((s) => s.setChromeVisible);
  const setFullscreen = useVizStore((s) => s.setFullscreen);
  const setDragging = useVizStore((s) => s.setDragging);
  const setMode = useVizStore((s) => s.setMode);
  const setThemeId = useVizStore((s) => s.setThemeId);
  const setSensitivity = useVizStore((s) => s.setSensitivity);
  const setFloating = useVizStore((s) => s.setFloating);
  const dragging = useVizStore((s) => s.dragging);

  useEffect(() => {
    audioEngine.setVolume(useVizStore.getState().volume);
    return audioEngine.subscribe((status) => {
      useVizStore.getState().hydrateEngine({
        source: status.source,
        playing: status.playing,
        pending: status.pending,
        fileName: status.fileName,
        duration: status.duration,
        currentTime: status.currentTime,
        error: status.error,
        errorCode: status.errorCode,
      });
    });
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") audioEngine.resume();
    };
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("visibilitychange", onVis);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, [setFullscreen]);

  useEffect(() => {
    const bump = () => {
      setChromeVisible(true);
      window.clearTimeout(hideTimer.current);
      const { source: src, playing } = useVizStore.getState();
      if (src === "idle") return;
      if (src === "mic") return;
      if (!playing) return;
      hideTimer.current = window.setTimeout(() => {
        setChromeVisible(false);
      }, 2200);
    };
    bump();
    window.addEventListener("pointermove", bump);
    window.addEventListener("pointerdown", bump);
    return () => {
      window.clearTimeout(hideTimer.current);
      window.removeEventListener("pointermove", bump);
      window.removeEventListener("pointerdown", bump);
    };
  }, [setChromeVisible, source]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const state = useVizStore.getState();
      if (e.code === "Space") {
        e.preventDefault();
        audioEngine.togglePlay();
      } else if (e.key === "f" || e.key === "F") {
        const root = document.getElementById("aether-root");
        if (!root) return;
        if (document.fullscreenElement) void document.exitFullscreen();
        else void root.requestFullscreen().catch(() => undefined);
      } else if (e.key === "w" || e.key === "W") {
        setFloating(!state.floating);
      } else if (e.key === "Escape" && document.fullscreenElement) {
        void document.exitFullscreen();
      } else if (e.key >= "1" && e.key <= "4") {
        const next = MODES[Number(e.key) - 1];
        if (next) setMode(next.id as VizMode);
      } else if (e.key === "t" || e.key === "T") {
        const idx = THEMES.findIndex((t) => t.id === state.themeId);
        const next = THEMES[(idx + 1) % THEMES.length];
        if (next) setThemeId(next.id);
      } else if (e.key === "ArrowUp") {
        setSensitivity(Math.min(2.4, state.sensitivity + 0.1));
      } else if (e.key === "ArrowDown") {
        setSensitivity(Math.max(0.4, state.sensitivity - 0.1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setMode, setThemeId, setSensitivity, setFloating]);

  return (
    <TooltipProvider delayDuration={250}>
      <FloatFrame>
        <div
          id="aether-root"
          className={cn(
            "relative h-full w-full overflow-hidden bg-bg text-fg antialiased",
            dragging && "ring-2 ring-inset ring-accent/40",
          )}
          onPointerDown={() => {
            void audioEngine.unlock();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file && isAudioFile(file)) {
              void audioEngine.loadFile(file);
            }
          }}
        >
          <VisualizerCanvas />
          <IdleScreen />
          <VoicePanel />
          <ControlDock />
          {dragging ? (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-bg/50">
              <p className="rounded-lg bg-surface px-4 py-2 text-sm text-fg shadow-[var(--shadow-border)]">
                Drop to listen
              </p>
            </div>
          ) : null}
        </div>
      </FloatFrame>
    </TooltipProvider>
  );
}
