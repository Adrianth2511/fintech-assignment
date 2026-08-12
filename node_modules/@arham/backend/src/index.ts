import app from "./app";
import { config } from "./config";

app.listen(config.port, () => {
  console.log(`[Backend] Listening on port ${config.port}`);
  console.log(`[Backend] CORS origin: ${config.corsOrigin}`);
  console.log(`[Backend] Node env: ${config.nodeEnv}`);
});
