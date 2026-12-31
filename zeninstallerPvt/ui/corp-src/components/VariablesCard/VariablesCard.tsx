/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useId, useMemo, useRef, type ReactNode } from "react";
import { Autocomplete, Box, CircularProgress, IconButton, InputAdornment, TextField, Tooltip, Typography, createFilterOptions } from "@mui/material";
import ClearIcon from "@mui/icons-material/Clear";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import UndoIcon from "@mui/icons-material/Undo";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { alpha } from "@mui/material/styles";
import FieldLabel from "../FieldLabel/FieldLabel";
import InfoTip from "../InfoTip/InfoTip";
import type { UpsertStatus } from "../../types";
import { getVariableDisplayName } from "../../logic/variables";
import type { SelectionOption } from "../ResourceRows/ResourceRows";

// A value picked from a list, e.g. a region's VM sizes; an empty list falls back to typing it.
export type VariableOptions = {
  options: readonly SelectionOption[];
  loading?: boolean;
  parseTyped?: (input: string) => SelectionOption | null; // Also takes typed values; null refuses one.
  noMatchText?: string; // Shown when what was typed fits nothing.
};

// Typing matches the label or the value, e.g. "4 vCPU" or "D4s".
const filterOptions = createFilterOptions<SelectionOption>({ stringify: (option) => `${option.label} ${option.value}` });

// ─── Value inputs ─────────────────────────────────────────────────────────────

type VariableInputProps = {
  varKey: string;
  label: string;
  value: string;
  isDirty: boolean;
  isError: boolean;
  describedBy?: string;
  onChange: (key: string, value: string) => void;
  onRevert: (key: string) => void;
};

function RevertButton({ varKey, label, onRevert }: Pick<VariableInputProps, "varKey" | "label" | "onRevert">) {
  return (
    <Tooltip title="Revert to saved value">
      <IconButton aria-label={`Revert ${label} to saved value`} size="small" onClick={() => onRevert(varKey)} sx={{ color: (theme) => theme.palette.text.muted, p: 0.25, minWidth: 24, minHeight: 24, "&:hover": { color: (theme) => theme.palette.warning.main } }}>
        <UndoIcon sx={{ typography: "caption" }} />
      </IconButton>
    </Tooltip>
  );
}

