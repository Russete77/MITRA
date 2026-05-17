import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { Card } from "../components/Card/Card";
import { Badge } from "../components/Badge/Badge";
import { Divider } from "../components/Divider/Divider";
import { Typography } from "../components/Typography/Typography";
import { colors } from "../tokens/colors";

function renderJSON(node: React.ReactElement) {
  let r: any;
  act(() => {
    r = renderer.create(node);
  });
  return { tree: r, json: JSON.stringify(r.toJSON()) };
}

it("Card renders and uses the MITRA ink10 hairline border", () => {
  const { tree, json } = renderJSON(
    <Card>
      <Text>conteudo</Text>
    </Card>
  );
  expect(tree.toJSON()).toBeTruthy();
  expect(json).toContain("conteudo");
  // Concrete restyle assertion: Card border color is ink10 (#E5E5E2).
  expect(json.toUpperCase()).toContain(colors.ink10.toUpperCase());
});

it("Badge (default/primary) uses MITRA yellow background", () => {
  const { tree, json } = renderJSON(<Badge label="NOVO" />);
  expect(tree.toJSON()).toBeTruthy();
  expect(json).toContain("NOVO");
  // Concrete restyle assertion: Badge default bg is yellow (#F5D90A).
  expect(json.toUpperCase()).toContain(colors.yellow.toUpperCase());
});

it("Divider renders truthy with the ink10 line color", () => {
  const { tree, json } = renderJSON(<Divider />);
  expect(tree.toJSON()).toBeTruthy();
  expect(json.toUpperCase()).toContain(colors.ink10.toUpperCase());
});

it("Typography (h1) renders truthy", () => {
  const { tree, json } = renderJSON(
    <Typography variant="h1">Titulo</Typography>
  );
  expect(tree.toJSON()).toBeTruthy();
  expect(json).toContain("Titulo");
});
