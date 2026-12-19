import { createServer } from "vite";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true },
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  esbuild: { jsx: "automatic" },
});
try {
  const { renderExperience, renderReview } = await server.ssrLoadModule(
    "/output/mui-smoke-fixture.tsx",
  );
  const agenda = await renderExperience("agenda");
  assert.doesNotMatch(agenda, /Past review event|Beyond review limit/);
  assert.match(agenda, /Ongoing review event/);
  assert.match(agenda, /Review hall/);
  assert.equal((agenda.match(/<li>/g) || []).length, 4);
  assert.ok(agenda.indexOf("Ongoing review event") < agenda.indexOf("Next review event"));
  assert.ok(agenda.indexOf("Next review event") < agenda.indexOf("Third review event"));
  assert.ok(agenda.indexOf("Third review event") < agenda.indexOf("Later review event"));
  assert.match(await renderExperience("agenda-empty"), /Upcoming school events will appear/);
  const dashboard = await renderExperience("dashboard");
  assert.match(dashboard, /dashboard-hero-layout/);
  assert.match(dashboard, /The noticeboard/);
  assert.match(dashboard, /Coming up next/);
  assert.match(dashboard, /Open workspace/);
  assert.doesNotMatch(dashboard, /href="\/pupils"|href="\/fees"/);
  const hidden = await renderExperience("dashboard-hidden");
  assert.doesNotMatch(hidden, /href="\/calendar"|Coming up next/);
  const sidebar = await renderExperience("sidebar");
  assert.match(sidebar, /aria-label="Collapse navigation"/);
  assert.match(sidebar, /data-sidebar-collapsed="false"/);
  assert.match(sidebar, /aria-label="Find a module"/);
  assert.doesNotMatch(sidebar, /href="\/pupils"|href="\/fees"/);
  assert.match(await renderReview("landing"), /Space to become/);
  assert.match(await renderReview("login"), /<em>Stronger connections\.<\/em>/);
  console.log(
    "PASS: 20 redesign assertions covering agenda order/limits/ongoing events, empty states, real dashboard composition, permission-filtered shortcuts, hidden-calendar behaviour, navigation controls and public pages.",
  );
} finally {
  await server.close();
}
