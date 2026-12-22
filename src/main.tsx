import React from 'react';
import ReactDOM from 'react-dom/client';
// Font dibundel lokal agar tampilan identik dengan versi web dan tetap bekerja offline.
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/varela-round/400.css';
import '@fontsource/fira-code/400.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/source-code-pro/400.css';
import FlogicPage from './FlogicPage';
import './index.css';
import { installClipboardFallback } from './platform/clipboard';

installClipboardFallback();

document.title = 'Flogic';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <FlogicPage />
  </React.StrictMode>
);
