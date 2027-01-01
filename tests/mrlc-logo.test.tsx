// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MRLC_LOGO_ALT, MRLC_LOGO_SRC, MrlcLogo, MrlcShellBrand } from "@/src/components/ui/mrlc-logo";
import { productNameMrlc } from "@/lib/product";

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.documentElement.classList.remove("dark");
});

describe("MRLC logo mark", () => {
  it("uses the official asset with fixed dimensions and alt text", () => {
    act(() => {
      root.render(<MrlcLogo size="gate" surface="gate" />);
    });
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe(MRLC_LOGO_SRC);
    expect(img?.getAttribute("alt")).toBe(MRLC_LOGO_ALT);
    expect(img?.getAttribute("width")).toBe("120");
    expect(img?.getAttribute("height")).toBe("150");
    expect(container.querySelector(".mrlc-logo-gate")).toBeTruthy();
  });

  it("uses the shell surface in the signed-in chrome", () => {
    document.documentElement.classList.add("dark");
    act(() => {
      root.render(<MrlcLogo size="compact" surface="shell" />);
    });
    expect(container.querySelector(".mrlc-logo-shell")).toBeTruthy();
    expect(container.querySelector("img")).toBeTruthy();
  });

  it("shows the MRLC product line in the shell brand", () => {
    act(() => {
      root.render(<MrlcShellBrand variant="sidebar" />);
    });
    expect(container.textContent).toContain("Learning Space");
    expect(container.textContent).not.toContain("for MRLC");
    expect(container.textContent).toContain(productNameMrlc.replace(" for MRLC", ""));
  });
});