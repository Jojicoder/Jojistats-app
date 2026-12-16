// Renders the small subset of Markdown used by the policy texts in src/content:
// "#" and "##" headings, paragraphs, "-" lists and pipe tables.
const cells = (row: string) => row.split("|").slice(1, -1).map((c) => c.trim())

export default function MarkdownText({ text }: { text: string }) {
  const blocks = text.trim().split(/\n\s*\n/)

  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-700 sm:text-base">
      {blocks.map((block, i) => {
        const lines = block.split("\n")

        if (block.startsWith("## ")) {
          return <h2 key={i} className="pt-4 text-lg font-extrabold text-green-950">{block.slice(3)}</h2>
        }
        if (block.startsWith("# ")) {
          return <h1 key={i} className="text-2xl font-extrabold text-green-950 sm:text-3xl">{block.slice(2)}</h1>
        }
        if (lines[0].startsWith("|")) {
          const [head, , ...rows] = lines
          return (
            <div key={i} className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr>
                    {cells(head).map((c, j) => <th key={j} className="border border-slate-200 bg-slate-50 p-2">{c}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, r) => (
                    <tr key={r}>
                      {cells(row).map((c, j) => <td key={j} className="border border-slate-200 p-2 align-top">{c}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        if (lines[0].startsWith("- ")) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((line, j) => <li key={j}>{line.slice(2)}</li>)}
            </ul>
          )
        }
        return <p key={i}>{block}</p>
      })}
    </div>
  )
}