// Picks the value from a list; typing filters it.
function VariableDropdown({ varKey, label, value, isDirty, isError, describedBy, onChange, onRevert, choices }: VariableInputProps & { choices: VariableOptions }) {
  const { options: listed, parseTyped, noMatchText } = choices;
  const typedInput = useRef("");
  // A value the list doesn't have (saved before, or typed while it couldn't load) stays in the list.
  const options = useMemo(
    () => (!value || listed.some((option) => option.value === value) ? listed : [{ value, label: parseTyped?.(value)?.label ?? value }, ...listed]),
    [listed, parseTyped, value],
  );
  return (
    <Autocomplete
      id={`variable-${varKey}`}
      size="small"
      autoHighlight
      options={options}
      value={options.find((option) => option.value === value) ?? null}
      onChange={(_, option) => onChange(varKey, option?.value ?? "")}
      getOptionLabel={(option) => option.label}
      isOptionEqualToValue={(option, selected) => option.value === selected.value}
      filterOptions={(all, state) => {
        const matches = filterOptions(all, state);
        const typed = parseTyped?.(state.inputValue);
        if (!typed) return matches;
        return [all.find((option) => option.value === typed.value) ?? typed, ...matches.filter((option) => option.value !== typed.value)];
      }}
      noOptionsText={noMatchText}
      onInputChange={(_, input, reason) => {
        // Leaving the field keeps a valid typed value.
        const typed = reason === "blur" ? parseTyped?.(typedInput.current) : null;
        if (typed) onChange(varKey, typed.value);
        typedInput.current = reason === "input" ? input : "";
      }}
      renderOption={({ key, ...props }, option) => (
        <li key={key} {...props}>
          {option.label}{" "}
          <Box component="span" sx={{ color: "text.muted", ml: 0.5 }}>
            ({option.value})
          </Box>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          className="corpEditor"
          data-editor-state={isError ? "error" : isDirty ? "dirty" : undefined}
          error={isError}
          placeholder="not set"
          inputProps={{ ...params.inputProps, "aria-describedby": describedBy }}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {isDirty && <RevertButton varKey={varKey} label={label} onRevert={onRevert} />}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
      sx={{ flex: 1 }}
    />
  );
}

// Free text, for values with no list or while the list couldn't load.
function VariableTextInput({ varKey, label, value, isDirty, isError, describedBy, onChange, onRevert }: VariableInputProps) {
  return (
    <TextField
      id={`variable-${varKey}`}
      className="corpEditor"
      data-editor-state={isError ? "error" : isDirty ? "dirty" : undefined}
      data-sensitive="true"
      error={isError}
      inputProps={{ "aria-describedby": describedBy }}
      placeholder="not set"
      value={value}
      onChange={(event) => onChange(varKey, event.target.value)}
      sx={{ flex: 1 }}
      InputProps={{
        endAdornment:
          value || isDirty ? (
            <InputAdornment position="end" sx={{ gap: 0 }}>
              {value && (
                <IconButton aria-label={`Clear ${label}`} size="small" onClick={() => onChange(varKey, "")} sx={{ color: (theme) => theme.palette.text.muted, p: 0.25, minWidth: 24, minHeight: 24, "&:hover": { color: (theme) => theme.palette.text.secondary } }}>
                  <ClearIcon sx={{ typography: "caption" }} />
                </IconButton>
              )}
              {isDirty && <RevertButton varKey={varKey} label={label} onRevert={onRevert} />}
            </InputAdornment>
          ) : undefined,
      }}
    />
  );
}

// ─── Variable row ─────────────────────────────────────────────────────────────

function VariableRow({
  varKey,
  label,
  savedValue,
  localValue,
  isDirty,
  upsertStatus,
  validStatus,
  description,
  deployedValues,
  overwriteWarning,
  error,
  hint,
  choices,
  onChange,
  onRevert,
}: {
  varKey: string;
  label: string;
  savedValue: string | undefined;
  localValue: string;
  isDirty: boolean;
  upsertStatus: UpsertStatus | undefined;
  validStatus?: boolean | null;
  description?: string;
  deployedValues?: Record<string, string>;
  overwriteWarning?: boolean;
  error?: string; // External validation error (e.g. app reg not found in tenant) — independent of upsert/save status.
  hint?: ReactNode; // A second line under this row, below a light divider — for the one field it explains.
  choices?: VariableOptions;
  onChange: (key: string, value: string) => void;
  onRevert: (key: string) => void;
}) {
  const descriptionId = useId();
  const isSuccess = upsertStatus?.status === "success";
  const isError = upsertStatus?.status === "error" || !!error;
  // Value differs from what was last planned (corp.env snapshot)
  const isDeployedDiff = deployedValues !== undefined && (savedValue ?? "") !== (deployedValues[varKey] ?? "");
  // A pending edit will replace a non-empty value already saved on GitHub
  const willOverwrite = !!overwriteWarning && isDirty && !!savedValue;
  const input: VariableInputProps = { varKey, label, value: localValue, isDirty, isError, describedBy: description ? descriptionId : undefined, onChange, onRevert };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        py: 0.875,
        px: 2,
        borderBottom: (theme) => `1px solid ${theme.palette.background.default}`,
        backgroundColor: (theme) => isSuccess
          ? alpha(theme.palette.success.light, 0.1)
          : isError
            ? alpha(theme.palette.error.light, 0.08)
            : isDirty
              ? alpha(theme.palette.warning.light, 0.08)
              : "transparent",
        transition: "background 0.2s",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        {/* Key label + optional info tooltip */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: "10.5rem", flexShrink: 0 }}>
          <FieldLabel
            htmlFor={`variable-${varKey}`}
            sx={{ color: (theme) => isDirty ? theme.palette.warning.dark : theme.palette.text.primary, whiteSpace: "nowrap", mb: 0 }}
          >
            {label}
          </FieldLabel>
          {description && (
            <InfoTip label={`${label} information`} description={description}>
              <InfoOutlinedIcon aria-hidden="true" sx={{ typography: "caption", color: "text.secondary" }} />
            </InfoTip>
          )}
        </Box>

        {choices?.options.length ? (
          <VariableDropdown {...input} choices={choices} />
        ) : (
          <VariableTextInput {...input} />
        )}
        {choices?.loading && <CircularProgress aria-label={`Loading ${label} options`} size={12} />}

        {isDeployedDiff && !isDirty && !isError && (
          <InfoTip label={`${label} differs from the last plan`} description={`Plan configured: ${deployedValues![varKey] || "(empty)"}`} sensitive>
            <WarningAmberIcon aria-hidden="true" sx={{ typography: "caption", color: "warning.main" }} />
          </InfoTip>
        )}

        {willOverwrite && !isError && (
          <InfoTip label={`${label} overwrites a saved value`} description={`Replaces saved value: ${savedValue}`} sensitive>
            <Box
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.4,
                px: 0.875,
                py: 0.2,
                borderRadius: 0.5,
                backgroundColor: (theme) => alpha(theme.palette.warning.light, 0.08),
                border: (theme) => `1px solid ${alpha(theme.palette.warning.main, 0.3)}`,
                color: (theme) => theme.palette.warning.dark,
                flexShrink: 0,
                cursor: "help",
              }}
            >
              <WarningAmberIcon sx={{ typography: "caption" }} />
              overwrites
            </Box>
          </InfoTip>
        )}

        {isError && (
          <Tooltip title={error ?? upsertStatus?.error ?? "Update failed"}>
            <Box component="span" role="alert" aria-label={error ?? upsertStatus?.error ?? "Update failed"} sx={{ display: "inline-flex" }}>
              <ErrorOutlineIcon aria-hidden="true" sx={{ typography: "caption", color: (theme) => theme.palette.error.light, flexShrink: 0 }} />
            </Box>
          </Tooltip>
        )}

        {isSuccess && (
          <Typography role="status" aria-live="polite" sx={{ color: "success.dark", whiteSpace: "nowrap" }}>just updated</Typography>
        )}

        {!isDirty && !isSuccess && !isError && validStatus === true && (
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.4,
              px: 0.875,
              py: 0.2,
              borderRadius: 0.5,
              backgroundColor: (theme) => alpha(theme.palette.success.light, 0.1),
              border: (theme) => `1px solid ${alpha(theme.palette.success.main, 0.3)}`,
              color: "success.dark",
              flexShrink: 0,
            }}
            role="status"
            aria-live="polite"
          >
            <CheckCircleIcon sx={{ typography: "caption" }} />
            valid
          </Box>
        )}

        {!isDirty && !isSuccess && !isError && validStatus === false && (
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.4,
              px: 0.875,
              py: 0.2,
              borderRadius: 0.5,
              backgroundColor: (theme) => alpha(theme.palette.error.light, 0.08),
              border: (theme) => `1px solid ${alpha(theme.palette.error.light, 0.3)}`,
              color: "error.dark",
              flexShrink: 0,
            }}
            role="alert"
          >
            <ErrorOutlineIcon sx={{ typography: "caption" }} />
            invalid
          </Box>
        )}
      </Box>

      {description && <Box component="span" id={descriptionId} className="visually-hidden">{description}</Box>}
      {/* Light divider so the hint reads as part of this row rather than the solid line between rows. */}
      {hint && <Box sx={{ borderTop: 1, borderColor: "divider", pt: 0.75 }}>{hint}</Box>}
    </Box>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

