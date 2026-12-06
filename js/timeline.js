// ── PANNEAU TIMELINE : avions du FIDS ayant une tâche (mêmes filtres que Crew-bus / Opération) ──
// Par défaut le shift en cours (suivi automatiquement) ; boutons « Shift avant / après » pour naviguer.
// Cette navigation est indépendante du shift de travail (panneau Crew-bus) : elle ne vide rien.
const TL_SHIFTS=['EARLY','LATE','NIGHT'];
const TL_LABEL={EARLY:'06:00–14:00',LATE:'14:00–22:00',NIGHT:'22:00–06:00'};
const TL_PALETTE=['#2563eb','#7c3aed','#059669','#d97706','#0891b2','#db2777','#65a30d','#9333ea'];
const TL_FIXED={WFS:'#2563eb',CHALLENGE:'#7c3aed',SWISSPORT:'#059669',SAL:'#d97706',AVIAPARTNER:'#d97706',FEDEX:'#9333ea',BAS:'#db2777'};
let TLV={auto:true,date:null,shift:null};
const TL_MARGIN=4;   // heures visibles avant/après le shift

function tlColor(hw){
  const h=(hw||'').toUpperCase().trim();
  if(!h)return'#4b5563';
  if(isAero(h))return'#e11d48';
  if(TL_FIXED[h])return TL_FIXED[h];
  let n=0;for(const c of h)n=(n*31+c.charCodeAt(0))%997;
  return TL_PALETTE[n%TL_PALETTE.length];
}
function tlView(){return TLV.auto?currentShift():{date:TLV.date,shift:TLV.shift};}
function viewShiftMove(delta){
  const v=tlView();
  const[y,m,d]=v.date.split('-').map(Number);
  let i=TL_SHIFTS.indexOf(v.shift)+delta,dd=d;
  if(i<0){i=2;dd-=1;}else if(i>2){i=0;dd+=1;}   // NIGHT d = 22:00 d → 06:00 d+1
  TLV={auto:false,date:ymd(new Date(y,m-1,dd)),shift:TL_SHIFTS[i]};
  renderTimeline();
  tlSlide(delta);
}
// Glissement doux du tableau : le nouveau shift arrive de la droite (après) ou de la gauche (avant)
function tlSlide(dir){
  const el=document.getElementById('tlInner');
  if(!el||!el.animate)return;
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  el.animate([{transform:`translateX(${dir>0?48:-48}px)`,opacity:0},{transform:'translateX(0)',opacity:1}],{duration:320,easing:'cubic-bezier(.22,.8,.3,1)'});
}
function viewShiftNow(){
  const before=tlView(),b=before.date+before.shift;
  TLV.auto=true;renderTimeline();
  const c=currentShift();const n=c.date+c.shift;
  if(n!==b)tlSlide(n>b?1:-1);
}

// Tous les vols du FIDS (toutes sociétés de handling) avec leur date/heure locale réelle
function tlRawFlights(){
  const out=[];
  if(!FIDS_RAW)return out;
  const mk=(f,type,iso)=>{
    const dt=fidsIsoToLocalDate(iso);if(!dt)return;
    out.push({type,dt,flight:(f.flightNumber||f.flightPax||'').toUpperCase().trim(),
      reg:(f.aircraftRegistration||'').toUpperCase().trim(),handler:(f.handler||'').toUpperCase().trim(),stand:(f.stand||'').trim(),
      sch:fidsIsoToLocalDate(f.sTx)||dt});
  };
  for(const f of FIDS_RAW.arr||[])mk(f,'arr',f.aTx||f.eTx||f.sTx);
  for(const f of FIDS_RAW.dep||[])mk(f,'dep',f.eTx||f.sTx);
  return out;
}

// Vol « avec une tâche » : mêmes règles que le crew-bus, l'opération (arrivées), le catering (départs),
// plus tout vol déjà retenu/sélectionné dans les listes de travail (FedEx, ajouts manuels, cases cochées)
function tlTaskSet(){
  const set=new Set();
  const add=l=>(l||[]).forEach(f=>f&&f.flight&&set.add(f.flight.toUpperCase()));
  add(S.arr);add(S.dep);add(S.fedex);
  add((OPS.catering||[]).filter(f=>f.selected));
  add((OPS.operations||[]).filter(f=>f.selected));
  return set;
}
function tlHasTask(f,set){
  if(!f.flight)return false;
  if(set.has(f.flight))return true;
  if(shouldInclude(f.flight,f.handler))return true;                 // crew-bus
  if(f.type==='arr')return isOpsDefault({handler:f.handler,flight:f.flight});   // opération
  return (PARAMS.catering||[]).some(p=>f.flight.startsWith(p));     // catering
}

