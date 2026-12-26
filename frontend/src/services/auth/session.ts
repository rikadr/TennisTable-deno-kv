import { storageKey } from "../../client/tenant/tenant";

export const JWT_TOKEN_NAME = "jwt-token";

export const session = {
  get token() {
    return localStorage.getItem(storageKey(JWT_TOKEN_NAME)) ?? undefined;
  },

  set token(value: string | undefined) {
    if (value === undefined) {
      localStorage.removeItem(storageKey(JWT_TOKEN_NAME));
    } else {
      localStorage.setItem(storageKey(JWT_TOKEN_NAME), value);
    }
  },

  get isAuthenticated() {
    const sessionData = this.sessionData;

    if (!sessionData || Date.now() > sessionData.expires.getTime()) {
      this.token = undefined;
      return false;
    }

    return true;
  },

  get sessionData() {
    if (this.token === undefined) {
      return undefined;
    }

    const parsed: { exp: number; role: string; username: string } = parseJwt(this.token);
    return {
      expires: new Date(parsed.exp * 1000),
      role: parsed.role,
      username: parsed.username,
    };
  },
};

export function parseJwt(token: string) {
  var base64Url = token.split(".")[1];
  var base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  var jsonPayload = decodeURIComponent(
    window
      .atob(base64)
      .split("")
      .map(function (c) {
        return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
      })
      .join(""),
  );

  return JSON.parse(jsonPayload);
}
