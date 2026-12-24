import { useState } from 'react'
import StatusMark from './vendor/react-bits/StatusMark/StatusMark/StatusMark'
import WarmTooltip from './vendor/react-bits/WarmTooltip/WarmTooltip/WarmTooltip'
import SplitText from './vendor/react-bits/SplitText/SplitText/SplitText'
import RubberSegment from './vendor/react-bits/RubberSegment/RubberSegment/RubberSegment'
import GlideSelect from './vendor/react-bits/GlideSelect/GlideSelect/GlideSelect'
import AnimatedList from './vendor/react-bits/AnimatedList/AnimatedList/AnimatedList'
import Counter from './vendor/react-bits/Counter/Counter/Counter'
import GradualBlur from './vendor/react-bits/GradualBlur/GradualBlur/GradualBlur'
import StaggeredMenu from './vendor/react-bits/StaggeredMenu/StaggeredMenu/StaggeredMenu'
import MagicBento from './vendor/react-bits/MagicBento/MagicBento/MagicBento'
import { ExpandableTabs } from './vendor/beui/expandable-tabs/components/motion/expandable-tabs'
import { MorphingSearch } from './vendor/beui/morphing-search/components/motion/morphing-search'
import { ExpandingArrowButton } from './vendor/beui/expanding-arrow-button/components/motion/expanding-arrow-button'
import { CenterMorphModal, CenterMorphModalContent, CenterMorphModalTrigger } from './vendor/beui/center-morph-modal/components/motion/center-morph-modal'
import { AnimatedToastStack } from './vendor/beui/animated-toast-stack/components/motion/animated-toast-stack'
import { Citations } from './vendor/beui/citations/components/agents/citations'
import { StreamingResponse } from './vendor/beui/streaming-response/components/agents/streaming-response'
import { Timeline } from './vendor/beui/timeline/components/motion/timeline'
import { DynamicIsland } from './vendor/beui/dynamic-island/components/motion/dynamic-island'
import { Breadcrumb, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from './vendor/beui/breadcrumb/components/motion/breadcrumb'
import { Button } from './vendor/boardui/app/components/base/buttons/button'
import { ButtonGroup, ButtonGroupItem } from './vendor/boardui/app/components/base/buttons/button-group'
import { LinkButton } from './vendor/boardui/app/components/base/buttons/link-button'
import { SegmentedControl, SegmentedControlItem } from './vendor/boardui/app/components/base/segmented-control/segmented-control'
import { ComboBox, ComboBoxItem } from './vendor/boardui/app/components/base/combobox/combobox'
import { Chip } from './vendor/boardui/app/components/base/badges/chip'
import { SearchField } from './vendor/boardui/app/components/base/search-field/search-field'
import { Checkbox } from './vendor/boardui/app/components/base/checkbox/checkbox'
import { Tab, TabList, TabPanel, Tabs } from './vendor/boardui/app/components/base/tabs/tabs'
import { StatCards } from './vendor/boardui/app/components/application/dashboard/stat-cards'
import { FileUpload } from './vendor/boardui/app/components/base/file-upload/file-upload'
import { DataTableExample } from './vendor/boardui/app/components/application/docs/examples/data-table-example'
import { Scrub } from './vendor/bencho/time-scrubber/registry/bencho/time-scrubber/Scrub'
import { ContextMeter } from './vendor/bencho/context-meter/registry/bencho/context-meter/ContextMeter'
import { LiquidGlass } from './vendor/bencho/glass-bubble/registry/bencho/glass-bubble/LiquidGlass'
import './vendor/beui/theme.css'
import './vendor/boardui/app/styles/globals.css'

export function MoreSources() {
  const [island, setIsland] = useState<string | null>(null)
  const [toasts, setToasts] = useState([{ id: '1', title: 'Saved', status: 'success' as const }])
  return (
    <>
      <section>
        <h2>React Bits, continued</h2>
        <div className="row">
          <StatusMark status="running" label="Preparing" />
          <WarmTooltip content="Published scores"><button className="stage-reopen">Warm Tooltip</button></WarmTooltip>
          <Counter value={2035} />
        </div>
        <SplitText text="AI and Future of Work" />
        <div className="mt-4"><RubberSegment items={['3D', 'Map', 'Tasks']} defaultValue="3D" /></div>
        <div className="mt-4"><GlideSelect options={['All fields', 'Business', 'Healthcare']} defaultValue="All fields" /></div>
        <div className="relative mt-4 h-40 overflow-hidden rounded-2xl border border-white/10 p-4">
          A reading surface
          <GradualBlur position="bottom" height="4rem" />
        </div>
        <div className="mt-4 h-64 overflow-auto rounded-2xl border border-white/10">
          <AnimatedList items={['Financial Analyst', 'Registered Nurse', 'Software Developer']} />
        </div>
        <div className="relative mt-4 h-72 overflow-hidden rounded-2xl">
          <StaggeredMenu isFixed={false} logoUrl="/icons/icon-192.png" items={[{ label: 'Guide', ariaLabel: 'Guide', link: '#guide' }, { label: 'Sources', ariaLabel: 'Sources', link: '#sources' }]} displaySocials={false} />
        </div>
        <div className="mt-4"><MagicBento /></div>
      </section>
      <section>
        <h2>beUI</h2>
        <ExpandableTabs items={[
          { id: 'skills', label: 'My Skills', icon: <span>S</span>, content: <p>Skills panel</p> },
          { id: 'ideas', label: 'Startup Ideas', icon: <span>I</span>, content: <p>Ideas panel</p> },
        ]} />
        <div className="mt-4"><MorphingSearch items={[{ id: '1', title: 'Financial Analyst' }, { id: '2', title: 'Registered Nurse' }]} /></div>
        <div className="row mt-4">
          <ExpandingArrowButton>Open course</ExpandingArrowButton>
          <CenterMorphModal>
            <CenterMorphModalTrigger><button className="stage-reopen">Center Morph Modal</button></CenterMorphModalTrigger>
            <CenterMorphModalContent ariaLabel="Roadmap"><p className="p-5">Roadmap window</p></CenterMorphModalContent>
          </CenterMorphModal>
          <button className="stage-reopen" onClick={() => setIsland(island ? null : 'status')}>Dynamic Island</button>
        </div>
        <div className="mt-4"><DynamicIsland view={island}>{island ? 'Scores ready' : 'Sources'}</DynamicIsland></div>
        <div className="mt-4">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbLink href="#world">World</BreadcrumbLink>
              <BreadcrumbSeparator />
              <BreadcrumbPage>Business</BreadcrumbPage>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div className="mt-4"><Citations defaultOpen citations={[{ id: 'bls', title: 'BLS Employment Projections', domain: 'bls.gov', url: 'https://www.bls.gov/emp/' }]} /></div>
        <div className="mt-4"><StreamingResponse status="complete">Published figures stay fixed while this note is shown.</StreamingResponse></div>
        <div className="mt-4 h-80 overflow-hidden rounded-2xl">
          <Timeline height={320} events={[
            { id: 'a', date: '2026-01-01', title: 'Check the baseline' },
            { id: 'b', date: '2026-04-01', title: 'Build a review routine' },
          ]} />
        </div>
        <div className="mt-4"><AnimatedToastStack toasts={toasts} duration={0} onDismiss={id => setToasts(rows => rows.filter(row => row.id !== id))} /></div>
      </section>
      <section className="dark">
        <h2>BoardUI</h2>
        <div className="row">
          <Button>Button</Button>
          <Chip>AI scores</Chip>
          <LinkButton href="#course">Open course</LinkButton>
        </div>
        <div className="mt-4">
          <ButtonGroup>
            <ButtonGroupItem>My Skills</ButtonGroupItem>
            <ButtonGroupItem>Startup Ideas</ButtonGroupItem>
            <ButtonGroupItem>Career Paths</ButtonGroupItem>
          </ButtonGroup>
        </div>
        <div className="mt-4">
          <SegmentedControl aria-label="View" defaultSelectedKeys={['3d']}>
            <SegmentedControlItem id="3d">3D</SegmentedControlItem>
            <SegmentedControlItem id="map">Map</SegmentedControlItem>
            <SegmentedControlItem id="tasks">Tasks</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="mt-4 max-w-sm"><SearchField aria-label="Find a role" placeholder="Find a role" /></div>
        <div className="mt-4"><Checkbox>Financial Analyst</Checkbox></div>
        <div className="mt-4 max-w-sm">
          <ComboBox label="Job" placeholder="Search jobs">
            <ComboBoxItem id="analyst">Financial Analyst</ComboBoxItem>
            <ComboBoxItem id="nurse">Registered Nurse</ComboBoxItem>
          </ComboBox>
        </div>
        <div className="mt-4">
          <Tabs>
            <TabList aria-label="Role sections">
              <Tab id="insight">Strategic Insight</Tab>
              <Tab id="tasks">Tasks</Tab>
            </TabList>
            <TabPanel id="insight">Insight stays a labeled section.</TabPanel>
            <TabPanel id="tasks">Task list</TabPanel>
          </Tabs>
        </div>
        <div className="mt-4"><StatCards count={4} /></div>
        <div className="mt-4"><FileUpload /></div>
        <div className="mt-4"><DataTableExample pageSize={5} showSizeToggle={false} /></div>
        <p className="gallery-note">BoardUI Typography is the fetched stylesheet, applied by this section’s theme tokens. Account Settings is a BoardUI Pro template and was not fetched.</p>
      </section>
      <section>
        <h2>Bencho</h2>
        <Scrub />
        <div className="mt-4"><ContextMeter style="Bar" /></div>
        <div className="mt-4"><LiquidGlass /></div>
      </section>
    </>
  )
}