// Associe chaque arrivée au premier départ suivant de la même immatriculation (max 36 h)
function tlBuildSegs(flights){
  const byReg={},segs=[];
  for(const f of flights){
    if(!f.reg){segs.push({reg:'',arr:f.type==='arr'?f:null,dep:f.type==='dep'?f:null});continue;}
    (byReg[f.reg]=byReg[f.reg]||{arrs:[],deps:[]})[f.type==='arr'?'arrs':'deps'].push(f);
  }
  for(const[reg,{arrs,deps}]of Object.entries(byReg)){
    arrs.sort((a,b)=>a.dt-b.dt);deps.sort((a,b)=>a.dt-b.dt);
    const used=new Set();
    for(const a of arrs){
      const di=deps.findIndex((d,i)=>!used.has(i)&&d.dt>a.dt&&d.dt-a.dt<36*3600000);
      if(di>=0){used.add(di);segs.push({reg,arr:a,dep:deps[di]});}else segs.push({reg,arr:a,dep:null});
    }
    deps.forEach((d,i)=>{if(!used.has(i))segs.push({reg,arr:null,dep:d});});
  }
  return segs;
}

function tlHHMM(dt){return pad2(dt.getHours())+':'+pad2(dt.getMinutes());}

function renderTimeline(){
  const v=tlView();
  const win=shiftDateWindow(v.date,v.shift);
  const wStart=new Date(win.start.getTime()-TL_MARGIN*3600000);   // marge de chaque côté du shift
  const wEnd=new Date(win.end.getTime()+TL_MARGIN*3600000);
  const WD=(wEnd-wStart)/60000;                           // 960 min = 16 h
  const pct=dt=>((dt-wStart)/60000)/WD*100;

  // En-tête : shift affiché
  const cur=currentShift();
  const isCur=v.date===cur.date&&v.shift===cur.shift;
  const [yy,mm,dd]=v.date.split('-').map(Number);
  const dayTxt=new Date(yy,mm-1,dd).toLocaleDateString('fr-BE',{weekday:'short',day:'numeric',month:'short'});
  const nameEl=document.getElementById('vsName');
  if(!nameEl)return;
  nameEl.innerHTML=v.shift+(isCur?' <i class="vs-live-tag">EN COURS</i>':'');
  document.getElementById('vsSub').textContent=TL_LABEL[v.shift]+' · '+dayTxt;
  document.getElementById('vsNow').style.display=isCur?'none':'inline-flex';

  tlItems=[];
  const inner=document.getElementById('tlInner'),leg=document.getElementById('tlLegend');
  if(!FIDS_RAW){
    inner.innerHTML='<div class="tl-empty">Chargement du FIDS…</div>';leg.innerHTML='';return;
  }

  const tset=tlTaskSet();
  const segs=tlBuildSegs(tlRawFlights()).filter(s=>{
    if(!((s.arr&&tlHasTask(s.arr,tset))||(s.dep&&tlHasTask(s.dep,tset))))return false;
    if(s.arr&&s.dep)return s.arr.dt<wEnd&&s.dep.dt>wStart;
    const t=(s.arr||s.dep).dt;return t>=wStart&&t<wEnd;
  });
  segs.sort((a,b)=>((a.arr||a.dep).dt)-((b.arr||b.dep).dt));
  tlSegsView=segs;

  let axisH='',gridH='';
  for(let i=0;i<=WD/60;i+=2){
    const p=(i*60/WD)*100,t=new Date(wStart.getTime()+i*3600000);
    axisH+=`<div class="tl-tick" style="left:${p}%">${tlHHMM(t)}</div>`;
    gridH+=`<div class="tl-gridln" style="left:${p}%"></div>`;
  }
  const bandL=pct(win.start),bandW=pct(win.end)-bandL;
  const trackW=Math.max(inner.clientWidth,300);            // largeur utile (px) pour décider des étiquettes
  const minOne=Math.min(30,Math.max(7,34/trackW*100));       // largeur d'une barre « un seul vol » (%)

  // 1. Étendue dessinée de chaque avion (%)
  const items=[];
  for(const sg of segs){
    const h=(sg.arr&&sg.arr.handler)||(sg.dep&&sg.dep.handler)||'';
    let l,r,kind;
    if(sg.arr&&sg.dep){l=Math.max(0,pct(sg.arr.dt));r=Math.min(100,pct(sg.dep.dt));kind='both';}
    else if(sg.arr){l=Math.max(0,pct(sg.arr.dt));r=Math.min(100,l+minOne);kind='arr';}
    else{r=Math.min(100,pct(sg.dep.dt));l=Math.max(0,r-minOne);kind='dep';}
    if(r-l<=0.2)continue;
    items.push({sg,h,l,r,kind,col:tlColor(h),grp:tlGroupOf(h)});
  }

  // 2. Regroupement par handler, puis rangement de plusieurs avions sur une même ligne
  let html='',seen={};
  const collapsed=tlCollapsed();
  TL_GROUPS.forEach(g=>{
    const list=items.filter(it=>it.grp===g.k).sort((a,b)=>a.l-b.l);
    if(!list.length)return;
    const lanes=[];
    for(const it of list){
      const gap=2.5/trackW*100*4;                      // petit espace entre deux avions d'une même ligne
      let ln=lanes.find(L=>L.end+gap<=it.l);
      if(!ln){ln={end:0,its:[]};lanes.push(ln);}
      ln.its.push(it);ln.end=it.r;
    }
    const isCol=collapsed.has(g.k);
    html+=`<div class="tl-grp${isCol?' closed':''}"><button class="tl-grp-h" onclick="tlToggleGrp('${g.k}')" aria-expanded="${!isCol}">
      <i class="tl-grp-dot" style="background:${g.c}"></i><b>${g.n}</b><span class="tl-grp-n">${list.length} avion${list.length>1?'s':''}</span><span class="tl-chev">▾</span></button>`;
    if(!isCol){
      html+='<div class="tl-lanes">';
      for(const ln of lanes){
        let bars='';
        for(const it of ln.its){
          const w=it.r-it.l,px=w/100*trackW,reg=it.sg.reg||'';
          const txt=!reg?'':px>=74?reg:px>=40?reg.slice(-3):'';
          if(g.k==='OTH')seen[it.h||'?']=it.col;
          const bg=it.kind==='both'?it.col:it.kind==='arr'?`linear-gradient(to right,${it.col} 0%,${it.col} 55%,transparent 100%)`:`linear-gradient(to left,${it.col} 0%,${it.col} 55%,transparent 100%)`;
          const idx=tlItems.length;tlItems.push(it);
          bars+=`<button class="tl-bar${it.sg.reg&&it.sg.reg===TL_SEL?' sel':''}" style="left:${it.l.toFixed(2)}%;width:${w.toFixed(2)}%;background:${bg}" onclick="tlPick(${idx})" aria-label="${esc(reg||'Avion')}">${txt?`<span class="tl-bar-lbl">${esc(txt)}</span>`:''}</button>`;
        }
        html+=`<div class="tl-lane"><div class="tl-shift-band" style="left:${bandL.toFixed(2)}%;width:${bandW.toFixed(2)}%"></div>${gridH}${bars}</div>`;
      }
      html+='</div>';
    }
    html+='</div>';
  });

  if(!items.length){
    inner.innerHTML='<div class="tl-empty">Aucun avion avec une tâche sur cette période.</div>';
    leg.innerHTML='';tlHideDetail();return;
  }
  const now=new Date();let nowH='';
  if(now>=wStart&&now<wEnd)nowH=`<div class="tl-now" style="--p:${pct(now).toFixed(2)}"></div>`;
  inner.innerHTML=`<div class="tl-axis-row">${axisH}</div>${html}${nowH}`;
  const legH=Object.entries(seen).map(([h,c])=>`<span class="tl-lg"><i style="background:${c}"></i>${esc(h==='?'?'Sans handler':h)}</span>`).join('');
  leg.innerHTML=legH+`<span class="tl-cnt">${items.length} avion(s) · FIDS ${tlHHMM(FIDS_RAW.at)}</span>`;
  // détail : on le garde si l'avion choisi est encore affiché
  if(TL_SEL&&!items.some(it=>it.sg.reg===TL_SEL))tlHideDetail();
}

