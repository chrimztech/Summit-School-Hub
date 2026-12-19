# Academy experience redesign

The redesign gives the school website and the authenticated workspace a shared visual identity: forest-green feature areas, warm ivory surfaces, gold actions, architectural artwork and readable typography.

## Changes

- Dashboard: illustrated welcome feature, date and account context, permission-filtered module tiles, school noticeboard and a new upcoming-events agenda.
- The agenda uses the existing calendar endpoint and selected academic year. It includes ongoing events, sorts chronologically and limits the view to four entries. Loading, error and empty states are explicit. A hidden calendar is omitted from the dashboard.
- Shortcuts retain the preferred everyday modules and fill remaining positions from the account's visible navigation. The school-wide hidden-module settings and existing permissions remain authoritative.
- Navigation: gold active states, clearer group labels/counts, refined account area and an optional compact desktop rail. Full labels remain available on mobile.
- Shared module pages: distinct heading surfaces, stronger typography, refined directory cards and clearer record-table headers.
- Landing page: immersive forest-green hero, gold calls to action, improved illustration framing and a visible concept-art label when no administrator-supplied school photograph is configured.
- Login: editorial feature typography and matching campus artwork, with the existing functional sign-in form preserved.
- Existing dashboard posters, configurable school content and administrator-uploaded landing photographs are preserved.

## Artwork

Generated with the **built-in image-generation tool** using the imagegen skill. The artwork depicts an imagined campus; it is not presented as a photograph of the actual school.

- Project asset: `public/academy-campus-v2.jpg` (1254 × 1254, 492,598 bytes).
- Original project copy: `output/campus-concept-source.png`.
- Original SVG remains available in `public/campus-illustration.svg`.

Final prompt:

> Use case: stylized-concept. Asset type: premium school management website hero illustration, also cropped in a login feature and dashboard card. Create an exquisitely crafted architectural miniature of a welcoming contemporary school campus in an elevated 3D editorial illustration style. A two-storey warm ivory school building with elegant forest-green standing-seam roofs, generous windows, a gentle entrance arch, landscaped courtyard, sculpted mature trees, a few simple planters, subtle warm brass and honey-gold architectural details. The scene should feel sophisticated, calm, optimistic and inviting, like a high-end architectural model photographed for a design magazine, not a toy and not flat clip art. Three-quarter elevated view, building fills most of the central square, generous breathing room only near outer corners; keep the entrance and main facade in the central lower two thirds so arch-shaped crops work. Soft sage background #dce5d6, forest greens #173f35 and #365d4b, warm ivory #faf8f2, restrained gold #e2bc72. Beautiful tactile matte plaster, fine wood details, soft realistic ambient occlusion and warm afternoon illumination with gentle shadows, subtle paper-like texture, exacting architectural geometry. No text, no logos, no lettering, no people, no UI, no frame, no watermark. This is an imagined illustrated campus rather than a photograph of a real school. Square composition, high detail.

## Verification

- Production build and rendering regression results are retained in `output/experience-build.log`, `output/experience-smoke-results.log` and `output/mui-smoke-results.log`.
- Twenty additional assertions cover the actual dashboard composition, upcoming-event ordering and limits, ongoing events, empty states, permissions, hidden-calendar settings, sidebar controls and public-page rendering. The earlier 23 MUI adapter assertions remain in place.
- Targeted lint passed for the new agenda, year selector and sidebar.
- TypeScript's pre-existing `nitro.externals` configuration diagnostic remains outside this change.
- Browser automation could not start in this session. Live responsive, keyboard and visual verification remains outstanding; server-render tests do not replace it.

Repeat the render checks with `node output/experience-smoke-check.mjs` and `node output/mui-smoke-check.mjs`.
