import { Router } from "oak";
import { authService } from "../auth-service/auth-service.ts";
import { createTenant } from "./create-tenant.ts";
import { answerInputErrors, readBody, readCredentials, readSlug, readText } from "./tenant-input.ts";

/** The public sign-up of a new office. It needs no login. */
export const officesApi = new Router({ prefix: "/offices" });

officesApi.post("/", answerInputErrors, async (context) => {
  const body = await readBody(context);
  const slug = readSlug(body);
  const name = readText(body, "name");
  const admin = readCredentials(body);

  const tenant = await createTenant(
    slug,
    { name, title: "Tennis🏆💔Table", favicon: "🏓", theme: "default", gameLimitForRanked: 5 },
    admin,
  );
  context.response.status = 201;
  context.response.body = {
    slug,
    name,
    token: await authService.createJwt(tenant.id, { username: admin.username, role: "admin" }),
  };
});
