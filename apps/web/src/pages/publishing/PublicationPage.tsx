import { useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Badge } from "../../components/Badge.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { usePublication } from "../../lib/publishing.ts";
import { STATUS_LABELS, STATUS_TONES } from "./platformLabels.ts";

/** A listing's page: its title and status until Step 9 fills in its texts and fields. */
export function PublicationPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const { t } = useTranslation();
  const { data } = usePublication(id);
  if (!data) return null;
  return (
    <PageHeader
      title={data.title}
      description={<Badge tone={STATUS_TONES[data.status]}>{t(STATUS_LABELS[data.status])}</Badge>}
      backTo={{ to: "/publishing" }}
    />
  );
}
