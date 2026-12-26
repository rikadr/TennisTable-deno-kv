import { act, render, screen } from "@testing-library/react";
import { queryClient } from "../common/query-client";
import { getTenant, setTenant } from "../client/tenant/tenant";
import { ONE_MINUTE } from "../common/time-in-ms";
import { TenantGate } from "./tenant-gate";

jest.mock("../common/ping-loader", () => ({ PingPongLoader: () => <p>Loading</p> }));

const tenant = { slug: "optio", name: "Optio", title: "T", favicon: "🏓", theme: "optio", gameLimitForRanked: 30 };
const answer = (status: number, body?: unknown) =>
  Promise.resolve({ status, ok: status === 200, json: () => Promise.resolve(body) } as Response);

const App = () => <p>App of {getTenant()?.name ?? "no tenant"}</p>;

function open(path: string) {
  window.history.pushState(null, "", path);
  render(
    <TenantGate>
      <App />
    </TenantGate>,
  );
}

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock;
});
afterEach(() => {
  queryClient.clear();
  setTenant(undefined);
  localStorage.clear();
  delete process.env.REACT_APP_CLIENT;
});

describe("TenantGate", () => {
  it("renders the app at once in a build for one client", () => {
    process.env.REACT_APP_CLIENT = "optio";
    open("/dashboard");
    expect(screen.getByText("App of no tenant")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads the tenant before it renders the app, and then lists it on the start page", async () => {
    fetchMock.mockReturnValue(answer(200, tenant));
    open("/optio/dashboard");
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(await screen.findByText("App of Optio")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8000/t/optio/config");

    open("/");
    expect(screen.getByRole("link", { name: /Optio/ })).toHaveAttribute("href", "/optio");
  });

  it("opens the latest office when the installed phone app starts", async () => {
    localStorage.setItem("recent_tenants", JSON.stringify([{ slug: "optio", name: "Optio" }]));
    fetchMock.mockReturnValue(answer(200, tenant));
    open("/?installed");
    expect(await screen.findByText("App of Optio")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/optio");
  });

  it("shows the start page when the installed phone app knows no office", () => {
    open("/?installed");
    expect(screen.getByLabelText("Address of your office")).toBeInTheDocument();
  });

  it("shows the start page without a request on /", () => {
    open("/");
    expect(screen.getByLabelText("Address of your office")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["/unknown", 404, "There is no office with the address /unknown."],
    ["/closed", 403, "This office is not active at the moment."],
  ])("explains why %s does not open", async (path, status, message) => {
    fetchMock.mockReturnValue(answer(status));
    open(path);
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it.each([404, 403])("opens the app without a click when a %s answer was temporary", async (status) => {
    jest.useFakeTimers();
    try {
      fetchMock.mockReturnValueOnce(answer(status)).mockReturnValue(answer(200, tenant));
      open("/optio");
      expect(await screen.findByRole("alert")).toBeInTheDocument();
      act(() => {
        jest.advanceTimersByTime(ONE_MINUTE);
      });
      expect(await screen.findByText("App of Optio")).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it("does not send an invalid slug to the server", async () => {
    open("/not_a_slug");
    expect(await screen.findByText(/There is no office/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("recovers without a click when the server is down for a moment", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockReturnValue(answer(200, tenant));
    open("/optio");
    expect(await screen.findByText(/Could not connect/)).toBeInTheDocument();
    expect(await screen.findByText("App of Optio", {}, { timeout: 5000 })).toBeInTheDocument();
  }, 10_000);
});
