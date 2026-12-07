import React, { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { wrappedYearAt } from "../../client/client-db/wrapped";
import { PingPongLoader } from "../../common/ping-loader";
import { useWrappedWinChancesWorker } from "../../hooks/use-wrapped-win-chances-worker";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { buildWrappedSlides } from "./wrapped-slides";
import { WrappedStory } from "./wrapped-story";

export const WrappedPage: React.FC = () => {
  const { name: playerId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const context = useEventDbContext();
  const [run, setRun] = useState(0);

  const yearParam = Number(searchParams.get("year"));
  const year = Number.isInteger(yearParam) && yearParam > 2000 ? yearParam : wrappedYearAt(Date.now());

  const onClose = useCallback(() => navigate(`/player/${playerId}`), [navigate, playerId]);
  const onRestart = useCallback(() => setRun((current) => current + 1), []);

  const winChances = useWrappedWinChancesWorker(playerId, year);
  const isReady = !!winChances && context.achievements.isReady;

  const slides = useMemo(
    () =>
      isReady
        ? buildWrappedSlides(context, context.wrapped.getPlayerWrapped(playerId, year, winChances), {
            onClose,
            onRestart,
          })
        : undefined,
    [isReady, context, playerId, year, winChances, onClose, onRestart],
  );

  if (!slides) return <WrappedLoading year={year} onClose={onClose} />;
  return <WrappedStory key={run} slides={slides} onClose={onClose} />;
};

const WrappedLoading: React.FC<{ year: number; onClose: () => void }> = ({ year, onClose }) => (
  <div className="fixed inset-0 z-[60] bg-black flex items-center justify-center">
    <div className="relative w-full h-full sm:h-[min(92vh,860px)] sm:w-auto sm:aspect-[9/16] sm:rounded-3xl overflow-hidden bg-tertiary-background text-tertiary-text flex flex-col items-center justify-center gap-6 px-6 text-center">
      <button
        type="button"
        onClick={onClose}
        className="absolute top-6 right-2 w-10 h-10 rounded-full text-2xl opacity-80 hover:opacity-100"
        aria-label="Close"
      >
        ✕
      </button>
      <p className="text-sm font-bold uppercase tracking-[0.2em] opacity-80">Tennis Table Wrapped</p>
      <p className="text-8xl font-black tracking-tighter">{year}</p>
      <PingPongLoader />
      <p className="text-lg">Wrapping up your year…</p>
    </div>
  </div>
);
