import { loadConfig } from "../config.js";
import { migrate } from "../db/migrate.js";
import { createPool } from "../db/pool.js";
import { loadFixtures } from "./fixtures.js";
import { hasErrors } from "./validate.js";
import { seedDatabase } from "./seed.js";

const fixtures = await loadFixtures();
for (const issue of fixtures.issues) {
  console.log(`[${issue.severity}] ${issue.code}: ${issue.message}`);
}
if (hasErrors(fixtures.issues)) {
  console.error("Fixtures have errors; nothing was seeded.");
  process.exit(1);
}

const pool = createPool(loadConfig().databaseUrl);
try {
  await migrate(pool);
  await seedDatabase(pool, fixtures);
  console.log(`Seeded ${fixtures.regions.length} regions and ${fixtures.members.length} members for ${fixtures.month}.`);
} finally {
  await pool.end();
}
