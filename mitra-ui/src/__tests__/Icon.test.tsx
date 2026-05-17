import React from "react";
import renderer from "react-test-renderer";
import { Icon } from "../components/Icon/Icon";

it("renders a known icon without crashing", () => {
  const tree = renderer.create(<Icon name="dumbbell" />).toJSON();
  expect(tree).toBeTruthy();
});
it("renders for unknown icon name without crashing", () => {
  const tree = renderer.create(<Icon name={"___nope___" as any} />).toJSON();
  expect(tree).toBeTruthy();
});
