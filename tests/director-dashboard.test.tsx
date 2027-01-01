// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DirectorDashboard } from "@/components/director-dashboard";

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
});

function renderDashboard(notice: ReactNode = null) {
  act(() => {
    root.render(
      <DirectorDashboard
        summary={{ name: "Demo Centre", learnerCount: 8, sectionCount: 2, code: "DEMO" }}
        notice={notice}
      />,
    );
  });
}

describe("director dashboard", () => {
  it("shows the three centre figures without repeating the centre name", () => {
    renderDashboard();
    const summary = container.querySelector("[aria-labelledby='center-summary-heading']");
    expect(summary?.querySelector("h2")?.textContent).toBe("Centre summary");
    expect(summary?.textContent).toContain("Students");
    expect(summary?.textContent).toContain("8");
    expect(summary?.textContent).not.toContain("Demo Centre");
  });

  it("does not repeat timetables or people sections on the home page", () => {
    renderDashboard(<p>Notice</p>);
    expect(container.textContent).not.toContain("Weekly timetables");
    expect(container.textContent).not.toContain("People");
    expect(container.textContent).not.toContain("This phone");
  });
});