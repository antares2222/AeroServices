// ── Ajouter un vol exclu ─────────────────────────────────────────
function addFromExcluded(id){
  const idx=S.excluded.findIndex(f=>f._id===id);
  if(idx===-1)return;
  const f=S.excluded.splice(idx,1)[0];
  f.wfsMode=isAero(f.handler)?'handling':null;
  if(f.type==='dep')S.dep.push(f);else S.arr.push(f);
  renderPreview();
}

// ── Supprimer un vol sélectionné ─────────────────────────────────
function removeVol(id){
  const fi=S.arr.findIndex(f=>f._id===id);
  const fd=S.dep.findIndex(f=>f._id===id);
  if(fi!==-1){const f=S.arr.splice(fi,1)[0];S.excluded.push(f);}
  if(fd!==-1){const f=S.dep.splice(fd,1)[0];S.excluded.push(f);}
  renderPreview();
}

// ── Éditer registration / stand ──────────────────────────────────
// ── WFS mode ─────────────────────────────────────────────────────
function toggleCollapse(panelId,chevId){
  const p=document.getElementById(panelId);
  const c=document.getElementById(chevId);
  const open=p.style.display==='none';
  p.style.display=open?'block':'none';
  c.style.transform=open?'rotate(180deg)':'rotate(0deg)';
}

function setHs(id,val){
  [...S.arr,...S.dep,...S.excluded,...(S.allArr||[]),...(S.allDep||[])].forEach(f=>{
    if(f._id===id) f.hsMode=val;
  });
  renderPreview();
}
// Bouton « Handling aero » : bascule le vol en handling sur la feuille crew-bus
function toggleHandling(id){
  [...S.arr,...S.dep].forEach(f=>{if(f._id===id)f.wfsMode=f.wfsMode==='handling'?null:'handling';});
  renderPreview();
  if(typeof renderOps==='function')renderOps();
}

// ── Ajout manuel compact (ARR ou DEP) — même affichage que Opération ──
function addManual(type){
  const p=type==='dep'?'manD':'manA';
  const timeEl=document.getElementById(p+'Time'),regEl=document.getElementById(p+'Reg'),
        fltEl=document.getElementById(p+'Flight'),hdEl=document.getElementById(p+'Hand');
  const flight=fltEl.value.toUpperCase().trim();
  const eta=timeEl.value.trim();
  const reg=regEl.value.toUpperCase().trim();
  const list=type==='dep'?S.dep:S.arr;
  const id=newId();
  list.push({_id:id,_k:'m:'+id,flight,reg,eta,time:type==='dep'?pickup(eta):eta,handler:'',stand:'',type,wfsMode:hdEl.checked?'handling':null,manual:true});
  timeEl.value='';regEl.value='';fltEl.value='';hdEl.checked=false;
  renderPreview();
}

