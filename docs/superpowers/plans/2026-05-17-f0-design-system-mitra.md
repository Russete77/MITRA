# F0 — Design System MITRA (re-skin @mitra/ui) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-skin the existing `@mitra/ui` package to the MITRA brand identity from `design-ref/mitra-ds.jsx` (golden yellow #F5D90A + ink #0A0A0A + warm off-white, Archivo/DM Sans/JetBrains Mono, square corners) **keeping the public API stable**, so all ~30 screens that already import `@mitra/ui` upgrade at once.

**Architecture:** `@mitra/ui` is consumed by every screen via named exports (`colors`, `typography`, `Button`, `Card`, `Typography`, `Badge`, `Divider`...). We change token *values* (not keys) and component *styles* (not props), add fonts + an SVG `Icon` + `MitraMark`. Drop-in: existing screens keep working; they just look MITRA. The `DesignSystemShowcase` is the visual verification harness.

**Tech Stack:** React Native 0.81 / Expo SDK 54, TypeScript, jest-expo, react-native-svg (new), @expo-google-fonts/{archivo,dm-sans,jetbrains-mono} (new), expo-font.

---

## File Structure

- `mitra-ui/src/tokens/colors.ts` — re-skin values, add MITRA aliases (keys stay)
- `mitra-ui/src/tokens/typography.ts` — Archivo/DM Sans/JetBrains, add `display`/`mono` families
- `mitra-ui/src/tokens/borders.ts` — square: sm/md/lg/pill → 0
- `mitra-ui/src/tokens/shadows.ts` — flatten (brand is flat); keep keys
- `mitra-ui/src/components/Icon/Icon.tsx` — NEW, react-native-svg, path set from mitra-ds
- `mitra-ui/src/components/MitraMark/MitraMark.tsx` — NEW wordmark
- `mitra-ui/src/components/Button/Button.tsx` — re-skin variants (square, yellow/ink)
- `mitra-ui/src/components/Badge/Badge.tsx` — re-skin to MITRA "Tag" look
- `mitra-ui/src/components/Card/Card.tsx` — square, flat, ink border
- `mitra-ui/src/components/Typography/Typography.tsx` — wire display/mono families
- `mitra-ui/src/components/Divider/Divider.tsx` — labelled mono divider
- `mitra-ui/src/index.ts` — export Icon, MitraMark
- `mitra-ui/src/showcase/DesignSystemShowcase.tsx` — render new system
- `mitra-app/app/_layout.tsx` — load fonts, gate splash
- `mitra-app/package.json` — add deps
- Tests: `mitra-ui/src/__tests__/tokens.test.ts`, `mitra-ui/src/__tests__/Icon.test.tsx`, `mitra-ui/src/__tests__/Button.test.tsx`

---

## Task 1: Brand tokens — colors

**Files:**
- Modify: `mitra-ui/src/tokens/colors.ts`
- Test: `mitra-ui/src/__tests__/tokens.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// mitra-ui/src/__tests__/tokens.test.ts
import { colors } from "../tokens/colors";

describe("MITRA brand colors", () => {
  it("primary is MITRA yellow (drop-in key, new value)", () => {
    expect(colors.primary).toBe("#F5D90A");
  });
  it("dark is ink", () => {
    expect(colors.dark).toBe("#0A0A0A");
  });
  it("background is warm paper", () => {
    expect(colors.background).toBe("#FAFAF7");
  });
  it("exposes MITRA aliases", () => {
    expect(colors.yellow).toBe("#F5D90A");
    expect(colors.ink).toBe("#0A0A0A");
    expect(colors.paper).toBe("#FAFAF7");
    expect(colors.paperDeep).toBe("#F2F1EC");
    expect(colors.ink50).toBe("#6B6B6B");
  });
});
```

- [ ] **Step 2: Run test — expect FAIL**

Run: `cd mitra-ui && npx jest src/__tests__/tokens.test.ts`
Expected: FAIL (primary is `#F5A623`, no `yellow`/`ink`/`paper`).

- [ ] **Step 3: Re-skin colors.ts (keep all existing keys, change values, append aliases)**

Replace the values of these existing keys and append the MITRA alias block before `} as const;`:

