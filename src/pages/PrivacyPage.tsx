import { useState } from "react"
import Header from "../components/layout/Header"
import en from "../content/privacy-en.md?raw"
import ja from "../content/privacy-ja.md?raw"
import MarkdownText from "../components/legal/MarkdownText"

const languages = [
  { id: "ja", label: "日本語", text: ja },
  { id: "en", label: "English", text: en },
] as const

export default function PrivacyPage() {
  const [lang, setLang] = useState<"ja" | "en">(() =>
    navigator.language.startsWith("ja") ? "ja" : "en",
  )
  const current = languages.find((l) => l.id === lang) ?? languages[1]

  return (
    <div className="flex flex-1 flex-col bg-[#f7f8f3] text-slate-950">
      <Header />

      <main className="mx-auto w-full max-w-3xl px-5 py-12 sm:py-16">
        <div className="flex justify-end gap-2">
          {languages.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={lang === l.id}
              onClick={() => setLang(l.id)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
                lang === l.id ? "border-green-800 bg-green-800 text-white" : "border-slate-300 text-slate-600"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>

        <article lang={lang} className="mt-4 rounded-2xl bg-white p-5 shadow-sm sm:p-8">
          <MarkdownText text={current.text} />
        </article>
      </main>
    </div>
  )
}
