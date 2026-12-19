import { BUILT_IN_RIGHTS, BUILT_IN_ROLE_IDS, type Role } from "@3d-maker-suite/core";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Combobox } from "../../components/Combobox.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SaveBar } from "../../components/SaveBar.tsx";
import { Switch } from "../../components/Switch.tsx";
import { useMyRole, useRights } from "../../lib/auth.ts";
import { useRoleActions, useRoles } from "../../lib/users.ts";
import { AlertKindsEditor } from "./AlertKindsEditor.tsx";
import { type Rights, RightsEditor, same } from "./RightsEditor.tsx";
import { useRoleError } from "./RolesSection.tsx";

type Draft = Rights & { name: string; disabled: boolean; alertKinds: Role["alertKinds"] };

function RoleForm({ role, roles }: { role: Role | null; roles: Role[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const own = useRights();
  const mine = useMyRole();
  const { create, patch } = useRoleActions();
  const errorText = useRoleError();
  const initial: Draft = role
    ? {
        name: role.name,
        disabled: role.disabled,
        permissions: role.permissions,
        projectRights: role.projectRights,
        alertKinds: role.alertKinds,
      }
    : { name: "", disabled: false, alertKinds: {}, ...BUILT_IN_RIGHTS.viewer };
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(false);
  const fixed = role?.builtIn === "admin";
  // The Admin role's alerts change too, by Admin-role users only (6.6.0 Step 18).
  const alertsFixed = fixed && !own?.admin;
  const dirty = !same(draft, initial);
  const save = role ? patch : create;

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        // The Admin role sends its alert kinds only: its rights stay fixed (6.6.0 Step 18).
        if (role)
          patch.mutate(
            fixed ? { id: role.id, alertKinds: draft.alertKinds } : { id: role.id, ...draft },
            { onSuccess: () => setSaved(true) },
          );
        else
          create.mutate(draft, {
            onSuccess: (r) =>
              navigate({
                to: "/users/roles/$id",
                params: { id: r.id },
                replace: true,
                ignoreBlocker: true,
              }),
          });
      }}
    >
      <section className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 sm:p-5">
        <FormField label={t("users:roles.fields.name")}>
          {(p) => (
            <input
              {...p}
              required
              maxLength={100}
              disabled={fixed}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className={inputClass}
            />
          )}
        </FormField>
        {!role && (
          <FormField
            label={t("users:roles.fields.copyFrom")}
            hint={t("users:roles.fields.copyHint")}
          >
            {(p) => (
              <Combobox
                {...p}
                defaultValue={BUILT_IN_ROLE_IDS.viewer}
                options={roles.map((r) => ({ value: r.id, label: r.name }))}
                onChange={(id) => {
                  const from = roles.find((r) => r.id === id);
                  if (from)
                    setDraft({
                      ...draft,
                      permissions: from.permissions,
                      projectRights: from.projectRights,
                      alertKinds: from.alertKinds,
                    });
                }}
              />
            )}
          </FormField>
        )}
        {!fixed && role?.id !== mine?.id && (
          <div className="sm:col-span-2">
            <Switch
              label={t("users:roles.fields.enabled")}
              checked={!draft.disabled}
              onChange={(e) => setDraft({ ...draft, disabled: !e.target.checked })}
            />{" "}
            <HintIcon text={t("users:roles.fields.enabledHint")} />
          </div>
        )}
        {fixed && <p className="text-muted sm:col-span-2">{t("users:roles.adminFixed")}</p>}
      </section>
      <RightsEditor
        base={draft}
        own={own}
        disabled={fixed}
        onChange={(group, key, v) => setDraft({ ...draft, [group]: { ...draft[group], [key]: v } })}
      />
      <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
        <div className="mb-1 flex items-center gap-1.5">
          <h2 className="text-base font-semibold">{t("users:alerts.title")}</h2>
          <HintIcon text={t("users:alerts.roleHint")} />
        </div>
        <AlertKindsEditor
          permissions={draft.permissions}
          value={draft.alertKinds}
          disabled={alertsFixed}
          onChange={(alertKinds) => setDraft({ ...draft, alertKinds })}
        />
      </section>
      {!alertsFixed && (
        <SaveBar
          dirty={dirty}
          busy={save.isPending}
          status={
            save.isError ? (
              <span className="text-bad">{errorText(save.error)}</span>
            ) : saved && !dirty ? (
              t("common:saveBar.saved")
            ) : undefined
          }
        />
      )}
    </form>
  );
}

/** A role's name, state and rights (users.manage only); `/users/roles/new` adds one. */
export function RoleEditPage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id?: string };
  const roles = useRoles(true);
  const role = id ? roles.data?.find((r) => r.id === id) : null;
  const title = role ? role.name : id ? t("users:roles.titleFallback") : t("users:roles.add");

  return (
    <>
      <PageHeader title={title} backTo={{ to: "/settings/users/roles" }} />
      {roles.isError && (
        <p role="alert" className="text-bad">
          {t("users:list.errors.generic")}
        </p>
      )}
      {roles.data && role === undefined && <ItemMissing back="/settings/users/roles" />}
      {roles.data && role !== undefined && (
        // Re-mounted per role, so the form starts from what is stored.
        <RoleForm key={role?.id ?? "new"} role={role} roles={roles.data} />
      )}
    </>
  );
}
