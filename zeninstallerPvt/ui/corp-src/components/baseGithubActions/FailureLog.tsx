/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useId, useLayoutEffect, useRef, useState } from "react";
import { Box, Tooltip, Typography } from "@mui/material";
import DragHandleIcon from "@mui/icons-material/DragHandle";
import { MONO_FONT } from "../../config/styles";
import StatusText from "../StatusText/StatusText";

export default function FailureLog({ fetched, text }: { fetched: boolean; text: string | null }) {
  const [height, setHeight] = useState<number | null>(null);
  const [bounds, setBounds] = useState({ min: 160, max: 640 });
  const drag = useRef<{ pointerId: number; startY: number; startHeight: number } | null>(null);
  const contentId = useId();
  const currentHeight = Math.min(bounds.max, Math.max(bounds.min, height ?? bounds.min));

  useLayoutEffect(() => {
    const updateBounds = () => {
      const min = 10 * parseFloat(getComputedStyle(document.documentElement).fontSize);
      setBounds({ min, max: Math.max(min, Math.floor(window.innerHeight * 0.8)) });
    };
    updateBounds();
    window.addEventListener("resize", updateBounds);
    return () => window.removeEventListener("resize", updateBounds);
  }, []);

  if (!fetched) return <StatusText>Loading log...</StatusText>;
  if (!text) return null;
  return (
    <Box
      sx={{
        mt: 0.5,
        borderRadius: "6px",
        backgroundColor: "background.default",
        border: "1px solid",
        borderColor: "error.light",
        height: currentHeight,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <Box
        id={contentId}
        role="alert"
        aria-live="assertive"
        aria-label="Failure log output"
        tabIndex={0}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          p: 1.25,
          "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" },
        }}
      >
        <Typography component="pre" color="error.dark" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-all", m: 0, ...MONO_FONT }}>
          {text}
        </Typography>
      </Box>
      <Tooltip title="Resize log output" arrow>
        <Box
          role="separator"
          tabIndex={0}
          aria-label="Resize log output"
          aria-orientation="horizontal"
          aria-controls={contentId}
          aria-valuemin={bounds.min}
          aria-valuemax={bounds.max}
          aria-valuenow={currentHeight}
          aria-valuetext={`${Math.round(currentHeight)} pixels high`}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            event.preventDefault();
            event.currentTarget.focus({ preventScroll: true });
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { pointerId: event.pointerId, startY: event.clientY, startHeight: currentHeight };
          }}
          onPointerMove={(event) => {
            if (drag.current?.pointerId !== event.pointerId) return;
            setHeight(Math.min(bounds.max, Math.max(bounds.min, drag.current.startHeight + event.clientY - drag.current.startY)));
          }}
          onPointerUp={(event) => {
            if (drag.current?.pointerId !== event.pointerId) return;
            drag.current = null;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
          }}
          onPointerCancel={(event) => {
            if (drag.current?.pointerId === event.pointerId) drag.current = null;
          }}
          onLostPointerCapture={(event) => {
            if (drag.current?.pointerId === event.pointerId) drag.current = null;
          }}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 60 : 20;
            let nextHeight: number;
            switch (event.key) {
              case "ArrowDown": nextHeight = currentHeight + step; break;
              case "ArrowUp": nextHeight = currentHeight - step; break;
              case "Home": nextHeight = bounds.min; break;
              case "End": nextHeight = bounds.max; break;
              default: return;
            }
            event.preventDefault();
            setHeight(Math.min(bounds.max, Math.max(bounds.min, nextHeight)));
          }}
          sx={{
            height: 24,
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "ns-resize",
            touchAction: "none",
            userSelect: "none",
            color: "text.secondary",
            "&:hover": { backgroundColor: "action.hover" },
            "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" },
          }}
        >
          <DragHandleIcon aria-hidden="true" fontSize="small" />
        </Box>
      </Tooltip>
    </Box>
  );
}
