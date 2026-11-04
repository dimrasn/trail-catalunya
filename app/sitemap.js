import { SITE_URL } from './lib/site'
import { getRaces, getRetiredRaces, getLastUpdated } from './lib/races'

// Homepage + evergreen content pages + every per-race page. Race pages share
// the weekly-scrape timestamp as their honest lastmod (that's when the data
// they render last changed) — never the build time, which would teach Google
// to distrust lastmod.
export default async function sitemap() {
  const [races, lastUpdatedIso] = await Promise.all([getRaces(), getLastUpdated()])
  const retired = await getRetiredRaces(races)
  const raceLastmod = lastUpdatedIso ? new Date(lastUpdatedIso) : new Date()

  // Retired pages (past editions / dropped listings) stay in the map so the
  // engines that indexed them learn "past", not "gone". Their lastmod is the
  // day the source last listed them — the last time their data changed.
  const retiredPages = retired.map(r => ({
    url: `${SITE_URL}/race/${r.id}`,
    lastModified: r.lastSeen ? new Date(r.lastSeen) : raceLastmod,
    changeFrequency: 'yearly',
    priority: 0.3,
  }))

  const staticPages = [
    { url: SITE_URL, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/for-agents`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
  ]

  const racePages = races.map(r => ({
    url: `${SITE_URL}/race/${r.id}`,
    lastModified: raceLastmod,
    changeFrequency: 'weekly',
    priority: 0.8,
  }))

  return [...staticPages, ...racePages, ...retiredPages]
}
