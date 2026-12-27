import type { Publication, PublicationListItem, PublishPlatform } from "@3d-maker-suite/core";
import { useQuery } from "@tanstack/react-query";
import { moduleOn } from "../shell/nav.ts";
import { api } from "./api.ts";
import { usePreferences } from "./preferences.ts";

/** Every listing the caller can see, newest changed first (the API's order). */
export const usePublications = () =>
  useQuery({
    queryKey: ["publications", "list"],
    queryFn: () => api<PublicationListItem[]>("GET", "/api/publications"),
  });

export const usePublication = (id: string) =>
  useQuery({
    queryKey: ["publications", id],
    queryFn: () => api<Publication>("GET", `/api/publications/${id}`),
    enabled: !!id,
  });

/** The platforms as data (ADR-0032): their labels, checks and sources. */
export const usePlatforms = () =>
  useQuery({
    queryKey: ["publishing", "platforms"],
    queryFn: () => api<PublishPlatform[]>("GET", "/api/publications/platforms"),
  });

/** Whether the Publishing module shows (ADR-0032): off by default, so hidden while loading. */
export const usePublishingEnabled = () =>
  moduleOn(usePreferences().data?.values, "publishingEnabled");
