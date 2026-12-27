import { app } from "./app.ts";

// Start background services
import "./integrations/gamebot/poller.ts";

await app.listen({ port: 8000 });