// ── Groupes par handler ──
const TL_GROUPS=[
  {k:'WFS',n:'WFS',c:'#2563eb'},
  {k:'CHH',n:'CHH',c:'#7c3aed'},
  {k:'SWP',n:'SWP',c:'#059669'},
  {k:'SAL',n:'SAL (ex-Aviapartner)',c:'#d97706'},
  {k:'BAS',n:'BAS',c:'#db2777'},
  {k:'OTH',n:'Autres',c:'#6b7280'}
];
function tlGroupOf(h){
  h=(h||'').toUpperCase().trim();
  return h==='WFS'?'WFS':h==='CHALLENGE'?'CHH':h==='SWISSPORT'?'SWP':(h==='SAL'||h==='AVIAPARTNER')?'SAL':h==='BAS'?'BAS':'OTH';
}
function tlCollapsed(){try{return new Set(JSON.parse(localStorage.getItem('tl_collapsed')||'[]'));}catch(e){return new Set();}}
function tlToggleGrp(k){
  const c=tlCollapsed();c.has(k)?c.delete(k):c.add(k);
  try{localStorage.setItem('tl_collapsed',JSON.stringify([...c]));}catch(e){}
  renderTimeline();
}

// ── Toucher un avion : heures d'arrivée / départ ──
let tlItems=[],TL_SEL=null,tlSegsView=[];
function tlPick(i){
  const it=tlItems[i];if(!it)return;
  if(TL_SEL&&TL_SEL===it.sg.reg){tlHideDetail();renderTimeline();return;}   // 2e toucher = fermer
  TL_SEL=it.sg.reg||null;
  const {arr,dep}=it.sg;
  let dur='';
  if(arr&&dep){const m=Math.round((dep.dt-arr.dt)/60000);dur=`<div class="tl-d-dur">${Math.floor(m/60)} h ${pad2(m%60)} au sol</div>`;}
  const stand=(arr&&arr.stand)||(dep&&dep.stand)||'';
  document.getElementById('tlDetail').innerHTML=
    `<button class="tl-d-x" onclick="tlHideDetail();renderTimeline()" aria-label="Fermer">✕</button>
     <div class="tl-d-reg"><i style="background:${it.col}"></i>${esc(it.sg.reg||'Sans immat.')}<span>${esc(hAbbr(it.h)||'—')}${stand?' · stand '+esc(stand):''}</span></div>
     <div class="tl-d-times"><div><small>ARRIVÉE</small><b>${arr?tlHHMM(arr.dt):'—'}</b></div><div><small>DÉPART</small><b>${dep?tlHHMM(dep.dt):'—'}</b></div></div>${dur}`;
  document.getElementById('tlDetail').hidden=false;
  renderTimeline();
}
function tlHideDetail(){
  TL_SEL=null;const d=document.getElementById('tlDetail');if(d){d.hidden=true;d.innerHTML='';}
}

