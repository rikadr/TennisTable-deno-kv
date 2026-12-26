import { Application, Router } from "oak";
import { oakCors } from "cors";
import { registerUserRoutes } from "./user/user.routes.ts";
import { registerWebSocketRoutes } from "./web-socket/web-socket.routs.ts";
import { registerEventStoreRoutes } from "./event-store/event-store.routes.ts";
import { registerImageKitRoutes } from "./image-kit/image-kit.routes.ts";
import { registerLiveGameRoutes } from "./live-game/live-game.routes.ts";
import { registerTenantRoutes } from "./tenant/tenant.routes.ts";
import { platformApi } from "./platform/platform.routes.ts";
import { resolveTenant, TenantState } from "./tenant/tenant.ts";

export const app = new Application();

app.use(
  oakCors({
    origin: "*",
    allowedHeaders: ["content-type", "Authorization"],
    methods: "*",
  }),
);

const api = new Router<TenantState>({ prefix: "/t/:slug" });
// Oak gives the :slug param only to a middleware that has a path.
api.use("/", resolveTenant);

registerTenantRoutes(api);
registerImageKitRoutes(api);
registerWebSocketRoutes(api);
registerUserRoutes(api);
registerEventStoreRoutes(api);
registerLiveGameRoutes(api);

app.use(api.routes());
app.use(api.allowedMethods());

app.use(platformApi.routes());
app.use(platformApi.allowedMethods());

// Temporary: shows how the host gives the address of the caller. Removed before review.
app.use((context) => {
  if (context.request.url.pathname !== "/ip-check") return;
  const headers = [...context.request.headers].filter(([name]) => /forward|real-ip|client-ip|connecting/.test(name));
  context.response.body = { ip: context.request.ip, headers };
});
