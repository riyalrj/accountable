import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

// The tests have their own database and ports, so they never touch your data
// and can run while the app is open.
const TEST_FOLDER = path.join(REPO_ROOT, "tmp", "e2e");
export const FRONTEND_PORT = 5183;
export const TEST_ENV = {
  ACCOUNTABLE_DB: path.join(TEST_FOLDER, "accountable.db"),
  ACCOUNTABLE_BACKEND_PORT: "8010",
  ACCOUNTABLE_FRONTEND_PORT: String(FRONTEND_PORT),
};
