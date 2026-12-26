import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
};
const answer = (status: number, body: unknown) =>
  Promise.resolve({ status, ok: status < 300, json: () => Promise.resolve(body) } as Response);

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock;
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

describe("PlatformPage", () => {
  it("shows the offices after a login, and none before it", async () => {
    render(<PlatformPage />);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockReturnValueOnce(answer(401, { error: "Username or password is incorrect" }));
    logIn();
    expect(await screen.findByText("Username or password is incorrect")).toBeInTheDocument();

    fetchMock.mockReturnValueOnce(answer(200, { token: "abc" })).mockReturnValue(answer(200, { tenants: [office] }));
    logIn();
    expect(await screen.findByRole("link", { name: "/acme" })).toHaveAttribute("href", "/acme");
    expect(fetchMock.mock.lastCall[1].headers.Authorization).toBe("Bearer abc");
  });

  it("asks for a new login when the token is too old", async () => {
    localStorage.setItem("platform_token", "old");
    fetchMock.mockReturnValue(answer(401, { error: "Log in as a platform admin" }));
    render(<PlatformPage />);
    expect(await screen.findByRole("button", { name: "Log in" })).toBeInTheDocument();

    fetchMock.mockReturnValueOnce(answer(200, { token: "new" })).mockReturnValue(answer(200, { tenants: [office] }));
    logIn();
    expect(await screen.findByRole("link", { name: "/acme" })).toBeInTheDocument();
  });

  it("suspends an office only after a confirmation, and blocks other actions until the answer", async () => {
    localStorage.setItem("platform_token", "abc");
    fetchMock.mockReturnValue(answer(200, { tenants: [office] }));
    render(<PlatformPage />);
    const confirm = jest.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(await screen.findByRole("button", { name: "Suspend" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.click(screen.getByRole("button", { name: "Suspend" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toBeDisabled());
    expect(fetchMock.mock.lastCall[0]).toBe("http://localhost:8000/platform/tenants/1");
    expect(JSON.parse(fetchMock.mock.lastCall[1].body)).toMatchObject({ slug: "acme", status: "suspended" });
    confirm.mockRestore();
  });
});

describe("platformApi", () => {
  const token = (username: string) => `x.${window.btoa(JSON.stringify({ username }))}.x`;

  it("logs in to an office, and the log out ends only that login", async () => {
    localStorage.setItem("platform_token", "abc");
    localStorage.setItem("other:jwt-token", token("boss"));
    fetchMock.mockReturnValue(answer(200, { token: token("platform-admin") }));
    await platformApi.logInToOffice({ ...office, status: "active" });
    expect(localStorage.getItem("acme:jwt-token")).toBe(token("platform-admin"));

    platformApi.logOut();
    expect(Object.keys(localStorage)).toEqual(["other:jwt-token"]);
  });
});
