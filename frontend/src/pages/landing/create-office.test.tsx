import { fireEvent, render, screen } from "@testing-library/react";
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

  it("shows the error of the server and creates no login", async () => {
    fetchMock.mockReturnValue(answer(409, { error: "Another office has this address" }));
    render(<LandingPage />);
    fireEvent.click(screen.getByRole("button", { name: "Create a new office" }));
    type("Name of the office", "Acme");
    type("Username", "boss");
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "password" } });
    fireEvent.click(screen.getByRole("button", { name: "Create office" }));

    expect(await screen.findByText("Another office has this address")).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.lastCall[1].body)).toEqual({
      name: "Acme",
      slug: "acme",
      username: "boss",
      password: "password",
    });
    expect(localStorage).toHaveLength(0);
  });
});
