import { HomeHero } from "@/components/home/home-hero"
import { HomeSections } from "@/components/home/home-sections"
import { SiteFooter } from "@/components/shared/site-footer"
import { SiteHeader } from "@/components/shared/site-header"

export default function Page() {
  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1 scroll-mt-24 bg-paper">
        <HomeHero />
        <HomeSections />
      </main>
      <SiteFooter />
    </div>
  )
}
