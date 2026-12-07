import React, { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { wrappedYearAt } from "../../client/client-db/wrapped";
import { WaitForAchievements } from "../../common/wait-for-achievements";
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

  const slides = useMemo(
    () => buildWrappedSlides(context, context.wrapped.getPlayerWrapped(playerId, year), { onClose, onRestart }),
    [context, playerId, year, onClose, onRestart],
  );

  return (
    <WaitForAchievements>
      <WrappedStory key={run} slides={slides} onClose={onClose} />
    </WaitForAchievements>
  );
};
