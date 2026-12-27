import { fireEvent, render, screen } from "@testing-library/react";
import { PredictionSection } from "./prediction-section";

const chance = () => Number(/(\d+)%/.exec(screen.getByRole("status").textContent ?? "")?.[1]);

it("predicts the game between the players that the visitor selects", () => {
  render(<PredictionSection />);
  const select = (label: string, id: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value: id } });

  select("Player 1", "demo-emma");
  select("Player 2", "demo-oscar");
  expect(chance()).toBeGreaterThan(80);
  expect(screen.getByRole("link", { name: "See their games in the demo" })).toHaveAttribute(
    "href",
    "/demo/1v1?player1=demo-emma&player2=demo-oscar",
  );

  select("Player 1", "demo-alice");
  select("Player 2", "demo-emma");
  expect(chance()).toBeLessThan(20);
});
