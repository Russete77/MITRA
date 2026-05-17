import React from "react";
import renderer from "react-test-renderer";
import { Icon } from "../components/Icon/Icon";

it("renders a known icon without crashing", () => {
  const instance = renderer.create(<Icon name="dumbbell" />);
  expect(instance).toBeTruthy();
});
it("renders for unknown icon name without crashing", () => {
  const instance = renderer.create(<Icon name={"___nope___" as any} />);
  expect(instance).toBeTruthy();
});
