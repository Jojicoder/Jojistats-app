// The five steps a player's day form is shown in.
export function formLevel(form: number) {
  if (form >= 5) return { label: "Hot", arrow: "▲▲", text: "text-red-600", chip: "bg-red-50", dark: "text-red-400" }
  if (form >= 2) return { label: "Good", arrow: "▲", text: "text-orange-600", chip: "bg-orange-50", dark: "text-orange-300" }
  if (form >= -1) return { label: "Even", arrow: "–", text: "text-gray-500", chip: "bg-gray-100", dark: "text-gray-500" }
  if (form >= -4) return { label: "Off", arrow: "▼", text: "text-sky-700", chip: "bg-sky-50", dark: "text-sky-300" }
  return { label: "Cold", arrow: "▼▼", text: "text-blue-700", chip: "bg-blue-50", dark: "text-blue-400" }
}
