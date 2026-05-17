import React from "react";
import renderer, { act } from "react-test-renderer";
import { Button } from "../components/Button/Button";
import { colors } from "../tokens/colors";

function resolveContainerStyle(variant: any) {
  let r: any;
  act(() => {
    r = renderer.create(<Button title="OK" variant={variant} />);
  });
  const pressable = r.root.findByProps({ accessibilityRole: "button" });
  const styleFn = pressable.props.style;
  const resolved =
    typeof styleFn === "function" ? styleFn({ pressed: false }) : styleFn;
  // Flatten the StyleSheet array into a single object.
  return (Array.isArray(resolved) ? resolved : [resolved])
    .filter((s) => s && typeof s === "object")
    .reduce((acc, s) => ({ ...acc, ...s }), {} as Record<string, any>);
}

it("primary uses MITRA yellow bg + ink text, square corners; outline uses ink", () => {
  const primary = resolveContainerStyle("primary");
  // MITRA yellow background (#F5D90A) and square corners.
  expect(String(primary.backgroundColor).toLowerCase()).toBe(
    colors.primary.toLowerCase()
  );
  expect(primary.borderRadius).toBe(0);

  // Primary label must be ink (#0A0A0A).
  let pr: any;
  act(() => {
    pr = renderer.create(<Button title="OK" variant="primary" />);
  });
  const txt = pr.root.findByProps({ children: "OK" });
  const txtStyle = (Array.isArray(txt.props.style) ? txt.props.style : [txt.props.style])
    .filter((s: any) => s && typeof s === "object")
    .reduce((a: any, s: any) => ({ ...a, ...s }), {});
  expect(String(txtStyle.color).toLowerCase()).toBe(colors.ink.toLowerCase());

  // Outline variant: transparent bg, ink border (MITRA), square corners.
  const outline = resolveContainerStyle("outline");
  expect(outline.backgroundColor).toBe("transparent");
  expect(String(outline.borderColor).toLowerCase()).toBe(
    colors.ink.toLowerCase()
  );
  expect(outline.borderRadius).toBe(0);
});

it("renders the title text", () => {
  let r: any;
  act(() => {
    r = renderer.create(<Button title="ENTRAR" />);
  });
  expect(JSON.stringify(r.toJSON())).toContain("ENTRAR");
});
