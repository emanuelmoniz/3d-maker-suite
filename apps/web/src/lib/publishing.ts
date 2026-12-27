import type {
  Publication,
  PublicationListItem,
  PublicationPatch,
  PublishPlatform,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

/** The listing's files and images as one zip, named after the project. */
export const publicationDownloadUrl = (id: string) => `/api/publications/${id}/download`;

/** The platforms as data (ADR-0032): their labels, checks and sources. */
export const usePlatforms = () =>
  useQuery({
    queryKey: ["publishing", "platforms"],
    queryFn: () => api<PublishPlatform[]>("GET", "/api/publications/platforms"),
  });

/** Whether the Publishing module shows (ADR-0032): off by default, so hidden while loading. */
export const usePublishingEnabled = () =>
  moduleOn(usePreferences().data?.values, "publishingEnabled");

/** The listings of one project (the list's own rows, filtered); the project page's section. */
export const usePublicationsOfProject = (projectId: string) =>
  (usePublications().data ?? []).filter((p) => p.projectId === projectId);

/** A listing on `platform` for each project that has none yet; refreshes the list. */
export const useCreatePublications = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { platform: string; projectIds: string[] }) =>
      api<{ created: string[]; skipped: string[] }>("POST", "/api/publications", v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["publications"] }),
  });
};

/** Saves a listing's fields (the form's Save); the listing comes back with its new checks. */
export const usePatchPublication = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fields: PublicationPatch) =>
      api<Publication>("PATCH", `/api/publications/${id}`, fields),
    onSuccess: (pub) => {
      qc.setQueryData(["publications", id], pub);
      qc.invalidateQueries({ queryKey: ["publications"] });
    },
  });
};

/** Marks the listing published now: its address (kept when left out) and its files' hashes. */
export const useMarkPublished = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { url?: string }) =>
      api<Publication>("POST", `/api/publications/${id}/published`, body),
    onSuccess: (pub) => {
      qc.setQueryData(["publications", id], pub);
      qc.invalidateQueries({ queryKey: ["publications"] });
    },
  });
};

/** Takes the published mark away and keeps the address. */
export const useUnmarkPublished = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Publication>("DELETE", `/api/publications/${id}/published`),
    onSuccess: (pub) => {
      qc.setQueryData(["publications", id], pub);
      qc.invalidateQueries({ queryKey: ["publications"] });
    },
  });
};

/** Deletes one listing (its texts, images and confirmations); the project stays. */
export const useRemovePublication = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api("DELETE", `/api/publications/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["publications"] }),
  });
};