type Props = {
  requiredKeys: readonly string[];
  savedValues: Record<string, string>;
  localValues: Record<string, string>;
  upsertStatuses: UpsertStatus[];
  validStatus?: boolean | null;
  descriptions?: Partial<Record<string, string>>; // Optional per-key hint shown as a tooltip on the ⓘ icon
  deployedValues?: Record<string, string>; // Values from the last deployed corp.env snapshot — used to highlight changed rows
  overwriteWarning?: boolean; // When true, dirty rows that replace a non-empty saved value show an "overwrites" warning
  keyLabels?: Partial<Record<string, string>>; // Names the card gives its variables; others use the shared display name
  keyErrors?: Partial<Record<string, string>>; // Per-key external validation error (e.g. app reg not found in tenant)
  keyHints?: Partial<Record<string, ReactNode>>; // Note under one variable's row, e.g. where its value comes from
  keyOptions?: Partial<Record<string, VariableOptions>>; // Rows picked from a list rather than typed
  onChange: (key: string, value: string) => void;
  onRevert: (key: string) => void;
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function VariablesCard({
  requiredKeys,
  savedValues,
  localValues,
  upsertStatuses,
  validStatus,
  descriptions,
  deployedValues,
  overwriteWarning,
  keyLabels,
  keyErrors,
  keyHints,
  keyOptions,
  onChange,
  onRevert,
}: Props) {
  return (
    <Box sx={{ border: "1px solid", borderColor: "card.contentDivider", borderRadius: "8px", overflow: "hidden" }}>
      {requiredKeys.map((key) => (
        <VariableRow
          key={key}
          varKey={key}
          label={keyLabels?.[key] ?? getVariableDisplayName(key)}
          savedValue={savedValues[key]}
          localValue={localValues[key] ?? ""}
          isDirty={(localValues[key] ?? "") !== (savedValues[key] ?? "")}
          upsertStatus={upsertStatuses.find((s) => s.key === key)}
          validStatus={validStatus}
          description={descriptions?.[key]}
          deployedValues={deployedValues}
          overwriteWarning={overwriteWarning}
          error={keyErrors?.[key]}
          hint={keyHints?.[key]}
          choices={keyOptions?.[key]}
          onChange={onChange}
          onRevert={onRevert}
        />
      ))}
    </Box>
  );
}
