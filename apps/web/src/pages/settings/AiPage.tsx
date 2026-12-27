import type {
  AiConnection,
  AiProtocol,
  AiTestResult,
  IntegrationErrorCode,
} from "@3d-maker-suite/core";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox, type ComboOption } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { DataTable } from "../../components/DataTable.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { SavePage } from "../../components/SaveBar.tsx";
import { Section } from "../../components/Section.tsx";
import { Switch } from "../../components/Switch.tsx";
import {
  type AiConnectionForm,
  useAiConnections,
  useAiModels,
  useDeleteAiConnection,
  useMakeAiDefault,
  useSaveAiConnection,
  useTestAiConnection,
} from "../../lib/ai.ts";
import { ApiError } from "../../lib/api.ts";
import { usePrefsDraft } from "../../lib/preferences.ts";
import { ERRORS } from "./integrationLabels.ts";

const PROTOCOLS: { value: AiProtocol; label: string }[] = [
  { value: "openai", label: "ai:types.openai" },
  { value: "anthropic", label: "ai:types.claude" },
];
const protocolLabel = (p: AiProtocol) => PROTOCOLS.find((x) => x.value === p)?.label ?? "";
/** What an empty Address takes when its type is picked. */
const DEFAULT_ADDRESS: Record<AiProtocol, string> = {
  openai: "http://localhost:11434/v1",
  anthropic: "https://api.anthropic.com",
};

const isKeyNeeded = (e: unknown) => e instanceof ApiError && e.code === "key_needed";

/**
 * The add and edit dialog (ADR-0031, Step 2): the type fills the address when it is empty or still
 * the other type's, the key stays empty when one is saved (**Remove key** takes it), and the model
 * comes from **Load models** or free text when the list can't be read. **Test connection** asks one
 * short question; a 400 `key_needed` shows under Key.
 */
