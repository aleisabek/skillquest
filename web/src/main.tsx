import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './theme/ThemeProvider';
import { Opening } from './motion/Opening';
import { Recovery } from './shell/Recovery';
import { BetaApp } from './beta/BetaApp';
import { resolveEdition } from './edition';
/* Each edition's styles come in as text and only the chosen one is put on the page, so Stable's styles (Tailwind's
   reset included) never reach Beta and Beta's never reach Stable. See edition.ts. */
import stableCss from './styles/index.css?inline';
import betaCss from './beta/beta.css?inline';

const edition = resolveEdition();
document.documentElement.dataset.edition = edition;
const style = document.createElement('style');
style.dataset.edition = edition;
style.textContent = edition === 'beta' ? betaCss : stableCss;
document.head.appendChild(style);

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Recovery>
      {edition === 'beta' ? <BetaApp /> : (
        <ThemeProvider>
          <App />
          <Opening />
        </ThemeProvider>
      )}
    </Recovery>
  </StrictMode>,
);
