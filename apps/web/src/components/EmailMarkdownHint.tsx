import { Trans } from "react-i18next";

/** The Markdown an email message takes, each example set apart as something to type. */
export function EmailMarkdownHint({ id }: { id: string }) {
  return (
    <p id={id} className="text-muted">
      <Trans
        i18nKey="emails:markdownHint"
        components={{
          c: <code className="rounded bg-surface-2 px-1 font-mono text-sm whitespace-nowrap" />,
        }}
      />
    </p>
  );
}
