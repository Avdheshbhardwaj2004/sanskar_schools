import { useEffect, useRef, useState } from "react";

export default function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }
    // Keep server-rendered and above-the-fold content readable; only prepare
    // off-screen content for a gentle entrance, without a visible flash.
    if (node.getBoundingClientRect().top < window.innerHeight) {
      setVisible(true);
      return;
    }
    setPending(true);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(node);
        }
      },
      { threshold: 0, rootMargin: "0px 0px -32px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${pending && !visible ? "reveal-pending" : ""} ${visible ? "is-visible" : ""} ${className}`}
      style={{ transitionDelay: `${Math.min(delay, 220)}ms` }}
    >
      {children}
    </div>
  );
}
