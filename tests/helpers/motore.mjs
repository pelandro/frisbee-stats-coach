// Motore del browser per le prove: FSC_ENGINE=webkit (lo stesso motore di Safari su iPhone, in versione Playwright per Linux) oppure chromium (predefinito).
// ATTENZIONE: Playwright WebKit NON è Safari su iPhone: stesso motore di disegno e di CSS, ma niente iOS (barra di Safari, PWA installata, tastiera, gesti di sistema,
// GPU del telefono). Quello che passa qui va comunque provato su un iPhone vero (docs/CHECKLIST-IPHONE.md).
import { chromium, webkit } from 'playwright';
export const ENGINE = (process.env.FSC_ENGINE || 'chromium').toLowerCase() === 'webkit' ? 'webkit' : 'chromium';
const pick = ENGINE === 'webkit' ? webkit : chromium;
// se il motore non è installato si dice come installarlo, invece di un errore illeggibile (le prove WebKit non vanno saltate in silenzio)
export const engine = { launch: async (o) => { try { return await pick.launch(o); } catch (e) { if (/Executable doesn't exist|install/i.test(e.message)) throw new Error(`Il browser ${ENGINE} di Playwright non è installato: npx playwright install --with-deps ${ENGINE}`); throw e; } } };
export const isWebKit = ENGINE === 'webkit';
