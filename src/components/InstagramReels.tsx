import { useEffect, useState } from "react"
import { INSTAGRAM_URL, type InstagramFeed, type InstagramReel } from "../data/social"
import useInView from "../hooks/useInView"
import Icon from "./Icon"
import SocialIcon from "./SocialIcon"
import Reveal from "./Reveal"

function ReelCard({ reel }: { reel: InstagramReel }) {
  const { ref, inView } = useInView<HTMLVideoElement>()
  const [failed, setFailed] = useState(false)
  const [thumbFailed, setThumbFailed] = useState(false)
  // The feed refreshes every minute with newly signed media URLs; keep the URL
  // a visitor started playing so the reel doesn't restart under them.
  const [playing, setPlaying] = useState<string | null>(null)
  useEffect(() => { setFailed(false) }, [reel.video])
  useEffect(() => { setThumbFailed(false) }, [reel.thumbnail])
  useEffect(() => { if (!inView) ref.current?.pause() }, [inView, ref])
  const title = reel.caption.split("\n")[0] || "A moment at Sanskar"
  return <article className="insta-card">
    <div className="insta-media">
      {failed || !reel.video ? <a href={reel.permalink} target="_blank" rel="noopener noreferrer" className="insta-poster" aria-label={`Watch on Instagram: ${title}`}>
        {reel.thumbnail && !thumbFailed && <img src={reel.thumbnail} alt="" loading="lazy" decoding="async" onError={() => setThumbFailed(true)} />}
        <span className="insta-play"><Icon name="external" size={20} /></span>
      </a> : playing ?
        <video ref={ref} className="absolute inset-0 h-full w-full bg-black object-contain" controls autoPlay playsInline src={playing} onError={() => { setFailed(true); setPlaying(null) }} aria-label={title} /> :
        <button type="button" className="insta-poster" onClick={() => setPlaying(reel.video)} aria-label={`Play reel: ${title}`}>
          {reel.thumbnail && !thumbFailed && <img src={reel.thumbnail} alt="" loading="lazy" decoding="async" onError={() => setThumbFailed(true)} />}
          <span className="insta-play"><Icon name="play" size={22} /></span>
          <span className="insta-badge"><SocialIcon name="instagram" size={13} /> Reel</span>
        </button>}
    </div>
    <a href={reel.permalink} target="_blank" rel="noopener noreferrer" className="insta-card-caption">
      <span className="min-w-0 flex-1"><span className="line-clamp-1 text-xs font-semibold">{title}</span><time dateTime={reel.timestamp} className="mt-1 block text-[11px] text-slate-500">{new Date(reel.timestamp).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</time></span>
      <Icon name="external" size={15} className="shrink-0" />
    </a>
  </article>
}

export default function InstagramReels() {
  const { ref, inView } = useInView<HTMLElement>("350px")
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
        const response = await fetch("/api/instagram/reels", { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) })
        if (!response.ok) throw new Error("Feed unavailable")
        const next: InstagramFeed = await response.json()
        if (!Array.isArray(next.reels)) throw new Error("Invalid feed")
        if (!disposed) setFeed(next)
      } catch {
        if (!disposed) setFeed(current => current || { status: "unavailable", reels: [], updatedAt: null })
      } finally {
        pending = false
        if (!disposed) setLoading(false)
      }
    }
    void refresh()
    const interval = window.setInterval(() => { void refresh() }, 60 * 1000)
    const onVisible = () => { if (!document.hidden) void refresh() }
    document.addEventListener("visibilitychange", onVisible)
    return () => { disposed = true; controller.abort(); window.clearInterval(interval); document.removeEventListener("visibilitychange", onVisible) }
  }, [inView])

  return <section id="instagram" ref={ref} aria-labelledby="instagram-title" className="insta-section">
    <div className="container relative grid items-center gap-7 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
      <Reveal>
        <h2 id="instagram-title" className="insta-title">School life.<br /><span>Reel moments.</span></h2>
        <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-[#6d5876]">Big laughs, little wins, and everything in between. Your peek into life at Sanskar.</p>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="insta-follow mt-6"><SocialIcon name="instagram" size={19} /> Follow our moments <Icon name="external" size={15} /></a>
      </Reveal>
      <div aria-busy={loading} className="min-w-0">
        {loading ? <div className="grid grid-cols-2 gap-3" role="status"><span className="sr-only">Loading school reels</span>{[0, 1].map(item => <div key={item} className="aspect-[9/14] animate-pulse rounded-[20px] bg-fuchsia-100" />)}</div> : feed?.reels.length ?
          <div className="grid grid-cols-2 gap-3 sm:gap-4">{feed.reels.slice(0, 2).map(reel => <ReelCard key={reel.id} reel={reel} />)}</div> :
          <a href={`${INSTAGRAM_URL}reels/`} target="_blank" rel="noopener noreferrer" className="group flex min-h-40 items-center gap-5 rounded-3xl border border-fuchsia-200 bg-white/80 p-6 transition-colors hover:border-fuchsia-400">
            <span className="insta-fallback-icon"><SocialIcon name="instagram" size={28} /></span>
            <span><span className="block text-base font-semibold text-[#302038]">Catch up with Sanskar</span><span className="mt-2 block text-sm leading-relaxed text-slate-600">Watch our latest reels on Instagram.</span><span className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-fuchsia-700">Explore our reels <Icon name="arrow" size={16} /></span></span>
          </a>}
      </div>
    </div>
  </section>
}