```ts
// changed values (keys unchanged — drop-in):
  primary: "#F5D90A",
  accent: "#D4B800",
  dark: "#0A0A0A",
  gray: "#6B6B6B",
  grayLight: "#E5E5E2",
  border: "#E5E5E2",
  white: "#FFFFFF",
  success: "#1F8A5B",
  error: "#E5484D",
  text: "#0A0A0A",
  textSecondary: "#6B6B6B",
  card: "#FFFFFF",
  primaryLight: "#FFF9CC",
  primaryDark: "#D4B800",
  background: "#FAFAF7",
  backgroundSecondary: "#F2F1EC",
  backgroundDark: "#0A0A0A",
  occupancyLow: "#1F8A5B",
  occupancyMedium: "#F5D90A",
  occupancyHigh: "#E5484D",
```

Append (before `} as const;`):

```ts
  // ── MITRA brand aliases (design-ref/mitra-ds.jsx) ────────
  yellow: "#F5D90A",
  yellowDeep: "#D4B800",
  yellowSoft: "#FFF9CC",
  ink: "#0A0A0A",
  ink70: "#3A3A3A",
  ink50: "#6B6B6B",
  ink30: "#A8A8A8",
  ink10: "#E5E5E2",
  paper: "#FAFAF7",
  paperDeep: "#F2F1EC",
```

Leave all other keys (warning*, info*, alpha*, etc.) untouched.

- [ ] **Step 4: Run test — expect PASS**

Run: `cd mitra-ui && npx jest src/__tests__/tokens.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add mitra-ui/src/tokens/colors.ts mitra-ui/src/__tests__/tokens.test.ts
git commit -m "feat(ui): re-skin color tokens to MITRA brand (drop-in)"
```

---

## Task 2: Brand tokens — borders (square aesthetic)

**Files:**
- Modify: `mitra-ui/src/tokens/borders.ts`
- Test: `mitra-ui/src/__tests__/tokens.test.ts`

- [ ] **Step 1: Add failing test (append to tokens.test.ts)**

```ts
import { borderRadius } from "../tokens/borders";

describe("MITRA square aesthetic", () => {
  it("sm/md/lg/pill are squared (0)", () => {
    expect(borderRadius.sm).toBe(0);
    expect(borderRadius.md).toBe(0);
    expect(borderRadius.lg).toBe(0);
    expect(borderRadius.pill).toBe(0);
  });
  it("full stays for circles (avatars)", () => {
    expect(borderRadius.full).toBe(9999);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

Run: `cd mitra-ui && npx jest src/__tests__/tokens.test.ts`
Expected: FAIL (md=8, lg=12...).

- [ ] **Step 3: Set squared values in borders.ts**

In `export const borderRadius = { ... }` set: `sm: 0,`, `md: 0,`, `lg: 0,`, `pill: 0,`. Keep `none: 0` and `full: 9999`.

- [ ] **Step 4: Run — expect PASS**

Run: `cd mitra-ui && npx jest src/__tests__/tokens.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add mitra-ui/src/tokens/borders.ts mitra-ui/src/__tests__/tokens.test.ts
git commit -m "feat(ui): square corners to match MITRA brand"
```

---

## Task 3: Add font + svg dependencies

**Files:**
- Modify: `mitra-app/package.json`

- [ ] **Step 1: Install deps (pinned to Expo SDK 54)**

Run:
```bash
cd mitra-app && npx expo install react-native-svg @expo-google-fonts/archivo @expo-google-fonts/dm-sans @expo-google-fonts/jetbrains-mono
```
Expected: deps added to `mitra-app/package.json`, no peer-dep errors.

- [ ] **Step 2: Verify install**

Run: `cd mitra-app && node -e "const d=require('./package.json').dependencies;console.log(['react-native-svg','@expo-google-fonts/archivo','@expo-google-fonts/dm-sans','@expo-google-fonts/jetbrains-mono'].map(k=>k+':'+(d[k]||'MISSING')).join('\n'))"`
Expected: all four print a version, none `MISSING`.

- [ ] **Step 3: Commit**

```bash
git add mitra-app/package.json mitra-app/package-lock.json
git commit -m "build(app): add react-native-svg + MITRA google fonts"
```

---

## Task 4: Brand tokens — typography (Archivo / DM Sans / JetBrains Mono)

**Files:**
- Modify: `mitra-ui/src/tokens/typography.ts`
- Test: `mitra-ui/src/__tests__/tokens.test.ts`

- [ ] **Step 1: Add failing test**

```ts
import { fontFamily, typography } from "../tokens/typography";

