import { useMemo, useState, type ComponentType, type SVGProps } from 'react'
import { YearSlider } from '../components/YearSlider'
import { Legend } from '../components/Legend'
import { ImpactMatrixChart } from '../components/charts/ImpactMatrixChart'
import { RadialGauge } from '../components/charts/RadialGauge'
import { Sparkline } from '../components/charts/Sparkline'
import { TaskCompositionChart } from '../components/charts/TaskCompositionChart'
import * as Icons from '../components/ui/Icons'
import { Modal } from '../components/ui/Modal'
import { ToastContainer, useToastStore } from '../components/ui/Toast'
import { Skeleton, SkeletonText } from '../components/ui/Skeleton'
import { Empty, Section } from '../components/ui/EmptyState'
import { SCORE_COUNTS } from '../utils/blsScores'
import { INDEX_CONTINENTS } from '../utils/occupationIndex'
import { YEAR_MIN, YEAR_MAX } from '../config/constants'
import { RISK_BAND_COLORS } from '../config/theme'
import { useStore } from '../store'
import Topography from './vendor/react-bits/Topography/Topography'
import Magnet from './vendor/react-bits/Magnet/Magnet'
import CountUp from './vendor/react-bits/CountUp/CountUp'
import SpotlightCard from './vendor/react-bits/SpotlightCard/SpotlightCard'
import GlassSurface from './vendor/react-bits/GlassSurface/GlassSurface'
import AnimatedContent from './vendor/react-bits/AnimatedContent/AnimatedContent'
import { ShimmerButton } from './vendor/twenty-first/dillionverma--shimmer-button/components/ui/shimmer-button'
import { Library } from './Library'
import './stage.css'

const jobs = () => useStore.getState().jobs
const sample = () => jobs().find(job => job.title === 'Financial Analyst') ?? jobs()[0]

function Landing() {
  const motion = document.documentElement.dataset.motion !== 'off'
  return (
    <div className="relative h-full min-h-[640px] overflow-hidden">
      <div className="absolute inset-0">
        <Topography color="#d7d2c8" glow={0.35} speed={motion ? 0.35 : 0} mouseInteraction={motion} opacity={0.9} />
      </div>
      <div className="relative z-10 flex h-full flex-col items-start justify-end gap-4 p-8 md:p-14">
        <p className="text-xs uppercase tracking-[0.22em] text-[#d7d2c8]">U.S. occupations</p>
        <h1 className="max-w-3xl text-5xl font-semibold tracking-tight text-white md:text-7xl">AI & Future of Work</h1>
        <p className="text-lg text-[#e7e2d8]">
          <CountUp to={SCORE_COUNTS.total} duration={motion ? 1.4 : 0} /> jobs · <CountUp to={INDEX_CONTINENTS.length} duration={motion ? 1.4 : 0} /> fields · {YEAR_MIN}–{YEAR_MAX}
        </p>
        <Magnet padding={48} magnetStrength={motion ? 3 : 0} disabled={!motion}>
          <ShimmerButton background="#f3efe6" shimmerColor="#ffffff" className="!text-[#16130f]" onClick={() => { location.search = location.search.replace('scene=landing', 'scene=landscape') }}>
            Explore the landscape
          </ShimmerButton>
        </Magnet>
      </div>
    </div>
  )
}

function Charts() {
  const job = sample()
  const forecast = (job.yearlyForecast ?? []).map(row => row.growthImpact)
  return (
    <div className="specimen">
      <div className="grid w-full max-w-5xl gap-4 md:grid-cols-2">
        <SpotlightCard className="p-4" spotlightColor="rgba(243,239,230,0.22)"><ImpactMatrixChart tasks={job.tasks} /></SpotlightCard>
        <SpotlightCard className="grid place-items-center p-4" spotlightColor="rgba(243,239,230,0.22)">
          <RadialGauge value={job.automationCostIndex} label="Automation" color={RISK_BAND_COLORS.high} />
        </SpotlightCard>
        <SpotlightCard className="grid place-items-center p-4" spotlightColor="rgba(243,239,230,0.22)">
          <Sparkline data={forecast.length > 1 ? forecast : [2, 3, 2.4, 4, 3.2]} label="Forecast" />
        </SpotlightCard>
        <SpotlightCard className="p-4" spotlightColor="rgba(243,239,230,0.22)"><TaskCompositionChart tasks={job.tasks} /></SpotlightCard>
      </div>
    </div>
  )
}

function IconSheet() {
  const entries = Object.entries(Icons).filter((entry): entry is [string, ComponentType<SVGProps<SVGSVGElement> & { size?: number }>] => typeof entry[1] === 'function')
  return (
    <div className="specimen">
      <div className="grid w-full max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4">
        {entries.map(([name, Icon]) => (
          <SpotlightCard key={name} className="flex items-center gap-3 p-3 text-sm" spotlightColor="rgba(243,239,230,0.2)">
            <Icon size={18} />
            <span>{name.replace('Icon', '')}</span>
          </SpotlightCard>
        ))}
      </div>
    </div>
  )
}

function DialogSpecimen() {
  const [open, setOpen] = useState(true)
  return (
    <div className="specimen">
      <button className="stage-reopen" onClick={() => setOpen(true)}>Open dialog</button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Saved view" portal>
        This dialog is the app Modal and CloseButton. Escape and the scrim still close it.
      </Modal>
    </div>
  )
}

function ToastSpecimen() {
  return (
    <div className="specimen">
      <div className="row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(['info', 'success', 'warning', 'error'] as const).map(kind => (
          <button key={kind} className="stage-reopen" onClick={() => useToastStore.getState().addToast(`${kind} preview`, kind, 4000)}>{kind}</button>
        ))}
      </div>
      <ToastContainer />
    </div>
  )
}

export function Specimens({ scene }: { scene: string }) {
  const job = useMemo(sample, [])
  switch (scene) {
    case 'landing': return <Landing />
    case 'library': return <Library />
    case 'year': return <div className="relative h-full min-h-[420px]"><YearSlider /></div>
    case 'legend': return <div className="relative h-full min-h-[420px]"><Legend /></div>
    case 'charts': return <Charts />
    case 'icons': return <IconSheet />
    case 'modal': return <DialogSpecimen />
    case 'toast': return <ToastSpecimen />
    case 'skeleton': return <div className="specimen"><SpotlightCard className="w-full max-w-md p-5"><Skeleton className="mb-3 h-8 w-40" /><SkeletonText lines={4} /></SpotlightCard></div>
    case 'empty': return <div className="specimen"><GlassSurface width="100%" height={180} borderRadius={18}><Section title="Saved roles" count={0}><Empty>Nothing saved in this preview yet.</Empty></Section></GlassSurface></div>
    case 'motion': return (
      <div className="specimen">
        <AnimatedContent trigger="mount" distance={16}>
          <SpotlightCard className="max-w-lg p-6">
            <p className="text-sm text-[#b7c0ce]">React Bits Animated Content, Spotlight Card, and Magnet, with the 21st.dev Shimmer Button.</p>
            <div className="mt-4"><Magnet padding={40}><ShimmerButton>Try the magnet</ShimmerButton></Magnet></div>
            <p className="mt-4 text-sm">{job.title}</p>
          </SpotlightCard>
        </AnimatedContent>
      </div>
    )
    default: return <div className="specimen"><p>No preview for {scene}.</p></div>
  }
}
