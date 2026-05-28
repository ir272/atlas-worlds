import { useApp } from '../store';
import type { WorldDef } from '../worlds';

export default function ParamPanel({ world }: { world: WorldDef }) {
  const params = useApp((s) => s.params[world.id] ?? {});
  const setParam = useApp((s) => s.setParam);
  return (
    <div className="params" style={{ '--accent': world.accent } as React.CSSProperties}>
      <div className="params__label">PARAMETERS</div>
      {world.params.map((p) => {
        const value = params[p.key] ?? p.default;
        return (
          <div key={p.key} className="params__row">
            <div className="params__top">
              <span className="params__name">{p.label}</span>
              <span className="params__value">{p.format ? p.format(value) : value.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={p.min}
              max={p.max}
              step={p.step}
              value={value}
              onChange={(e) => setParam(world.id, p.key, parseFloat(e.target.value))}
              aria-label={p.label}
            />
          </div>
        );
      })}
    </div>
  );
}
