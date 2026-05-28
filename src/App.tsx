import { useApp } from './store';
import Hub from './Hub';
import WorldFrame from './WorldFrame';
import { worldById } from './worlds';

export default function App() {
  const activeWorld = useApp((s) => s.activeWorld);
  const def = worldById(activeWorld);

  if (!def) return <Hub />;

  const WorldComponent = def.component;
  return (
    <WorldFrame>
      <WorldComponent />
    </WorldFrame>
  );
}
