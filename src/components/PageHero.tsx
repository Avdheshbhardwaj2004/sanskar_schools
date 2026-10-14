import Image from "./Image"
import { Link, useLocation } from "react-router-dom";
import { PAGE_SEO } from "../data/search";
import Icon from "./Icon";

export default function PageHero({
  eyebrow,
  title,
  description,
  image,
  imageAlt,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  action?: { label: string; to: string; external?: boolean };
}) {
  const actionClass = "button button-gold mt-7";
  const { pathname } = useLocation();
  return (
    <section className="page-hero">
      <Image src={image} alt={imageAlt} sizes="100vw" className="page-hero-image" fetchPriority="high" decoding="async" />
      <div className="page-hero-overlay" />
      <div className="container relative z-10 flex min-h-[560px] items-end pb-16 pt-36 lg:min-h-[620px] lg:pb-20">
        <div className="max-w-3xl">
          <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-sm text-white/80">
            <Link to="/" className="underline underline-offset-4">Home</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{PAGE_SEO[pathname]?.title.split(" | ")[0] || eyebrow}</span>
          </nav>
          {/* The eyebrow names the topic (e.g. "CBSE academics in Mathura"), so it
              belongs to the page heading rather than sitting beside it. */}
          <h1 className="font-display text-5xl font-semibold leading-[1.02] text-white sm:text-6xl lg:text-7xl">
            <span className="mb-4 block text-[0.76rem] leading-none"><span className="eyebrow eyebrow-light font-sans">{eyebrow}</span></span>{" "}
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-white/80 sm:text-xl">
            {description}
          </p>
          {action && (action.external ? (
            <a href={action.to} target="_blank" rel="noopener noreferrer" className={actionClass}>
              {action.label}<Icon name="external" size={17} />
            </a>
          ) : (
            <Link to={action.to} className={actionClass}>
              {action.label}<Icon name="arrow" size={18} />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
