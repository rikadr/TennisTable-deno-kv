import React, { useCallback, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { wrappedYearAt } from "../../client/client-db/wrapped";
import { PingPongLoader } from "../../common/ping-loader";
import { session } from "../../services/auth";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { buildLeagueWrappedSlides } from "./league-wrapped-slides";
import { WrappedStory } from "./wrapped-story";

/** The Wrapped of the whole league. Only for admins. */
export const LeagueWrappedPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const context = useEventDbContext();
  const [run, setRun] = useState(0);

  const yearParam = Number(searchParams.get("year"));
  const year = Number.isInteger(yearParam) && yearParam > 2000 ? yearParam : wrappedYearAt(Date.now());
  const isAdmin = session.sessionData?.role === "admin";

  const onClose = useCallback(() => navigate("/admin"), [navigate]);
  const onRestart = useCallback(() => setRun((current) => current + 1), []);

  const isReady = isAdmin && context.achievements.isReady;
  const slides = useMemo(
    () =>
      isReady
        ? buildLeagueWrappedSlides(context, context.wrapped.getLeagueWrapped(year), { onClose, onRestart })
        : undefined,
    [isReady, context, year, onClose, onRestart],
  );

  if (!isAdmin) return <div>Not authorized</div>;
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
  return <WrappedStory key={run} slides={slides} onClose={onClose} />;
};
