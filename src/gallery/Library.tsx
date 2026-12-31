import { useState } from 'react'
import Magnet from './vendor/react-bits/Magnet/Magnet'
import SpotlightCard from './vendor/react-bits/SpotlightCard/SpotlightCard'
import GlassSurface from './vendor/react-bits/GlassSurface/GlassSurface'
import StarBorder from './vendor/react-bits/StarBorder/StarBorder'
import CountUp from './vendor/react-bits/CountUp/CountUp'
import { ShimmerButton } from './vendor/twenty-first/dillionverma--shimmer-button/components/ui/shimmer-button'
import { MagneticButton } from './vendor/twenty-first/ham7a311--magnetic-button/src/components/ui/magnetic-button'
import { GlowCard } from './vendor/twenty-first/jahed--spotlight-card/src/components/ui/spotlight-card'
import { AnimatedNavigationTabs } from './vendor/twenty-first/ln-dev7--animated-navigation-tabs/components/ui/animated-navigation-tabs'
import { RankBarChart } from './vendor/twenty-first/eugeneshilow--rank-bars/src/components/ui/rank-bars'
import { Status, StatusIndicator, StatusLabel } from './vendor/twenty-first/diceui--status/src/components/ui/status'
import { CommandPalette } from './vendor/twenty-first/vovalopuh13--command-palette/src/components/ui/command-palette'
import { Menu, MenuItem, MenuPopup, MenuTrigger } from './vendor/twenty-first/coss.com--menu/components/ui/menu'
import { Drawer, DrawerPopup, DrawerTitle, DrawerTrigger } from './vendor/twenty-first/coss.com--drawer/src/components/ui/drawer'
import { Sheet } from './vendor/twenty-first/adit-firdaus--sheet/src/components/ui/sheet'
import { Tour } from './vendor/twenty-first/laziekiki--product-tour/src/components/ui/product-tour'
import GlassmorphismCta from './vendor/twenty-first/mengto--glassmorphism-cta/src/components/ui/glassmorphism-cta'
import { AuroraBackground } from './vendor/twenty-first/manuarora700--aurora-background/components/ui/aurora-background'
import { MoreSources } from './MoreSources'

export function Library() {
  const [sheet, setSheet] = useState(false)
  const [tour, setTour] = useState(false)
  return (
    <div className="library">
      <p className="gallery-note">These are the fetched library components, running as published. App screens stay in the other previews.</p>
      <section>
        <h2>React Bits</h2>
        <div className="row">
          <Magnet padding={56}><button className="stage-reopen">Magnet</button></Magnet>
          <StarBorder>Star Border</StarBorder>
          <CountUp to={830} />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <SpotlightCard className="p-5">Spotlight Card follows the pointer.</SpotlightCard>
          <GlassSurface width="100%" height={120} borderRadius={16}>Glass Surface</GlassSurface>
        </div>
      </section>
      <section>
        <h2>21st.dev</h2>
        <div className="row">
          <ShimmerButton>Shimmer Button</ShimmerButton>
          <MagneticButton>Magnetic Button</MagneticButton>
          <Status variant="success"><StatusIndicator /><StatusLabel>Scores ready</StatusLabel></Status>
        </div>
        <div className="mt-4">
          <AnimatedNavigationTabs items={[{ id: 1, tile: '3D' }, { id: 2, tile: 'Map' }, { id: 3, tile: 'Tasks' }]} />
        </div>
        <div className="mt-4 max-w-lg">
          <RankBarChart unit="%" items={[{ label: 'Higher exposure', value: 33, highlight: true }, { label: 'Middle', value: 33 }, { label: 'Lower', value: 34 }]} />
        </div>
        <div className="mt-4"><CommandPalette items={[{ id: '1', title: 'Financial Analyst', group: 'Jobs' }, { id: '2', title: 'Registered Nurse', group: 'Jobs' }]} /></div>
        <div className="row mt-4">
          <Menu>
            <MenuTrigger>Help menu</MenuTrigger>
            <MenuPopup><MenuItem>Student guide</MenuItem><MenuItem>Methodology</MenuItem></MenuPopup>
          </Menu>
          <Drawer>
            <DrawerTrigger>Open drawer</DrawerTrigger>
            <DrawerPopup showCloseButton><DrawerTitle>Filters</DrawerTitle><p>coss Drawer from 21st.dev.</p></DrawerPopup>
          </Drawer>
          <button className="stage-reopen" onClick={() => setSheet(true)}>Adaptive Sheet</button>
          <Sheet open={sheet} onOpenChange={setSheet} title="Adaptive Sheet">The API payload did not include Sheet.css, so this is the component structure.</Sheet>
          <button id="tour-target" className="stage-reopen" onClick={() => setTour(true)}>Product Tour</button>
          <Tour open={tour} onOpenChange={setTour} steps={[{ target: '#tour-target', title: 'Product Tour', content: 'Fetched from 21st.dev.' }]} />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <GlowCard customSize width="100%" height={180}>21st Spotlight Card</GlowCard>
          <p className="gallery-note">Glowing Card was fetched, but the published source uses HTML class attributes and does not compile as TSX.</p>
        </div>
        <div className="mt-4"><GlassmorphismCta label="Glassmorphism CTA" avatarSrc="/icons/icon-192.png" /></div>
        <div className="relative mt-4 h-48 overflow-hidden rounded-2xl">
          <AuroraBackground className="h-48"><span>Aurora Background</span></AuroraBackground>
        </div>
      </section>
      <MoreSources />
    </div>
  )
}
