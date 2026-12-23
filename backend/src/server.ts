import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createPool } from "./db/pool.js";
import { PgRepository } from "./repository.js";

const { port, databaseUrl } = loadConfig();
const repo = new PgRepository(createPool(databaseUrl));
createApp({ repo }).listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
