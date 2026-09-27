import { useEffect, useState } from "react"
import { INSTAGRAM_URL, INSTAGRAM_USERNAME, type InstagramFeed, type InstagramReel } from "../data/social"
import useInView from "../hooks/useInView"
import Icon from "./Icon"
import SocialIcon from "./SocialIcon"

function ReelCard({ reel }: { reel: InstagramReel }) {
  const { ref, inView } = useInView<HTMLVideoElement>()
  const [failed, setFailed] = useState(false)
  useEffect(() => { if (!inView) ref.current?.pause() }, [inView, ref])
  return <article className="insta-card">
    <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="insta-card-profile" aria-label="Visit Sanskar Public School on Instagram">
      <span className="insta-avatar"><img src="/logo.png" alt="" loading="lazy" width="32" height="32" /></span>
      <span className="min-w-0 flex-1 truncate">sanskarpublicschoolmathura</span>
      <SocialIcon name="instagram" size={15} />
    </a>
    {failed ? <a href={reel.permalink} target="_blank" rel="noopener noreferrer" className="flex h-64 items-center justify-center gap-2 bg-navy text-sm text-white sm:h-72"><Icon name="play" /> Watch on Instagram</a> :
      <video ref={ref} className="h-64 w-full bg-[#18121e] object-contain sm:h-72" controls playsInline preload="none" poster={reel.thumbnail || undefined} src={reel.video} onError={() => setFailed(true)} aria-label={reel.caption || "Sanskar school reel"} />}
    <a href={reel.permalink} target="_blank" rel="noopener noreferrer" className="insta-card-caption">
      <span className="min-w-0 flex-1"><span className="line-clamp-1 text-xs font-semibold">{reel.caption || "A moment at Sanskar"}</span><time dateTime={reel.timestamp} className="mt-1 block text-[11px] text-slate-500">{new Date(reel.timestamp).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</time></span>
      <Icon name="external" size={15} className="shrink-0" />
    </a>
  </article>
}

export default function InstagramReels() {
  const { ref, inView } = useInView<HTMLElement>("350px", true)
  const [feed, setFeed] = useState<InstagramFeed | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!inView) return
    let disposed = false
    let pending = false
    const controller = new AbortController()
    const refresh = async () => {
      if (document.hidden || pending) return
      pending = true
      try {
        const response = await fetch("/api/instagram/reels", { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) })
        if (!response.ok) throw new Error("Feed unavailable")
        const next: InstagramFeed = await response.json()
        if (!Array.isArray(next.reels)) throw new Error("Invalid feed")
        if (!disposed) setFeed(next)
      } catch {
        if (!disposed) setFeed({ status: "unavailable", reels: [], updatedAt: null })
      } finally {
        pending = false
        if (!disposed) setLoading(false)
      }
    }
    void refresh()
    const interval = window.setInterval(() => { void refresh() }, 15 * 60 * 1000)
    const onVisible = () => { if (!document.hidden) void refresh() }
    document.addEventListener("visibilitychange", onVisible)
    return () => { disposed = true; controller.abort(); window.clearInterval(interval); document.removeEventListener("visibilitychange", onVisible) }
  }, [inView])

  return <section id="instagram" ref={ref} aria-labelledby="instagram-title" className="insta-section">
    <div className="container relative grid items-center gap-7 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
      <div>
        <span className="insta-label"><SocialIcon name="instagram" size={17} /> THE SANSKAR EDIT</span>
        <h2 id="instagram-title" className="insta-title">School life.<br /><span>Reel moments.</span></h2>
        <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-[#6d5876]">Big laughs, little wins, and everything in between. Your peek into life at Sanskar.</p>
        <div className="insta-tags" aria-label="Campus life"><span>#CampusDiaries</span><span>#MadeAtSanskar</span></div>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="insta-follow"><SocialIcon name="instagram" size={19} /> Follow our moments <Icon name="external" size={15} /></a>
        <span className="mt-3 block text-[11px] font-medium text-[#796583]">@{INSTAGRAM_USERNAME}</span>
      </div>
      <div aria-busy={loading} className="min-w-0">
        <div className="insta-feed-label"><span><Icon name="play" size={13} /> Fresh from our feed</span><span>Latest reels</span></div>
        {loading ? <div className="grid grid-cols-2 gap-3" role="status"><span className="sr-only">Loading school reels</span>{[0, 1].map(item => <div key={item} className="h-80 animate-pulse rounded-3xl bg-fuchsia-100" />)}</div> : feed?.reels.length ?
          <div className="grid grid-cols-2 gap-3 sm:gap-4">{feed.reels.slice(0, 2).map(reel => <ReelCard key={reel.id} reel={reel} />)}</div> :
          <a href={`${INSTAGRAM_URL}reels/`} target="_blank" rel="noopener noreferrer" className="group flex min-h-40 items-center gap-5 rounded-3xl border border-fuchsia-200 bg-white/80 p-6 transition-colors hover:border-fuchsia-400">
            <span className="insta-fallback-icon"><SocialIcon name="instagram" size={28} /></span>
            <span><span className="block text-base font-semibold text-[#302038]">Catch up with Sanskar</span><span className="mt-2 block text-sm leading-relaxed text-slate-600">Watch our latest reels on Instagram.</span><span className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-fuchsia-700">Explore our reels <Icon name="arrow" size={16} /></span></span>
          </a>}
      </div>
    </div>
  </section>
}
