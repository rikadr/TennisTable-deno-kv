import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { queryClient } from "../../common/query-client";
import { setTenant } from "../../client/tenant/tenant";
import { OfficeSettings } from "./office-settings";

const settings = { name: "Acme", title: "T", favicon: "🏓", theme: "optio", gameLimitForRanked: 5 };
const answer = (status: number, body: unknown) =>
  Promise.resolve({ status, ok: status < 300, json: () => Promise.resolve(body) } as Response);

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn().mockReturnValue(answer(200, settings));
  global.fetch = fetchMock;
});
afterEach(() => {
  setTenant(undefined);
  queryClient.clear();
  jest.restoreAllMocks();
});

const renderSettings = () =>
  render(
    <QueryClientProvider client={queryClient}>
      <OfficeSettings />
    </QueryClientProvider>,
  );
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save" }));

describe("OfficeSettings", () => {
  it("saves a new name without a warning, and offers only general themes and the current one", async () => {
    renderSettings();
    const confirm = jest.spyOn(window, "confirm");
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "New name" } });
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "default",
      "halloween",
      "easter",
      "stealth",
      "optio",
    ]);

    fetchMock.mockReturnValueOnce(answer(200, { ...settings, name: "New name" }));
    save();
    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
    expect(confirm).not.toHaveBeenCalled();
    expect(JSON.parse(fetchMock.mock.lastCall[1].body)).toEqual({ name: "New name" });
  });

  it("changes the game limit only after a confirmation", async () => {
    renderSettings();
    const confirm = jest.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.change(await screen.findByLabelText("Games before a player gets a rank"), { target: { value: "30" } });
    save();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    save();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetchMock.mock.lastCall[1].body)).toEqual({ gameLimitForRanked: 30 });
  });

  it("shows the error of the server", async () => {
    renderSettings();
    await screen.findByLabelText("Name");
    fetchMock.mockReturnValueOnce(answer(400, { error: "This theme is not available" }));
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("This theme is not available");
  });

  it("lets an office go back to its own theme", async () => {
    setTenant({ ...settings, slug: "skimore", theme: "easter" });
    fetchMock.mockReturnValue(answer(200, { ...settings, theme: "easter" }));
    renderSettings();
    expect(await screen.findByRole("option", { name: "skimore" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "optio" })).not.toBeInTheDocument();
  });

  it("keeps the form when the settings load again, and does not send a change of another admin", async () => {
    renderSettings();
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "New name" } });

    fetchMock.mockReturnValueOnce(answer(200, { ...settings, gameLimitForRanked: 30, theme: "easter" }));
    await act(() => queryClient.invalidateQueries());
    fetchMock.mockReturnValueOnce(answer(401, { message: "Invalid token" }));
    await act(() => queryClient.refetchQueries({}, { cancelRefetch: true }));
    expect(screen.getByLabelText("Name")).toHaveValue("New name");

    save();
    await screen.findByRole("status");
    expect(JSON.parse(fetchMock.mock.lastCall[1].body)).toEqual({ name: "New name" });
  });

  it("tells the admin to log in again when the login is too old", async () => {
    renderSettings();
    await screen.findByLabelText("Name");
    fetchMock.mockReturnValueOnce(answer(401, { message: "Invalid token" }));
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("Log in again");
  });
});
