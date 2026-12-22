import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

import { expect, test } from "./app";
import { REPO_ROOT, TEST_ENV } from "./settings";

/** Where Vite hands out a file from anywhere on the disk, if it's allowed to */
const onDisk = (file: string) => {
  const full = path.resolve(REPO_ROOT, file).split(path.sep).join("/");
  return `/@fs/${encodeURI(full.replace(/^\//, ""))}`;
};

test.describe("another website open in the same browser", () => {
  test.use({ expectedErrors: [/Failed to load resource|blocked by CORS policy/] });

  test("can't read anything from the app, even from this computer", async ({ page, baseURL }) => {
    const site = createServer((_, answer) => {
      answer.setHeader("Content-Type", "text/html");
      answer.end("<h1>Another project</h1>");
    });
    await new Promise<void>((ready) => site.listen(0, "localhost", ready));
    try {
      await page.goto(`http://localhost:${(site.address() as AddressInfo).port}`);
      for (const address of [
        "/",
        "/src/main.tsx",
        "/api/deals",
        "/app-settings",
        onDisk(TEST_ENV.ACCOUNTABLE_DB),
      ]) {
        const read = await page.evaluate(
          (url) =>
            fetch(url).then(
              (answer) => `read, with status ${answer.status}`,
              () => "refused",
            ),
          `${baseURL}${address}`,
        );
        expect.soft(read, address).toBe("refused");
      }
    } finally {
      site.close();
    }
  });
});

test("Vite hands out the frontend's files and no others", async ({ request }) => {
  expect((await request.get(onDisk("frontend/src/main.tsx"))).status()).toBe(200);
  for (const file of [TEST_ENV.ACCOUNTABLE_DB, "package.json", "backend/app.py", "docs/spec.md"]) {
    for (const how of ["", "?raw", "?url", "?import&raw"]) {
      const answer = await request.get(`${onDisk(file)}${how}`);
      expect.soft(answer.status(), `${file}${how}`).toBe(403);
    }
  }
});
