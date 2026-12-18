# Workspace UI/UX update

## Scope

- All 42 authenticated module routes use the shared page header and content layout.
- Forest, ivory, sage and gold branding continues across the workspace.
- Shared breadcrumb headers, module icons, consistent cards, filter panels, tables, tabs, pagination, dialogs and empty/loading states.
- Workspace search supports Ctrl/Cmd+K, recent modules and existing account permissions.
- Collapsible sidebar sections and an accessible account menu.
- Visible academic-year context and retry feedback for failed active queries.
- Pupil, staff and guardian directory summaries derived from the records in view.
- Profile headers redesigned for pupils, guardians and staff.
- Settings grouped into identity, location, public contacts, and organisation/finance, with a save bar.
- Reports grouped into community, finance and operations, with collection progress derived from actual totals.
- Form-label associations and names for icon actions added throughout module forms.
- Shared Select handles explicit empty “All” and “None” options without passing a forbidden empty item value to Radix.
- Password recovery pages aligned with the workspace styling.

## Verification

- Production build: passed.
- New workspace components and navigation: targeted ESLint passed.
- Server-render smoke checks: 42/42 module components passed with isolated sample queries and account fixtures.
- Page coverage audit: 42/42 module routes have the shared header and layout.
- Generated field-ID audit: no duplicates found in the module sources.
- Initial browser review verified the pupil directory composition with fictional records. Subsequent automated input and navigation stalled, limiting full click-through and responsive interaction verification.
- TypeScript check: the remaining diagnostic is the previously existing nitro.externals configuration typing issue in vite.config.ts; no new UI TypeScript diagnostics were reported.

## Data handling

No school records, accounts, permissions or financial transactions were changed for this update. Temporary review data was isolated, with saves disabled. Copies of module sources from before the bulk layout and label edits are retained in output/workspace-ui-backup.
