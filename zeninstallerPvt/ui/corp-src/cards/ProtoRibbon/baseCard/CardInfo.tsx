/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useState } from "react";
import JsonView from "@uiw/react-json-view";
import { darkTheme } from "@uiw/react-json-view/dark";
import { lightTheme } from "@uiw/react-json-view/light";
import { Box, Typography } from "@mui/material";
import { useColorScheme } from "@mui/material/styles";
import type { AppContext } from "../../../appContext";
import type { BaseCardContext, StateGraph } from "../../../components/basecardlifecycle";
import CollapsiblePanel from "../../../components/CollapsiblePanel/CollapsiblePanel";
import StateDiagram, { type StateDiagramLayout } from "../../../components/StateDiagram/StateDiagram";

type Props<StateId extends string> = {
  baseCardContext: BaseCardContext<StateId>;
  appContext?: ReturnType<AppContext["getSnapshot"]>;
  privateContext?: object;
  forceUnlocked: boolean;
  stateDiagramLayout?: StateDiagramLayout<StateId>;
};

function StateDiagramPanel<StateId extends string>({ baseCardContext, forceUnlocked, stateDiagramLayout }: Props<StateId>) {
  const { cardId, stateMachine } = baseCardContext;
  if (!stateMachine) return <Typography>State diagram unavailable.</Typography>;
  return (
    <>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.25 }}>
        Card ID: {cardId}
      </Typography>
      <StateDiagram
        graph={stateMachine.graph}
        currentState={forceUnlocked && Object.hasOwn(stateMachine.graph, "forceUnlocked")
          ? "forceUnlocked" as StateId
          : stateMachine.currentState}
        layout={stateDiagramLayout}
      />
    </>
  );
}

function DependencyDiagramPanel<StateId extends string>({ baseCardContext, appContext }: Props<StateId>) {
  if (!baseCardContext.prerequisiteIds.some((id) => id.trim())) {
    return <Typography>No prerequisites.</Typography>;
  }
  const prerequisites = prerequisiteTree(appContext, baseCardContext);
  return (
    <StateDiagram
      graph={prerequisites.graph}
      currentState={baseCardContext.cardId}
      layout={prerequisites.layout}
      nodeTone={prerequisites.tones}
      dashedNodes={prerequisites.dashedNodes}
      ariaLabel={prerequisites.ariaLabel}
    />
  );
}

function serializeContext(value: object): { value: object } | { error: string } {
  try {
    const json = JSON.stringify(value, (key, entry: unknown) => {
      if (/(?:token|secret|password|credential|authorization|access.?pass.?value|temporary.?access.?pass)/i.test(key)) {
        return "[REDACTED]";
      }
      return entry;
    });
    return { value: JSON.parse(json) as object };
  } catch {
    console.error("Card info context serialization failed.");
    return { error: "This context cannot be displayed." };
  }
}

