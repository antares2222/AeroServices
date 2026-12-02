const SETTINGS_PASSWORD='5555';
async function openSettings(){showPanel('settings');}
// Déverrouille (mot de passe) et prépare l'affichage du panneau Paramètres ; renvoie true si accès accordé
async function prepareSettings(){
  if(sessionStorage.getItem('crewbus_settings_unlocked')!=='1'){
    const pwd=await askPin();
    if(pwd===null)return false; // annulé
    // Le serveur (Worker) fait foi ; si injoignable, non configuré ou pas encore mis à jour, repli sur le code local
    let ok=null;
    const url=cloudUrl('auth=1');
    if(url){
      try{
        const r=await fetch(url,{headers:{'X-Settings-Password':pwd},cache:'no-store'});
        if(r.status===200)ok=true;else if(r.status===401)ok=false;
      }catch(e){}
    }
    if(ok!==true)ok=(pwd===SETTINGS_PASSWORD);
    else if(url)sessionStorage.setItem('crewbus_settings_pwd',pwd);
    pinHide();
    if(!ok){await pinError();return false;}
    sessionStorage.setItem('crewbus_settings_unlocked','1');
  }
  if(_remoteEmpty&&sessionStorage.getItem('crewbus_settings_pwd'))pushParams(); // première mise en ligne des paramètres
  cloudStatusIdle();
  renderSettings();
  initAccordion();
  // Refléter le décalage UTC actuellement sélectionné
  document.getElementById('utc1Btn').classList.toggle('sel',PARAMS.utcOffset===1);
  document.getElementById('utc2Btn').classList.toggle('sel',PARAMS.utcOffset!==1);
  return true;
}
function setUtcOffset(n,el){
  PARAMS.utcOffset=n;
  document.querySelectorAll('#utc1Btn,#utc2Btn').forEach(b=>b.classList.remove('sel'));
  el.classList.add('sel');
  saveParamsToStorage(PARAMS); // sauvegarde immédiate
}
function closeSettings(){showPanel('main');}
function saveSettings(){
  saveParamsToStorage(PARAMS);
  // Notification (on reste sur le panneau Paramètres)
  const btn=document.querySelector('.settings-save');
  btn.textContent='✓ SAUVEGARDÉ !';
  setTimeout(()=>btn.textContent='✓ SAUVEGARDER',1500);
}

function renderSettings(){
  const keys={
    'cb-swp-list':'swissport_cb','cb-avia-list':'avia_cb',
    'cat-list':'catering',
    'ops-wfs-ex-list':'wfs_ops_exclude','ops-chal-list':'challenge_ops',
    'ops-swp-list':'swissport_ops','ops-avia-list':'avia_ops',
    'fedex-ac-list':'fedex_ac_types',
    'hs-default-list':'headset_default'
  };
  for(const [elId,key] of Object.entries(keys)){
    const el=document.getElementById(elId);
    if(!el)continue;
    const list=PARAMS[key]||[];
    el.innerHTML=list.length
      ? list.map(p=>`<span class="prefix-tag">${p}<button onclick="removePrefix('${key}','${p}')">✕</button></span>`).join('')
      : `<span style="color:#9aa0a6;font-size:11px;font-family:var(--f-m)">Aucun</span>`;
  }
  if(typeof renderReportSettings==='function')renderReportSettings();
  if(typeof renderWoSettings==='function')renderWoSettings();
}

function addPrefix(inputId, key){
  const input=document.getElementById(inputId+'-input');
  if(!input)return;
  const val=input.value.toUpperCase().trim();
  if(!val)return;
  if(!PARAMS[key])PARAMS[key]=[];
  if(!PARAMS[key].includes(val))PARAMS[key].push(val);
  input.value='';
  renderSettings();
  saveParamsToStorage(PARAMS); // sauvegarde immédiate, pas besoin d'attendre le clic SAUVEGARDER
}

function removePrefix(key, val){
  if(!PARAMS[key])return;
  PARAMS[key]=PARAMS[key].filter(p=>p!==val);
  renderSettings();
  saveParamsToStorage(PARAMS); // sauvegarde immédiate
}


