import React from "react";
import { SkimoreClient } from "./clients/skimore-client";
import { GuestClient } from "./clients/guest-client";
import { OptioClient } from "./clients/optio-client";
import { LocalDevClient } from "./clients/local-dev-client";
import { OVERRIDE_THEME_KEY } from "../../wrappers/theme-provider";
import { DeepinsightClient } from "./clients/deepinsight";
import { getTenant, storageKey } from "../tenant/tenant";

export enum Theme {
  DEFAULT = "default",
  HALLOWEEN = "halloween",
  EASTER = "easter",
  STEALTH = "stealth",
  CLIENT_SKIMORE = "skimore",
  CLIENT_DEEPINSIGHT = "deepinsight",
  CLIENT_OPTIO = "optio",
}

export abstract class ClientConfig {
  id: string | undefined;
  name: string;
  theme: Theme;
  logo: React.ReactElement;
  snow: boolean;
  title: string;
  favicon: string;
  gameLimitForRanked: number;

  protected constructor(data: {
    id?: string;
    name: string;
    theme: Theme;
    logo: React.ReactElement;
    snow?: boolean;
    title: string;
    favicon: string;
    gameLimitForRanked: number;
  }) {
    this.id = data.id;
    this.name = data.name;
    this.theme = data.theme;
    this.logo = data.logo;
    this.snow = data.snow ?? false;
    this.title = data.title;
    this.favicon = data.favicon;
    this.gameLimitForRanked = data.gameLimitForRanked;
  }
}

/** The look that is in the code, for example the logo. A tenant without its own look gets the guest look. */
function createClient(name: string | undefined): ClientConfig {
  switch (name) {
    case "local":
      return new LocalDevClient();
    case "optio":
      return new OptioClient();
    case "skimore":
      return new SkimoreClient();
    case "deepinsight":
      return new DeepinsightClient();
    default:
      return new GuestClient();
  }
}

/** Returns a new object on each call, because TennisTable can change the game limit of its copy. */
export function getClientConfig(): ClientConfig {
  const tenant = getTenant();
  if (!tenant) {
    return createClient(process.env.REACT_APP_CLIENT);
  }

  const { slug, name, title, favicon, gameLimitForRanked } = tenant;
  const theme = Object.values(Theme).find((theme) => theme === tenant.theme) ?? Theme.DEFAULT;
  return { ...createClient(slug), id: slug, name, title, favicon, gameLimitForRanked, theme };
}

export function themeOrOverrideTheme(theme: Theme): Theme {
  const overrideTheme = window.localStorage.getItem(storageKey(OVERRIDE_THEME_KEY))?.replaceAll('"', "");
  if (overrideTheme) {
    return overrideTheme as Theme;
  }

  return theme;
}
