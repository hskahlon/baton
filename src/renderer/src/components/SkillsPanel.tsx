import { useStore } from '../store'

export default function SkillsPanel(): React.JSX.Element {
  const { skills, toggleSkill, setRightPanel } = useStore()

  return (
    <aside className="panel">
      <div className="panel-header">
        <h3>Skills</h3>
        <button className="icon-btn" onClick={() => setRightPanel('none')}>
          ×
        </button>
      </div>
      <p className="panel-hint">
        Skills are reusable instructions Baton applies automatically. Toggle them per your needs — or drop your own
        <code>.md</code> files into the skills folder.
      </p>
      <div className="skill-list">
        {skills.map((s) => (
          <label key={s.name} className="skill-item">
            <div className="skill-text">
              <div className="skill-name">{s.name}</div>
              <div className="skill-desc">{s.description || 'No description'}</div>
            </div>
            <span className={`switch ${s.enabled ? 'on' : ''}`}>
              <input
                type="checkbox"
                checked={s.enabled}
                onChange={(e) => void toggleSkill(s.name, e.target.checked)}
              />
              <span className="knob" />
            </span>
          </label>
        ))}
        {skills.length === 0 && <div className="dim">No skills yet.</div>}
      </div>
      <button className="btn block" onClick={() => void window.baton.skills.openFolder()}>
        Open skills folder
      </button>
    </aside>
  )
}
