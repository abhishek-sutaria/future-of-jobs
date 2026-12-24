import { StrictMode, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { catalog, moduleCount, scenes } from './catalog'
import './gallery.css'

function Gallery() {
  const params = new URLSearchParams(location.search)
  const [scene, setScene] = useState(params.get('scene') || 'landing')
  const [query, setQuery] = useState('')
  const [theme, setTheme] = useState<'polished' | 'original'>('polished')
  const [motion, setMotion] = useState<'on' | 'off'>('on')
  const [phone, setPhone] = useState(false)
  const selected = scenes.find(item => item.id === scene) ?? scenes[0]
  const groups = useMemo(() => catalog.map(group => ({
    ...group,
    scenes: group.scenes.filter(item => `${item.name} ${item.files.join(' ')}`.toLowerCase().includes(query.toLowerCase())),
  })).filter(group => group.scenes.length), [query])

  const open = (id: string) => {
    setScene(id)
    const next = new URL(location.href)
    next.searchParams.set('scene', id)
    history.replaceState(null, '', next)
  }

  const frame = `/gallery/stage.html?scene=${encodeURIComponent(scene)}&theme=${theme}&motion=${motion}`

  return (
    <div className="gallery">
      <aside className="gallery-rail">
        <h1>Component gallery</h1>
        <p>{moduleCount} app modules, plus pieces fetched from React Bits, 21st.dev, beUI, BoardUI, and Bencho.</p>
        <input className="gallery-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search a screen or file" aria-label="Search previews" />
        {groups.map(group => (
          <div className="gallery-group" key={group.name}>
            <h2>{group.name}</h2>
            {group.scenes.map(item => (
              <button key={item.id} className="gallery-link" aria-current={item.id === scene} onClick={() => open(item.id)}>{item.name}</button>
            ))}
          </div>
        ))}
      </aside>
      <main className="gallery-main">
        <div className="gallery-bar">
          <strong>{selected.name}</strong>
          <button type="button" onClick={() => setTheme(theme === 'polished' ? 'original' : 'polished')}>{theme === 'polished' ? 'Polished' : 'Original'}</button>
          <button type="button" onClick={() => setMotion(motion === 'on' ? 'off' : 'on')}>Motion {motion}</button>
          <button type="button" onClick={() => setPhone(!phone)}>{phone ? 'Desktop frame' : 'Phone frame'}</button>
          <a href={frame} target="_blank" rel="noreferrer">Open preview</a>
        </div>
        <p className="gallery-note" style={{ padding: '8px 16px', margin: 0 }}>{selected.treatment}</p>
        <iframe key={frame} className={phone || selected.phone ? 'gallery-frame phone' : 'gallery-frame'} title={selected.name} src={frame} />
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><Gallery /></StrictMode>)
