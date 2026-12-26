import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { init } from './store';
void init();
createRoot(document.getElementById('root')!).render(<App />);
