import { createApp } from "./app.js";
import { loadConfig } from "./config.js";

const { port } = loadConfig();
createApp().listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
