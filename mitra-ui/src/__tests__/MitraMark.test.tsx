import React from "react";
import renderer from "react-test-renderer";
import { MitraMark } from "../components/MitraMark/MitraMark";

it("renders the MITRA wordmark without crashing", () => {
  const instance = renderer.create(<MitraMark />);
  expect(instance).toBeTruthy();
});
