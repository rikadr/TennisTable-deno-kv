import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { queryClient } from "../../common/query-client";
import { LandingPage } from "./landing-page";

const answer = (status: number, body: unknown) =>
  Promise.resolve({ status, ok: status < 300, json: () => Promise.resolve(body) } as Response);

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock;
});
afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
  localStorage.clear();
});

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("CreateOffice", () => {
  it("makes the address from the name until the user writes an address", () => {
    render(<LandingPage />);
    fireEvent.click(screen.getByRole("button", { name: "Create a new office" }));
    type("Name of the office", "Blåbær AS");
    expect(screen.getByDisplayValue("blabaer-as")).toBeInTheDocument();
    fireEvent.change(screen.getByDisplayValue("blabaer-as"), { target: { value: "Berry" } });
    type("Name of the office", "Other name");
    expect(screen.getByDisplayValue("berry")).toBeInTheDocument();
  });

  function fillIn() {
    render(<LandingPage />);
    fireEvent.click(screen.getByRole("button", { name: "Create a new office" }));
    type("Name of the office", "Acme");
    type("Username", "boss");
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "password" } });
    fireEvent.click(screen.getByRole("button", { name: "Create office" }));
  }

  it("logs in the admin of the new office", async () => {
    // jsdom has no navigation, and writes an error when the page opens the office.
    jest.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockReturnValue(answer(201, { token: "new-token" }));
    fillIn();
    await waitFor(() => expect(localStorage.getItem("acme:jwt-token")).toBe("new-token"));
    expect(JSON.parse(fetchMock.mock.lastCall[1].body)).toEqual({
      name: "Acme",
      slug: "acme",
      username: "boss",
      password: "password",
    });
  });

  it("shows the error of the server and creates no login", async () => {
    fetchMock.mockReturnValue(answer(409, { error: "Another office has this address" }));
    fillIn();
    expect(await screen.findByText("Another office has this address")).toBeInTheDocument();
    expect(localStorage).toHaveLength(0);
  });

  it("tells what to do when there is no connection", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    fillIn();
    expect(await screen.findByText(/^No connection. Try again./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create office" })).toBeEnabled();
  });
});