// ── Feuille des départs (avions affichés dans la Timeline du shift consulté) ──
function tlGround(a,d){
  if(!a||!d)return '';
  const m=Math.round((d.sch-a.sch)/60000);if(m<0)return '';
  return Math.floor(m/60)+'h'+pad2(m%60);
}
function fillDepSheet(){
  // Tous les départs des 8 prochaines heures (à partir de la génération), handlers CHH · WFS · SWP · SAL · BAS
  const t0=new Date(),t1=new Date(t0.getTime()+8*3600000);
  document.getElementById('shDep-date').textContent='Départs   '+ymd(t0).split('-').reverse().join('/')+'   '+tlHHMM(t0)+' → '+tlHHMM(t1);
  document.querySelectorAll('.ph-logo').forEach(i=>{i.src=SHEET_LOGO;});
  const rows=tlBuildSegs(tlRawFlights())
    .filter(sg=>sg.dep&&sg.dep.dt>=t0&&sg.dep.dt<t1&&tlGroupOf(sg.dep.handler)!=='OTH')
    .sort((a,b)=>a.dep.dt-b.dep.dt);
  document.getElementById('depBody').innerHTML=rows.map(sg=>{
    const a=sg.arr,d=sg.dep;
    return `<tr><td>${esc(d.reg||(a&&a.reg)||'')}</td><td>${esc(d.flight)}</td><td>${esc(hAbbr(d.handler))}</td><td>${esc(d.stand||(a&&a.stand)||'')}</td><td>${tlGround(a,d)}</td><td>${a?tlHHMM(a.sch):''}</td><td>${tlHHMM(d.sch)}</td><td></td></tr>`;
  }).join('')||'<tr><td colspan="8" style="height:9.5mm;text-align:center">Aucun départ</td></tr>';
}
function genPDFDep(){
  resetPrint();
  fillDepSheet();
  document.getElementById('sheet').classList.add('no-print');
  document.getElementById('sheetDep').classList.add('do-print');
  const cleanup=()=>{document.getElementById('sheet').classList.remove('no-print');document.getElementById('sheetDep').classList.remove('do-print');};
  printWhenReady(document.getElementById('sheetDep'),cleanup);
}