// ── Render preview ────────────────────────────────────────────────
function renderPreview(){
  document.getElementById('cA').textContent=S.arr.length;
  document.getElementById('cD').textContent=S.dep.length;
  let hArr='',hDep='';

  // Arrivées
  const sortedArr=S.arr.slice().sort((a,b)=>chronoKey(a.time)-chronoKey(b.time));
  if(sortedArr.length){
    hArr+=`<div class="grp a">✈ ARRIVÉES (${sortedArr.length})</div>`;
    sortedArr.forEach(f=>{
      if(f.done){hArr+=cbDoneCard(f,f.eta);return;}
      hArr+=`<div class="swp-wrap"><div class="swp-bg">✓ Validé</div><div class="fi a swp" data-id="${f._id}">
        <div class="fi-top">
          <div class="fi-t" style="font-size:16px">${edInp(f,'eta','HH:MM',66,'ed-t')}</div>
          <div class="fi-b">
            <div class="fi-f">${edInp(f,'flight','Vol',96,'ed-f')}${f.manual?' <span style="font-size:9px;color:#8ab4f8">✋</span>':''}</div>
            <div class="fi-r">${edInp(f,'reg','Registration',96)}${flightMeta(f)}</div>
          </div>
          ${canHandling(f)?`<button class="wfs-btn hbtn ${f.wfsMode==='handling'?'sel-hand':''}" onclick="toggleHandling('${f._id}')"><span class="hl-full">Handling</span><span class="hl-short">HDL</span></button>`:''}
          <button class="rm-btn" onclick="removeVol('${f._id}')">✕</button>
        </div>
      </div></div>`;
    });
  }
  if(!hArr)hArr=`<div style="color:#9aa0a6;text-align:center;padding:20px;font-size:13px">Aucune arrivée</div>`;
  document.getElementById('prevArr').innerHTML=hArr;

  // Départs
  const sortedDep=S.dep.slice().sort((a,b)=>chronoKey(a.time)-chronoKey(b.time));
  if(sortedDep.length){
    hDep+=`<div class="grp d">✈ DÉPARTS — pick up = ETD-1h15 (${sortedDep.length})</div>`;
    sortedDep.forEach(f=>{
      if(f.done){hDep+=cbDoneCard(f,f.time);return;}
      hDep+=`<div class="swp-wrap"><div class="swp-bg">✓ Validé</div><div class="fi d swp" data-id="${f._id}">
        <div class="fi-top">
          <div class="fi-t" style="font-size:16px">${f.time}<div class="fi-etd">ETD ${edInp(f,'eta','HH:MM',56,'ed-t ed-s')}</div></div>
          <div class="fi-b">
            <div class="fi-f">${edInp(f,'flight','Vol',96,'ed-f')}${f.manual?' <span style="font-size:9px;color:#8ab4f8">✋</span>':''}</div>
            <div class="fi-r">${edInp(f,'reg','Registration',96)}${flightMeta(f)}</div>
          </div>
          ${canHandling(f)?`<button class="wfs-btn hbtn ${f.wfsMode==='handling'?'sel-hand':''}" onclick="toggleHandling('${f._id}')"><span class="hl-full">Handling</span><span class="hl-short">HDL</span></button>`:''}
          <button class="rm-btn" onclick="removeVol('${f._id}')">✕</button>
        </div>
      </div></div>`;
    });
  }
  if(!hDep)hDep=`<div style="color:#9aa0a6;text-align:center;padding:20px;font-size:13px">Aucun départ</div>`;
  document.getElementById('prevDep').innerHTML=hDep;

  // Vols exclus proposables
  const excCard=document.getElementById('cardExcluded');
  document.getElementById('cEx').textContent=S.excluded.length;
  if(S.excluded.length>0){
    excCard.style.display='block';
    let ex='';
    S.excluded.slice().sort((a,b)=>chronoKey(a.time)-chronoKey(b.time)).forEach(f=>{
      const badge=f.type==='arr'?'<span class="fi-bx a" style="font-size:9px">ARR</span>':'<span class="fi-bx d" style="font-size:9px">DEP</span>';
      ex+=`<div class="fi ex">
        <div class="fi-top">
          <div class="fi-t" style="font-size:17px">${f.time}</div>
          <div class="fi-b">
            <div class="fi-f" style="font-size:12px">${f.flight}</div>
            <div class="fi-r">${f.reg||'—'} · ${hAbbr(f.handler)||'—'}${f.stand?' · '+f.stand:''}</div>
          </div>
          ${badge}
          <button class="add-btn" onclick="addFromExcluded('${f._id}')">+ AJOUTER</button>
        </div>
      </div>`;
    });
    document.getElementById('prevEx').innerHTML=ex;
  } else {
    excCard.style.display='none';
  }

  // ── Liste Headset : TOUS les DEP dans la fenêtre horaire, tous handlers confondus ──
  // Indépendant des règles de filtrage crew-bus (S.dep/S.excluded)
  const allDepForHs=(S.allDep||[]).filter(f=>inHsWindow(f.eta)).slice().sort((a,b)=>chronoKey(a.eta)-chronoKey(b.eta));
  const hsSelected=allDepForHs.filter(f=>f.hsMode===true);
  document.getElementById('cHs').textContent=hsSelected.length;

  // Liste persistante des vols cochés (toujours visible)
  let hsHtml='';
  hsSelected.forEach(f=>{
    hsHtml+=`<div class="fi" style="border-left:3px solid #81c995;background:rgba(129,201,149,.06);margin-bottom:5px">
      <div class="fi-top">
        <div class="fi-t" style="font-size:18px;color:#8ab4f8">${f.eta}<div class="fi-etd">ETD</div></div>
        <div class="fi-b">
          <div class="fi-f" style="font-size:12px">${f.flight}</div>
          <div class="fi-r">${f.reg||'—'} · ${hAbbr(f.handler)||'—'}${f.stand?' · '+f.stand:''}</div>
        </div>
        <button class="rm-btn" onclick="setHs('${f._id}',false)">✕</button>
      </div>
    </div>`;
  });
  document.getElementById('hsList').innerHTML=hsHtml;

  // Panneau complet + AJOUTER/SUPPRIMER (tous les DEP dispo, avec bouton toggle)
  let hsAllHtml='';
  if(allDepForHs.length===0){
    hsAllHtml=`<div style="color:#9aa0a6;font-size:12px;text-align:center;padding:10px">Aucun vol DEP disponible</div>`;
  } else {
    allDepForHs.forEach(f=>{
      const sel=f.hsMode===true;
      hsAllHtml+=`<div class="fi" style="border-left:3px solid ${sel?'#81c995':'#363940'};background:${sel?'rgba(129,201,149,.06)':'#17181c'};margin-bottom:5px">
        <div class="fi-top">
          <div class="fi-t" style="font-size:18px;color:#8ab4f8">${f.eta}<div class="fi-etd">ETD</div></div>
          <div class="fi-b">
            <div class="fi-f" style="font-size:12px">${f.flight}</div>
            <div class="fi-r">${f.reg||'—'} · ${hAbbr(f.handler)||'—'}${f.stand?' · '+f.stand:''}</div>
          </div>
          <button class="wfs-btn ${sel?'sel-hand':''}" onclick="setHs('${f._id}',${sel?'false':'true'})" style="white-space:nowrap">
            🎧 ${sel?'Retiré ✓':'Ajouter'}
          </button>
        </div>
      </div>`;
    });
  }
  document.getElementById('hsAllList').innerHTML=hsAllHtml;
  updateWoButtons();
}

