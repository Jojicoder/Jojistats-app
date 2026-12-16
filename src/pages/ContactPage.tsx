import ContactForm from "../components/contact/ContactForm"
import Header from "../components/layout/Header"
import PageBanner from "../components/layout/PageBanner"

export default function ContactPage() {
  return (
    <div className="flex flex-1 flex-col bg-[#faf9f2] text-slate-950">
      <Header />
      <PageBanner kicker="Contact" title="Get in touch" text="Questions, feedback, team setup help, or account requests are saved for the JojiStats admin team." />

      <main className="mx-auto w-full max-w-3xl px-5 py-8 sm:py-10">
        <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <ContactForm />
        </div>
      </main>
    </div>
  )
}
