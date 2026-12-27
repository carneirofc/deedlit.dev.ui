import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";
import { startMockGateway } from "./gateway.mjs";
import { createLibrary } from "./library.mjs";

const APP_DIRECTORY = fileURLToPath(new URL("../../", import.meta.url));
const OUTPUT_DIRECTORY = path.resolve(APP_DIRECTORY, "../docs/screenshots");
const PORT = Number(process.env.SCREENSHOT_PORT ?? 43_117);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const STANDARD_VIEW = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const GALLERY_VIEW = { viewport: { width: 1680, height: 1050 }, deviceScaleFactor: 2 };
const WIDE_VIEW = { viewport: { width: 1920, height: 1200 }, deviceScaleFactor: 1.5 };
const HIDE_DEV_INDICATOR = "nextjs-portal { display: none !important; }";
const STORY = "/story/foundations-interaction--intensities";
const rawDirectory = process.env.SCREENSHOT_RAW_DIRECTORY;

function startApp(gatewayUrl) {
  const nextCli = createRequire(import.meta.url).resolve("next/dist/bin/next");
  return spawn(process.execPath, [nextCli, "dev", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: APP_DIRECTORY,
    stdio: ["ignore", "ignore", "inherit"],
    env: {
      PATH: process.env.PATH,
      HOME: process.env.SCREENSHOT_HOME ?? tmpdir(),
      NEXT_TELEMETRY_DISABLED: "1",
      DEEDLIT_API_URL: gatewayUrl,
      DEEDLIT_BLOB_URL: gatewayUrl,
      REDIS_URL: "",
      OTEL_EXPORTER_OTLP_ENDPOINT: ""
    }
  });
}

async function waitForApp(app) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (app.exitCode !== null) {
      throw new Error(`next dev exited with code ${app.exitCode}`);
    }
    const response = await fetch(`${BASE_URL}/library`).catch(() => null);
    if (response?.ok) {
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 1000);
    });
  }
  throw new Error("next dev did not become ready");
}

async function openPage(browser, { theme = "dark", settings = {}, view = STANDARD_VIEW } = {}) {
  const context = await browser.newContext({
    ...view,
    colorScheme: theme,
    reducedMotion: "reduce",
    locale: "en-GB",
    timezoneId: "UTC"
  });
  await context.addInitScript(
    ([themeName, librarySettings]) => {
      localStorage.setItem("ui-theme", themeName);
      localStorage.setItem("comfyhelper-library-settings", JSON.stringify(librarySettings));
    },
    [theme, settings]
  );
  return context.newPage();
}

const scrollToTop = (locator, margin = 24) =>
  locator.evaluate((element, gap) => {
    window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY - gap });
  }, margin);

async function save(page, name) {
  await page.addStyleTag({ content: HIDE_DEV_INDICATOR });
  await page.waitForLoadState("networkidle").catch(() => null);
  await page.evaluate(() =>
    Promise.all([
      document.fonts.ready,
      ...[...document.images].filter((image) => image.loading !== "lazy").map((i) => i.decode())
    ])
  );
  const png = await page.screenshot();
  await sharp(png)
    .webp({ quality: 88 })
    .toFile(path.join(OUTPUT_DIRECTORY, `${name}.webp`));
  if (rawDirectory) {
    await sharp(png).toFile(path.join(rawDirectory, `${name}.png`));
  }
  console.log(`saved ${name}`);
}

async function captureLibrary(browser, theme, name) {
  const page = await openPage(browser, {
    theme,
    settings: { viewMode: "masonry" },
    view: GALLERY_VIEW
  });
  await page.goto(`${BASE_URL}/library`);
  await page.getByTestId("library-filter-min-rating-select").selectOption("4");
  const advanced = page.getByTestId("library-advanced-filters-toggle");
  await advanced.click();
  const path = page.getByTestId("library-filter-path-input");
  await path.fill("/data/library");
  await path.press("Enter");
  await page.getByPlaceholder("tags to hide…").click();
  for (const tag of ["citrus", "minimal"]) {
    await page.keyboard.type(tag);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.waitForTimeout(1500);
  await scrollToTop(advanced);
  await save(page, name);
  await page.context().close();
}

async function captureSimilar(browser, reference) {
  const page = await openPage(browser);
  await page.goto(`${BASE_URL}/library`);
  await page.getByTestId(`library-image-card-similar-${reference}`).click({ force: true });
  await page.getByText("Showing images similar to").waitFor();
  await page.waitForTimeout(1500);
  await scrollToTop(page.getByTestId(/^gallery-item-(?!media|select)/).first());
  await save(page, "comfyhelper-similar");
  await page.context().close();
}

async function captureDetail(browser, imageId) {
  const page = await openPage(browser, { view: WIDE_VIEW });
  await page.goto(`${BASE_URL}/library/${imageId}`);
  await page.getByRole("heading", { name: "Generation" }).waitFor();
  await page
    .getByTestId(/^image-detail-similar-link/)
    .first()
    .waitFor();
  await save(page, "comfyhelper-detail");
  await page.context().close();
}

async function captureAdmin(browser) {
  const page = await openPage(browser);
  await page.goto(`${BASE_URL}/admin`);
  await page.getByText("Abstract studies").first().waitFor();
  await page.getByTestId("job-row-job-0412").click();
  await page.getByText("Pipeline stages").waitFor();
  await scrollToTop(page.getByRole("heading", { name: "Maintenance" }), 48);
  await save(page, "comfyhelper-admin");
  await page.context().close();
}

async function captureStorybook(browser) {
  const page = await openPage(browser);
  await page.goto(`${process.env.STORYBOOK_URL}/?path=${STORY}&globals=theme:dark&panel=false`);
  await page.frameLocator("#storybook-preview-iframe").locator("#storybook-root > *").waitFor();
  await page.waitForTimeout(3000);
  const notification = page.getByRole("button", { name: "Dismiss notification" });
  if (await notification.isVisible()) {
    await notification.click();
  }
  await page.mouse.move(720, 400);
  await page.waitForTimeout(3000);
  await save(page, "ui-storybook");
  await page.context().close();
}

const library = await createLibrary();
const newestOf = (scene) =>
  library.findLast(({ record }) => record.filename.startsWith(scene)).record.sha256;

const squareOf = (scene) =>
  library.find(({ record }) => record.filename.startsWith(scene) && record.width === record.height)
    .record.sha256;

await mkdir(OUTPUT_DIRECTORY, { recursive: true });
const gateway = await startMockGateway(library);
const app = startApp(gateway.url);
try {
  await waitForApp(app);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    await captureLibrary(browser, "dark", "comfyhelper-library");
    await captureLibrary(browser, "light", "comfyhelper-library-light");
    await captureDetail(browser, squareOf("still-life"));
    await captureSimilar(browser, newestOf("seascape"));
    await captureAdmin(browser);
    if (process.env.STORYBOOK_URL) {
      await captureStorybook(browser);
    }
  } finally {
    await browser.close();
  }
} finally {
  app.kill();
  gateway.close();
}
