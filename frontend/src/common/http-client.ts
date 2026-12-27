import { demoFetch } from "../client/demo/demo-server";
import { isDemo } from "../client/demo/demo-tenant";
import { session } from "../services/auth";

/** Use this for each request to the server, so that the demo works without the server. */
export const apiFetch: typeof fetch = (...input) => (isDemo() ? demoFetch(...input) : fetch(...input));

export function httpClient(...input: Parameters<typeof fetch>) {
  return apiFetch(input[0], {
    ...input[1],
    headers: {
      ...input[1]?.headers,
      Authorization: `Bearer ${session.token}`,
      "Content-Type": "application/json",
    },
  }).then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}: ${response.statusText}`);
    }
    return response;
  });
}