// ── Écran de verrouillage (code à 4 chiffres, style iPhone) ──
let _pinRes=null,_pinVal='';
function pinEl(){
  let el=document.getElementById('pinLock');
  if(el)return el;
  el=document.createElement('div');el.id='pinLock';el.hidden=true;
  el.innerHTML='<div class="pin-card" role="dialog" aria-modal="true" aria-label="Code des paramètres">'+
    '<div class="pin-ico">🔒</div><div class="pin-t">Paramètres</div><div class="pin-s" id="pinMsg">Saisis le code</div>'+
    '<div class="pin-dots" id="pinDots"><i></i><i></i><i></i><i></i></div>'+
    '<div class="pin-pad">'+[1,2,3,4,5,6,7,8,9].map(n=>`<button type="button" data-k="${n}">${n}</button>`).join('')+
    '<button type="button" class="pin-act" data-k="x">Annuler</button><button type="button" data-k="0">0</button><button type="button" class="pin-act" data-k="b" aria-label="Effacer">⌫</button></div></div>';
  el.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(b)pinKey(b.dataset.k);else if(e.target===el)pinKey('x');}); // (le tactile passe par touchend + preventDefault : pas de clic fantôme)
  el.addEventListener('touchend',e=>{const b=e.target.closest('button[data-k]');if(b){e.preventDefault();pinKey(b.dataset.k);}},{passive:false});
  el.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
  document.body.appendChild(el);
  return el;
}
function askPin(){
  const el=pinEl();_pinVal='';pinDraw();
  document.getElementById('pinMsg').textContent='Saisis le code';el.classList.remove('err');
  el.hidden=false;document.documentElement.classList.add('pin-open');
  document.addEventListener('keydown',pinKeydown,true);
  return new Promise(res=>{_pinRes=res;});
}
function pinDone(v){
  document.removeEventListener('keydown',pinKeydown,true);
  const r=_pinRes;_pinRes=null;
  if(v===null)pinHide();
  if(r)r(v);
}
function pinDraw(){document.querySelectorAll('#pinDots i').forEach((d,i)=>d.classList.toggle('on',i<_pinVal.length));}
function pinKey(k){
  if(!_pinRes)return;
  if(k==='x')return pinDone(null);
  if(k==='b'){_pinVal=_pinVal.slice(0,-1);pinDraw();return;}
  if(_pinVal.length>=4)return;
  _pinVal+=k;pinDraw();
  if(_pinVal.length===4)setTimeout(()=>pinDone(_pinVal),120);
}
function pinKeydown(e){
  if(e.key>='0'&&e.key<='9'){e.preventDefault();e.stopPropagation();pinKey(e.key);}
  else if(e.key==='Backspace'){e.preventDefault();e.stopPropagation();pinKey('b');}
  else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();pinKey('x');}
}
async function pinError(){
  const el=pinEl();el.hidden=false;
  document.getElementById('pinMsg').textContent='Code incorrect';
  el.classList.add('err');
  await new Promise(r=>setTimeout(r,650));
  el.hidden=true;el.classList.remove('err');document.documentElement.classList.remove('pin-open');
}
// Cache la fenêtre quand l'accès est accordé (appelé par prepareSettings via le retour true)
function pinHide(){const el=document.getElementById('pinLock');if(el)el.hidden=true;document.documentElement.classList.remove('pin-open');}

// ── Rubriques repliables (plus besoin de tout faire défiler) ──
let _accInit=false;
function initAccordion(){
  const root=document.getElementById('pSettings');if(!root)return;
  if(!_accInit){
    _accInit=true;
    root.addEventListener('click',e=>{
      const t=e.target.closest('.settings-section-title');if(!t||!root.contains(t))return;
      const sec=t.closest('.settings-section');if(!sec)return;
      const open=sec.classList.contains('collapsed');
      root.querySelectorAll('.settings-section.acc').forEach(x=>x.classList.add('collapsed'));
      if(open){sec.classList.remove('collapsed');setTimeout(()=>sec.scrollIntoView({block:'nearest',behavior:'smooth'}),30);}
    });
  }
  root.querySelectorAll('.settings-section').forEach(sec=>{
    if(sec.classList.contains('acc')||!sec.querySelector('.settings-section-title'))return;
    sec.classList.add('acc','collapsed');
    sec.querySelector('.settings-section-title').setAttribute('role','button');
  });
}
