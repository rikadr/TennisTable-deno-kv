import { processMatchesResponse } from "./process-matches.ts";

/** The only tenant that uses Gamebot. The player ids in process-matches.ts belong to it. */
const TENANT_ID = "deepinsight";

const channelId = Deno.env.get("GAMEBOT_CHANNEL_ID");
const apiToken = Deno.env.get("GAMEBOT_TOKEN");

// Set the channel on one server only, or each server polls the same matches.
if (channelId) {
  // Poll twice a day, at 12:00 and 17:00
  Deno.cron("Gamebot Poller", "0 12,17 * * *", async () => {
    try {
      const headers = new Headers();
      if (apiToken) {
        headers.set("X-Access-Token", apiToken);
      }
      const response = await fetch(
        `https://gamebot2.playplay.io/api/matches?channel_id=${channelId}&size=10`,
        { method: "GET", headers: headers },
      );

      const text = await response.text();

      if (!response.ok) {
        console.error(`Gamebot fetch failed: ${response.status} ${response.statusText}`);
        console.error("Response:", text);
        return;
      }

      const data = JSON.parse(text);
      await processMatchesResponse(TENANT_ID, data);
    } catch (error) {
      console.error("Error polling Gamebot:", error);
    }
  });
}
