import { useSyncExternalStore, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import GlobalStyles from "@mui/material/GlobalStyles";
import { alpha, createTheme, StyledEngineProvider, ThemeProvider } from "@mui/material/styles";

function createSchoolTheme(dark: boolean) {
  const forest = "#173f35";
  const gold = "#e2bc72";
  return createTheme({
    palette: {
      mode: dark ? "dark" : "light",
      primary: { main: dark ? gold : forest, contrastText: dark ? "#102d26" : "#fffefa" },
      secondary: { main: gold, contrastText: "#173f35" },
      success: { main: dark ? "#69d4ad" : "#087e60" },
      info: { main: dark ? "#88c8fa" : "#236da2" },
      warning: { main: dark ? "#efbd70" : "#a5610d" },
      error: { main: dark ? "#ffaaa0" : "#b53632" },
      background: { default: dark ? "#102d26" : "#faf8f2", paper: dark ? "#1c3b31" : "#fffefa" },
      text: { primary: dark ? "#edf2e5" : forest, secondary: dark ? "#d7e3cb" : "#465447" },
      divider: dark ? "#ffffff1a" : "#cfd6c4",
    },
    typography: {
      fontFamily: '"Plus Jakarta Sans", sans-serif',
      fontSize: 14,
      button: { textTransform: "none", fontWeight: 700, letterSpacing: "-.01em" },
      h1: { fontWeight: 800, letterSpacing: "-.045em" },
      h2: { fontWeight: 750, letterSpacing: "-.035em" },
      h3: { fontWeight: 700, letterSpacing: "-.025em" },
    },
    shape: { borderRadius: 12 },
    // Keep MUI overlays in the same stacking system as the existing Radix dialogs.
    zIndex: { appBar: 30, drawer: 40, modal: 50, snackbar: 60, tooltip: 70 },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: ({ theme }) => ({
            gap: 8,
            minHeight: 40,
            padding: "9px 16px",
            borderRadius: 12,
            fontSize: 13,
            lineHeight: 1.5,
            transition: "background-color 160ms, box-shadow 160ms, border-color 160ms",
            "&.Mui-focusVisible": {
              outline: `3px solid ${alpha(theme.palette.primary.main, 0.35)}`,
              outlineOffset: 3,
            },
            "&.Mui-disabled": { opacity: 0.55 },
            "& > svg": { width: 16, height: 16, flexShrink: 0 },
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          }),
          contained: {
            boxShadow: "0 4px 12px -7px #102d2660",
            "&:hover": { boxShadow: "0 7px 18px -10px #102d2670" },
          },
          outlined: {
            borderColor: "var(--border)",
            background: "var(--card)",
            color: "var(--foreground)",
          },
          sizeSmall: { minHeight: 36, padding: "7px 12px", fontSize: 12 },
          sizeLarge: { minHeight: 46, padding: "11px 24px", fontSize: 14 },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            "&.Mui-focusVisible": { outline: "2px solid currentColor", outlineOffset: 3 },
          },
        },
      },
      MuiPaper: {
        styleOverrides: { root: { backgroundImage: "none" }, rounded: { borderRadius: 16 } },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: 700, fontSize: 11, borderRadius: 8 },
          label: { paddingInline: 10 },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: 14, alignItems: "center", fontSize: 13 },
          message: { minWidth: 0 },
          action: { alignItems: "center" },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: { height: 7, borderRadius: 20, backgroundColor: dark ? "#ffffff12" : "#e4ebe5" },
          bar: { borderRadius: 20 },
        },
      },
      MuiSkeleton: {
        defaultProps: { animation: "wave", variant: "rounded" },
        styleOverrides: {
          root: {
            borderRadius: 8,
            backgroundColor: dark ? "#ffffff12" : "#e3e9e0",
            "@media (prefers-reduced-motion: reduce)": {
              animation: "none",
              "&::after": { animation: "none" },
            },
          },
        },
      },
    },
  });
}

const lightTheme = createSchoolTheme(false);
const darkTheme = createSchoolTheme(true);
function subscribeToTheme(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}
const readTheme = () => document.documentElement.classList.contains("dark");
const readServerTheme = () => false;

export function MaterialThemeProvider({ children }: { children: ReactNode }) {
  const dark = useSyncExternalStore(subscribeToTheme, readTheme, readServerTheme);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const publicPage = ["/", "/auth", "/forgot-password", "/reset-password"].includes(pathname);
  return (
    <StyledEngineProvider enableCssLayer>
      <GlobalStyles styles="@layer theme, base, mui, components, utilities;" />
      <ThemeProvider theme={dark && !publicPage ? darkTheme : lightTheme}>{children}</ThemeProvider>
    </StyledEngineProvider>
  );
}
