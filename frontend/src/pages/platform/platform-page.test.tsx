import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { queryClient } from "../../common/query-client";
import { platformApi } from "./platform-api";
import { PlatformPage } from "./platform-page";

const office = {
  id: "1",
  slug: "acme",
  name: "Acme",
  title: "T",
  favicon: "🏓",
  theme: "default",
  gameLimitForRanked: 5,
  status: "active",
  createdAt: "2026-01-01T00:00:00Z",
  latestEventTime: Date.now() - 60_000,
  playerCount: 12,
  gameCount: 1,
};
const answer = (status: number, body: unknown) =>
  Promise.resolve({ status, ok: status < 300, json: () => Promise.resolve(body) } as Response);

const setScreen = (screen: "phone" | "wide") => {
  window.matchMedia = () =>
    ({
      matches: screen === "wide",
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList;
};

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock;
  setScreen("phone");
  window.scrollTo = jest.fn();
  window.history.replaceState(null, "", "/platform");
});
afterEach(() => {
  queryClient.clear();
  localStorage.clear();
});

const logIn = () => {
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "admin" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
};

const token = (username: string) => `x.${window.btoa(JSON.stringify({ username }))}.x`;

describe("PlatformPage", () => {
  it("shows the offices after a login, and none before it", async () => {
    render(<PlatformPage />);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockReturnValueOnce(answer(401, { error: "Username or password is incorrect" }));
    logIn();
    expect(await screen.findByText("Username or password is incorrect")).toBeInTheDocument();

    fetchMock.mockReturnValueOnce(answer(200, { token: "abc" })).mockReturnValue(answer(200, { tenants: [office] }));
    logIn();
    expect(await screen.findByRole("link", { name: "Visit Acme" })).toHaveAttribute("href", "/acme");
    expect(fetchMock.mock.lastCall[1].headers.Authorization).toBe("Bearer abc");
  });

  it("asks for a new login when the token is too old", async () => {
    localStorage.setItem("platform_token", "old");
    fetchMock.mockReturnValue(answer(401, { error: "Log in as a platform admin" }));
    render(<PlatformPage />);
    expect(await screen.findByRole("button", { name: "Log in" })).toBeInTheDocument();

    fetchMock.mockReturnValueOnce(answer(200, { token: "new" })).mockReturnValue(answer(200, { tenants: [office] }));
    logIn();
    expect(await screen.findByRole("link", { name: "Visit Acme" })).toBeInTheDocument();
  });

  it("shows the last activity, players and games, with the latest office first, and only a visit button", async () => {
    localStorage.setItem("platform_token", "abc");
    const old = {
      ...office,
      id: "2",
      slug: "old",
      name: "Old",
      latestEventTime: Date.now() - 3 * 24 * 3600_000,
      createdAt: new Date(Date.now() - 2 * 24 * 3600_000).toISOString(),
    };
    const empty = { ...office, id: "3", slug: "empty", name: "Empty", latestEventTime: null, status: "suspended" };
    fetchMock.mockReturnValue(answer(200, { tenants: [old, empty, office] }));
    render(<PlatformPage />);

    const rows = await screen.findAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/Acme.*Last activity .*ago.*Created .*12 players · 1 game(?!s)/),
      expect.stringMatching(/Old.*Last activity 3 days ago.*Created 2 days ago/),
      expect.stringMatching(/Empty.*Suspended.*No activity yet.*Created /),
    ]);
    expect(screen.queryByRole("button", { name: "Suspend" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Visit Acme" })).toHaveAttribute("href", "/acme");
    expect(screen.queryByRole("link", { name: "Visit Empty" })).not.toBeInTheDocument();
  });

  it("sorts the offices, and remembers the choice", async () => {
    localStorage.setItem("platform_token", "abc");
    const make = (name: string, createdAt: string, latestEventTime: number | null, counts: number[]) => ({
      ...office,
      id: name,
      slug: name.toLowerCase(),
      name,
      createdAt,
      latestEventTime,
      playerCount: counts[0],
      gameCount: counts[1],
    });
    const tenants = [
      make("Empty", "2026-12-04T00:00:00Z", null, [0, 0]),
      make("Bravo", "2026-12-02T00:00:00Z", 9000, [5, 10]),
      make("alfa", "2026-12-03T00:00:00Z", 7000, [5, 90]),
      make("Delta", "2026-12-01T00:00:00Z", 8000, [7, 50]),
    ];
    fetchMock.mockReturnValue(answer(200, { tenants }));
    const { unmount } = render(<PlatformPage />);
    const names = () =>
      screen.getAllByRole("link", { name: /^(Empty|Bravo|alfa|Delta)$/ }).map((link) => link.textContent);
    const dropdown = await screen.findByLabelText("Sort by");
    expect(dropdown).toHaveValue("Last activity");
    expect(names()).toEqual(["Bravo", "Delta", "alfa", "Empty"]);

    const expected = {
      Oldest: ["Delta", "Bravo", "alfa", "Empty"],
      Newest: ["Empty", "alfa", "Bravo", "Delta"],
      Players: ["Delta", "alfa", "Bravo", "Empty"],
      Name: ["alfa", "Bravo", "Delta", "Empty"],
      Games: ["alfa", "Delta", "Bravo", "Empty"],
    };
    for (const [sort, order] of Object.entries(expected)) {
      fireEvent.change(dropdown, { target: { value: sort } });
      expect([sort, names()]).toEqual([sort, order]);
    }

    unmount();
    render(<PlatformPage />);
    expect(await screen.findByLabelText("Sort by")).toHaveValue("Games");
  });

  it("uses the default sort when the stored sort does not exist", async () => {
    localStorage.setItem("platform_token", "abc");
    localStorage.setItem("platform-sort", "Colour");
    fetchMock.mockReturnValue(answer(200, { tenants: [office, { ...office, id: "2", name: "Other" }] }));
    render(<PlatformPage />);
    expect(await screen.findByLabelText("Sort by")).toHaveValue("Last activity");
  });

  it("opens the office from the text below the name on a phone", async () => {
    localStorage.setItem("platform_token", "abc");
    fetchMock.mockReturnValue(answer(200, { tenants: [office] }));
    render(<PlatformPage />);
    fireEvent.click(await screen.findByText("12 players · 1 game"));
    expect(window.location.pathname).toBe("/platform/offices/acme");
  });

  it("is a table on a wide screen, and a click on a row opens the office", async () => {
    setScreen("wide");
    localStorage.setItem("platform_token", "abc");
    const day = 24 * 3600_000;
    const old = {
      ...office,
      latestEventTime: Date.now() - 3 * day,
      createdAt: new Date(Date.now() - 9 * day).toISOString(),
    };
    fetchMock.mockReturnValue(answer(200, { tenants: [old] }));
    render(<PlatformPage />);

    expect((await screen.findAllByRole("columnheader")).map((cell) => cell.textContent)).toEqual([
      "Office",
      "Last activity",
      "Created",
      "Players",
      "Games",
      "",
    ]);
    const cells = screen.getAllByRole("cell").map((cell) => cell.textContent);
    expect(cells).toEqual([
      expect.stringContaining("Acme"),
      expect.stringContaining("3 days ago"),
      expect.stringContaining("9 days ago"),
      "12",
      "1",
      "Visit",
    ]);
    fireEvent.click(screen.getByText("12"));
    expect(window.location.pathname).toBe("/platform/offices/acme");
  });

  it("suspends an office from its page, only after a confirmation", async () => {
    localStorage.setItem("platform_token", "abc");
    fetchMock.mockReturnValue(answer(200, { tenants: [office] }));
    render(<PlatformPage />);
    fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
    expect(window.location.pathname).toBe("/platform/offices/acme");

    const confirm = jest.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: "Suspend" }));
    const changes = () => fetchMock.mock.calls.filter(([, { method }]) => method === "PATCH");
    expect(changes()).toEqual([]);

    fetchMock.mockReturnValue(answer(200, { tenants: [{ ...office, status: "suspended" }] }));
    fireEvent.click(screen.getByRole("button", { name: "Suspend" }));
    expect(await screen.findByRole("button", { name: "Activate" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open as admin" })).not.toBeInTheDocument();
    expect(changes()).toHaveLength(1);
    expect(changes()[0][0]).toBe("http://localhost:8000/platform/tenants/1");
    expect(JSON.parse(changes()[0][1].body)).toEqual({ status: "suspended" });
    confirm.mockRestore();
  });

  it.each(["click", "auxclick", "contextmenu"])("visits an office as a normal visitor (%s)", async (event) => {
    localStorage.setItem("platform_token", "abc");
    localStorage.setItem("acme:jwt-token", token("platform-admin"));
    fetchMock.mockReturnValue(answer(200, { tenants: [office] }));
    render(<PlatformPage />);
    const visit = await screen.findByRole("link", { name: "Visit Acme" });
    visit.addEventListener("click", (click) => click.preventDefault());
    fireEvent(visit, new MouseEvent(event, { bubbles: true, cancelable: true }));
    expect(localStorage.getItem("acme:jwt-token")).toBeNull();
  });

  it("opens the settings with the latest values, not with the values from the list", async () => {
    localStorage.setItem("platform_token", "abc");
    fetchMock.mockReturnValueOnce(answer(200, { tenants: [office] }));
    render(<PlatformPage />);
    const link = await screen.findByRole("link", { name: "Acme" });
    fetchMock.mockReturnValue(answer(200, { tenants: [{ ...office, name: "New name" }] }));
    fireEvent.click(link);
    expect(screen.getByRole("button", { name: "Edit" })).toBeDisabled();
    await screen.findByRole("heading", { name: "New name" });
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Name")).toHaveValue("New name");
  });

  it("shows the settings as text, and a form only after a click on a button", async () => {
    localStorage.setItem("platform_token", "abc");
    window.history.replaceState(null, "", "/platform/offices/acme");
    fetchMock.mockReturnValue(answer(200, { tenants: [office] }));
    render(<PlatformPage />);
    await screen.findByRole("heading", { name: "Acme" });
    const settings = within(screen.getByRole("region", { name: "Settings" }));
    const values = () => settings.getAllByRole("definition").map((value) => value.textContent);
    expect(values()).toEqual(["Acme", "T", "🏓", "default", "5"]);
    expect(screen.getByText("12 players · 1 game")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Not saved" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Not saved")).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.every(([, { method }]) => method === "GET")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Name")).toHaveValue("Acme");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Acme AS" } });
    // The save works, but the load after it fails.
    fetchMock.mockReturnValueOnce(answer(200, {})).mockReturnValue(answer(500, { error: "No connection" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(values()).toEqual(["Acme AS", "T", "🏓", "default", "5"]);
    expect(screen.getByText("No connection")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeDisabled();
  });

  it("opens the admin form with a button, and closes it after a save", async () => {
    localStorage.setItem("platform_token", "abc");
    window.history.replaceState(null, "", "/platform/offices/acme");
    fetchMock.mockReturnValue(answer(200, { tenants: [office] }));
    render(<PlatformPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Change" }));
    expect(screen.getByRole("region", { name: "Admin login" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Admin login" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "boss" } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: "new-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Save admin" }));
    expect(await screen.findByRole("status")).toHaveTextContent("boss can now log in");
    expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();
    const [url, { body }] = fetchMock.mock.calls.find(([, { method }]) => method === "PUT");
    expect(url).toBe("http://localhost:8000/platform/tenants/1/admin");
    expect(JSON.parse(body)).toEqual({ username: "boss", password: "new-password" });
  });

  it.each([true, false])("opens a new office, unless the admin left the page (stays: %s)", async (stays) => {
    localStorage.setItem("platform_token", "abc");
    window.history.replaceState(null, "", "/platform/new-office");
    fetchMock.mockReturnValue(answer(200, { tenants: [office] }));
    render(<PlatformPage />);
    fireEvent.change(await screen.findByLabelText(/Address/), { target: { value: "acme" } });
    let finish: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => (finish = resolve)));
    fireEvent.submit(screen.getByRole("button", { name: "Create office" }));
    if (!stays) fireEvent.click(screen.getByRole("link", { name: /All offices/ }));
    await act(async () => {
      finish(await answer(201, {}));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(window.location.pathname).toBe(stays ? "/platform/offices/acme" : "/platform");
  });

  it("says when there is no office with the address", async () => {
    localStorage.setItem("platform_token", "abc");
    window.history.replaceState(null, "", "/platform/offices/none");
    fetchMock.mockReturnValue(answer(200, { tenants: [office] }));
    render(<PlatformPage />);
    expect(await screen.findByText(/no office with the address \/none/)).toBeInTheDocument();
  });
});

describe("platformApi", () => {
  it("logs in to an office, and the log out ends only that login", async () => {
    localStorage.setItem("platform_token", "abc");
    localStorage.setItem("other:jwt-token", token("boss"));
    fetchMock.mockReturnValue(answer(200, { token: token("platform-admin") }));
    await platformApi.logInToOffice(office);
    expect(localStorage.getItem("acme:jwt-token")).toBe(token("platform-admin"));

    platformApi.logOut();
    expect(Object.keys(localStorage)).toEqual(["other:jwt-token"]);
  });

  it("ends the admin login of a visited office, but not another login to it", () => {
    localStorage.setItem("acme:jwt-token", token("platform-admin"));
    localStorage.setItem("other:jwt-token", token("boss"));
    platformApi.logOutOfOffice("acme");
    platformApi.logOutOfOffice("other");
    expect(Object.keys(localStorage)).toEqual(["other:jwt-token"]);
  });
});
