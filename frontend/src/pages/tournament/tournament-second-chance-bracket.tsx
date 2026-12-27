import { useSessionStorage } from "usehooks-ts";
import { Tournament } from "../../client/client-db/tournaments/tournament";
import { secondChanceRoundLabel } from "./round-labels";
import {
  BracketTreeScroller,
  GameTriangle,
  GrandFinalLinkCard,
  TournamentGameListCard,
  TreeListToggle,
} from "./tournament-bracket";
import { storageKey } from "../../client/tenant/tenant";

export const TournamentSecondChanceBracket = ({
  tournament,
  itemRefs,
}: {
  tournament: Tournament;
  itemRefs: React.MutableRefObject<{
    [key: string]: HTMLElement | null;
  }>;
}) => {
  const [showAsList, setShowAsList] = useSessionStorage(
    storageKey(`show-losers-tournament-as-list${tournament.id}`),
    window.innerWidth < 1_000,
  );
  const secondChanceBracket = tournament.bracket?.losersBracket;

  if (!secondChanceBracket) return null;

  if (secondChanceBracket.length === 0) {
    return (
      <div className="mx-4 md:mx-10 mt-6 space-y-4">
        <div className="max-w-2xl mx-auto bg-secondary-background rounded-lg p-6">
          <h3 className="text-lg font-semibold text-secondary-text mb-2">No second chance rounds</h3>
          <p className="text-sm text-secondary-text">
            With only two players there are no second chance rounds. The loser of the first chance bracket game gets
            their second chance directly in the final.
          </p>
        </div>
        <GrandFinalLinkCard tournament={tournament} itemRefs={itemRefs} fromSection="second-chance" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-primary-text/70 max-w-2xl">
        Players who lose in the first chance bracket drop down here for a second chance to fight their way back. Lose
        again and you are out. The winner of the second chance bracket meets the first chance champion in the final.
      </p>
      <TreeListToggle showAsList={showAsList} setShowAsList={setShowAsList} />
      {showAsList === false && (
        // The final card sits inside the scroll box, so it stays centred over the top of the tree
        <BracketTreeScroller className="flex flex-col gap-6">
          <GrandFinalLinkCard tournament={tournament} itemRefs={itemRefs} fromSection="second-chance" />
          {/* Rounds stacked vertically like the winners tree: second chance semi final at the top,
              round 1 at the bottom. Not a recursive tree: consecutive second chance rounds can
              have the same number of games */}
          {secondChanceBracket.map((layer, layerIndex) => {
            // Walkover slots (a lone player who advances with no opponent) are shown as cards too;
            // only empty bye slots are hidden
            const visibleGamesInRound = layer.filter((game) => !game.isBye).length;
            if (visibleGamesInRound === 0) return null; // Round consists only of empty bye slots
            const { title, subtitle } = secondChanceRoundLabel(layerIndex, secondChanceBracket.length);
            // Card size follows how many cards are in the round (like the winners tree, where a
            // layer of 2^depth games renders at that depth's size), not how deep the round is
            const sizeDepth = Math.max(0, Math.ceil(Math.log2(visibleGamesInRound)));
            return (
              <div key={layerIndex} className="space-y-1">
                <h3 className="text-center text-sm text-primary-text">{title}</h3>
                {subtitle && <p className="text-center text-xs font-light text-primary-text/60">{subtitle}</p>}
                <div className="flex justify-around items-start gap-2">
                  {layer.map((game, gameIndex) => {
                    // Empty bye slots are never shown; walkovers render as normal cards (with a
                    // "bye" in the empty slot) so they line up with the real games
                    if (game.isBye) return null;
                    return (
                      <GameTriangle
                        key={gameIndex}
                        tournament={tournament}
                        layerIndex={layerIndex}
                        gameIndex={gameIndex}
                        itemRefs={itemRefs}
                        section="losers"
                        depth={sizeDepth}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </BracketTreeScroller>
      )}
      {showAsList && <GrandFinalLinkCard tournament={tournament} itemRefs={itemRefs} fromSection="second-chance" />}
      {showAsList && (
        <div className="bg-primary-background rounded-lg py-4 lg:overflow-x-auto">
          {/* Wide screens show the rounds side by side. Only this box scrolls when the rounds are wider
              than the screen, so the page keeps the screen width */}
          <div className="flex flex-col items-center gap-2 lg:flex-row-reverse lg:justify-end lg:items-start lg:w-fit lg:min-w-full">
            {secondChanceBracket.map((layer, layerIndex) => {
              // Rounds consisting only of collapsed bye slots are never played
              if (layer.every((game) => game.isBye)) return null;
              const { title, subtitle } = secondChanceRoundLabel(layerIndex, secondChanceBracket.length);
              return (
                <div key={layerIndex} className="flex flex-col gap-1 w-full min-w-[22rem] max-w-[27rem]">
                  {/* Fixed-height header so the game cards align across rounds */}
                  <div className="h-10 flex flex-col justify-end">
                    <h3 className="text-center text-sm text-primary-text">{title}</h3>
                    <p className="text-center text-xs font-light text-primary-text/60 whitespace-nowrap">
                      {subtitle ?? " "}
                    </p>
                  </div>
                  {layer.map((game, gameIndex) => {
                    // Empty bye slots are never shown; walkovers render as normal cards (with a "bye"
                    // in the empty slot)
                    if (game.isBye) return null;
                    const fallbackKey = "LOSERS-L" + layerIndex + "G+" + gameIndex;
                    return (
                      <TournamentGameListCard
                        key={fallbackKey}
                        tournament={tournament}
                        game={game}
                        itemRefs={itemRefs}
                        fallbackKey={fallbackKey}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
