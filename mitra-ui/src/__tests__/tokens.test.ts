import { colors } from "../tokens/colors";
import { borderRadius } from "../tokens/borders";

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
