import { Link } from "react-router-dom";
import { classNames } from "../../common/class-names";
import { RelativeTime } from "../../common/date-utils";
import { ErrorText } from "../../common/form-field";
import { useLocalStorage } from "../../hooks/use-local-storage";
import { Office, platformApi } from "./platform-api";
import { OfficeIcon, panelClass, primaryButton, secondaryButton, SuspendedBadge } from "./platform-ui";
import { OFFICE_SORTS, sortOffices } from "./sort-offices";
import { useOffices } from "./use-offices";

export const OfficesPage: React.FC<{ onLogOut: () => void }> = ({ onLogOut }) => {
  const offices = useOffices();
  const [storedSort, setSort] = useLocalStorage("platform-sort", OFFICE_SORTS[0]);
  const sort = OFFICE_SORTS.includes(storedSort) ? storedSort : OFFICE_SORTS[0];
  return (
    <>
      <header className="flex items-center gap-4">
        <h1 className="grow text-2xl font-bold">Offices</h1>
        <button className="text-sm opacity-70 hover:underline" onClick={onLogOut}>
          Log out
        </button>
        <Link to="/new-office" className={primaryButton}>
          New office
        </Link>
      </header>

      {offices.isPending && <p>Loading...</p>}
      {offices.error && <ErrorText error={offices.error} />}
      {offices.data && (
        <>
          <label className="self-end flex items-center gap-2 text-sm">
            <span className="opacity-70">Sort by</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className="rounded-lg px-3 py-2 font-semibold bg-primary-background text-primary-text ring-1 ring-inset ring-primary-text/30"
            >
              {OFFICE_SORTS.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <div className={classNames(panelClass, "divide-y divide-primary-text/10 overflow-hidden")}>
            <ColumnTitles />
            <ul className="divide-y divide-primary-text/10">
              {sortOffices(offices.data, sort).map((office) => (
                <OfficeRow key={office.id} office={office} />
              ))}
            </ul>
          </div>
        </>
      )}
    </>
  );
};

/** On a wide screen the list looks like a table. The header and all rows have the same columns. */
const columns = "lg:grid lg:grid-cols-[minmax(0,1fr)_10rem_10rem_3.5rem_3.5rem_4.5rem] lg:gap-4";

const cell = "hidden lg:block text-sm whitespace-nowrap";

const ColumnTitles: React.FC = () => (
  <div className={classNames("hidden px-4 py-3 text-sm opacity-70", columns)}>
    <span>Office</span>
    <span>Last activity</span>
    <span>Created</span>
    <span className="text-right">Players</span>
    <span className="text-right">Games</span>
  </div>
);

const OfficeRow: React.FC<{ office: Office }> = ({ office }) => {
  const created = <PastTime time={Date.parse(office.createdAt)} />;
  return (
    <li className={classNames("relative flex items-center gap-4 p-4 hover:bg-primary-text/5", columns)}>
      <div className="grow min-w-0 flex items-center gap-4">
        <OfficeIcon office={office} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {/* The link covers the full row. The visit button is above it. */}
            <Link to={`/offices/${office.slug}`} className="truncate font-semibold after:absolute after:inset-0">
              {office.name}
            </Link>
            {office.status === "suspended" && <SuspendedBadge />}
          </div>
          <div className="text-sm opacity-70 lg:hidden">
            <p>
              <LatestActivity office={office} />
            </p>
            <p>Created {created}</p>
            <OfficeCounts office={office} />
          </div>
        </div>
      </div>
      <span className={cell}>{office.latestEventTime ? <PastTime time={office.latestEventTime} /> : "None yet"}</span>
      <span className={cell}>{created}</span>
      <span className={classNames(cell, "text-right tabular-nums")}>{office.playerCount}</span>
      <span className={classNames(cell, "text-right tabular-nums")}>{office.gameCount}</span>
      {office.status === "active" && <VisitLink office={office} />}
    </li>
  );
};

/** Never in the future, because the clock of the device that added an event can be fast. */
const PastTime: React.FC<{ time: number }> = ({ time }) => (
  <span className="lowercase">
    <RelativeTime date={new Date(Math.min(time, Date.now()))} />
  </span>
);

export const LatestActivity: React.FC<{ office: Office }> = ({ office }) =>
  office.latestEventTime ? (
    <>
      Last activity <PastTime time={office.latestEventTime} />
    </>
  ) : (
    <>No activity yet</>
  );

export const OfficeCounts: React.FC<{ office: Office }> = ({ office }) => (
  <p>
    {countText(office.playerCount, "player")} · {countText(office.gameCount, "game")}
  </p>
);

const countText = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Opens the office as a normal visitor, also after "Open as admin" in this browser. */
export const VisitLink: React.FC<{ office: Office }> = ({ office }) => (
  <a
    href={`/${office.slug}`}
    aria-label={`Visit ${office.name}`}
    className={classNames(secondaryButton, "relative z-10 shrink-0")}
    onClick={() => platformApi.logOutOfOffice(office.slug)}
    // The browser can also open the link in a new tab, with the middle button or from the menu.
    onAuxClick={() => platformApi.logOutOfOffice(office.slug)}
    onContextMenu={() => platformApi.logOutOfOffice(office.slug)}
  >
    Visit
  </a>
);
