import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { describe, expect, it } from "vitest";
import ProcessRetryNotice from "../ProcessRetryNotice";

describe("ProcessRetryNotice", () => {
  it("shows static retry guidance only after the process starts", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      flushSync(() => root.render(<ProcessRetryNotice started={false} />));
      expect(container.querySelector('[role="note"]')).toBeNull();
      flushSync(() => root.render(<ProcessRetryNotice started={true} />));

      const note = container.querySelector('[role="note"]');
      expect(note).not.toBeNull();
      expect(note?.textContent).toBe("If one or more steps fail, try running the process again.");
      expect(note?.hasAttribute("aria-live")).toBe(false);
    } finally {
      flushSync(() => root.unmount());
      container.remove();
    }
  });
});
