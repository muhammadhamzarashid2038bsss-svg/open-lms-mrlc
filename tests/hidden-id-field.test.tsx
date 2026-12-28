// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HiddenIdField } from "@/components/hidden-id-field";

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

function render(node: ReactNode) {
  act(() => {
    root.render(node);
  });
}

describe("hidden identity numbers", () => {
  it("keeps the number covered until Show is clicked", () => {
    render(<HiddenIdField name="unhcrNumber" label="UNHCR number" defaultValue="UNHCR-DEMO-111" />);
    const input = container.querySelector("input");
    expect(input?.getAttribute("type")).toBe("password");
    const show = Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Show");
    expect(show).toBeTruthy();
    act(() => {
      show?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(container.querySelector("input")?.getAttribute("type")).toBe("text");
  });
});
