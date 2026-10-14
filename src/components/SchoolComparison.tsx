import { Link } from "react-router-dom"
import Icon from "./Icon"
import school from "../data/school-profile.json"

const highlights = [
  { icon: "book", title: "Learning from early years to Class XII", copy: "CBSE curriculum with Science, Commerce and Humanities in senior secondary.", to: "/academics" },
  { icon: "award", title: "Board results", copy: "Meet our Class X and XII achievers and explore their published results.", to: "/achievements" },
  { icon: "sport", title: "Beyond the classroom", copy: "Discover science labs, the library, creative spaces and sports facilities.", to: "/infrastructure" },
  { icon: "wallet", title: "Fees & transport", copy: "Ask for class-wise fees and check pickup options for your neighbourhood.", to: "/admissions#fees-and-transport" },
] as const

// Only school-published facts; see About and Admissions.
const facts = [
  ["No. 2132432", "CBSE affiliation"],
  ["10 acres", "Maholi Road campus"],
  ["Nursery–XII", "Classes"],
  ["3 streams", "Senior secondary"],
] as const

export default function SchoolComparison() {
  return (
    <section aria-labelledby="school-comparison-title" className="bg-white py-14 lg:py-20">
      <div className="container">
        <div className="grid gap-9 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="lg:py-5">
            <span className="eyebrow">A parent's quick guide</span>
            <h2 id="school-comparison-title" className="section-title mt-4 max-w-lg">Choosing a school in Mathura? Get to know Sanskar.</h2>
            <p className="section-copy mt-4 max-w-md">A CBSE-affiliated school on Maholi Road, Mathura, from Nursery to Class XII. Explore the essentials for your child's next chapter.</p>
            <dl className="mt-7 grid max-w-md grid-cols-2 gap-px overflow-hidden rounded-2xl border border-navy/10 bg-navy/10">
              {facts.map(([value, label]) => (
                <div key={label} className="bg-white px-4 py-4">
                  <dt className="text-[0.75rem] font-semibold uppercase tracking-[.12em] text-slate-500">{label}</dt>
                  <dd className="mt-1 font-display text-[1.375rem] font-semibold text-navy">{value}</dd>
                </div>
              ))}
            </dl>
            <Link to="/admissions#enquiry" className="button button-primary mt-7">Book a campus visit <Icon name="arrow" size={18} /></Link>
          </div>
          <div className="rounded-2xl bg-cream px-5 sm:px-7">
            {highlights.map(item => (
              <Link key={item.title} to={item.to} className="group flex items-start gap-4 border-b border-navy/10 py-5 last:border-0 sm:py-6">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-teal"><Icon name={item.icon} size={20} /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[1rem]! font-semibold text-navy group-hover:text-blue sm:text-[1.125rem]!">{item.title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-slate-600">{item.copy}</p>
                </div>
                <Icon name="arrow" size={18} className="mt-3 shrink-0 text-blue transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-8 flex flex-col gap-4 border-t border-slate-200 pt-5 text-[0.8125rem] text-slate-600 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <a href={school.affiliationUrl} target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center gap-2 hover:text-blue">
            <Icon name="shield" size={17} className="shrink-0 text-teal" />
            <span>CBSE affiliated <span className="text-slate-400">·</span> <span className="underline underline-offset-4">No. {school.affiliationNumber}</span></span>
            <Icon name="external" size={13} className="shrink-0" />
          </a>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <Link to="/notices" className="underline underline-offset-4 hover:text-blue">School documents</Link>
            <Link to="/blog/choosing-best-school-in-mathura" className="underline underline-offset-4 hover:text-blue">Choosing a school? Read our guide</Link>
          </div>
        </div>
      </div>
    </section>
  )
}
