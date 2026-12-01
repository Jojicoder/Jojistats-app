import ContactForm from "../components/contact/ContactForm"
import Header from "../components/layout/Header"

export default function ContactPage() {
  return (
    <div className="flex flex-1 flex-col bg-[#f7f8f3] text-slate-950">
      <Header />

      <main className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
        <p className="text-xs font-bold uppercase tracking-widest text-green-700">Contact</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-green-950 sm:text-5xl">
          Get in touch
        </h1>
        <p className="mt-3 text-sm text-slate-500 sm:text-base">
          Questions, feedback, team setup help, or account requests are saved for the JojiStats admin team.
        </p>

        <div className="mt-8 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <ContactForm />
        </div>
      </main>
    </div>
  )
}
