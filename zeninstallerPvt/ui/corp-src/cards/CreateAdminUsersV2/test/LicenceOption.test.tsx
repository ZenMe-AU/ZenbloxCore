import { act } from "react";
import { createRoot } from "react-dom/client";
import { Checkbox } from "@mui/material";
import { expect, it, vi } from "vitest";
import LicenceOption from "../LicenceOption";

it("renders a licence requirement without invalid label nesting", async () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    const consoleError = vi.spyOn(console, "error");

    try {
        await act(async () => root.render(
            <LicenceOption
                control={<Checkbox />}
                option={{ label: "Require PIM", description: "Use eligible roles", needs: "p2" }}
                licence="none"
                selected={false}
                running={false}
            />,
        ));

        expect(container.textContent).toContain("Needs Entra ID P2");
        expect(container.querySelector("label div, p div, p p")).toBeNull();
        expect(consoleError).not.toHaveBeenCalled();
    } finally {
        await act(async () => root.unmount());
        consoleError.mockRestore();
    }
});