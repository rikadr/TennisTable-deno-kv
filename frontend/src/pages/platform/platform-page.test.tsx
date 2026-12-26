import { fireEvent, render, screen } from "@testing-library/react";
import { queryClient } from "../../common/query-client";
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
});
