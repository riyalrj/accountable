import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The tests' own ports and databases, apart from the user's (R-RUN-7).
export const E2E = { api: 8101, web: 5174, db: join(tmpdir(), 'accountable-e2e.db') }
export const PERF = { api: 8102, web: 5175, db: join(tmpdir(), 'accountable-perf.db') }
export const RESTART = { api: 8103, db: join(tmpdir(), 'accountable-restart.db') }
