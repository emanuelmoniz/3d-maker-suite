import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Tabs } from "../components/Tabs.tsx";
import { meQuery } from "../lib/auth.ts";
import { RolesSection } from "./settings/RolesSection.tsx";
import { UsersSection } from "./settings/UsersSection.tsx";

/**
 * The Users and roles tab of Settings (`users.manage`, checked by `SettingsShell`): Users and
 * Roles, a tab each; while no account exists, only the first-admin offer.
 */
export function UsersPage({ tab }: { tab: "users" | "roles" }) {
  const { t } = useTranslation();
  const me = useQuery(meQuery);
  if (!me.data) return null;
  if (!me.data.user) return <UsersSection />;
  return (
    <>
      <Tabs
        label={t("users:tabs.label")}
        items={[
          { to: "/settings/users", label: t("users:tabs.users"), exact: true },
          { to: "/settings/users/roles", label: t("users:tabs.roles") },
        ]}
      />
      {tab === "roles" ? <RolesSection /> : <UsersSection />}
    </>
  );
}
