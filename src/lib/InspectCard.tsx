import type { InspectInfo } from '../store';

export default function InspectCard({ info, onClose }: { info: InspectInfo; onClose: () => void }) {
  return (
    <div className="inspect" role="dialog" aria-modal="true">
      <div className="inspect__card">
        <button type="button" className="inspect__close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <div className="inspect__head">
          <span className="inspect__eyebrow">{info.subtitle ?? 'INSPECT'}</span>
          <h2 className="inspect__title">{info.title}</h2>
        </div>
        <p className="inspect__body">{info.body}</p>
        {info.facts && info.facts.length > 0 && (
          <dl className="inspect__facts">
            {info.facts.map((f) => (
              <div key={f.label} className="inspect__fact">
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
