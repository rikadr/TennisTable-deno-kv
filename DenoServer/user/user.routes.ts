import { Router } from "oak";
import { authService } from "../auth-service/auth-service.ts";
import { isAuthenticated, requireAuth } from "../auth-service/middleware.ts";
import type { TenantState } from "../tenant/tenant.ts";
import { getUser } from "./user.store.ts";

export const registerUserRoutes = (api: Router<TenantState>) => {
  api.post("/user/sign-up", async (context) => {
    const payload = (await context.request.body.json()) as { username: string; password: string };

    try {
      const { token } = await authService.signUp(context.state, payload.username, payload.password);

      context.response.body = { token };
    } catch (err) {
      context.response.status = 409;
      context.response.body = { error: (err as Error).message };
    }
  });

  api.get("/user/me", isAuthenticated, async (context) => {
    const user = authService.getUserFromRequest(context);
    const userData = await getUser(context.state.db, user.username);
    if (!userData) {
      context.response.status = 404;
      context.response.body = { error: "User not found" };
      return;
    }
    const { password: _password, ...safeUser } = userData;
    context.response.body = safeUser;
    return;
  });

  api.get("/user", isAuthenticated, requireAuth("user", "read"), async (context) => {
    const users = await authService.getAllUsers(context.state.db);
    context.response.body = { users };
  });

  api.post("/user/login", async (context) => {
    const payload = (await context.request.body.json()) as { username: string; password: string };

    try {
      const { token } = await authService.login(context.state, payload.username, payload.password);

      context.response.body = { token };
    } catch (err) {
      context.response.status = 401;
      context.response.body = { error: (err as Error).message };
    }
    return;
  });

  api.put("/user/:username/role", isAuthenticated, requireAuth("roles", "write"), async (context) => {
    const username = context.params.username;
    const payload = (await context.request.body.json()) as { role: string };

    const updated = await authService.setRole(context.state.db, { username, role: payload.role });

    context.response.status = 200;
    context.response.body = updated;
  });

  api.delete("/user/:username", isAuthenticated, requireAuth("user", "delete"), async (context) => {
    const username = context.params.username;
    await authService.deleteUser(context.state.db, username);
    context.response.status = 204;
  });
};
