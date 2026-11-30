// ── PANNEAUX : 1 Timeline · 2 Crew-bus & Opération (défaut) · 3 Shift report · 4 Paramètres ──
// Même navigation sur téléphone (barre du bas) et ordinateur (menu sous l'en-tête).
const PANELS={tl:'pTl',main:'pMain',report:'pReport',settings:'pSettings'};
let curPanel='main';
async function showPanel(name){
  if(!PANELS[name])return;
  // Les paramètres restent protégés : si le mot de passe est refusé/annulé, on ne change pas de panneau
  if(name==='settings'&&curPanel!=='settings'){
    const ok=await prepareSettings();
    if(!ok)return;
  }
  curPanel=name;
  for(const[k,id]of Object.entries(PANELS)){
    const el=document.getElementById(id);
    if(el)el.hidden=(k!==name);
  }
  document.querySelectorAll('[data-panel]').forEach(b=>b.classList.toggle('active',b.dataset.panel===name));
  window.scrollTo(0,0);
  if(name==='tl'&&typeof renderTimeline==='function')renderTimeline();
  if(name==='report'&&typeof renderReport==='function')renderReport();
}