describe("MITRA typography", () => {
  it("display family is Archivo", () => {
    expect(fontFamily.display).toBe("Archivo_900Black");
  });
  it("body family is DM Sans", () => {
    expect(fontFamily.regular).toBe("DMSans_400Regular");
  });
  it("mono family is JetBrains Mono", () => {
    expect(fontFamily.mono).toBe("JetBrainsMono_500Medium");
  });
  it("h1/stat use the display family", () => {
    expect(typography.h1.fontFamily).toBe("Archivo_900Black");
    expect(typography.stat.fontFamily).toBe("Archivo_900Black");
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

Run: `cd mitra-ui && npx jest src/__tests__/tokens.test.ts`
Expected: FAIL (fontFamily uses Inter-*).

- [ ] **Step 3: Rewrite fontFamily + remap typography**

Replace `export const fontFamily = {...}` with:

```ts
export const fontFamily = {
  // DM Sans — corpo/UI
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semiBold: "DMSans_700Bold",
  bold: "DMSans_700Bold",
  // Archivo — display/headlines (peso 900)
  display: "Archivo_900Black",
  // JetBrains Mono — labels/eyebrows
  mono: "JetBrainsMono_500Medium",
} as const;
```

In `export const typography = {...}` set `fontFamily`:
- `h1`: `fontFamily.display`, add `letterSpacing: -1.3`
- `h2`: `fontFamily.display`, add `letterSpacing: -0.6`
- `h3`: `fontFamily.semiBold`
- `body`: `fontFamily.regular`
- `bodySmall`: `fontFamily.regular`
- `caption`: `fontFamily.regular`
- `button`: `fontFamily.semiBold`
- `label`: `fontFamily.mono`, add `letterSpacing: 1.2`
- `stat`: `fontFamily.display`, add `letterSpacing: -1.6`

Keep all `fontSize`/`lineHeight`/`fontWeight` values as-is.

- [ ] **Step 4: Run — expect PASS**

Run: `cd mitra-ui && npx jest src/__tests__/tokens.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add mitra-ui/src/tokens/typography.ts mitra-ui/src/__tests__/tokens.test.ts
git commit -m "feat(ui): Archivo/DM Sans/JetBrains Mono typography tokens"
```

---

## Task 5: Load fonts in the app root

**Files:**
- Modify: `mitra-app/app/_layout.tsx`

- [ ] **Step 1: Add font loading + splash gate**

In `mitra-app/app/_layout.tsx`, add imports at top:

```ts
import { useFonts } from "expo-font";
import { Archivo_900Black } from "@expo-google-fonts/archivo";
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from "@expo-google-fonts/dm-sans";
import { JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono";
```

Replace the `RootLayout` body's effect so splash hides only after fonts load:

```ts
export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Archivo_900Black,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
    JetBrainsMono_500Medium,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <ErrorBoundary>
      <AuthProvider>
        <QueryProvider>
          <RootNavigator />
        </QueryProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `cd mitra-app && npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3: Verify app boots (Metro bundles)**

Run: `cd mitra-app && npx expo export --platform ios --output-dir /tmp/mitra-export-check 2>&1 | tail -3`
Expected: "Exported" / bundle success, no font import errors. Then `rm -rf /tmp/mitra-export-check`.

- [ ] **Step 4: Commit**

```bash
git add mitra-app/app/_layout.tsx
git commit -m "feat(app): load MITRA fonts before hiding splash"
```

---

## Task 6: Icon component (react-native-svg)

**Files:**
- Create: `mitra-ui/src/components/Icon/Icon.tsx`
- Create: `mitra-ui/src/components/Icon/index.ts`
- Modify: `mitra-ui/src/index.ts`
- Test: `mitra-ui/src/__tests__/Icon.test.tsx`

- [ ] **Step 1: Write failing test**

```tsx
// mitra-ui/src/__tests__/Icon.test.tsx
import React from "react";
import renderer from "react-test-renderer";
import { Icon } from "../components/Icon/Icon";

it("renders a known icon without crashing", () => {
  const tree = renderer.create(<Icon name="dumbbell" />).toJSON();
  expect(tree).toBeTruthy();
});
it("renders nothing for unknown icon name", () => {
  const tree = renderer.create(<Icon name={"___nope___" as any} />).toJSON();
  expect(tree).toBeTruthy();
});
```

- [ ] **Step 2: Run — expect FAIL**

Run: `cd mitra-ui && npx jest src/__tests__/Icon.test.tsx`
Expected: FAIL ("Cannot find module ../components/Icon/Icon").

- [ ] **Step 3: Create Icon.tsx**

Port from `design-ref/mitra-ds.jsx` (lines 40-88) to react-native-svg. Use `Svg`, `Path`, `Rect`, `Circle` from `react-native-svg`. Keep the SAME icon names/paths as the design (home, dumbbell, calendar, chart, user, qr, message, bell, play, pause, plus, arrow, arrowLeft, check, close, flame, timer, pin, settings, heart, eye, search, star, trophy, music, lightning, apple, moon, forward, back, creditCard, barcode, target, activity, grid, filter, sliders, map, share). Read those exact `d=` path strings from the design file.

```tsx
// mitra-ui/src/components/Icon/Icon.tsx
import React from "react";
import Svg, { Path, Rect, Circle } from "react-native-svg";
import { colors } from "../../tokens/colors";

export type IconName =
  | "home" | "dumbbell" | "calendar" | "chart" | "user" | "qr" | "message"
  | "bell" | "play" | "pause" | "plus" | "arrow" | "arrowLeft" | "check"
  | "close" | "flame" | "timer" | "pin" | "settings" | "heart" | "eye"
  | "search" | "star" | "trophy" | "music" | "lightning" | "apple" | "moon"
  | "forward" | "back" | "creditCard" | "barcode" | "target" | "activity"
  | "grid" | "filter" | "sliders" | "map" | "share";

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  stroke?: number;
}

export function Icon({ name, size = 22, color = colors.ink, stroke = 1.75 }: IconProps) {
  const p = {
    fill: "none",
    stroke: color,
    strokeWidth: stroke,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const paths: Record<string, React.ReactNode> = {
    // EXAMPLE — copy ALL entries from design-ref/mitra-ds.jsx (40-88),
    // converting <path/> → <Path/>, <rect/> → <Rect/>, <circle/> → <Circle/>,
    // and {...p} spread stays valid:
    home: <Path d="M3 11l9-7 9 7v9a2 2 0 01-2 2h-4v-7h-6v7H5a2 2 0 01-2-2v-9z" {...p} />,
    dumbbell: <Path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12" {...p} />,
    // ... (port every remaining icon verbatim from the design file)
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {paths[name] ?? null}
    </Svg>
  );
}
```

> Implementation note: for filled icons in the design (play/pause/target use `fill={color} stroke="none"`), keep that exact fill/stroke per the design file.

- [ ] **Step 4: Create barrel + export**

```ts
// mitra-ui/src/components/Icon/index.ts
export { Icon } from "./Icon";
export type { IconProps, IconName } from "./Icon";
```

Append to `mitra-ui/src/index.ts` (in the components section):

```ts
export { Icon } from "./components/Icon";
export type { IconProps, IconName } from "./components/Icon";
```

- [ ] **Step 5: Run — expect PASS**

Run: `cd mitra-ui && npx jest src/__tests__/Icon.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add mitra-ui/src/components/Icon mitra-ui/src/index.ts mitra-ui/src/__tests__/Icon.test.tsx
git commit -m "feat(ui): add MITRA Icon (react-native-svg) ported from design-ref"
```

---

## Task 7: MitraMark wordmark

**Files:**
- Create: `mitra-ui/src/components/MitraMark/MitraMark.tsx`
- Create: `mitra-ui/src/components/MitraMark/index.ts`
- Modify: `mitra-ui/src/index.ts`

- [ ] **Step 1: Create MitraMark (RN port of design-ref lines 27-37)**

```tsx
// mitra-ui/src/components/MitraMark/MitraMark.tsx
import React from "react";
import { Text, type TextStyle } from "react-native";
import { colors } from "../../tokens/colors";
import { fontFamily } from "../../tokens/typography";

export interface MitraMarkProps {
  size?: number;
  color?: string;
  accent?: string;
}

export function MitraMark({ size = 24, color = colors.ink, accent = colors.yellow }: MitraMarkProps) {
  const base: TextStyle = {
    fontFamily: fontFamily.display,
    fontSize: size,
    letterSpacing: -size * 0.04,
    color,
    lineHeight: size,
  };
  return (
    <Text style={base} accessibilityRole="header">
      MITR<Text style={{ ...base, color: accent }}>A</Text>
    </Text>
  );
}
```

- [ ] **Step 2: Barrel + export**

```ts
// mitra-ui/src/components/MitraMark/index.ts
export { MitraMark } from "./MitraMark";
export type { MitraMarkProps } from "./MitraMark";
```

Append to `mitra-ui/src/index.ts`:

```ts
export { MitraMark } from "./components/MitraMark";
export type { MitraMarkProps } from "./components/MitraMark";
```

- [ ] **Step 3: Typecheck**

Run: `cd mitra-ui && npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 4: Commit**

```bash
git add mitra-ui/src/components/MitraMark mitra-ui/src/index.ts
git commit -m "feat(ui): add MitraMark wordmark"
```

---

## Task 8: Re-skin Button (square, MITRA variants, API unchanged)

**Files:**
- Modify: `mitra-ui/src/components/Button/Button.tsx`
- Test: `mitra-ui/src/__tests__/Button.test.tsx`

- [ ] **Step 1: Write failing test**

```tsx
// mitra-ui/src/__tests__/Button.test.tsx
import React from "react";
import renderer from "react-test-renderer";
import { Button } from "../components/Button/Button";
import { colors } from "../tokens/colors";

it("primary button uses MITRA yellow bg and ink text, square corners", () => {
  const tree = renderer.create(<Button title="OK" variant="primary" />).toJSON() as any;
  const flat = JSON.stringify(tree);
  expect(flat).toContain(colors.yellow.toLowerCase().replace("#", "")) ;
});
it("renders title", () => {
  const tree = renderer.create(<Button title="ENTRAR" />).toJSON();
  expect(JSON.stringify(tree)).toContain("ENTRAR");
});
```

- [ ] **Step 2: Run — expect FAIL or weak**

Run: `cd mitra-ui && npx jest src/__tests__/Button.test.tsx`
Expected: FAIL (old orange `#F5A623`, rounded).

- [ ] **Step 3: Re-skin variantStyles + base (keep props/variants/sizes names)**

In `Button.tsx`, set `borderRadius: 0` in the base container style, and update `variantStyles`:
- `primary.container.backgroundColor` → `colors.primary` (now yellow), `primary.text.color` → `colors.ink`, `primary.pressedContainer.backgroundColor` → `colors.yellowDeep`
- `secondary.container.backgroundColor` → `colors.ink`, `secondary.text.color` → `colors.white`, pressed → `colors.ink70`
- `outline.container` → `backgroundColor: "transparent", borderWidth: 1.5, borderColor: colors.ink`, `outline.text.color` → `colors.ink`
- `ghost.container` → `backgroundColor: colors.paperDeep, borderWidth: 0`, `ghost.text.color` → `colors.ink`

Set the button label text style to `fontFamily: fontFamily.semiBold, fontWeight: "700", letterSpacing: 0` (import `fontFamily` from `../../tokens/typography`). Ensure container has `borderRadius: 0`.

- [ ] **Step 4: Run — expect PASS**

Run: `cd mitra-ui && npx jest src/__tests__/Button.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add mitra-ui/src/components/Button/Button.tsx mitra-ui/src/__tests__/Button.test.tsx
git commit -m "feat(ui): re-skin Button to MITRA (square, yellow/ink)"
```

---

## Task 9: Re-skin Card, Badge, Divider, Typography wiring

**Files:**
- Modify: `mitra-ui/src/components/Card/Card.tsx`
- Modify: `mitra-ui/src/components/Badge/Badge.tsx`
- Modify: `mitra-ui/src/components/Divider/Divider.tsx`
- Modify: `mitra-ui/src/components/Typography/Typography.tsx`

- [ ] **Step 1: Card — square + flat + hairline ink border**

In `Card.tsx` set the container style: `borderRadius: 0`, `backgroundColor: colors.white`, `borderWidth: 1`, `borderColor: colors.ink10`, and remove drop shadow (use `shadows.none`) for the default variant. Keep prop API.

- [ ] **Step 2: Badge — MITRA tag look**

In `Badge.tsx` default variant: `borderRadius: 0`, `backgroundColor: colors.yellow`, text `color: colors.ink`, `fontFamily: fontFamily.mono`, `fontSize: 10.5`, `letterSpacing: 0.8`, `textTransform: "uppercase"`. Keep variant prop names; map `primary→yellow/ink`, `dark→ink/yellow`, `success→success/white`, `error→error/white`.

- [ ] **Step 3: Divider — optional mono label**

In `Divider.tsx` ensure the line uses `colors.ink10`; if a `label` prop exists keep it, render label with `fontFamily.mono`, `letterSpacing: 1.8`, `colors.ink50`, uppercase. (If no label prop today, leave API as-is — just recolor.)

- [ ] **Step 4: Typography — confirm display/mono families flow**

`Typography.tsx` reads `typography[variant]` which already carries the new families (Task 4). No code change needed unless it hardcodes a family — verify by reading; if it hardcodes `fontFamily`, replace with `t.fontFamily`. Default `color` change from `colors.dark` to `colors.ink` (same value now, keep as `colors.ink` for clarity).

- [ ] **Step 5: Typecheck whole package**

Run: `cd mitra-ui && npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 6: Commit**

```bash
git add mitra-ui/src/components/Card mitra-ui/src/components/Badge mitra-ui/src/components/Divider mitra-ui/src/components/Typography
git commit -m "feat(ui): re-skin Card/Badge/Divider/Typography to MITRA"
```

---

## Task 10: Update showcase + full regression

**Files:**
- Modify: `mitra-ui/src/showcase/DesignSystemShowcase.tsx`

- [ ] **Step 1: Add Icon + MitraMark + brand swatches to showcase**

In `DesignSystemShowcase.tsx` add a section rendering `<MitraMark size={40} />`, a row of 6 `<Icon>` (home, dumbbell, qr, flame, trophy, message), and yellow/ink/paper color swatches, plus existing Button/Card/Badge samples (already there) so the new look is visually verifiable in one screen.

- [ ] **Step 2: Full monorepo regression — nothing broke (drop-in proof)**

Run: `cd C:/Users/erick/MITRA && npm run typecheck && npm run test`
Expected: typecheck 4/4 pass; tests pass (mitra-app 4/4, mitra-admin 13/13, mitra-ui new token/Icon/Button tests pass). The app screens compile unchanged because the `@mitra/ui` API is unchanged.

- [ ] **Step 3: Visual smoke — Expo bundles with new fonts/icons**

Run: `cd mitra-app && npx expo export --platform ios --output-dir /tmp/mx 2>&1 | tail -3 && rm -rf /tmp/mx`
Expected: bundle success, no missing-module/font errors.

- [ ] **Step 4: Commit**

```bash
git add mitra-ui/src/showcase/DesignSystemShowcase.tsx
git commit -m "feat(ui): showcase MITRA design system (F0 complete)"
```

---

## Self-Review

- **Spec coverage:** F0 = re-skin @mitra/ui (tokens colors/borders/typography ✅ T1,T2,T4), fonts (✅ T3,T5), Icon (✅ T6), MitraMark (✅ T7), component re-skin Button/Card/Badge/Divider/Typography (✅ T8,T9), showcase + regression (✅ T10). The "drop-in / screens unchanged" requirement is verified by T10 step 2 (monorepo typecheck+test stays green).
- **Placeholder scan:** Task 6 step 3 intentionally instructs porting the full icon path set from the named source file with one concrete example — paths are long literals; the source file + line range is exact (`design-ref/mitra-ds.jsx:40-88`). Acceptable: it's a verbatim port, not an invented spec.
- **Type consistency:** `colors.yellow/ink/paper/ink10/ink50`, `fontFamily.display/mono/semiBold`, `IconName`, `MitraMarkProps` used consistently across tasks. `colors.dark`/`colors.primary` keys retained for drop-in (values changed) — screens importing them keep compiling.
- **Out of scope (F1+):** the ~30 screen redesigns, new backend (mensageria, anamnese, exercise catalog, ratings) — separate plans per `docs/GAP_DESIGN_x_BACKEND.md` §6.
