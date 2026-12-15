import { type AddressField, type Client, type Discounts, NO_DISCOUNTS } from "@3d-maker-suite/core";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { DiscountFields } from "../../components/DiscountFields.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SaveBar, useBack, useFormDirty } from "../../components/SaveBar.tsx";
import { ApiError } from "../../lib/api.ts";
import { useClient, useSaveClient } from "../../lib/clients.ts";

// The API's `client_<field>_taken` codes, with the message keys written out for `pnpm i18n:check`.
const TAKEN = {
  client_vat_taken: ["vat", "clients:form.taken.vat"],
  client_mobile_taken: ["mobile", "clients:form.taken.mobile"],
  client_email_taken: ["email", "clients:form.taken.email"],
} as const;

/**
 * Create (no `client`) or edit. With `onSaved` (a dialog) it hands the client back instead of
 * leaving the page, with the dialog's Save and Cancel; on a page, the save bar.
 */
export function ClientForm({
  client,
  onSaved,
  onCancel,
}: {
  client?: Client;
  onSaved?: (client: Client) => void;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const back = useBack();
  const form = useFormDirty();
  const save = useSaveClient(client?.id);
  const [discounts, setDiscounts] = useState<Discounts>(client?.discounts ?? NO_DISCOUNTS);
  const taken =
    save.error instanceof ApiError ? TAKEN[save.error.code as keyof typeof TAKEN] : undefined;
  const error = (field: string) => (taken?.[0] === field ? t(taken[1]) : undefined);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body = { ...fields, discounts };
    // mutateAsync, not mutate's onSuccess: the save refetches the row and the edit page remounts
    // this form (key=updatedAt), which drops mutate-level callbacks.
    save
      .mutateAsync(body as never)
      .then((saved) =>
        onSaved
          ? onSaved(saved)
          : navigate({ to: "/clients/$id", params: { id: saved.id }, ignoreBlocker: true }),
      )
      .catch(() => {}); // errors show via save.error
  };

  const input = (
    name: "name" | "mobile" | "vat" | "email" | AddressField,
    label: string,
    props: React.ComponentProps<"input"> = {},
  ) => (
    <FormField label={label} error={error(name)}>
      {(p) => (
        <input
          {...p}
          {...props}
          name={name}
          className={inputClass}
          defaultValue={client?.[name] ?? ""}
        />
      )}
    </FormField>
  );

  return (
    <form ref={form.ref} onSubmit={onSubmit} className="grid gap-4 sm:max-w-md">
      {input("name", t("clients:form.name"), { required: true })}
      {input("mobile", t("clients:form.mobile"), { required: true, type: "tel" })}
      {input("vat", t("clients:form.vat"))}
      {input("email", t("clients:form.email"), { type: "email" })}
      {input("addressLine1", t("clients:form.addressLine1"))}
      {input("addressLine2", t("clients:form.addressLine2"))}
      <div className="grid gap-4 sm:grid-cols-2">
        {input("postalCode", t("clients:form.postalCode"))}
        {input("city", t("clients:form.city"))}
      </div>
      {input("country", t("clients:form.country"))}
      <FormField label={t("clients:form.notes")}>
        {(p) => (
          <textarea
            {...p}
            name="notes"
            className={`${inputClass} h-20 py-2`}
            defaultValue={client?.notes ?? ""}
          />
        )}
      </FormField>
      <fieldset className="grid gap-2 border-t border-border pt-4">
        <legend className="float-left font-medium">
          {t("clients:form.discount")} <HintIcon text={t("clients:form.discountHint")} />
        </legend>
        <DiscountFields value={discounts} onChange={setDiscounts} />
        {/* Held in state; here so the save bar sees a change. */}
        <input type="hidden" value={JSON.stringify(discounts)} name="discounts" />
      </fieldset>
      {save.isError && !taken && (
        <p role="alert" className="text-bad">
          {t("clients:form.saveError")}
        </p>
      )}
      {onSaved ? (
        <div className="flex gap-2">
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {t("clients:form.save")}
          </Button>
          <Button onClick={onCancel}>{t("common:actions.cancel")}</Button>
        </div>
      ) : (
        <SaveBar
          dirty={form.dirty}
          busy={save.isPending}
          isNew={!client}
          saveLabel={t("clients:form.save")}
          onCancel={back}
        />
      )}
    </form>
  );
}

export function ClientCreatePage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t("clients:form.addTitle")} backTo={{ to: "/clients" }} />
      <ClientForm />
    </>
  );
}

export function ClientEditPage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data, isError } = useClient(id);
  if (isError) return <ItemMissing back="/clients" />;
  if (!data) return null;
  return (
    <>
      <PageHeader
        title={t("clients:form.editTitle")}
        backTo={{ to: "/clients/$id", params: { id } }}
      />
      <ClientForm key={data.updatedAt} client={data} />
    </>
  );
}
