import { useEffect, useRef } from "react"
import { Link } from "react-router-dom"

export type TabItem =
  | { label: string; view: string }
  | { label: string; href: string }

type TopTabsProps = {
  activeView: string
  onChangeView: (view: string) => void
  tabs: TabItem[]
}

export default function TopTabs({ activeView, onChangeView, tabs }: TopTabsProps) {
  const baseClass = "shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer sm:px-3 sm:py-2 sm:text-sm"
  const inactiveClass = "text-gray-500 hover:bg-white hover:text-green-900"
  const activeClass = "bg-white text-green-900 shadow-sm"

  const stripRef = useRef<HTMLDivElement>(null)
  // A string, so this runs when the tabs really change and not on every render
  const tabsKey = tabs.map((tab) => tab.label).join("|")

  // On narrow screens the open tab can be off to the side: bring it into view.
  // Only the tab strip scrolls, never the page.
  useEffect(() => {
    const strip = stripRef.current
    const active = strip?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!strip || !active) return
    const stripBox = strip.getBoundingClientRect()
    const activeBox = active.getBoundingClientRect()
    if (activeBox.left >= stripBox.left && activeBox.right <= stripBox.right) return
    strip.scrollLeft += activeBox.left - stripBox.left - (stripBox.width - activeBox.width) / 2
  }, [activeView, tabsKey])

  return (
    <nav className="shrink-0 border-b border-gray-200 bg-white px-3 py-2">
      <div className="mx-auto max-w-screen-2xl">
      <div ref={stripRef} className="flex gap-1 overflow-x-auto rounded-xl bg-[#f7f8f3] p-1">
        {tabs.map((tab) => {
          if ("href" in tab) {
            return (
              <Link
                key={tab.href}
                to={tab.href}
                className={`${baseClass} ${inactiveClass}`}
              >
                {tab.label}
              </Link>
            )
          }
          return (
            <button
              key={tab.view}
              type="button"
              onClick={() => onChangeView(tab.view)}
              aria-current={activeView === tab.view ? "page" : undefined}
              className={`${baseClass} ${activeView === tab.view ? activeClass : inactiveClass}`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
      </div>
    </nav>
  )
}
