import type {
  CleanEmailAction,
  EmailsImportResult,
  ResendEmailInput,
  SentEmailDetail,
  SentEmailStats,
  SentEmailSummary,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListQuery } from "../components/DataTable.tsx";
import { ApiError, api, uploadWithProgress } from "./api.ts";
import { useListPage } from "./list.ts";

/** What changes how a list shows, not what it lists (6.6.0 Step 27c). */
const VIEW_ONLY = ["page", "pageSize", "sort"];

/** The query without page and sort: what the statistics and cleaning share with the table. */
export const filtersOf = (query: ListQuery): ListQuery =>
  Object.fromEntries(Object.entries(query).filter(([k]) => !VIEW_ONLY.includes(k)));

/** The email history, a page at a time. */
export const useSentEmails = (query: ListQuery) =>
  useListPage<SentEmailSummary>(["emails", "list"], "/api/emails", query);

/** One sent email as it was sent: its message, its files and what it was for (6.6.0 Step 27d). */
export const useSentEmail = (id: string) =>
  useQuery({
    queryKey: ["emails", "detail", id],
    queryFn: () => api<SentEmailDetail>("GET", `/api/emails/${id}`),
  });

/** One of the email's files, which the browser saves under its own name. */
export const attachmentUrl = (emailId: string, attachmentId: string) =>
  `/api/emails/${emailId}/attachments/${attachmentId}`;

/** Sends the same message and files again, to the recipients given here (6.6.0 Step 27d). */
export function useResendEmail(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ResendEmailInput) =>
      api<SentEmailSummary>("POST", `/api/emails/${id}/resend`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["emails"] }),
  });
}

/** The exported `.zip` as it arrives: what isn't here is added, nothing is sent (6.7.0 Step 5c). */
export function useImportEmails(onProgress: (fraction: number) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) =>
      uploadWithProgress<EmailsImportResult>(
        "POST",
        "/api/emails/import",
        file,
        "application/zip",
        onProgress,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["emails"] }),
  });
}

/** What the filtered emails hold, and how many each clean action would touch. */
export const useSentEmailStats = (query: ListQuery) => {
  const filters = filtersOf(query);
  return useQuery({
    queryKey: ["emails", "stats", filters],
    queryFn: () => api<SentEmailStats>("GET", `/api/emails/stats?${new URLSearchParams(filters)}`),
  });
};

/** A clean action on every email the filters match, on all pages. `expected` guards against a
 * change in between: the server refuses when the count moved (409 `emails_changed`). */
export function useCleanEmails(query: ListQuery) {
  const qc = useQueryClient();
  const filters = filtersOf(query);
  return useMutation({
    mutationFn: (v: { action: CleanEmailAction; expected: number }) =>
      api<{ cleaned: number }>("POST", `/api/emails/clean?${new URLSearchParams(filters)}`, v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["emails"] }),
    // The count moved in between: refresh so the dialog can show the new one and ask again.
    onError: (err) => {
      if (err instanceof ApiError && err.code === "emails_changed")
        qc.invalidateQueries({ queryKey: ["emails"] });
    },
  });
}
