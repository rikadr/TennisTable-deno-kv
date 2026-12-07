import React, { useCallback, useEffect, useState } from "react";
import { classNames } from "../../common/class-names";

export type WrappedTone = "primary" | "secondary" | "tertiary";

export type WrappedSlide = { id: string; tone: WrappedTone; content: React.ReactNode };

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

  const next = useCallback(() => setIndex((current) => Math.min(slides.length - 1, current + 1)), [slides.length]);
  const previous = useCallback(() => setIndex((current) => Math.max(0, current - 1)), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") previous();
      else if (event.key === "Escape") onClose();
      else if (event.key === " ") {
        event.preventDefault();
        next();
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

  const onClick = (event: React.MouseEvent) => {
    if (isInteractive(event.target)) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX - bounds.left < bounds.width / 3) previous();
    else next();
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
        onClick={onClick}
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
                className={classNames("h-full origin-left transition-transform duration-300", tone.bar)}
                style={{ transform: `scaleX(${i <= index ? 1 : 0})` }}
              />
            </div>
          ))}
        </div>

        <div className="absolute top-6 inset-x-0 z-10 flex justify-end gap-1 px-2">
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
