// A scene is a useful viewing context, not necessarily a single export. Keep
// related hosts, marks and non-visual helpers with the surface that uses them.
export interface Scene {
  id: string
  name: string
  files: string[]
  treatment: string
  phone?: boolean
}

function preview(id: string, name: string, modules: string, treatment: string, phone = false): Scene {
  const files = modules ? modules.split(' ').map(file => `${file}.tsx`) : []
  return { id, name, files, treatment, phone }
}

export const catalog = [
  {
    name: 'Introduction',
    scenes: [
      preview('landing', 'Landscape intro', '', 'Move across the contours, then hover the magnetic action. The title resolves in layers, the counts settle once and Explore opens the real landscape.'),
      preview('intro', 'Welcome dialog', 'IntroModal', 'A soft-focus backdrop separates the welcome panel from the scene. The glass rim catches the light as the sheet settles.'),
      preview('library', 'Fetched library pieces', '', 'Live React Bits and 21st.dev components, copied from their registries. Use this page to inspect Magnet, Spotlight Card, Glass Surface, Shimmer Button, and the other fetched pieces.'),
      preview('motion', 'Interaction studies', '', 'React Bits Magnet, Spotlight Card and Animated Content, with the 21st.dev Shimmer Button.'),
    ],
  },
  {
    name: 'Navigation',
    scenes: [
      preview('header', 'Header & search', 'UI Header', 'The switch, tools and search share a graphite surface. Focus lights the search edge; labels and source badges stay still.'),
      preview('help', 'Help menu', 'HelpMenu', 'An inset edge and soft shadow separate the menu. Move between rows to see the short highlight transition.'),
      preview('more', 'Mobile menu', 'MobileMoreSheet', 'A softened scrim and spring-like sheet entrance frame the touch controls. Pressed buttons compress slightly.', true),
      preview('install', 'Install prompt', 'InstallTip', 'A quiet glass shelf and inset rim frame the instructions. The close icon rotates on hover.', true),
    ],
  },
  {
    name: '3D landscape',
    scenes: [
      preview('landscape', 'World overview', 'Landscape world/CameraRig world/LinesBoundary world/WorldMarkers world/WorldTerrain', 'Hover a field or drag to orbit. Label backplates gain depth and contrast. Geometry, camera, family lines and terrain shading stay native.'),
      preview('particles', 'Data particles', 'DataParticles', 'An isolated canvas puts the existing particle motion against deep ink. The emitter and timing are unchanged.'),
    ],
  },
  {
    name: 'Fields & schools',
    scenes: [
      preview('field', 'Field explorer', 'WorldBar world/StagePins world/StageTerrain', 'The field controls sit on a frosted rail. Pins retain their placement and reveal detail on hover, without moving the underlying peaks.'),
      preview('schools', 'IU schools', 'SchoolPicker SchoolJobs world/SchoolRings', 'A shared menu surface and soft row feedback leave the original school rings and highlights unobstructed.'),
    ],
  },
  {
    name: 'Map controls',
    scenes: [
      preview('year', 'Year slider', 'YearSlider', 'Drag the illuminated thumb or use arrow keys. Tabular figures prevent shifting; the halo responds to focus and pressure.'),
      preview('legend', 'Exposure key', 'Legend', 'Compare the existing legend with a proposed redundant encoding: numbered ticks, a slashed marker and a blue–teal–yellow scale.'),
    ],
  },
  {
    name: 'US map',
    scenes: [
      preview('map', 'State map', 'MapView', 'Hover a state to inspect existing values. The map keeps its sequential ramp while overlays receive a lifted glass surface.'),
      preview('roles', 'Role selector', 'RoleSelector RoleSelectorBody', 'A luminous focus ring and quiet row transitions keep the selected roles easy to scan. Try searching or toggling a role.'),
      preview('filters', 'Mobile filters', 'RoleFilterButton RoleFilterSheet', 'A layered sheet elevates the fixed search area above the scrolling rows. Tap to change a selection.', true),
    ],
  },
  {
    name: 'Tasks',
    scenes: [
      preview('tasks', 'Task breakdown', 'TaskSplitView', 'Crisp figures and low-contrast separators organize the list. Bars keep their true widths; focus and hover are confined to controls.'),
    ],
  },
  {
    name: 'Job details',
    scenes: [
      preview('job', 'Job panel', 'JobDetailPanel careerPaths/OpenCareerPathsButton mapPaths/ShowPathsOnMapButton', 'Move over the stat tiles for a soft tracking highlight. Buttons respond to pressure; pay, scores and rankings never animate through false values.'),
      preview('unscored', 'Unscored job', 'OccupationPanel', 'The same glass frame keeps the slate missing-score treatment distinct. No score is substituted.'),
      preview('pay', 'Pay & sources', 'RolePay ProvenanceBadge SharedAnswerNote', 'An illuminated reading card separates the pay figure, source label and saved-answer note.'),
      preview('charts', 'Chart collection', 'charts/ImpactMatrixChart charts/RadialGauge charts/Sparkline charts/TaskCompositionChart', 'Staggered glass panels reveal the four native SVGs. Move over each panel to light its edge; the marks stay fixed.'),
    ],
  },
  {
    name: 'Reports & tools',
    scenes: [
      preview('skills', 'My skills', 'SkillsModal ui/ResumePrivacyNote', 'The upload target has a softly lit dashed edge. Focus highlights the text field; the privacy note stays readable. Use sample text only.'),
      preview('ideas', 'Startup ideas', 'StartupIdeasModal', 'The founder input sits above a subtle gradient. Input focus and tactile controls guide the next action. Use sample text only.'),
      preview('upskill', 'Defend & build', 'UpskillModal CourseLinkButton', 'Course actions have a brighter edge and a small icon nudge on hover, inside a matte reading sheet.'),
      preview('roadmap', 'Career roadmap', 'Modals/RoadmapModal reports/RoadmapReport', 'A single eased entrance introduces the report. Hairlines and raised sections separate the phases without animating the text.'),
      preview('scenario', 'Day in the life', 'Modals/ScenarioModal reports/ScenarioReport', 'A shaded reading surface and tighter headings distinguish each passage. The answer appears as a whole.'),
      preview('guide', 'Student guide', 'Modals/StudentGuideModal', 'An inset frame, subdued scrollbar and crisp title separate the guide from its backdrop.'),
      preview('health', 'System status', 'Modals/HealthCheckModal', 'Soft depth and tabular numbers reduce visual noise around the status indicators. Diagnostic results here are local examples.'),
      preview('methods', 'Methodology', 'MethodologyModal', 'A dense reading panel uses brighter secondary text, tracked headings and a restrained focus treatment.'),
      preview('rescore', 'Re-score confirmation', 'RescoreConfirmModal', 'A quiet scrim and an elevated confirmation panel keep the estimate prominent. No paid scoring runs in the gallery.'),
    ],
  },
  {
    name: 'Career paths',
    scenes: [
      preview('career-search', 'Job search', 'careerPaths/CareerPathsHost', 'A radial wash frames the search input. Focus adds a fine halo and the result rows brighten on hover.'),
      preview('career', 'Career explorer', 'careerPaths/CareerPathsView', 'The central job catches a moving highlight. Adjacent cards respond to hover while the arrows, trail and step colors stay anchored.'),
    ],
  },
  {
    name: 'Paths on map',
    scenes: [
      preview('paths', 'Routes & pins', 'mapPaths/PathsHosts mapPaths/PathsUi world/PathArcs', 'A glass control panel separates the filters from the map. Try the step chips or a numbered row; path colors and arc physics are unchanged.'),
    ],
  },
  {
    name: 'Saved',
    scenes: [
      preview('dashboard', 'Saved dashboard', 'dashboard/DashboardPage dashboard/StatTiles dashboard/FilterBar dashboard/ActivityTable', 'Raised tiles, clear focus outlines and soft row emphasis separate summary, filters and activity. Counts stay stationary.'),
      preview('reports', 'Saved reports', 'dashboard/SavedReports reports/SkillsReport reports/StartupIdeasReport', 'Open any of four sample reports. A pointer-following light moves across each cover, followed by a short sheet reveal.'),
      preview('training', 'Training log', 'dashboard/TrainingLog', 'Fine dividers and tabular dates organize the log inside an elevated glass panel.'),
      preview('account', 'Account settings', 'dashboard/AccountSection', 'A quiet inset panel separates identity controls. Buttons soften on press; this preview does not connect to a real account.'),
    ],
  },
  {
    name: 'Interface details',
    scenes: [
      preview('icons', 'Icon library', 'ui/Icons', 'Hover or focus a glyph to raise and illuminate its tile. Names remain visible and all original strokes are intact.'),
      preview('modal', 'Dialog & close', 'ui/Modal ui/CloseButton', 'Open and dismiss the dialog. The scrim fades first, the panel settles by eight pixels and the close icon turns on hover.'),
      preview('toast', 'Notifications', 'ui/Toast', 'Trigger a notification to see the glass stack enter from below. Each message keeps its original status color and dismissal behavior.'),
      preview('skeleton', 'Loading skeleton', 'ui/Skeleton', 'A narrow diagonal sheen passes over the placeholders in place of a full-card flash.'),
      preview('empty', 'Empty state', 'ui/EmptyState', 'An inset medallion and a fine rim give the message a focal point without suggesting an error.'),
      preview('tour', 'Guided tour', 'GuidedTour', 'A lifted instruction surface and tactile controls preserve the original target positions and tour sequence.'),
      preview('error', 'Error recovery', 'ErrorBoundary', 'A restrained background and a lit retry action keep the recovery path clear. The failure state is simulated.'),
      preview('webgl', 'WebGL fallback', 'WebGLFallback', 'A static ink gradient and high-contrast controls work without WebGL. No canvas is needed to read the message.'),
    ],
  },
]

export const scenes = catalog.flatMap(group => group.scenes)
export const moduleCount = new Set(scenes.flatMap(scene => scene.files)).size
