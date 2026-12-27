import { Application, Router } from "oak";
import { oakCors } from "cors";
import { registerUserRoutes } from "./user/user.routes.ts";
import { registerWebSocketRoutes } from "./web-socket/web-socket.routs.ts";
import { registerEventStoreRoutes } from "./event-store/event-store.routes.ts";
import { registerImageKitRoutes } from "./image-kit/image-kit.routes.ts";
import { registerLiveGameRoutes } from "./live-game/live-game.routes.ts";
import { registerTenantRoutes } from "./tenant/tenant.routes.ts";
import { officesApi } from "./tenant/offices.routes.ts";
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

app.use(officesApi.routes());
app.use(officesApi.allowedMethods());

app.use(platformApi.routes());
app.use(platformApi.allowedMethods());
