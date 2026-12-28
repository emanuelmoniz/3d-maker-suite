import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import type { BulkRow } from "./ArchiveActions.tsx";
import { Button } from "./Button.tsx";
import { ConfirmDialog } from "./ConfirmDialog.tsx";
import { SelectionBar, SelectionResult } from "./SelectionBar.tsx";

/**
 * The bar over a list whose rows can only be deleted, not archived (Settings → Tags, Publishing,
 * the bulk add list): one secondary **Delete N**, a confirm with the list's own `title` and
 * `description`, then one request each; the ones that failed stay ticked (`done`) and are named
 * under the result. `children`, more secondary buttons of the list, go before **Delete N**.
 */
export function DeleteBar({
  rows,
  clear,
  done,
  title,
  description,
  remove,
  busy,
  children,
}: {
  rows: BulkRow[];
  clear: () => void;
  /** The ids still selected: the ones the delete couldn't do. */
  done: (failed: string[]) => void;
  /** What the confirm asks: the list's own question and what deleting does. */
  title: string;
  description: string;
  /** Deletes each id with its own request; gives back the ids that failed. */
  remove: (ids: string[]) => Promise<string[]>;
  busy: boolean;
  /** More secondary buttons of the list, before **Delete N**. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [outcome, setOutcome] = useState<{ total: number; failed: BulkRow[] } | null>(null);
  const run = async () => {
    const failed = await remove(rows.map((r) => r.id));
    setAsking(false);
    setOutcome({ total: rows.length, failed: rows.filter((r) => failed.includes(r.id)) });
    done(failed);
  };
  return (
    <>
      <SelectionBar count={rows.length} onClear={clear}>
        {children}
        <Button onClick={() => setAsking(true)}>
          {t("common:bulk.actions.delete", { count: rows.length })}
        </Button>
      </SelectionBar>
      <SelectionResult open={!!outcome} onDismiss={() => setOutcome(null)}>
        {outcome && (
          <>
            <p className="font-medium">
              {t("common:bulk.deleted", {
                done: outcome.total - outcome.failed.length,
                total: outcome.total,
              })}
            </p>
            {outcome.failed.length > 0 && (
              <>
                <p>{t("common:bulk.failed", { count: outcome.failed.length })}</p>
                <ul className="grid max-h-60 gap-1 overflow-y-auto">
                  {outcome.failed.map((r) => (
                    <li key={r.id} className="wrap-anywhere">
                      {r.name}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </SelectionResult>
      <ConfirmDialog
        open={asking}
        destructive
        busy={busy}
        title={title}
        description={description}
        confirmLabel={t("common:archive.actions.delete")}
        onCancel={() => setAsking(false)}
        onConfirm={() => void run()}
      />
    </>
  );
}
