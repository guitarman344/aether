import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { AppWindow, Maximize2, PictureInPicture2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openFloatingPopup } from "@/lib/visualizer/pop-out";
import { useVizStore, type FloatRect } from "@/lib/visualizer/store";
import { cn } from "@/lib/utils";

type Edge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

const MIN_W = 320;
const MIN_H = 380;

function clampRect(next: FloatRect): FloatRect {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(Math.max(next.w, MIN_W), vw - 16);
  const h = Math.min(Math.max(next.h, MIN_H), vh - 16);
  const x = Math.min(Math.max(next.x, 8), vw - w - 8);
  const y = Math.min(Math.max(next.y, 8), vh - h - 8);
  return { x, y, w, h };
}

export function FloatFrame({ children }: { children: ReactNode }) {
  const floating = useVizStore((s) => s.floating);
  const rect = useVizStore((s) => s.floatRect);
  const setFloating = useVizStore((s) => s.setFloating);
  const setFloatRect = useVizStore((s) => s.setFloatRect);
  const drag = useRef<{
    kind: "move" | Edge;
    startX: number;
    startY: number;
    origin: FloatRect;
  } | null>(null);

  const onMove = useCallback(
    (e: PointerEvent) => {
      const session = drag.current;
      if (!session) return;
      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      const o = session.origin;
      let next: FloatRect = { ...o };
      if (session.kind === "move") {
        next = { ...o, x: o.x + dx, y: o.y + dy };
      } else {
        const kind = session.kind;
        if (kind.includes("e")) next.w = o.w + dx;
        if (kind.includes("s")) next.h = o.h + dy;
        if (kind.includes("w")) {
          next.w = o.w - dx;
          next.x = o.x + dx;
        }
        if (kind.includes("n")) {
          next.h = o.h - dy;
          next.y = o.y + dy;
        }
      }
      setFloatRect(clampRect(next));
    },
    [setFloatRect],
  );

  const endDrag = useCallback(() => {
    drag.current = null;
  }, []);

  useEffect(() => {
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };
  }, [endDrag, onMove]);

  useEffect(() => {
    const onResize = () => {
      if (!useVizStore.getState().floating) return;
      setFloatRect(clampRect(useVizStore.getState().floatRect));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [setFloatRect]);

  const begin = (kind: "move" | Edge, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      kind,
      startX: e.clientX,
      startY: e.clientY,
      origin: { ...useVizStore.getState().floatRect },
    };
  };

  if (!floating) {
    return (
      <div id="aether-desktop" className="h-dvh w-full bg-bg">
        {children}
      </div>
    );
  }

  const handles: { edge: Edge; className: string }[] = [
    { edge: "n", className: "left-4 right-4 top-0 h-2 cursor-ns-resize" },
    { edge: "s", className: "bottom-0 left-4 right-4 h-2 cursor-ns-resize" },
    { edge: "e", className: "bottom-4 right-0 top-4 w-2 cursor-ew-resize" },
    { edge: "w", className: "bottom-4 left-0 top-4 w-2 cursor-ew-resize" },
    { edge: "ne", className: "right-0 top-0 size-4 cursor-nesw-resize" },
    { edge: "nw", className: "left-0 top-0 size-4 cursor-nwse-resize" },
    { edge: "se", className: "bottom-0 right-0 size-4 cursor-nwse-resize" },
    { edge: "sw", className: "bottom-0 left-0 size-4 cursor-nesw-resize" },
  ];

  return (
    <div
      id="aether-desktop"
      className="relative h-dvh w-full overflow-hidden bg-bg"
    >
      <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-6xl font-semibold tracking-[0.28em] text-fg/5">
        AETHER
      </p>
      <div
        className="absolute flex flex-col overflow-hidden rounded-xl bg-bg shadow-[var(--shadow-border)]"
        style={{
          left: rect.x,
          top: rect.y,
          width: rect.w,
          height: rect.h,
        }}
      >
        <div
          className="flex h-11 shrink-0 items-center gap-1 bg-surface px-1.5 shadow-[var(--shadow-border)]"
          onPointerDown={(e) => begin("move", e)}
        >
          <AppWindow className="ml-1 size-3.5 text-muted" aria-hidden />
          <p className="flex-1 cursor-grab select-none text-xs font-medium tracking-wide text-muted active:cursor-grabbing">
            Aether
          </p>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Open in a separate window"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => openFloatingPopup()}
          >
            <PictureInPicture2 className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Fill screen"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setFloating(false)}
          >
            <Maximize2 className="size-3.5" />
          </Button>
        </div>
        <div className="relative min-h-0 flex-1">{children}</div>
        {handles.map((h) => (
          <span
            key={h.edge}
            data-resize={h.edge}
            className={cn("absolute z-30 touch-none", h.className)}
            onPointerDown={(e) => begin(h.edge, e)}
          />
        ))}
      </div>
    </div>
  );
}
