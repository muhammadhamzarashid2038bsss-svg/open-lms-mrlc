import { describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY, isPrintPath, themeBootScript, themeChoice } from "@/lib/theme";

describe("theme choice", () => {
  it("forces light in the MRLC build regardless of saved or invalid values", () => {
    expect(themeChoice("system")).toBe("light");
    expect(themeChoice("light")).toBe("light");
    expect(themeChoice("dark")).toBe("light");
    expect(themeChoice(null)).toBe("light");
    expect(themeChoice("blue")).toBe("light");
  });

  it("keeps the handoff print view on the light path", () => {
    expect(isPrintPath("/handoff/report-1/print")).toBe(true);
    expect(isPrintPath("/handoff/report-1/print/")).toBe(true);
    expect(isPrintPath("/handoff/report-1")).toBe(false);
    expect(isPrintPath("/handoff/report-1/print/extra")).toBe(false);
  });

  it("boots light before paint without following system dark preference", () => {
    expect(themeBootScript).toContain("try");
    expect(themeBootScript).toContain("catch");
    expect(themeBootScript).toContain(THEME_STORAGE_KEY);
    expect(themeBootScript).toContain("light");
    expect(themeBootScript).not.toContain("prefers-color-scheme: dark");
    expect(themeBootScript).not.toContain('classList.toggle("dark",dark)');
  });
});