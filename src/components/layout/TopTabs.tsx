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
  const baseClass = "shrink-0 display-type rounded-md px-3 py-1.5 text-base transition cursor-pointer sm:px-4 sm:text-lg"
  const inactiveClass = "text-inherit hover:bg-white/15"
  const activeClass = "bg-[#fff4db] text-green-900 shadow-sm"

  const stripRef = useRef<HTMLDivElement>(null)
  // A string, so this runs when the tabs really change and not on every render
  const tabsKey = tabs.map((tab) => tab.label).join("|")

  // On narrow screens the open tab can be off to the side: bring it into view.
  // Only the tab strip scrolls, never the page.
  useEffect(() => {
    const strip = stripRef.current
    const active = strip?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!strip || !active) return
    const revealActive = () => {
      const stripBox = strip.getBoundingClientRect()
      const activeBox = active.getBoundingClientRect()
      if (activeBox.left >= stripBox.left && activeBox.right <= stripBox.right) return
      strip.scrollLeft += activeBox.left - stripBox.left - (stripBox.width - activeBox.width) / 2
    }
    revealActive()
    const observer = new ResizeObserver(revealActive)
    observer.observe(strip)
    observer.observe(active)
    return () => observer.disconnect()
  }, [activeView, tabsKey])

  return (
    <nav className="scorebar scoreboard shrink-0 border-b-4 border-[#ce392d] px-3 py-2 text-[#fff4db]">
      <div className="mx-auto max-w-[1920px]">
      <div ref={stripRef} className="flex gap-1 overflow-x-auto p-0.5 md:flex-wrap">
        {tabs.map((tab) => {
          if ("href" in tab) {
            return (
              <Link
                key={tab.label}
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
