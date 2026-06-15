import './style.css';

const landing = document.getElementById('landing');
const app = document.getElementById('app');
const loading = document.getElementById('loading');
const sheet = document.getElementById('instructions');

let booting = false;

async function enterGame() {
  if (booting) return;
  booting = true;
  sheet.hidden = true;
  app.hidden = false;
  loading.hidden = false;
  landing.classList.add('landing--hide');
  // Lazy-load the heavy game bundle (Three.js + Rapier) only when entering.
  const { boot } = await import('./main.js');
  await boot();
  setTimeout(() => {
    landing.style.display = 'none';
  }, 600);
}

document.getElementById('enter').addEventListener('click', enterGame);
document.getElementById('howEnter').addEventListener('click', enterGame);
document.getElementById('howto').addEventListener('click', () => (sheet.hidden = false));
document.getElementById('howClose').addEventListener('click', () => (sheet.hidden = true));
sheet.addEventListener('click', (e) => {
  if (e.target === sheet) sheet.hidden = true;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !sheet.hidden) sheet.hidden = true;
});

// Deep-link straight into the game (e.g. for an "Open app" shortcut).
if (location.hash === '#play') enterGame();
