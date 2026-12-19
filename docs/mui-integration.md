# Material UI integration

Material UI 9.6 and Emotion now provide the shared component foundation, with the academy's forest, ivory, sage and gold identity. Status and module accents add emerald, blue, amber, rose and violet without changing the meaning of existing actions or statuses.

## Theme and styling

- `src/components/MaterialThemeProvider.tsx` owns the MUI theme, component defaults and the light/dark palettes. It follows the existing document theme; the school website and sign-in/recovery pages retain their public palette.
- The root route mounts the provider once. No additional global CSS reset is applied over Tailwind's reset.
- The CSS order is `theme, base, mui, components, utilities`. `StyledEngineProvider enableCssLayer` keeps MUI rules in its own layer so existing utility overrides continue to work.
- `src/material.css` contains compatibility rules and module/category accents. Public-page styles stay in their existing stylesheets.
- Use direct component imports such as `@mui/material/Button` to avoid importing unused components.

## Components in use

| Existing interface               | MUI implementation                                                  |
| -------------------------------- | ------------------------------------------------------------------- |
| Button                           | Button; composed `asChild` links retain Radix Slot                  |
| Card                             | Paper                                                               |
| Badge                            | Chip                                                                |
| Progress                         | LinearProgress, including value normalisation and accessible labels |
| Skeleton                         | Skeleton with wave animation and reduced-motion support             |
| Table                            | Table, retaining existing semantic rows, cells and scrolling        |
| Shared page header               | Breadcrumbs and Avatar                                              |
| Directory summaries              | Paper and Avatar, with category accents                             |
| Workspace loading/error feedback | LinearProgress, Alert and IconButton                                |
| Theme toggle                     | IconButton and Tooltip                                              |
| Dashboard shortcuts              | ButtonBase with the existing TanStack links                         |
| Login                            | OutlinedInput, Button and IconButton                                |
| Landing-page primary actions     | Button                                                              |

The Button adapter preserves the existing native submit default, explicit button types, refs, disabled states, click guard and dialog-trigger composition. Existing accessible Radix dialogs, selects, tabs and menus remain compatible with the MUI controls.

## Verification

- Production build passed.
- Targeted ESLint: no errors; the two existing component/variant export warnings remain in Button and Badge.
- 23 isolated server-render assertions passed: real MUI components, native form semantics, disabled buttons, composed links, dialog triggers, progress values/labels, styles on consecutive server requests, login labels and fallback school branding.
- Repeat the rendering checks with `node output/mui-smoke-check.mjs`.
- TypeScript reported only the pre-existing `nitro.externals` typing diagnostic in `vite.config.ts`; no new application diagnostics.
- Browser automation could not initialise in this session, so responsive visual and live keyboard/click verification of this MUI pass remains outstanding. The temporary browser-review gallery was removed.

Installation and layer setup follow the [MUI installation guide](https://mui.com/material-ui/getting-started/installation/) and [Tailwind v4 integration guide](https://mui.com/material-ui/integrations/tailwindcss/tailwindcss-v4/).
