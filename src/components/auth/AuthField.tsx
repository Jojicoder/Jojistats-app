import type { InputHTMLAttributes } from "react"

export default function AuthField({
  label,
  ...inputProps
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="mt-4 block text-xs font-bold uppercase tracking-widest text-slate-600 first:mt-0">
      {label}
      <input
        {...inputProps}
        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-[#faf9f2] px-3 py-3 text-base font-normal normal-case tracking-normal text-slate-900 outline-none focus:border-green-700 focus:bg-white focus:ring-2 focus:ring-green-700/30 sm:py-2.5 sm:text-sm"
      />
    </label>
  )
}
