import { existsSync } from "node:fs";
import Chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

/**
 * Browser resolution for the PDF export route.
 *
 * `@sparticuz/chromium` ships a Brotli-compressed Chromium that unpacks
 * correctly in a serverless layout (Vercel/Lambda). Locally it throws
 * "The input directory ... does not exist", so dev builds fall back to the
 * Chrome/Edge already installed on the machine.
 *
 * A container that has no system Chromium can opt into the bundled one with
 * `SCOPELENS_CHROMIUM_SERVERLESS=1`; the PDF export then degrades to the
 * Markdown export if the bundled browser cannot start.
 */

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.AWS_EXECUTION_ENV ||
    process.env.FUNCTIONS_WORKER_RUNTIME ||
    process.env.SCOPELENS_CHROMIUM_SERVERLESS,
);

const LOCAL_BROWSERS = [
  process.env.SCOPELENS_CHROMIUM_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

export interface BrowserLaunchOptions {
  executablePath: string;
  args: string[];
  headless: boolean | "shell";
  defaultViewport: { width: number; height: number; deviceScaleFactor: number };
}

export async function resolveBrowserOptions(): Promise<BrowserLaunchOptions> {
  const viewport = { width: 1280, height: 900, deviceScaleFactor: 1 };

  // An explicit path always wins - it is the escape hatch for odd machines.
  const explicit = LOCAL_BROWSERS.find((path) => path && existsSync(path));
  if (process.env.SCOPELENS_CHROMIUM_PATH || process.env.PUPPETEER_EXECUTABLE_PATH) {
    if (!explicit) {
      throw new Error(
        "The configured Chromium path does not exist: " +
          (process.env.SCOPELENS_CHROMIUM_PATH || process.env.PUPPETEER_EXECUTABLE_PATH),
      );
    }
    return {
      executablePath: explicit,
      args: await puppeteer.defaultArgs(),
      headless: true,
      defaultViewport: viewport,
    };
  }

  if (IS_SERVERLESS) {
    return {
      executablePath: await Chromium.executablePath(),
      args: await puppeteer.defaultArgs({ args: Chromium.args, headless: "shell" }),
      headless: "shell",
      defaultViewport: Chromium.defaultViewport as BrowserLaunchOptions["defaultViewport"],
    };
  }

  if (!explicit) {
    throw new Error(
      "No local Chromium found. Install Chrome/Edge, or set SCOPELENS_CHROMIUM_PATH to a browser binary.",
    );
  }
  return {
    executablePath: explicit,
    args: await puppeteer.defaultArgs(),
    headless: true,
    defaultViewport: viewport,
  };
}
