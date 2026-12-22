import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

// The tests have their own database and ports, so they never touch your data
// and can run while the app is open.
const TEST_FOLDER = path.join(REPO_ROOT, "tmp", "e2e");
export const FRONTEND_PORT = 5183;

/**
 * The team and the browser are on different days for 22 hours in every 24, so every test checks
 * that dates are the team's.
 */
export const TEAM_ZONE = "Pacific/Kiritimati";
export const BROWSER_ZONE = "America/Los_Angeles";

/** Values that can't work, so anything that tried to reach Supabase would fail */
const NOT_SUPABASE = {
  DATABASE_URL: "postgresql://nobody:unusable@unusable.invalid:5432/nothing",
  SUPABASE_URL: "https://unusable.invalid",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_unusable",
};

export const TEST_ENV = {
  ...NOT_SUPABASE,
  ACCOUNTABLE_DB: path.join(TEST_FOLDER, "accountable.db"),
  ACCOUNTABLE_BACKEND_PORT: "8010",
  ACCOUNTABLE_FRONTEND_PORT: String(FRONTEND_PORT),
  ACCOUNTABLE_TIME_ZONE: TEAM_ZONE,
};

/** The built shared app, against a pretend Supabase at the same address */
export const PRETEND_PORT = 8030;
export const PRETEND_ENV = {
  ...NOT_SUPABASE,
  ACCOUNTABLE_DB: path.join(TEST_FOLDER, "shared.db"),
  ACCOUNTABLE_PRETEND_PORT: String(PRETEND_PORT),
  ACCOUNTABLE_TIME_ZONE: TEAM_ZONE,
};