// ── Generate PDF ──────────────────────────────────────────────────
// Remplit la feuille crew-bus (#sheet) à partir de l'état courant — utilisé par l'impression ET par le rapport de shift
function fillCrewSheet(){
  const dateVal=document.getElementById('sDate').value;
  const dl=dateVal?dateVal.split('-').reverse().join('/'):'—';
  document.getElementById('sh-date').textContent='Crew bus service   '+dl+'   '+S.shift;
  document.getElementById('sh-shift').innerHTML='';
  document.querySelectorAll('.ph-logo').forEach(i=>{i.src=SHEET_LOGO;});
  let rows='';
  const sortedArrPdf=S.arr.slice().sort((a,b)=>chronoKey(a.time)-chronoKey(b.time));
  const sortedDepPdf=S.dep.slice().sort((a,b)=>chronoKey(a.time)-chronoKey(b.time));
  sortedArrPdf.forEach(f=>{
    rows+=`<tr>
      <td class="col-reg font-lg">${f.reg||''}</td>
      <td class="col-flt font-lg">${f.flight}</td>
      <td class="col-arr"><span class="badge-arr">ARR</span></td>
      <td class="col-pup">Pick up</td>
      <td class="col-time font-lg">${f.time}</td>
      <td class="col-note">${isAero(f.handler)?'HANDLING AERO ARR':''}</td>
      <td class="col-stand">${f.stand||''}</td>
    </tr>`;
  });
  // Ligne vide de séparation entre arrivées et départs
  if(S.arr.length&&S.dep.length){rows+=`<tr class="per"><td></td><td></td><td class="col-arr">ARR</td><td class="col-pup">Pick up</td><td></td><td></td><td></td></tr>`;}
  sortedDepPdf.forEach(f=>{
    rows+=`<tr>
      <td class="col-reg font-lg">${f.reg||''}</td>
      <td class="col-flt font-lg">${f.flight}</td>
      <td class="col-arr">ARR</td>
      <td class="col-pup"><span class="badge-pup">Pick up</span></td>
      <td class="col-time font-lg">${f.time}</td>
      <td class="col-note">${isAero(f.handler)?'HANDLING AERO DEP':''}</td>
      <td class="col-stand">${f.stand||''}</td>
    </tr>`;
  });
  const sep=(S.arr.length&&S.dep.length)?1:0;
  const dataRows=S.arr.length+S.dep.length+sep;
  // 20 lignes minimum, s'étend si plus de vols
  const totalFit=Math.max(20,dataRows);
  const emptyCount=Math.max(0,totalFit-dataRows);
  for(let i=0;i<emptyCount;i++){rows+=`<tr class="per"><td></td><td></td><td class="col-arr">ARR</td><td class="col-pup">Pick up</td><td></td><td></td><td></td></tr>`;}
  document.getElementById('sh-rows').innerHTML=rows;
  // Vols HS : tous DEP avec hsMode=true (tous handlers confondus, indépendant du crew-bus)
  const allDepForHs=(S.allDep||[]).filter(f=>inHsWindow(f.eta)).slice().sort((a,b)=>chronoKey(a.eta)-chronoKey(b.eta));
  const hsFlights=allDepForHs.filter(f=>f.hsMode===true);
  const rentingFlights=[...S.arr,...S.dep].filter(f=>f.handler.toUpperCase()==='WFS'&&f.wfsMode==='renting');
  // Dédupliquer renting : une seule entrée par registration ET par numéro de vol
  const rentingSeen=new Set();
  const rentingDedup=rentingFlights.filter(f=>{
    const keyReg=f.reg?'reg:'+f.reg:'';
    const keyFlt='flt:'+f.flight;
    if(keyReg&&rentingSeen.has(keyReg))return false;
    if(rentingSeen.has(keyFlt))return false;
    if(keyReg)rentingSeen.add(keyReg);
    rentingSeen.add(keyFlt);
    return true;
  });
  const handlingFlights=[...S.arr,...S.dep].filter(f=>f.wfsMode==='handling');
  const handlingMap={};
  handlingFlights.forEach(f=>{const key=f.reg||f.flight||f._id;if(!handlingMap[key])handlingMap[key]={reg:f.reg,arr:null,dep:null,flights:[]};handlingMap[key].flights.push(f);if(f.type==='arr')handlingMap[key].arr=f;else handlingMap[key].dep=f;});
  const handlingGroups=Object.values(handlingMap);
  let bottomRows='';
  const nBottom=Math.max(4,hsFlights.length,handlingGroups.length);
  for(let i=0;i<nBottom;i++){
    const hs=hsFlights[i]||null;
    const h=handlingGroups[i]||null;
    const hReg=h?h.flights[0].reg||'':'';
    const hFlt=h?(h.arr?h.arr.flight:(h.dep?h.dep.flight:'')):'';
    const hArr=h&&h.arr?h.arr.eta:'';
    const hDep=h&&h.dep?h.dep.eta:'';
    const hsReg=hs?hs.reg||'':'';
    const hsFlt=hs?hs.flight:'';
    const hsDep=hs?hs.eta:'';
    bottomRows+=`<tr>
      <td>${hsReg}</td><td>${hsFlt}</td><td style="border-right:4pt solid black">${hsDep}</td>
      <td>${hReg}</td><td>${hFlt}</td>
      <td>${hArr}</td>
      <td style="border-right:4pt solid black">${hDep}</td>
    </tr>`;
  }
  document.getElementById('sh-bottom-rows').innerHTML=bottomRows;
}

