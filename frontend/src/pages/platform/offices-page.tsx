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
          <ul className={classNames(panelClass, "divide-y divide-primary-text/10 overflow-hidden")}>
            {sortOffices(offices.data, sort).map((office) => (
              <OfficeRow key={office.id} office={office} />
            ))}
          </ul>
        </>
      )}
    </>
  );
};

const OfficeRow: React.FC<{ office: Office }> = ({ office }) => (
  <li className="relative flex items-center gap-4 p-4 hover:bg-primary-text/5">
    <OfficeIcon office={office} />
    <div className="grow min-w-0">
      <div className="flex items-center gap-2">
        {/* The link covers the full row. The visit button is above it. */}
        <Link to={`/offices/${office.slug}`} className="truncate font-semibold after:absolute after:inset-0">
          {office.name}
        </Link>
        {office.status === "suspended" && <SuspendedBadge />}
      </div>
      <div className="text-sm opacity-70 sm:flex sm:gap-1">
        <p>
          <LatestActivity office={office} />
        </p>
        <span aria-hidden="true" className="hidden sm:inline">
          ·
        </span>
        <OfficeCounts office={office} />
      </div>
    </div>
    {office.status === "active" && <VisitLink office={office} />}
  </li>
);

export const LatestActivity: React.FC<{ office: Office }> = ({ office }) =>
  office.latestEventTime ? (
    <>
      {/* The clock of the device that added the event can be fast. */}
      Last activity <RelativeTime date={new Date(Math.min(office.latestEventTime, Date.now()))} />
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
