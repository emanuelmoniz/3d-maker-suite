import { Link, type LinkProps, useLocation } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../lib/cx.ts";
import { fitTabs } from "../lib/fitTabs.ts";
import { Menu } from "./Menu.tsx";

export type TabItem = {
  to: LinkProps["to"];
  label: string;
  /** Match only this exact path (a tab whose address is a prefix of another's). */
  exact?: boolean;
};

const tabClass =
  "-mb-px inline-flex min-h-10 shrink-0 items-center whitespace-nowrap border-b-2 border-transparent px-1 font-medium text-muted hover:text-fg focus-visible:rounded-md data-[status=active]:border-accent data-[status=active]:text-fg";

// The address a More menu link navigates to. Module-level: a Settings tab's row remounts when its
// address redirects (e.g. `/settings/data` to `/settings/data/import`), so a ref would be lost. It
// clears shortly after, so the row that ends up showing it takes the focus once.
let pendingFocus: string | null = null;
let focusTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Router-link tabs: the active one carries `aria-current="page"`, all are plain links (Tab and
 * Enter work). The row never scrolls sideways: the tabs that fit show, the open tab always, and the
 * rest go under **More** at the row's end (Step 12b), measured by `fitTabs`.
 */
export function Tabs({ label, items }: { label: string; items: TabItem[] }) {
  const { t } = useTranslation();
  const nav = useRef<HTMLElement>(null);
  const more = useRef<HTMLDivElement>(null);
  // Which tabs show in the row: all until measured, then `fitTabs` over the row's width.
  const [shown, setShown] = useState<number[]>(() => items.map((_, i) => i));
  // The route: a change draws the row again, so the open tab and the fit are read anew.
  const path = useLocation({ select: (l) => l.pathname });

  const measure = useCallback(() => {
    const row = nav.current;
    if (!row) return;
    const tabs = [...row.querySelectorAll<HTMLElement>("[data-tab]")];
    const widths = tabs.map((el) => Math.ceil(el.getBoundingClientRect().width));
    const active = tabs.findIndex((el) => el.getAttribute("aria-current") === "page");
    const moreWidth = more.current ? Math.ceil(more.current.getBoundingClientRect().width) : 0;
    const next = fitTabs(widths, active, moreWidth, row.clientWidth);
    setShown((prev) =>
      prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next,
    );
  }, []);

  // Every render: the open tab changes with the route. Measure before paint; set only on a change.
  useLayoutEffect(measure);

  // The window's size and the font arriving late change a tab's width without a render.
  useEffect(() => {
    const row = nav.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(row);
    for (const el of row.querySelectorAll("[data-tab]")) ro.observe(el);
    return () => ro.disconnect();
  }, [measure, items, path]);

  // A More menu link leaves the menu, so its focus would be lost: hand it to the row link once that
  // link shows. The row can remount on the way (an address that redirects), so the address lives at
  // module level; whichever row ends up showing it takes the focus. Opening a page any other way
  // moves no focus.
  useEffect(() => {
    const to = pendingFocus;
    if (to === null) return;
    const i = items.findIndex((x) => String(x.to) === to);
    if (i < 0 || !shown.includes(i)) return;
    nav.current?.querySelectorAll<HTMLElement>("[data-tab]")[i]?.focus({ preventScroll: true });
  }, [items, shown, path]);

  const allShown = shown.length === items.length;
  return (
    <nav
      ref={nav}
      aria-label={label}
      className="relative mb-6 flex gap-6 border-b border-border pb-px"
    >
      {items.map((i, idx) => (
        <Link
          key={String(i.to)}
          to={i.to}
          activeOptions={{ exact: i.exact ?? false, includeSearch: false }}
          data-tab
          className={cx(tabClass, !shown.includes(idx) && "invisible absolute")}
        >
          {i.label}
        </Link>
      ))}
      <div ref={more} className={cx("shrink-0", allShown && "invisible absolute")}>
        <Menu
          label={t("common:tabs.more", { tabs: label })}
          /* design-ok: More is the last tab of the row, not a button */
          triggerClass="min-h-10 gap-1 px-1 font-medium text-muted hover:text-fg"
          trigger={
            <>
              {t("common:actions.more")}
              <ChevronDown className="size-4" aria-hidden />
            </>
          }
        >
          {items
            .filter((_, i) => !shown.includes(i))
            .map((i) => (
              <Link
                key={String(i.to)}
                to={i.to}
                activeOptions={{ exact: i.exact ?? false, includeSearch: false }}
                className="flex min-h-10 items-center rounded-md px-3 font-medium hover:bg-surface-2"
                onClick={() => {
                  pendingFocus = String(i.to);
                  if (focusTimer) clearTimeout(focusTimer);
                  focusTimer = setTimeout(() => {
                    pendingFocus = null;
                  }, 600);
                }}
              >
                {i.label}
              </Link>
            ))}
        </Menu>
      </div>
    </nav>
  );
}
