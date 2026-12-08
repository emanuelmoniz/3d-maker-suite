import type {
  DocumentTemplateInput,
  DocumentTemplateRow,
  EmailTemplateInput,
  EmailTemplateRow,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";

// The document and email templates' own API (6.5.0 Step 2): each change saves on its own.

const PATHS = { document: "/api/document-templates", email: "/api/email-templates" } as const;
type Kind = keyof typeof PATHS;
interface Types {
  document: { row: DocumentTemplateRow; input: DocumentTemplateInput };
  email: { row: EmailTemplateRow; input: EmailTemplateInput };
}

const keyOf = (kind: Kind) => [`${kind}-templates`];

function useTemplates<K extends Kind>(kind: K, enabled = true) {
  return useQuery({
    queryKey: keyOf(kind),
    queryFn: () => api<Types[K]["row"][]>("GET", PATHS[kind]),
    enabled,
  });
}

/** Every document template, built-ins included (Quotes Read). */
export const useDocumentTemplates = (enabled?: boolean) => useTemplates("document", enabled);
/** Every email template, built-ins included (Settings → Emails' right). */
export const useEmailTemplates = (enabled?: boolean) => useTemplates("email", enabled);

function useTemplateActions<K extends Kind>(kind: K) {
  const qc = useQueryClient();
  const path = PATHS[kind];
  type Row = Types[K]["row"];
  // A quote's Send window lists the email templates; a quote's document uses a template.
  const refresh = () =>
    Promise.all(
      [keyOf(kind), ["costs", "quotes"]].map((k) => qc.invalidateQueries({ queryKey: k })),
    );
  return {
    create: useMutation({
      mutationFn: (body: Types[K]["input"]) => api<Row>("POST", path, body),
      onSuccess: refresh,
    }),
    patch: useMutation({
      mutationFn: ({ id, ...body }: Partial<Types[K]["input"]> & { id: string }) =>
        api<Row>("PATCH", `${path}/${id}`, body),
      onSuccess: refresh,
    }),
    makeDefault: useMutation({
      mutationFn: (id: string) => api<Row>("POST", `${path}/${id}/default`),
      onSuccess: refresh,
    }),
    reset: useMutation({
      mutationFn: (id: string) => api<Row>("POST", `${path}/${id}/reset`),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api("DELETE", `${path}/${id}`),
      onSuccess: refresh,
    }),
  };
}

export const useDocumentTemplateActions = () => useTemplateActions("document");
export const useEmailTemplateActions = () => useTemplateActions("email");
export type TemplateActions = ReturnType<
  typeof useDocumentTemplateActions | typeof useEmailTemplateActions
>;
