import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { init, isDesktop } from './store';
document.documentElement.classList.toggle('web', !isDesktop); // no window buttons to make room for
void init();
createRoot(document.getElementById('root')!).render(<App />);