function ConnectionDialog({
  connection,
  onClose,
}: {
  connection: AiConnection | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(connection?.name ?? "");
  const [protocol, setProtocol] = useState<AiProtocol>(connection?.protocol ?? "openai");
  const [address, setAddress] = useState(connection?.baseUrl ?? "");
  const [model, setModel] = useState(connection?.model ?? "");
  const [readsImages, setReadsImages] = useState(connection?.readsImages ?? false);
  const [key, setKey] = useState("");
  const [removeKey, setRemoveKey] = useState(false);
  const [models, setModels] = useState<string[] | undefined>(undefined);
  const [testResult, setTestResult] = useState<AiTestResult | null>(null);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);

  const save = useSaveAiConnection(connection?.id);
  const test = useTestAiConnection();
  const loadModels = useAiModels();
  const errorText = (code: string) =>
    t(ERRORS[code as IntegrationErrorCode] ?? "integrations:errors.unknown");

  const pickProtocol = (next: AiProtocol) => {
    if (!address || address === DEFAULT_ADDRESS[protocol]) setAddress(DEFAULT_ADDRESS[next]);
    setProtocol(next);
  };
  /** The form's values for a test or a models list: the typed key, else the stored one. */
  const probe = () => ({
    id: connection?.id,
    protocol,
    baseUrl: address,
    model,
    apiKey: key.trim() || undefined,
  });
  const runTest = () => {
    setTestResult(null);
    test.mutate(probe(), {
      onSuccess: setTestResult,
      onError: (e) => isKeyNeeded(e) && setKeyError(t("ai:keyNeeded")),
    });
  };
  const runModels = () => {
    setModelsError(null);
    // The models list takes no model; an empty one is left out, not sent as "".
    loadModels.mutate(
      { ...probe(), model: model.trim() || undefined },
      {
        onSuccess: (result) => {
          if (result.status !== "ok") return setModelsError(errorText(result.code));
          setModels(result.models);
          if (!result.models.includes(model)) setModel("");
        },
        onError: (e) =>
          isKeyNeeded(e) ? setKeyError(t("ai:keyNeeded")) : setModelsError(t("ai:failed")),
      },
    );
  };
  const submit = () => {
    setKeyError(null);
    const body: AiConnectionForm = {
      name: name.trim(),
      protocol,
      baseUrl: address.trim(),
      model: model.trim(),
      readsImages,
    };
    if (removeKey) body.apiKey = null;
    else if (key.trim()) body.apiKey = key.trim();
    save.mutate(body, {
      onSuccess: onClose,
      onError: (e) => isKeyNeeded(e) && setKeyError(t("ai:keyNeeded")),
    });
  };

  const modelOptions: ComboOption[] = (models ?? []).map((m) => ({ value: m, label: m }));
  const hasKey = !!connection?.hasKey;
  return (
    <FormDialog
      open
      title={connection ? t("ai:edit") : t("ai:add")}
      busy={save.isPending}
      submitDisabled={!name.trim() || !address.trim() || !model.trim()}
      error={save.isError && !keyError ? t("settings:saveError") : undefined}
      onSubmit={submit}
      onCancel={onClose}
    >
      <FormField label={t("ai:fields.name")}>
        {(p) => (
          <input
            {...p}
            required
            maxLength={60}
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </FormField>
      <FormField label={t("ai:fields.type")}>
        {(p) => (
          <Combobox
            {...p}
            value={protocol}
            onChange={(v) => pickProtocol(v as AiProtocol)}
            options={PROTOCOLS.map((x) => ({ value: x.value, label: t(x.label) }))}
          />
        )}
      </FormField>
      <FormField label={t("ai:fields.address")} hint={t("ai:addressHint")}>
        {(p) => (
          <input
            {...p}
            required
            className={inputClass}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        )}
      </FormField>
      <FormField
        label={t("ai:fields.key")}
        note={removeKey ? t("ai:keyRemoved") : hasKey ? t("ai:keyKept") : undefined}
        error={keyError ?? undefined}
      >
        {(p) => (
          <div className="flex gap-2">
            <input
              {...p}
              type="password"
              disabled={removeKey}
              className={inputClass}
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            {hasKey && (
              <Button
                type="button"
                variant="ghost"
                className="shrink-0"
                onClick={() => setRemoveKey((v) => !v)}
              >
                {removeKey ? t("ai:keepKey") : t("ai:removeKey")}
              </Button>
            )}
          </div>
        )}
      </FormField>
      <FormField label={t("ai:fields.model")} error={modelsError ?? undefined}>
        {(p) => (
          <div className="flex gap-2">
            <Combobox
              {...p}
              value={model}
              onChange={setModel}
              options={modelOptions}
              free={!models}
              required
              className={inputClass}
            />
            <Button
              type="button"
              busy={loadModels.isPending}
              className="shrink-0"
              onClick={runModels}
            >
              {t("ai:loadModels")}
            </Button>
          </div>
        )}
      </FormField>
      <Switch
        label={t("ai:readsImages")}
        checked={readsImages}
        onChange={(e) => setReadsImages(e.target.checked)}
      />
      <div className="grid gap-2">
        <Button
          type="button"
          busy={test.isPending}
          disabled={!model.trim() || !address.trim()}
          onClick={runTest}
        >
          {t("ai:test")}
        </Button>
        {testResult && (
          <p className={testResult.status === "ok" ? "text-ok" : "text-bad"}>
            {testResult.status === "ok" ? t("ai:testOk") : errorText(testResult.code)}
          </p>
        )}
      </div>
    </FormDialog>
  );
}

const badge = "rounded-full border border-border px-2 text-xs text-muted";

/**
 * Settings → AI (ADR-0031, Step 2): the **AI help** switch in the page's Save, and the
 * **Connections** table below it. **Runs** says where the model runs, from `local` (a label, never
 * access); the key is never in the table, only **Edit**, **Make default** and **Delete**.
 */
export function AiPage() {
  const { t } = useTranslation();
  const prefs = usePrefsDraft();
  const list = useAiConnections();
  const makeDefault = useMakeAiDefault();
  const remove = useDeleteAiConnection();
  const [editing, setEditing] = useState<AiConnection | "new" | null>(null);
  const [removing, setRemoving] = useState<AiConnection | null>(null);

  if (list.isError)
    return (
      <p role="alert" className="text-bad">
        {t("settings:loadError")}
      </p>
    );
  if (!prefs.values || !list.data) return null;

  return (
    <SavePage dirty={prefs.dirty} onSave={prefs.save}>
      {prefs.mutation.isError && (
        <p role="alert" className="text-bad">
          {t("settings:saveError")}
        </p>
      )}
      <div>
        <Switch
          label={t("ai:enabled")}
          hint={t("ai:enabledHint")}
          checked={!!prefs.values.aiEnabled}
          onChange={(e) => prefs.set({ aiEnabled: e.target.checked })}
        />
      </div>
      <Section
        title={t("ai:connections")}
        action={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden />
            {t("ai:add")}
          </Button>
        }
      >
        <DataTable
          label={t("ai:connections")}
          rows={list.data}
          rowKey={(c) => c.id}
          columns={[
            {
              id: "name",
              header: t("ai:columns.name"),
              title: true,
              cell: (c) => <span className="wrap-anywhere">{c.name}</span>,
              sortValue: (c) => c.name.toLowerCase(),
              filterValue: (c) => c.name,
            },
            {
              id: "protocol",
              header: t("ai:columns.type"),
              cell: (c) => t(protocolLabel(c.protocol)),
              sortValue: (c) => t(protocolLabel(c.protocol)).toLowerCase(),
              filterValue: (c) => t(protocolLabel(c.protocol)),
              filterOptions: PROTOCOLS.map((x) => ({ value: x.value, label: t(x.label) })),
            },
            {
              id: "model",
              header: t("ai:columns.model"),
              cell: (c) => <span className="wrap-anywhere">{c.model}</span>,
              sortValue: (c) => c.model.toLowerCase(),
              filterValue: (c) => c.model,
            },
            {
              id: "address",
              header: t("ai:columns.address"),
              cell: (c) => <span className="wrap-anywhere">{c.baseUrl}</span>,
              sortValue: (c) => c.baseUrl.toLowerCase(),
              filterValue: (c) => c.baseUrl,
            },
            {
              id: "runs",
              header: t("ai:columns.runs"),
              cell: (c) => t(c.local ? "ai:local" : "ai:cloud"),
              sortValue: (c) => t(c.local ? "ai:local" : "ai:cloud").toLowerCase(),
              filterValue: (c) => t(c.local ? "ai:local" : "ai:cloud"),
              filterOptions: [
                { value: "local", label: t("ai:local") },
                { value: "cloud", label: t("ai:cloud") },
              ],
            },
            {
              id: "default",
              header: t("ai:columns.default"),
              cell: (c) => c.isDefault && <span className={badge}>{t("ai:default")}</span>,
              sortValue: (c) => (c.isDefault ? 0 : 1),
            },
            {
              id: "actions",
              header: t("common:table.actions"),
              rowActions: "row",
              cell: (c) => (
                <>
                  <Button variant="ghost" onClick={() => setEditing(c)}>
                    {t("ai:actions.edit")}
                  </Button>
                  {!c.isDefault && (
                    <Button
                      variant="ghost"
                      busy={makeDefault.isPending}
                      onClick={() => makeDefault.mutate(c.id)}
                    >
                      {t("ai:actions.makeDefault")}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => {
                      remove.reset();
                      setRemoving(c);
                    }}
                  >
                    {t("ai:actions.delete")}
                  </Button>
                </>
              ),
            },
          ]}
        />
      </Section>
      {editing && (
        <ConnectionDialog
          connection={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={!!removing}
        destructive
        busy={remove.isPending}
        title={t("ai:deleteTitle", { name: removing?.name ?? "" })}
        description={t("ai:deleteBody")}
        confirmLabel={t("ai:actions.delete")}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })
        }
      />
    </SavePage>
  );
}
