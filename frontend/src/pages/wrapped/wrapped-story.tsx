import React, { useCallback, useEffect, useRef, useState } from "react";
import { classNames } from "../../common/class-names";

export type WrappedTone = "primary" | "secondary" | "tertiary";

export type WrappedSlide = { id: string; tone: WrappedTone; content: React.ReactNode };

/** How long a slide shows before the story goes to the next slide. */
export const SLIDE_DURATION_MS = 7_000;
/** A press shorter than this is a tap. A longer press only pauses the story. */
const TAP_MAX_MS = 250;

const TONE_CLASSES: Record<WrappedTone, { slide: string; blob: string; bar: string }> = {
  primary: {
    slide: "bg-primary-background text-primary-text",
    blob: "bg-primary-text/10",
    bar: "bg-primary-text",
  },
  secondary: {
    slide: "bg-secondary-background text-secondary-text",
    blob: "bg-secondary-text/10",
    bar: "bg-secondary-text",
  },
  tertiary: {
    slide: "bg-tertiary-background text-tertiary-text",
    blob: "bg-tertiary-text/10",
    bar: "bg-tertiary-text",
  },
};

type Props = { slides: WrappedSlide[]; onClose: () => void };

/** Full-screen slides, one at a time, like a story. Tap right for the next slide, tap left for the previous one. */
export const WrappedStory: React.FC<Props> = ({ slides, onClose }) => {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressStart = useRef<number | undefined>(undefined);
  const isLast = index === slides.length - 1;

  const next = useCallback(() => {
    setIndex((current) => Math.min(slides.length - 1, current + 1));
    setProgress(0);
  }, [slides.length]);
  const previous = useCallback(() => {
    setIndex((current) => Math.max(0, current - 1));
    setProgress(0);
  }, []);

  // Advance the progress bar of the slide
  useEffect(() => {
    if (paused) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      setProgress((current) => Math.min(1, current + delta / SLIDE_DURATION_MS));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paused, index]);

  useEffect(() => {
    if (progress >= 1 && !isLast) next();
  }, [progress, isLast, next]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") previous();
      else if (event.key === "Escape") onClose();
      else if (event.key === " ") {
        event.preventDefault();
        setPaused((current) => !current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, previous, onClose]);

  // The story covers the page, so the page must not scroll behind it
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const isInteractive = (target: EventTarget) => target instanceof Element && !!target.closest("a,button");

  const onPointerDown = (event: React.PointerEvent) => {
    if (isInteractive(event.target)) return;
    pressStart.current = performance.now();
    setPaused(true);
  };

  const onPointerUp = (event: React.PointerEvent) => {
    if (pressStart.current === undefined) return;
    const pressMs = performance.now() - pressStart.current;
    pressStart.current = undefined;
    setPaused(false);
    if (pressMs > TAP_MAX_MS) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX - bounds.left < bounds.width / 3) previous();
    else next();
  };

  const onPointerCancel = () => {
    pressStart.current = undefined;
    setPaused(false);
  };

  const slide = slides[index];
  const tone = TONE_CLASSES[slide.tone];

  return (
    <div className="fixed inset-0 z-[60] bg-black flex items-center justify-center">
      <div
        className={classNames(
          "relative w-full h-full sm:h-[min(92vh,860px)] sm:w-auto sm:aspect-[9/16] sm:rounded-3xl overflow-hidden select-none touch-manipulation transition-colors duration-500",
          tone.slide,
        )}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerCancel}
        role="region"
        aria-roledescription="story"
        aria-label={`Slide ${index + 1} of ${slides.length}`}
      >
        {/* Background shapes */}
        <div aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none">
          <div
            className={classNames(
              "absolute -top-1/4 -left-1/3 w-[90%] aspect-square rounded-full animate-wrapped-float",
              tone.blob,
            )}
          />
          <div
            className={classNames(
              "absolute -bottom-1/4 -right-1/3 w-[80%] aspect-square rounded-full animate-wrapped-float",
              tone.blob,
            )}
            style={{ animationDelay: "-3s" }}
          />
        </div>

        {/* Progress bars */}
        <div className="absolute top-0 inset-x-0 z-10 flex gap-1 px-3 pt-3">
          {slides.map((s, i) => (
            <div key={s.id} className={classNames("h-1 flex-1 rounded-full overflow-hidden", tone.blob)}>
              <div
                className={classNames("h-full origin-left", tone.bar)}
                style={{ transform: `scaleX(${i < index ? 1 : i === index ? progress : 0})` }}
              />
            </div>
          ))}
        </div>

        <div className="absolute top-6 inset-x-0 z-10 flex justify-end gap-1 px-2">
          <button
            type="button"
            onClick={() => setPaused((current) => !current)}
            className="w-10 h-10 rounded-full text-lg opacity-80 hover:opacity-100"
            aria-label={paused ? "Play" : "Pause"}
          >
            {paused ? "▶" : "❚❚"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full text-2xl opacity-80 hover:opacity-100"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div key={slide.id} className="relative h-full w-full flex flex-col px-6 pt-20 pb-10 overflow-hidden">
          {slide.content}
        </div>
      </div>
    </div>
  );
};
