import "./league.css"
import type { CSSProperties, ReactNode } from "react"
import Header, { type HeaderProps } from "./Header"
import TopTabs, { type TabItem } from "./TopTabs"

type PageShellProps = {
  activeView: string
  children: ReactNode
  headerProps: HeaderProps
  onChangeView: (view: string) => void
  tabs: TabItem[]
  variant?: "default" | "mlb" | "team" | "jbl"
  style?: CSSProperties
  contentClassName?: string
}

const defaultContentClassName =
  "mx-auto w-full max-w-[1920px] flex-1 p-3 lg:p-4"

export default function PageShell({
  activeView,
  children,
  headerProps,
  onChangeView,
  tabs,
  variant = "default",
  style,
  contentClassName = defaultContentClassName,
}: PageShellProps) {
  return (
    <div
      className={`${variant === "jbl" ? "mlb-themed league-shell jbl-themed" : variant === "mlb" ? "mlb-themed league-shell" : variant === "team" ? "mlb-themed" : ""} flex flex-1 flex-col bg-[#faf9f2]`}
      style={style}
    >
      <Header
        {...headerProps}
        notice={variant === "jbl" && (
          <>
            <strong>The JBL is fiction.</strong> Its teams, players, companies, games and news are made up and simulated.
            Real place names are used only as a setting, with no link to any real team, business or person.
          </>
        )}
      />
      <TopTabs
        activeView={activeView}
        onChangeView={onChangeView}
        tabs={tabs}
      />
      <main className={contentClassName}>{children}</main>
    </div>
  )
}
