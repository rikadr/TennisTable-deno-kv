import { Link, useNavigate } from "react-router-dom";
import { classNames } from "../../common/class-names";
import { RelativeTime } from "../../common/date-utils";
import { ErrorText } from "../../common/form-field";
import { useLocalStorage } from "../../hooks/use-local-storage";
import { useMediaQuery } from "../../hooks/use-media-query";
import { Office, platformApi } from "./platform-api";
import { OfficeIcon, panelClass, primaryButton, secondaryButton, SuspendedBadge } from "./platform-ui";
import { OFFICE_SORTS, sortOffices } from "./sort-offices";
import { useOffices } from "./use-offices";

export const OfficesPage: React.FC<{ onLogOut: () => void }> = ({ onLogOut }) => {
  const offices = useOffices();
  const isWide = useMediaQuery("(min-width: 768px)");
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
          <div className={classNames(panelClass, "overflow-hidden")}>
            {isWide ? (
              <OfficeTable offices={sortOffices(offices.data, sort)} />
            ) : (
              <OfficeList offices={sortOffices(offices.data, sort)} />
            )}
          </div>
        </>
      )}
    </>
  );
};

const OfficeTable: React.FC<{ offices: Office[] }> = ({ offices }) => {
  const navigate = useNavigate();
  return (
    <table className="w-full border-collapse">
      <thead className="border-b border-primary-text/10">
        <tr>
          <th className="py-3 px-4 text-left font-semibold">Office</th>
          <th className={classNames(hugCell, "text-left font-light")}>Last activity</th>
          <th className={classNames(hugCell, "text-left font-light")}>Created</th>
          <th className={classNames(hugCell, "text-right font-light")}>Players</th>
          <th className={classNames(hugCell, "text-right font-light")}>Games</th>
          <th className={hugCell}></th>
        </tr>
      </thead>
      <tbody className="divide-y divide-primary-text/10">
        {offices.map((office) => (
          <tr
            key={office.id}
            className="cursor-pointer font-light hover:bg-primary-text/5 transition-colors"
            onClick={() => navigate(`/offices/${office.slug}`)}
          >
            <td className="py-3 px-4 w-full max-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <OfficeIcon office={office} />
                <OfficeLink office={office} />
                {office.status === "suspended" && <SuspendedBadge />}
              </div>
            </td>
            <td className={hugCell}>
              {office.latestEventTime ? (
                <RelativeTime date={pastDate(office.latestEventTime)} variant="auto" />
              ) : (
                "None"
              )}
            </td>
            <td className={hugCell}>
              <RelativeTime date={pastDate(Date.parse(office.createdAt))} variant="auto" />
            </td>
            <td className={classNames(hugCell, "text-right")}>{office.playerCount}</td>
            <td className={classNames(hugCell, "text-right")}>{office.gameCount}</td>
            <td className={classNames(hugCell, "pr-4")}>
              {office.status === "active" && <VisitLink office={office} />}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

/** For the keyboard and for a new tab. A click on the row opens the same page. */
const OfficeLink: React.FC<{ office: Office }> = ({ office }) => (
  <Link to={`/offices/${office.slug}`} className="truncate font-semibold" onClick={(event) => event.stopPropagation()}>
    {office.name}
  </Link>
);

/** For short values. The column is as wide as its widest value. */
const hugCell = "py-3 px-3 w-[1%] whitespace-nowrap text-sm";

/** For a phone, where a table is too wide. */
const OfficeList: React.FC<{ offices: Office[] }> = ({ offices }) => {
  const navigate = useNavigate();
  return (
    <ul className="divide-y divide-primary-text/10">
      {offices.map((office) => (
        <li
          key={office.id}
          className="cursor-pointer flex items-center gap-4 p-4 hover:bg-primary-text/5"
          onClick={() => navigate(`/offices/${office.slug}`)}
        >
          <OfficeIcon office={office} />
          <div className="grow min-w-0">
            <div className="flex items-center gap-2">
              <OfficeLink office={office} />
              {office.status === "suspended" && <SuspendedBadge />}
            </div>
            <div className="text-sm opacity-70">
              <p>
                <LatestActivity office={office} />
              </p>
              <p>
                Created <PastTime time={Date.parse(office.createdAt)} />
              </p>
              <OfficeCounts office={office} />
            </div>
          </div>
          {office.status === "active" && <VisitLink office={office} />}
        </li>
      ))}
    </ul>
  );
};

/** The clock of the device that added an event can be fast. A time that is not in the past shows as "in ...". */
const pastDate = (time: number) => new Date(Math.min(time, Date.now() - 1));

/** For the middle of a sentence. */
const PastTime: React.FC<{ time: number }> = ({ time }) => (
  <span className="lowercase">
    <RelativeTime date={pastDate(time)} />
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
    className={classNames(secondaryButton, "shrink-0")}
    onClick={(event) => {
      // In the list, a click on the row opens the page of the office.
      event.stopPropagation();
      platformApi.logOutOfOffice(office.slug);
    }}
    // The browser can also open the link in a new tab, with the middle button or from the menu.
    onAuxClick={() => platformApi.logOutOfOffice(office.slug)}
    onContextMenu={() => platformApi.logOutOfOffice(office.slug)}
  >
    Visit
  </a>
);
