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
  const { renderReview } = await server.ssrLoadModule("/output/mui-smoke-fixture.tsx");
  const components = await renderReview("components");
  assert.match(components, /MuiButton-root/);
  assert.match(components, /MuiPaper-root/);
  assert.match(components, /MuiChip-root/);
  assert.match(components, /MuiLinearProgress-root/);
  assert.match(components, /MuiTable-root/);
  assert.match(components, /type="submit"[^>]*>Default submit/);
  assert.match(components, /type="button"[^>]*>Explicit action/);
  assert.match(components, /<button[^>]*disabled=""[^>]*>Disabled action/);
  assert.match(components, /<a[^>]*href="\/records"[^>]*>Composed link<\/a>/);
  assert.match(components, /aria-haspopup="dialog"/);
  assert.match(components, /aria-valuenow="50"/);
  assert.match(components, /aria-valuetext="25 of 50"/);
  assert.match(components, /@layer mui/);
  const secondRequest = await renderReview("components");
  assert.match(secondRequest, /<style data-emotion="mui/);
  const login = await renderReview("login");
  assert.match(login, /MuiOutlinedInput-root/);
  assert.match(login, /for="school-login-identifier"/);
  assert.match(login, /<input[^>]*id="school-login-identifier"[^>]*required=""/);
  assert.match(login, /type="password"/);
  assert.match(login, /aria-label="Show password"/);
  assert.match(login, /type="submit"[^>]*>/);
  const landing = await renderReview("landing");
  assert.match(landing, /<a[^>]*MuiButton-root[^>]*href="#inquiries"/);
  assert.match(landing, /Send your enquiry/);
  assert.doesNotMatch(landing, /Chaz Crestview|0977192139|chazcrestview@gmail/);
  console.log(
    "PASS: MUI adapters, native form semantics, disabled actions, composed links, dialog triggers, progress normalisation, request-local SSR styles, login field labels and public branding (23 assertions).",
  );
} finally {
  await server.close();
}
