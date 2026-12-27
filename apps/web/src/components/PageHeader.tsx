import { wikiTarget } from "@3d-maker-suite/core";
import { type LinkProps, useRouterState } from "@tanstack/react-router";
import { createContext, type ReactNode, useContext } from "react";
import { withBreaks } from "../lib/breaks.tsx";
import { BackLink } from "./BackLink";
import { HelpLink } from "./HelpLink.tsx";
import { HintIcon } from "./HintIcon.tsx";

/**
 * Inside a page that has its own title (a tab of Settings): the header is one level down, and has
 * no Help icon, because the outer header's already opens the open tab's section.
 */
export const NestedPageHeader = createContext(false);

export function PageHeader({
  title,
  badge,
  description,
  hint,
  actions,
  backTo,
}: {
  title: string;
  /** Sits right next to the title, outside the heading (a status pill). */
  badge?: ReactNode;
  /** Content under the title: a value the page is about (an email, an uptime). */
  description?: ReactNode;
  /** Explains the page: shown behind the (i) icon next to the title (docs/design/hints.md). */
  hint?: ReactNode;
  actions?: ReactNode;
  /** Fallback route for the back link, used when there is no in-app history. */
  backTo?: { to: LinkProps["to"]; params?: Record<string, string> };
}) {
  const nested = useContext(NestedPageHeader);
  // The open page's route, as the route map (packages/core/src/wikiRoutes.ts) writes it.
  const route = useRouterState({ select: (s): string | undefined => s.matches.at(-1)?.fullPath });
  const help = !nested && route ? wikiTarget(route) : undefined;
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      {backTo && (
        <BackLink
          to={backTo.to}
          params={backTo.params}
          className="order-first -mb-1 flex min-h-10 w-full items-center gap-1 text-muted hover:text-fg md:min-h-6"
        />
      )}
      {/* `min-w-0` and `wrap-anywhere` let a long title or description break, so the header never
          pushes the page wider than the window (a list page's long values). */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {nested ? (
            <h2 className="min-w-0 text-lg font-semibold wrap-anywhere">{withBreaks(title)}</h2>
          ) : (
            <h1 className="min-w-0 text-xl font-semibold tracking-tight wrap-anywhere">
              {withBreaks(title)}
            </h1>
          )}
          {badge}
          {hint && <HintIcon text={hint} />}
          {help && <HelpLink {...help} />}
        </div>
        {description && <p className="mt-0.5 text-muted wrap-anywhere">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