function ContextsPanel<StateId extends string>({ baseCardContext, appContext, privateContext }: Props<StateId>) {
  const { mode, systemMode } = useColorScheme();
  const privateData = privateContext && Object.fromEntries(
    Object.entries(privateContext).filter(([key]) => key !== "appContext" && key !== "baseCardContext" && key !== "dispatch"),
  );
  const contexts = [
    { name: "privateContext", value: privateData },
    { name: "baseCardContext", value: baseCardContext },
    { name: "appContext", value: appContext },
  ];
  return (
    <Box sx={{ overflowX: "auto" }}>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", minWidth: 540, gap: 2 }}>
        {[contexts.slice(0, 2), contexts.slice(2)].map((column, index) => (
          <Box key={index} sx={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
            {column.map(({ name, value }) => {
              const serialized = value === undefined ? { error: "Context unavailable." } : serializeContext(value);
              return (
                <Box key={name} role="region" aria-label={`${name} JSON`} sx={{ minWidth: 0 }}>
                  <Typography component="h4" sx={{ fontWeight: 600, mb: 1 }}>{name}</Typography>
                  <Box sx={{ p: 1, border: 1, borderColor: "divider", borderRadius: 1, overflow: "auto", typography: "caption" }}>
                    {"error" in serialized ? <Typography>{serialized.error}</Typography> : (
                      <JsonView
                        value={serialized.value}
                        collapsed={1}
                        displayDataTypes={false}
                        shortenTextAfterLength={0}
                        style={{ ...((mode === "system" ? systemMode : mode) === "light" ? lightTheme : darkTheme), backgroundColor: "transparent" }}
                      >
                        <JsonView.Arrow
                          role="button"
                          tabIndex={0}
                          aria-label="Toggle JSON node"
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              event.currentTarget.click();
                            }
                          }}
                        />
                      </JsonView>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

export default function CardInfo<StateId extends string>(props: Props<StateId>) {
  const [open, setOpen] = useState({ state: true, dependencies: true, contexts: true });
  const id = props.baseCardContext.cardId;
  return (
    <Box>
      <CollapsiblePanel id={`${id}-info-state`} label="State diagram" open={open.state} onToggle={() => setOpen((value) => ({ ...value, state: !value.state }))}>
        <StateDiagramPanel {...props} />
      </CollapsiblePanel>
      <CollapsiblePanel id={`${id}-info-dependencies`} label="Dependency diagram" open={open.dependencies} onToggle={() => setOpen((value) => ({ ...value, dependencies: !value.dependencies }))}>
        <DependencyDiagramPanel {...props} />
      </CollapsiblePanel>
      <CollapsiblePanel id={`${id}-info-contexts`} label="Contexts" open={open.contexts} onToggle={() => setOpen((value) => ({ ...value, contexts: !value.contexts }))}>
        <ContextsPanel {...props} />
      </CollapsiblePanel>
    </Box>
  );
}

// The card and every card under it. Prerequisites sit left of the cards that need them, so arrows run left to right;
// a card's column is its longest chain of prerequisites. A card's lifecycle shows on hover.
function prerequisiteTree(
  appContext: ReturnType<AppContext["getSnapshot"]> | undefined,
  { cardId, title, lifecycle, prerequisiteIds }: BaseCardContext<string>,
) {
  const cards = new Map<string, { label: string; status: string; needs: string[] }>();
  const visit = (id: string, label: string, status: string, prerequisites: readonly string[]) => {
    if (cards.has(id)) return; // Already drawn, or a cycle back to it.
    const needs = prerequisites.map((prerequisite) => prerequisite.trim()).filter(Boolean);
    cards.set(id, { label, status, needs });
    for (const prerequisite of needs) {
      const entry = appContext?.cards[prerequisite as keyof typeof appContext.cards];
      if (entry?.initialised) visit(prerequisite, entry.title, entry.currentBaseCardStatus, entry.prerequisiteIds ?? []);
      else visit(prerequisite, prerequisite, "not registered", []);
    }
  };
  visit(cardId, title, lifecycle, prerequisiteIds);

  const columns = new Map<string, number>();
  const column = (id: string, path: Set<string>): number => {
    const known = columns.get(id);
    if (known !== undefined) return known;
    if (path.has(id)) return 0; // A cycle: its arrow is drawn, but it doesn't push the card further right.
    path.add(id);
    const value = Math.max(-1, ...cards.get(id)!.needs.map((need) => column(need, path))) + 1;
    path.delete(id);
    columns.set(id, value);
    return value;
  };
  cards.forEach((_, id) => column(id, new Set()));

  const dependents = new Map<string, string[]>([...cards.keys()].map((id) => [id, []]));
  cards.forEach(({ needs }, id) => needs.forEach((need) => dependents.get(need)!.push(id)));
  const graph: StateGraph<string, string> = Object.fromEntries([...cards].map(([id, { label, status }]) =>
    [id, { label, baseCardLifecycle: status, transitions: dependents.get(id)! }]));

  // Tighter than StateDiagram's own layout so four columns of card titles fit an expanded card without scrolling.
  const nodeWidth = 176, nodeHeight = 40, gapX = 48, gapY = 24, padding = 24, fontSize = 12;
  const byColumn: string[][] = [];
  columns.forEach((index, id) => (byColumn[index] ??= []).push(id));
  const tallest = Math.max(...byColumn.map((ids) => ids.length));
  // An arrow that skips a column runs above every card in its own lane, so it never crosses a card or another arrow.
  const edges = [...cards].flatMap(([id, { needs }]) => needs.map((need) => ({ from: need, to: id })));
  const skipping = edges.filter(({ from, to }) => columns.get(to)! - columns.get(from)! > 1);
  const laneGap = 14;
  const top = padding + (skipping.length ? skipping.length * laneGap + 8 : 0);
  const width = padding * 2 + byColumn.length * nodeWidth + (byColumn.length - 1) * gapX;
  const height = top + padding + tallest * nodeHeight + (tallest - 1) * gapY;
  const positions: Record<string, { x: number; y: number }> = {};
  byColumn.forEach((ids, index) => {
    const columnHeight = ids.length * nodeHeight + (ids.length - 1) * gapY;
    ids.forEach((id, row) => {
      positions[id] = {
        x: padding + nodeWidth / 2 + index * (nodeWidth + gapX),
        y: top + (height - top - padding - columnHeight) / 2 + nodeHeight / 2 + row * (nodeHeight + gapY),
      };
    });
  });
  // Out of a card's right side and into the next one's left, bending only in the gap between columns.
  // A cycle's arrow points back left; StateDiagram draws that one itself.
  const edgePaths = edges.filter(({ from, to }) => columns.get(to)! > columns.get(from)!).map(({ from, to }) => {
    const start = { x: positions[from].x + nodeWidth / 2, y: positions[from].y };
    const end = { x: positions[to].x - nodeWidth / 2, y: positions[to].y };
    const lane = skipping.findIndex((edge) => edge.from === from && edge.to === to);
    const path = lane < 0
      ? `M ${start.x} ${start.y} C ${start.x + gapX / 2} ${start.y}, ${end.x - gapX / 2} ${end.y}, ${end.x} ${end.y}`
      : (() => {
        const laneY = padding + lane * laneGap;
        return `M ${start.x} ${start.y} C ${start.x + gapX / 2} ${start.y}, ${start.x + gapX / 2} ${laneY}, ${start.x + gapX} ${laneY}`
          + ` L ${end.x - gapX} ${laneY} C ${end.x - gapX / 2} ${laneY}, ${end.x - gapX / 2} ${end.y}, ${end.x} ${end.y}`;
      })();
    return { from, to, path };
  });
  const ariaLabel = `Prerequisite tree. ${[...cards.values()]
    .map(({ label, status, needs }) => `${label} (${status}) needs ${needs.map((need) => cards.get(need)!.label).join(", ") || "nothing"}`)
    .join(". ")}`;
  // A prerequisite is green once complete; the card itself is green once every card above it is.
  const met = (id: string) => cards.get(id)!.status === "complete";
  const tones = Object.fromEntries([...cards.keys()].map((id) => [id,
    (id === cardId ? [...cards.keys()].every((other) => other === cardId || met(other)) : met(id)) ? "success" as const : "warning" as const]));
  // Cards the card doesn't list itself, found only through the tree.
  const listed = new Set(prerequisiteIds.map((id) => id.trim()));
  const dashedNodes = new Set([...cards.keys()].filter((id) => id !== cardId && !listed.has(id)));
  return { graph, layout: { width, height, nodeWidth, nodeHeight, fontSize, positions, edgePaths }, ariaLabel, tones, dashedNodes };
}
