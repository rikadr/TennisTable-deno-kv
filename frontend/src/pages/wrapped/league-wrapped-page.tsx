import React, { useCallback, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { wrappedYearAt } from "../../client/client-db/wrapped";
import { PingPongLoader } from "../../common/ping-loader";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { buildLeagueWrappedSlides, leagueWrappedPath } from "./league-wrapped-slides";
import { WrappedStory } from "./wrapped-story";

/** The Wrapped of the whole league. */
export const LeagueWrappedPage: React.FC = () => {
  const { year: yearParam } = useParams();
  const navigate = useNavigate();
  const context = useEventDbContext();
  const [run, setRun] = useState(0);

  const parsedYear = Number(yearParam);
  const isValidYear = Number.isInteger(parsedYear) && parsedYear > 2000;
  const year = isValidYear ? parsedYear : wrappedYearAt(Date.now());

  const onClose = useCallback(() => navigate("/dashboard"), [navigate]);
  const onRestart = useCallback(() => setRun((current) => current + 1), []);

  const isReady = context.achievements.isReady;
  const slides = useMemo(
    () =>
      isReady
        ? buildLeagueWrappedSlides(context, context.wrapped.getLeagueWrapped(year), { onClose, onRestart })
        : undefined,
    [isReady, context, year, onClose, onRestart],
  );

  if (!isValidYear) return <Navigate to={leagueWrappedPath(year)} replace />;
  if (!slides) {
    return (
      <div className="fixed inset-0 z-[60] bg-black flex items-center justify-center">
        <div className="w-full h-full sm:h-[min(92vh,860px)] sm:w-auto sm:aspect-[9/16] sm:rounded-3xl bg-tertiary-background text-tertiary-text flex flex-col items-center justify-center gap-6 px-6 text-center">
          <p className="text-sm font-bold uppercase tracking-[0.2em] opacity-80">League Wrapped</p>
          <p className="text-8xl font-black tracking-tighter">{year}</p>
          <PingPongLoader />
        </div>
      </div>
    );
  }
  return <WrappedStory key={`${year}-${run}`} slides={slides} onClose={onClose} />;
};
