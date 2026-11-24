import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './theme/ThemeProvider';
import { Opening } from './motion/Opening';
import { Recovery } from './shell/Recovery';
import './styles/index.css';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Recovery>
      <ThemeProvider>
        <App />
        <Opening />
      </ThemeProvider>
    </Recovery>
  </StrictMode>,
);
