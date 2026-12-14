import { Nav } from './components/sections/Nav'
import { Hero } from './components/sections/Hero'
import { Problem } from './components/sections/Problem'
import { Identity } from './components/sections/Identity'
import { ScreensSection } from './components/sections/ScreensSection'
import { Accessibility } from './components/sections/Accessibility'
import { PortfolioText } from './components/sections/PortfolioText'
import { Footer } from './components/sections/Footer'
import { SignHelp } from './components/SignHelp'

export default function App() {
  return (
    <>
      <a className="skip-link" href="#pantallas">
        Saltar a las pantallas
      </a>
      <Nav />
      <main>
        <Hero />
        <Problem />
        <Identity />
        <ScreensSection />
        <Accessibility />
        <PortfolioText />
      </main>
      <Footer />
      <SignHelp />
    </>
  )
}
