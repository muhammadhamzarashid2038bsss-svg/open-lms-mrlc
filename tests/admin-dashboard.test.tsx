// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AdminDashboard } from "@/components/admin-dashboard";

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
      <AdminDashboard
        notice={notice}
        sections={
          <>
            <h2>Manage section assignments</h2>
            <p>The app does not guess a teacher.</p>
          </>
        }
      />,
    );
  });
}

describe("administrator dashboard", () => {
  it("shows notice, then the sections block", () => {
    renderDashboard(<p>The print request could not be recorded.</p>);
    const text = container.textContent ?? "";
    const notice = text.indexOf("The print request could not be recorded.");
    const sections = text.indexOf("Sections");
    const assignments = text.indexOf("Manage section assignments");
    const hint = text.indexOf("The app does not guess a teacher.");
    expect(notice).toBeGreaterThanOrEqual(0);
    expect(notice).toBeLessThan(sections);
    expect(sections).toBeLessThan(assignments);
    expect(assignments).toBeLessThan(hint);
    expect(container.querySelector("#sections")).toBeTruthy();
    expect(container.querySelector("#sections")?.querySelector("a")).toBeNull();
  });

  it("does not repeat the audit or export links", () => {
    renderDashboard();
    const hrefs = [...container.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(hrefs).not.toContain("/audit");
    expect(hrefs).not.toContain("/export");
    expect(container.textContent).not.toContain("The print request could not be recorded.");
  });
});
