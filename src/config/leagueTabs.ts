import type { TabItem } from "../components/layout/TopTabs"

// The one place MLB and JBL tabs are listed. Add new tabs here so that the
// league, team and game pages all show them.

export const MLB_TABS = [
  { label: "Team Overview", view: "team" },
  { label: "Players", view: "players" },
  { label: "Today's Games", view: "today" },
  { label: "News", view: "news" },
  { label: "Standings", view: "standings" },
  { label: "Leaders", view: "leaders" },
  { label: "Playoffs", view: "playoffs" },
  { label: "Archive", view: "archive" },
] as const

export const JBL_TABS = [
  { label: "Team Overview", view: "team" },
  { label: "Players", view: "players" },
  { label: "Today's Games", view: "today" },
  { label: "News", view: "news" },
  { label: "Standings", view: "standings" },
  { label: "Leaders", view: "leaders" },
  { label: "Playoffs", view: "playoffs" },
  { label: "Draft", view: "draft" },
  { label: "Business", view: "business" },
  { label: "Companies", view: "companies" },
  { label: "Archive", view: "archive" },
  { label: "Team Identity", view: "identity" },
  { label: "History", view: "history" },
  { label: "YouTube", view: "youtube" },
] as const

export type MlbView = (typeof MLB_TABS)[number]["view"]
export type JblView = (typeof JBL_TABS)[number]["view"]

/** Reads a `?view=` value, falling back to Team Overview when it is unknown. */
export function parseView<V extends string>(
  tabs: readonly { view: V }[],
  requested: string | null
): V | "team" {
  return tabs.find((tab) => tab.view === requested)?.view ?? "team"
}

/**
 * Builds the tab bar. A tab becomes a link when `hrefFor` returns a URL;
 * otherwise it switches the view inside the current page.
 */
export function leagueTabs<V extends string>(
  tabs: readonly { label: string; view: V }[],
  hrefFor?: (view: V) => string | undefined
): TabItem[] {
  return [
    ...tabs.map(({ label, view }) => {
      const href = hrefFor?.(view)
      return href ? { label, href } : { label, view }
    }),
    { label: "Back to Your Stats", href: "/stats" },
  ]
}
