// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeacherHome } from "@/components/teacher-home";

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

describe("teacher home", () => {
  it("does not render a large this-phone block on the home page", () => {
    act(() => {
      root.render(
        <TeacherHome pin={<h2>Set a new student PIN</h2>} phone={<section id="this-phone">This phone</section>} />,
      );
    });
    expect(container.querySelector("#this-phone")).toBeNull();
    expect(container.textContent).not.toContain("Set a new student PIN");
  });
});