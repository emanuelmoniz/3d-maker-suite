import type { AlertKinds, Delivery } from "@3d-maker-suite/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SavePage, useSavePart } from "../../components/SaveBar.tsx";
import { cardGrid, Section } from "../../components/Section.tsx";
import { Switch } from "../../components/Switch.tsx";
import { useMe, useMyRole, useRights, useUpdateMe } from "../../lib/auth.ts";
import { useDelivery, useSaveDelivery, useTestDelivery } from "../../lib/users.ts";
import { AccountSection } from "./AccountSection.tsx";
import { AlertKindsEditor } from "./AlertKindsEditor.tsx";

type DeliveryDraft = { email: boolean; emailTo: string; ntfyTopic: string; ntfyToken: string };

/** Where my alerts go: saved with the page; Send test sends what is saved. */
function DeliveryForm({ delivery, email }: { delivery: Delivery; email: string }) {
  const { t } = useTranslation();
  const save = useSaveDelivery();
  const test = useTestDelivery();
  const start: DeliveryDraft = {
    email: delivery.email,
    emailTo: delivery.emailTo ?? "",
    ntfyTopic: delivery.ntfyTopic ?? "",
    ntfyToken: "",
  };
  const [draft, setDraft] = useState(start);
  const [clearToken, setClearToken] = useState(false);
  const dirty = clearToken || JSON.stringify(draft) !== JSON.stringify(start);
  const set = (patch: Partial<DeliveryDraft>) => setDraft({ ...draft, ...patch });
  useSavePart(dirty, () =>
    save.mutateAsync({
      email: draft.email,
      emailTo: draft.emailTo,
      ntfyTopic: draft.ntfyTopic,
      // Empty keeps the stored token; null removes it.
      ntfyToken: clearToken ? null : draft.ntfyToken,
    }),
  );

  return (
    <div className="grid gap-4">
      <HintIcon text={t("users:delivery.hint")} />
      <div>
        <Switch
          label={t("users:delivery.email")}
          checked={draft.email}
          onChange={(e) => set({ email: e.target.checked })}
        />
      </div>
      <FormField
        label={t("users:delivery.emailTo")}
        hint={t("users:delivery.emailToHint", { email })}
      >
        {(p) => (
          <input
            {...p}
            type="email"
            value={draft.emailTo}
            onChange={(e) => set({ emailTo: e.target.value })}
            placeholder={email}
            className={inputClass}
          />
        )}
      </FormField>
      <FormField label={t("users:delivery.ntfyTopic")} hint={t("users:delivery.ntfyTopicHint")}>
        {(p) => (
          <input
            {...p}
            value={draft.ntfyTopic}
            onChange={(e) => set({ ntfyTopic: e.target.value })}
            maxLength={64}
            pattern="[\-\w]*"
            autoComplete="off"
            className={inputClass}
          />
        )}
      </FormField>
      <FormField
        label={t("users:delivery.ntfyToken")}
        hint={t(delivery.ntfyTokenSet ? "users:delivery.tokenSet" : "users:delivery.tokenHint")}
      >
        {(p) => (
          <input
            {...p}
            type="password"
            autoComplete="off"
            disabled={clearToken}
            maxLength={200}
            value={draft.ntfyToken}
            onChange={(e) => set({ ntfyToken: e.target.value })}
            className={inputClass}
          />
        )}
      </FormField>
      {delivery.ntfyTokenSet && (
        <Switch
          label={t("users:delivery.removeToken")}
          checked={clearToken}
          onChange={(e) => setClearToken(e.target.checked)}
        />
      )}
      {save.isError && (
        <p role="alert" className="text-bad">
          {t("users:account.error")}
        </p>
      )}
      {test.data && (
        <p role="status" className="text-muted">
          {test.data.length
            ? test.data
                .map((r) =>
                  t(r.ok ? "users:delivery.testOk" : "users:delivery.testFailed", {
                    channel: r.channel === "email" ? t("users:delivery.email") : "ntfy",
                  }),
                )
                .join(" ")
            : t("users:delivery.testNone")}
        </p>
      )}
      {test.isError && (
        <p role="alert" className="text-bad">
          {t("users:account.error")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {/* A test sends to what is saved: with edits waiting, it would test the old places. */}
        <Button disabled={dirty || test.isPending} onClick={() => test.mutate()}>
          {t("users:delivery.test")}
        </Button>
        {dirty && <span className="text-muted">{t("common:saveBar.saveFirst")}</span>}
      </div>
    </div>
  );
}

/** My alerts: which alerts I get, over my role's (ADR-0016); saved with the page. */
function MyAlerts() {
  const { t } = useTranslation();
  const user = useMe();
  const role = useMyRole();
  const rights = useRights();
  const update = useUpdateMe();
  const [draft, setDraft] = useState<Partial<AlertKinds> | null>(null);
  const value = draft ?? user?.alertKinds ?? {};
  useSavePart(
    !!user && draft !== null && JSON.stringify(draft) !== JSON.stringify(user.alertKinds),
    () => update.mutateAsync({ alertKinds: value }).then(() => setDraft(null)),
  );
  if (!user || !rights) return null;
  return (
    <Section
      title={t("users:alerts.title")}
      id="alerts"
      hint={t("users:alerts.mineHint", { role: role?.name })}
    >
      <AlertKindsEditor
        permissions={rights.permissions}
        value={value}
        role={role?.alertKinds ?? {}}
        onChange={setDraft}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button disabled={!Object.keys(value).length} onClick={() => setDraft({})}>
          {t("users:alerts.resetAll")}
        </Button>
        {update.isError && (
          <span role="alert" className="text-bad">
            {t("users:account.error")}
          </span>
        )}
      </div>
    </Section>
  );
}

/**
 * My account: name and password, which alerts I get, and where notify alerts go. One Save for all
 * but the password, which Change password sets (6.4.0 Step 18b).
 */
export function MyAccountPage() {
  const { t } = useTranslation();
  const user = useMe();
  const rights = useRights();
  const delivery = useDelivery();

  return (
    <>
      <PageHeader title={t("users:account.title")} description={user?.email} />
      {!user || !rights ? (
        <p className="text-muted">{t("users:account.noAccounts")}</p>
      ) : (
        <SavePage>
          <div className={cardGrid}>
            <Section title={t("users:account.profile")}>
              <AccountSection />
            </Section>
            <Section title={t("users:delivery.title")} id="delivery">
              {delivery.data ? (
                <DeliveryForm
                  key={JSON.stringify(delivery.data)}
                  delivery={delivery.data}
                  email={user.email}
                />
              ) : delivery.isError ? (
                <p role="alert" className="text-bad">
                  {t("users:account.error")}
                </p>
              ) : null}
            </Section>
          </div>
          <MyAlerts />
        </SavePage>
      )}
    </>
  );
}