function genPDF(){
  resetPrint();
  // Sécurité : s'assure que la feuille OPS n'est pas restée affichée (bug iOS Safari)
  document.getElementById('sheet').classList.remove('no-print');
  document.getElementById('sheetOps').classList.remove('do-print');
  document.getElementById('sheetWO').classList.remove('do-print');
  fillCrewSheet();
  setTimeout(()=>window.print(),50);
}


// ── Crew-bus validé par glissement vers la gauche (téléphone) ──
let CB_ANIM=null;
function cbDoneCard(f,t){
  const anim=CB_ANIM===f._id?' cb-done-in':'';
  return `<div class="fi cb-done${anim}"><span class="cd-t">${esc(t||'')}</span><span class="cd-r">${esc(f.reg||f.flight||'')}</span><button class="cd-undo" onclick="cbUndo('${f._id}')">↩ Rétablir</button></div>`;
}
function cbSetDone(id,v){
  const f=[...S.arr,...S.dep].find(x=>x._id===id);if(!f)return;
  f.done=v;CB_ANIM=v?id:null;renderPreview();CB_ANIM=null;
}
function cbUndo(id){cbSetDone(id,false);}
(function(){
  let st=null;
  const onStart=e=>{
    if(e.touches.length!==1)return;
    const c=e.target.closest&&e.target.closest('.fi.swp');
    if(!c||e.target.closest('input,button,textarea'))return;
    const t=e.touches[0];
    st={c,x:t.clientX,y:t.clientY,t0:Date.now(),lock:null,dx:0};
  };
  const onMove=e=>{
    if(!st)return;
    const t=e.touches[0],dx=t.clientX-st.x,dy=t.clientY-st.y;
    if(st.lock===null&&(Math.abs(dx)>8||Math.abs(dy)>8)){
      st.lock=(dx<0&&Math.abs(dx)>Math.abs(dy)*1.3)?'h':'v';
      if(st.lock==='h'){st.c.style.transition='none';st.c.style.willChange='transform';}
    }
    if(st.lock!=='h')return;
    if(e.cancelable)e.preventDefault();
    st.dx=Math.min(0,dx);
    st.c.style.transform='translate3d('+st.dx+'px,0,0)';
    const bg=st.c.parentNode.firstElementChild;
    if(bg)bg.style.opacity=Math.min(1,-st.dx/(st.c.offsetWidth*.35));
  };
  const onEnd=()=>{
    if(!st)return;
    const s=st;st=null;
    if(s.lock!=='h')return;
    const w=s.c.offsetWidth,dt=Math.max(1,Date.now()-s.t0),v=-s.dx/dt;
    const commit=-s.dx>w*0.35||(v>0.6&&-s.dx>40);
    const bg=s.c.parentNode.firstElementChild;
    if(commit){
      s.c.style.transition='transform .24s cubic-bezier(.3,.7,.3,1),opacity .24s ease-out';
      s.c.style.transform='translate3d(-105%,0,0)';s.c.style.opacity='0';
      if(bg)bg.style.opacity='1';
      const id=s.c.dataset.id;
      setTimeout(()=>cbSetDone(id,true),230);
    }else{
      s.c.style.transition='transform .28s cubic-bezier(.3,.7,.3,1)';
      s.c.style.transform='';
      if(bg){bg.style.transition='opacity .28s';bg.style.opacity='0';}
    }
  };
  ['prevArr','prevDep'].forEach(id=>{
    const el=document.getElementById(id);if(!el)return;
    el.addEventListener('touchstart',onStart,{passive:true});
    el.addEventListener('touchmove',onMove,{passive:false});
    el.addEventListener('touchend',onEnd,{passive:true});
    el.addEventListener('touchcancel',onEnd,{passive:true});
  });
})();
