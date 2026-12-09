import { createTheme } from "@mui/material/styles";

const theme = createTheme({
  cssVariables: { colorSchemeSelector: "data-mui-color-scheme" },
  defaultColorScheme: "dark",
  colorSchemes: {
    light: {
      palette: {
        primary: {
          light: "#60a5fa",
          main: "#2563eb",
          dark: "#1d4ed8",
          contrastText: "#ffffff",
        },
        error: {
          light: "#ef4444",
          main: "#dc2626",
          dark: "#b91c1c",
          contrastText: "#ffffff",
        },
        warning: {
          light: "#ea580c",
          main: "#d97706",
          dark: "#b45309",
          contrastText: "#ffffff",
        },
        success: {
          light: "#22c55e",
          main: "#16a34a",
          dark: "#15803d",
          contrastText: "#ffffff",
        },
        info: {
          light: "#60a5fa",
          main: "#2563eb",
          dark: "#1d4ed8",
          contrastText: "#ffffff",
        },
        text: {
          primary: "#0f172a",
          secondary: "#475569",
        },
        divider: "#e2e8f0",
        background: {
          default: "#f8fafc",
          paper: "#ffffff",
        },
      },
    },
    dark: {
      palette: {
        primary: {
          light: "#93c5fd",
          main: "#60a5fa",
          dark: "#3b82f6",
          contrastText: "#101820",
        },
        error: {
          light: "#fca5a5",
          main: "#f87171",
          dark: "#ef4444",
          contrastText: "#1b1111",
        },
        warning: {
          light: "#fdba74",
          main: "#fb923c",
          dark: "#f97316",
          contrastText: "#1c1711",
        },
        success: {
          light: "#86efac",
          main: "#4ade80",
          dark: "#22c55e",
          contrastText: "#101a13",
        },
        info: {
          light: "#93c5fd",
          main: "#60a5fa",
          dark: "#3b82f6",
          contrastText: "#101820",
        },
        text: {
          primary: "#e7edef",
          secondary: "#b3c0c3",
        },
        divider: "#354448",
        background: {
          default: "#080d0f",
          paper: "#1b2629",
        },
      },
    },
  },
  typography: {
    fontFamily: "sans-serif",
    fontSize: 16,
    htmlFontSize: 16,
    h1: {
      fontSize: "1.25rem",
      fontWeight: 600,
      lineHeight: 1.3,
    },
    h2: {
      fontSize: "1rem",
      fontWeight: 600,
      lineHeight: 1.35,
    },
    h3: {
      fontSize: "0.875rem",
      fontWeight: 600,
      lineHeight: 1.4,
    },
    body1: {
      fontSize: "1rem",
      lineHeight: 1.55,
    },
    body2: {
      fontSize: "0.875rem",
      lineHeight: 1.5,
    },
    caption: {
      fontSize: "0.75rem",
      lineHeight: 1.4,
    },
    button: {
      fontSize: "0.875rem",
      fontWeight: 600,
      textTransform: "none",
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton: {
      defaultProps: {
        size: "small",
      },
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 32,
          padding: "4px 12px",
          borderRadius: 6,
          ...theme.typography.button,
          lineHeight: 1.25,
        }),
        contained: ({ theme }) => ({
          backgroundImage: `linear-gradient(135deg, ${theme.palette.primary.main}, ${theme.palette.primary.dark})`,
          "&:hover": {
            backgroundImage: `linear-gradient(135deg, ${theme.palette.primary.dark}, #1e40af)`,
          },
          "&.Mui-disabled": {
            backgroundImage: "none",
            backgroundColor: theme.vars.palette.action.disabledBackground,
            color: theme.vars.palette.text.disabled,
          },
        }),
      },
    },
    MuiTextField: {
      defaultProps: {
        size: "small",
      },
    },
    MuiSelect: {
      defaultProps: {
        size: "small",
      },
    },
    MuiInputBase: {
      styleOverrides: {
        root: {
          fontSize: "1rem",
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: "1rem",
        },
      },
    },
    MuiFormHelperText: {
      styleOverrides: {
        root: {
          fontSize: "0.8125rem",
        },
      },
    },
  },
});

export default theme;
