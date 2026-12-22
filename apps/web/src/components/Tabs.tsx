import { Link, type LinkProps } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

export type TabItem = {
  to: LinkProps["to"];
  label: string;
  /** Match only this exact path (a tab whose address is a prefix of another's). */
  exact?: boolean;
};

/**
 * Router-link tabs: the active one carries `aria-current="page"`, all are plain links (Tab and
 * Enter work). The row scrolls sideways at phone width and keeps the active tab in view.
 */
export function Tabs({ label, items }: { label: string; items: TabItem[] }) {
  const nav = useRef<HTMLElement>(null);
  // Every render: the active tab changes with the route. Only the row scrolls: `scrollIntoView`
  // would scroll the page back up to the tabs too, undoing a link to a row further down.
  useEffect(() => {
    const row = nav.current;
    const tab = row?.querySelector('[aria-current="page"]');
    if (!row || !tab) return;
    const r = row.getBoundingClientRect();
    const a = tab.getBoundingClientRect();
    if (a.left < r.left) row.scrollLeft -= r.left - a.left;
    else if (a.right > r.right) row.scrollLeft += a.right - r.right;
  });
  return (
    <nav
      ref={nav}
      aria-label={label}
      className="mb-6 flex gap-6 overflow-x-auto border-b border-border pb-px"
    >
      {items.map((i) => (
        <Link
          key={String(i.to)}
          to={i.to}
          activeOptions={{ exact: i.exact ?? false, includeSearch: false }}
          className="-mb-px inline-flex min-h-10 shrink-0 items-center whitespace-nowrap border-b-2 border-transparent px-1 font-medium text-muted hover:text-fg focus-visible:rounded-sm data-[status=active]:border-accent data-[status=active]:text-fg"
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
