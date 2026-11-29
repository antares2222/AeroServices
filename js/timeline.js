// ── PANNEAU TEMPS SOL : tous les vols du FIDS, sur la période du shift affiché ──
// Par défaut le shift en cours (suivi automatiquement) ; boutons « Shift avant / après » pour naviguer.
// Cette navigation est indépendante du shift de travail (panneau Crew-bus) : elle ne vide rien.
const TL_SHIFTS=['EARLY','LATE','NIGHT'];
const TL_LABEL={EARLY:'06:00–14:00',LATE:'14:00–22:00',NIGHT:'22:00–06:00'};
const TL_PALETTE=['#2563eb','#7c3aed','#059669','#d97706','#0891b2','#db2777','#65a30d','#9333ea'];
const TL_FIXED={WFS:'#2563eb',CHALLENGE:'#7c3aed',SWISSPORT:'#059669',SAL:'#d97706',AVIAPARTNER:'#d97706',FEDEX:'#9333ea'};
let TLV={auto:true,date:null,shift:null};
let _tlKey=null;   // shift déjà affiché : on recadre horizontalement (téléphone) seulement quand il change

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
}
function viewShiftNow(){TLV.auto=true;renderTimeline();}

// Tous les vols du FIDS (toutes sociétés de handling) avec leur date/heure locale réelle
function tlRawFlights(){
  const out=[];
  if(!FIDS_RAW)return out;
  const mk=(f,type,iso)=>{
    const dt=fidsIsoToLocalDate(iso);if(!dt)return;
    out.push({type,dt,flight:(f.flightNumber||f.flightPax||'').toUpperCase().trim(),
      reg:(f.aircraftRegistration||'').toUpperCase().trim(),handler:(f.handler||'').toUpperCase().trim()});
  };
  for(const f of FIDS_RAW.arr||[])mk(f,'arr',f.aTx||f.eTx||f.sTx);
  for(const f of FIDS_RAW.dep||[])mk(f,'dep',f.eTx||f.sTx);
  return out;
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
  const wStart=new Date(win.start.getTime()-2*3600000);   // marge de 2 h de chaque côté du shift
  const wEnd=new Date(win.end.getTime()+2*3600000);
  const WD=(wEnd-wStart)/60000;                           // 720 min
  const pct=dt=>((dt-wStart)/60000)/WD*100;

  // En-tête : shift affiché
  const cur=currentShift();
  const isCur=v.date===cur.date&&v.shift===cur.shift;
  const [yy,mm,dd]=v.date.split('-').map(Number);
  const dayTxt=new Date(yy,mm-1,dd).toLocaleDateString('fr-BE',{weekday:'long',day:'numeric',month:'long'});
  const nameEl=document.getElementById('vsName');
  if(!nameEl)return;
  nameEl.innerHTML=v.shift+(isCur?' <i class="vs-live-tag">EN COURS</i>':'');
  document.getElementById('vsSub').textContent=TL_LABEL[v.shift]+' · '+dayTxt;
  document.getElementById('vsNow').style.display=isCur?'none':'inline-flex';

  const inner=document.getElementById('tlInner'),cnt=document.getElementById('tlCount'),leg=document.getElementById('tlLegend');
  if(!FIDS_RAW){
    inner.innerHTML='<div class="tl-empty">Chargement du FIDS…</div>';cnt.textContent='';leg.innerHTML='';return;
  }

  const segs=tlBuildSegs(tlRawFlights()).filter(s=>{
    if(s.arr&&s.dep)return s.arr.dt<wEnd&&s.dep.dt>wStart;
    const t=(s.arr||s.dep).dt;return t>=wStart&&t<wEnd;
  });
  segs.sort((a,b)=>((a.arr||a.dep).dt)-((b.arr||b.dep).dt));

  let axisH='',gridH='';
  for(let i=0;i<=12;i+=2){
    const p=(i/12)*100,t=new Date(wStart.getTime()+i*3600000);
    axisH+=`<div class="tl-tick" style="left:${p}%">${tlHHMM(t)}</div>`;
    gridH+=`<div class="tl-gridln" style="left:${p}%"></div>`;
  }
  const bandL=pct(win.start),bandW=pct(win.end)-bandL;

  let rowsH='';const seen={};
  for(const s of segs){
    const h=(s.arr&&s.arr.handler)||(s.dep&&s.dep.handler)||'';
    const col=tlColor(h);seen[h||'?']=col;
    const flts=[s.arr&&s.arr.flight,s.dep&&s.dep.flight].filter(Boolean).join(' → ');
    const lbl=`<div class="tl-reg-lbl">${esc(s.reg||'—')}<span class="tl-flt-lbl">${esc(flts)}</span></div>`;
    let bar='';
    if(s.arr&&s.dep){
      const l=Math.max(0,pct(s.arr.dt)),r=Math.min(100,pct(s.dep.dt)),w=r-l;
      if(w<=0)continue;
      const t=w>9?`<span class="tl-bar-lbl">${tlHHMM(s.arr.dt)}–${tlHHMM(s.dep.dt)}</span>`:'';
      bar=`<div class="tl-bar" style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%;background:${col}" title="${esc(s.reg)} au sol ${tlHHMM(s.arr.dt)} → ${tlHHMM(s.dep.dt)}">${t}</div>`;
    }else if(s.arr){
      const l=Math.max(0,pct(s.arr.dt)),w=Math.min(15,100-l);
      bar=`<div class="tl-bar" style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%;background:linear-gradient(to right,${col} 0%,transparent 100%)" title="${esc(s.reg)} ARR ${tlHHMM(s.arr.dt)}"><span class="tl-bar-lbl">${tlHHMM(s.arr.dt)}</span></div>`;
    }else{
      const r=Math.min(100,pct(s.dep.dt)),l=Math.max(0,r-15);
      bar=`<div class="tl-bar" style="left:${l.toFixed(2)}%;width:${(r-l).toFixed(2)}%;background:linear-gradient(to left,${col} 0%,transparent 100%);justify-content:flex-end" title="${esc(s.reg)} DEP ${tlHHMM(s.dep.dt)}"><span class="tl-bar-lbl">${tlHHMM(s.dep.dt)}</span></div>`;
    }
    rowsH+=`<div class="tl-aircraft-row">${lbl}<div class="tl-track"><div class="tl-shift-band" style="left:${bandL.toFixed(2)}%;width:${bandW.toFixed(2)}%"></div>${gridH}${bar}</div></div>`;
  }

  if(!rowsH){
    inner.innerHTML='<div class="tl-empty">Aucun vol du FIDS sur cette période.</div>';
    cnt.textContent='';leg.innerHTML='';return;
  }
  // Trait « maintenant » si le moment actuel est dans la fenêtre
  const now=new Date();let nowH='';
  if(now>=wStart&&now<wEnd)nowH=`<div class="tl-now" style="--p:${pct(now).toFixed(2)}"></div>`;
  inner.innerHTML=`<div class="tl-axis-row">${axisH}</div>${rowsH}${nowH}`;
  const key=v.date+v.shift;
  if(key!==_tlKey&&inner.parentElement.clientWidth>0){
    _tlKey=key;const sc=inner.parentElement;
    sc.scrollLeft=Math.max(0,(inner.scrollWidth-90)*bandL/100);   // début du shift à gauche de l'écran
  }
  cnt.textContent=segs.length+' ligne(s) · FIDS '+tlHHMM(FIDS_RAW.at);
  leg.innerHTML=Object.entries(seen).map(([h,c])=>`<span class="tl-lg"><i style="background:${c}"></i>${esc(h==='?'?'Sans handler':h)}</span>`).join('');
}
