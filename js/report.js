// ══ RAPPORT DE SHIFT (panneau 3) ═════════════════════════════════════
// Résumé du shift + tâches extra (reprises d'Opération + ajouts manuels) + photos renommées selon la tâche.
// Envoi manuel : téléphone = partage natif (PDF Crew-Bus + Opération + photos) ; ordinateur = téléchargement des
// PDF + brouillon de mail prérempli (aucun identifiant demandé, pas d'envoi automatique).
// Les PDF sont dessinés en vectoriel (pdf-lib, chargé à la demande) d'après la mise en page réelle des feuilles imprimées.

// ── Chargement de pdf-lib à la demande ──
let _pdfLibP=null;
function rpLoadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Chargement impossible : '+src));document.head.appendChild(s);});}
function rpLoadPdfLib(){return window.PDFLib?Promise.resolve():(_pdfLibP=_pdfLibP||rpLoadScript('js/vendor/pdf-lib.min.js?v=1.17.1'));}

// ── Feuille → PDF vectoriel ──
let _printCss=null;
async function rpPrintCss(){
  if(_printCss!==null)return _printCss;
  const t=await (await fetch('css/print.css')).text();
  const i=t.indexOf('@media print'),o=t.indexOf('{',i);
  let d=1,j=o+1;
  while(d>0&&j<t.length){const ch=t[j++];if(ch==='{')d++;else if(ch==='}')d--;}
  _printCss=t.slice(o+1,j-1);
  return _printCss;
}
// Rend la feuille dans une iframe cachée, A4, avec les règles d'impression (@media print) appliquées
async function rpRenderFrame(sheetId){
  const css=await rpPrintCss();
  const src=document.getElementById(sheetId).cloneNode(true);
  src.removeAttribute('id');src.classList.remove('no-print','do-print');src.style.display='block';
  const fr=document.createElement('iframe');
  fr.setAttribute('aria-hidden','true');
  fr.style.cssText='position:fixed;left:-12000px;top:0;width:210mm;height:297mm;border:0;visibility:hidden';
  document.body.appendChild(fr);
  const d=fr.contentDocument;
  d.open();
  d.write('<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0;padding:0}\n'+css+
    '\nhtml,body{margin:0;background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:10pt}'+
    'body{padding:6mm!important;box-sizing:border-box;width:210mm}</style></head><body>'+src.outerHTML+'</body></html>');
  d.close();
  await new Promise(r=>setTimeout(r,80));
  return fr;
}
function rpColor(str){
  const m=/rgba?\(([^)]+)\)/.exec(str||'');if(!m)return null;
  const p=m[1].split(',').map(x=>parseFloat(x));
  return{r:p[0]/255,g:p[1]/255,b:p[2]/255,a:p.length>3?p[3]:1};
}
async function rpFrameToPdf(fr){
  const {PDFDocument,StandardFonts,rgb}=PDFLib;
  const doc=await PDFDocument.create();
  const FN={r:await doc.embedFont(StandardFonts.Helvetica),b:await doc.embedFont(StandardFonts.HelveticaBold),
    i:await doc.embedFont(StandardFonts.HelveticaOblique),bi:await doc.embedFont(StandardFonts.HelveticaBoldOblique)};
  const d=fr.contentDocument,w=fr.contentWindow;
  const PW=595.28,PH=841.89,K=0.75;                 // A4 en points ; 1 px = 0.75 pt
  const pad=6*3.7795,pageHpx=PH/K,cH=pageHpx-2*pad;  // marges de 6 mm sur chaque page
  const pages=[];
  const pageOf=top=>{const n=Math.max(0,Math.floor((top-pad+0.5)/cH));while(pages.length<=n)pages.push(doc.addPage([PW,PH]));return n;};
  const Y=(top,n)=>PH-(top-n*cH)*K;                  // ordonnée PDF d'un point (px document) sur la page n
  const col=c=>rgb(c.r,c.g,c.b);

  const imgCache={};
  const els=[...d.body.querySelectorAll('*')];
  pageOf(0);
  for(const el of els){
    const cs=w.getComputedStyle(el);
    if(cs.display==='none'||cs.visibility==='hidden')continue;
    const r=el.getBoundingClientRect();
    if(r.width<=0||r.height<=0)continue;
    const n=pageOf(r.top),pg=pages[n];
    const L=r.left*K,Wd=r.width*K,Ht=r.height*K,T=Y(r.top,n);   // T = bord haut (ordonnée PDF)
    const bg=rpColor(cs.backgroundColor),rad=parseFloat(cs.borderTopLeftRadius)||0;
    const bw=['Top','Right','Bottom','Left'].map(s=>cs['border'+s+'Style']==='none'?0:parseFloat(cs['border'+s+'Width'])*K||0);
    const bc=['Top','Right','Bottom','Left'].map(s=>rpColor(cs['border'+s+'Color'])||{r:0,g:0,b:0,a:1});
    if(rad>0.5&&(bg&&bg.a>0||bw[0]>0)){
      const rr=Math.min(rad*K,Ht/2,Wd/2);
      const path=`M ${rr} 0 H ${Wd-rr} Q ${Wd} 0 ${Wd} ${rr} V ${Ht-rr} Q ${Wd} ${Ht} ${Wd-rr} ${Ht} H ${rr} Q 0 ${Ht} 0 ${Ht-rr} V ${rr} Q 0 0 ${rr} 0 Z`;
      const o={x:L,y:T,};
      if(bg&&bg.a>0)o.color=col(bg);
      if(bw[0]>0){o.borderWidth=bw[0];o.borderColor=col(bc[0]);}
      pg.drawSvgPath(path,o);
    }else{
      if(bg&&bg.a>0)pg.drawRectangle({x:L,y:T-Ht,width:Wd,height:Ht,color:col(bg)});
      // tableaux à bordures fusionnées : le trait est centré sur la ligne de grille (pas doublé entre deux cellules)
      const cell=/^(TD|TH)$/.test(el.tagName)&&el.closest('table')&&w.getComputedStyle(el.closest('table')).borderCollapse==='collapse';
      const o=b=>cell?b/2:0;
      if(bw[0]>0)pg.drawRectangle({x:L-(cell?bw[3]/2:0),y:T-bw[0]+o(bw[0]),width:Wd+(cell?(bw[3]+bw[1])/2:0),height:bw[0],color:col(bc[0])});
      if(bw[2]>0)pg.drawRectangle({x:L-(cell?bw[3]/2:0),y:T-Ht-o(bw[2]),width:Wd+(cell?(bw[3]+bw[1])/2:0),height:bw[2],color:col(bc[2])});
      if(bw[3]>0)pg.drawRectangle({x:L-o(bw[3]),y:T-Ht-(cell?bw[2]/2:0),width:bw[3],height:Ht+(cell?(bw[0]+bw[2])/2:0),color:col(bc[3])});
      if(bw[1]>0)pg.drawRectangle({x:L+Wd-bw[1]+o(bw[1]),y:T-Ht-(cell?bw[2]/2:0),width:bw[1],height:Ht+(cell?(bw[0]+bw[2])/2:0),color:col(bc[1])});
    }
    if(el.tagName==='IMG'&&/^data:image\/png/.test(el.src)){
      // logo : contenu « contain » centré dans la boîte de l'image
      const im=imgCache[el.src]||(imgCache[el.src]=await doc.embedPng(el.src));
      const k=Math.min(Wd/im.width,Ht/im.height),iw=im.width*k,ih=im.height*k;
      pg.drawImage(im,{x:L+(Wd-iw)/2,y:T-Ht+(Ht-ih)/2,width:iw,height:ih});
    }
  }

  // Textes : mot par mot, regroupés par ligne d'après la position réelle dans la page
  const tw=d.createTreeWalker(d.body,NodeFilter.SHOW_TEXT);
  const rg=d.createRange();
  let node;
  while((node=tw.nextNode())){
    const val=node.nodeValue;if(!/\S/.test(val))continue;
    const el=node.parentElement;if(!el)continue;
    const cs=w.getComputedStyle(el);
    if(cs.display==='none'||cs.visibility==='hidden'||!el.getClientRects().length)continue;
    const fsPx=parseFloat(cs.fontSize),fs=fsPx*K;
    const bold=parseInt(cs.fontWeight,10)>=600||cs.fontWeight==='bold',ital=/italic|oblique/.test(cs.fontStyle);
    const font=FN[bold?(ital?'bi':'b'):(ital?'i':'r')];
    const color=rpColor(cs.color)||{r:0,g:0,b:0};
    const ls=cs.letterSpacing==='normal'?0:(parseFloat(cs.letterSpacing)||0)*K;
    const sc=/small-caps/.test(cs.fontVariantCaps||cs.fontVariant||'');
    const upper=cs.textTransform==='uppercase';
    const lines=[];
    const re=/\S+/g;let m;
    while((m=re.exec(val))){
      rg.setStart(node,m.index);rg.setEnd(node,m.index+m[0].length);
      const rc=rg.getClientRects()[0];if(!rc)continue;
      const last=lines[lines.length-1];
      if(last&&Math.abs(last.top-rc.top)<fsPx*0.5)last.text+=' '+m[0];
      else lines.push({text:m[0],left:rc.left,top:rc.top,h:rc.height});
    }
    for(const ln of lines){
      const n=pageOf(ln.top),pg=pages[n];
      const base=ln.top+(ln.h-1.117*fsPx)/2+0.905*fsPx;       // ligne de base (métriques Arial)
      let txt=upper?ln.text.toUpperCase():ln.text,x=ln.left*K,y=Y(base,n);
      const run=(t,size,xx)=>{try{pg.drawText(t,{x:xx,y,size,font,color:col(color)});}catch(e){pg.drawText(t.replace(/[^\x20-\xFF]/g,'?'),{x:xx,y,size,font,color:col(color)});}};
      if(!ls&&!sc){run(txt,fs,x);continue;}
      for(const ch of txt){                                       // espacement des lettres / petites capitales
        let c=ch,size=fs;
        if(sc&&ch!==ch.toUpperCase()){c=ch.toUpperCase();size=fs*0.7;}
        let wd=0;try{wd=font.widthOfTextAtSize(c,size);}catch(e){c='?';wd=font.widthOfTextAtSize(c,size);}
        if(c.trim())run(c,size,x);
        x+=wd+ls;
      }
    }
  }
  return doc.save();
}
async function rpSheetPdf(kind){
  if(kind==='crew')fillCrewSheet();else fillOpsSheet();
  await rpLoadPdfLib();
  const fr=await rpRenderFrame(kind==='crew'?'sheet':'sheetOps');
  try{return await rpFrameToPdf(fr);}finally{fr.remove();}
}

// ── Données du rapport ──
const RP={files:null,sig:'',busy:false,photos:{},manual:[],team:{},teamOpen:false,loaded:null};
const RP_TEAMS=[['d','Dispatch'],['o','Opération'],['t','Teamleader']];
// Équipe : un ou plusieurs noms écrits librement dans chaque catégorie
const rpTeamNames=()=>RP_TEAMS.map(([k,l])=>[l,(RP.team[k]||'').trim()]).filter(x=>x[1]);
const rpPad=n=>String(n).padStart(2,'0');
function rpCtx(){
  const dv=document.getElementById('sDate').value;
  return{date:dv,dl:dv?dv.split('-').reverse().join('/'):'—',shift:S.shift,key:dv+'|'+S.shift};
}
function rpLoadManual(){
  const c=rpCtx();
  if(RP.loaded===c.key)return;
  RP.loaded=c.key;
  try{const o=JSON.parse(localStorage.getItem('report_manual_v1')||'{}');RP.manual=o.key===c.key?(o.items||[]):[];RP.team=(o.key===c.key&&o.team&&!Array.isArray(o.team))?o.team:{};}catch(e){RP.manual=[];RP.team={};}
}
function rpSaveManual(){
  try{localStorage.setItem('report_manual_v1',JSON.stringify({key:RP.loaded,items:RP.manual,team:RP.team}));}catch(e){}
}
const rpByTime=(a,b)=>chronoKey(a.eta||a.time)-chronoKey(b.eta||b.time);
function rpTaskText(t){return t==='FTS'?'FULL TRANSIT SERVICE (cleaning + toilet + water)':t;}
function rpAutoExtras(){
  // Vols d'Opération sans tâche attribuée d'office, pour lesquels Cleaning / Toilet / Water a été choisi
  return OPS.operations.filter(f=>f.selected&&!isAero(f.handler)&&!woRecognized(f)&&f.tasks&&(f.tasks.cleaning||f.tasks.toilet||f.tasks.water))
    .sort(rpByTime).map(f=>({id:'ops:'+(f._k||f._id),auto:true,label:getTaskLabel(f.tasks),sub:[f.reg,f.flight,f.time].filter(Boolean).join(' · '),reg:f.reg||''}));
}
// Heure de départ (off block) d'un avion, retrouvée dans le FIDS autour du shift ; vide si introuvable
const rpNormReg=r=>String(r||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
function rpDepTime(reg){
  try{
    const k=rpNormReg(reg);if(!k||!FIDS_RAW)return'';
    const win=shiftDateWindow(rpCtx().date,S.shift);
    const lo=win.start.getTime()-2*3600000,hi=win.end.getTime()+3*3600000;
    const c=(FIDS_RAW.dep||[]).filter(f=>rpNormReg(f.aircraftRegistration)===k)
      .map(f=>fidsIsoToLocalDate(f.aTx||f.eTx||f.sTx)).filter(dt=>dt&&dt.getTime()>=lo&&dt.getTime()<=hi).sort((a,b)=>a-b);
    return c.length?tlHHMM(c[0]):'';
  }catch(e){return'';}
}
function rpDeicePlanes(x){return(x.planes||[]).map(r=>({reg:r,time:rpDepTime(r)}));}
function rpExtras(){rpLoadManual();return[...rpAutoExtras(),...RP.manual.map(x=>({...x,auto:false,sub:x.kind==='deice'?rpDeicePlanes(x).map(p=>p.reg+(p.time?' '+p.time:'')).join(', '):x.sub}))];}
function rpHandlingLines(){
  const all=[...S.arr,...S.dep],L=[];
  all.filter(f=>isAero(f.handler)).sort(rpByTime).forEach(f=>L.push(`${f.reg||'—'} (${f.flight}) — HANDLING AERO ${f.type==='arr'?'ARR':'DEP'} ${f.eta||f.time}`));
  const hm={};
  [...all.filter(f=>f.wfsMode==='handling'),...OPS.operations.filter(f=>f.selected&&f.hdl&&!all.some(a=>a._id===f._id))].forEach(f=>{const k=f.reg||f.flight;(hm[k]=hm[k]||{reg:f.reg})[f.type==='arr'?'arr':'dep']=f;});
  const aeroRegs=new Set(all.filter(f=>isAero(f.handler)).map(f=>f.reg).filter(Boolean));
  Object.values(hm).filter(g=>!aeroRegs.has(g.reg)).forEach(g=>L.push(`${g.reg||'—'} — WFS handling${g.arr?' · ARR '+g.arr.eta:''}${g.dep?' · DEP '+g.dep.eta:''}`));
  return L;
}
function rpStats(){
  const all=[...S.arr,...S.dep];
  const renting=new Set(all.filter(f=>(f.handler||'').toUpperCase()==='WFS'&&f.wfsMode==='renting').map(f=>f.reg||f.flight));
  return{
    arr:S.arr.length,dep:S.dep.length,
    ops:OPS.operations.filter(f=>f.selected).length,
    cat:OPS.catering.filter(f=>f.selected).length,
    fedex:(S.fedex||[]).length,
    hs:(S.allDep||[]).filter(f=>f.hsMode===true&&inHsWindow(f.eta)).length,
    renting:renting.size,
    handling:rpHandlingLines()
  };
}
function rpPhotoCount(){return Object.values(RP.photos).reduce((n,a)=>n+a.length,0);}
function rpSubject(){
  const c=rpCtx();
  return(rpParam('report_subject')||'Rapport de shift {shift} – {date}').replace(/\{shift\}/g,c.shift).replace(/\{date\}/g,c.dl);
}
function rpMailText(loose){
  // loose = true pour le partage téléphone : chaque ligne de liste devient un paragraphe (sinon certaines applis de mail collent tout en un bloc)
  const c=rpCtx(),st=rpStats(),ex=rpExtras();
  const out=[(PARAMS.report_greeting||'Bonjour,'),'',`Voici le rapport du shift ${c.shift} du ${c.dl}.`,''];
  const tn=rpTeamNames();
  if(tn.length){out.push('ÉQUIPE :');tn.forEach(([l,n])=>{out.push(`${l} : ${n}`);if(loose)out.push('');});if(!loose)out.push('');}
  const li=t=>{out.push('- '+t);if(loose)out.push('');};
  out.push(`CREW-BUS : ${st.arr+st.dep} (${st.arr} arrivée${st.arr>1?'s':''} · ${st.dep} départ${st.dep>1?'s':''})`);
  out.push('');
  out.push('HANDLING :');
  if(st.handling.length)st.handling.forEach(li);else li('aucun');
  if(st.renting)li(`WFS renting : ${st.renting} avion${st.renting>1?'s':''}`);
  if(!loose)out.push('');
  out.push(`OPÉRATIONS : ${st.ops} vol${st.ops>1?'s':''} · CATERING : ${st.cat}`+(st.fedex?` · ASL 737 : ${st.fedex}`:''));
  out.push('');
  out.push('TÂCHES EXTRA :');
  if(ex.length)ex.forEach(x=>{
    const n=(RP.photos[x.id]||[]).length,ph=n?` (${n} photo${n>1?'s':''})`:'';
    li(x.auto?(x.sub?x.sub+' — ':'')+rpTaskText(x.label)+ph:rpTaskText(x.label)+(x.sub?' — '+x.sub:'')+ph);
  });
  else li('aucune');
  if(!loose)out.push('');
  out.push('Les feuilles Crew-Bus et Opération sont en pièce jointe.');
  out.push('');
  out.push(PARAMS.report_closing||'Cordialement,');
  return out.join('\n');
}
function rpSignature(){
  const f=a=>(a||[]).map(x=>x._id+'|'+(x.time||'')+'|'+(x.reg||'')+'|'+(x.wfsMode||'')+'|'+(x.hsMode?1:0)).join(',');
  return JSON.stringify([rpCtx().key,f(S.arr),f(S.dep),f(S.fedex),
    OPS.operations.filter(x=>x.selected).map(x=>x._id+JSON.stringify(x.tasks||{})+x.time+x.reg).join(','),
    OPS.catering.filter(x=>x.selected).map(x=>x._id+x.eta+x.reg).join(','),
    rpExtras().map(x=>x.id+x.label+x.sub).join(','),JSON.stringify(RP.team),rpPhotoCount()]);
}

// ── Photos (redimensionnées, nommées d'après la tâche liée) ──
const rpSlug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'tache';
async function rpResize(file,max=1600,q=0.82){
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    const cv=document.createElement('canvas');cv.width=Math.round(img.naturalWidth*k);cv.height=Math.round(img.naturalHeight*k);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    return await new Promise(res=>cv.toBlob(b=>res(b||file),'image/jpeg',q));
  }catch(e){return file;}
  finally{URL.revokeObjectURL(url);}
}
function rpPhotoName(x,i){
  return rpSlug(rpTaskText(x.label).split(' (')[0])+(x.reg?'_'+rpSlug(x.reg):x.sub&&!x.auto?'_'+rpSlug(x.sub):'')+'_'+(i+1)+'.jpg';
}
async function rpAddPhotos(id,input){
  const files=[...input.files];input.value='';
  if(!files.length)return;
  const x=rpExtras().find(e=>e.id===id);if(!x)return;
  const arr=(RP.photos[id]=RP.photos[id]||[]);
  for(const f of files){
    const blob=await rpResize(f);
    arr.push({blob,url:URL.createObjectURL(blob)});
  }
  renderReport();
}
function rpRemovePhoto(id,i){
  const a=RP.photos[id];if(!a)return;
  try{URL.revokeObjectURL(a[i].url);}catch(e){}
  a.splice(i,1);renderReport();
}

// ── Tâches extra manuelles ──
function rpAddDeice(){
  rpLoadManual();
  if(!RP.manual.some(x=>x.kind==='deice'))RP.manual.push({id:'m:deice',label:'DE-ICING',kind:'deice',planes:[]});
  rpSaveManual();renderReport();
  setTimeout(()=>{const i=document.getElementById('rpDeiceReg');if(i)i.focus();},50);
}
function rpAddDeicePlane(){
  const i=document.getElementById('rpDeiceReg');if(!i)return;
  const reg=i.value.trim().toUpperCase().replace(/\s+/g,'');if(!reg)return i.focus();
  const x=RP.manual.find(m=>m.kind==='deice');if(!x)return;
  if(!x.planes.some(r=>rpNormReg(r)===rpNormReg(reg)))x.planes.push(reg);
  rpSaveManual();renderReport();
  setTimeout(()=>{const n=document.getElementById('rpDeiceReg');if(n)n.focus();},50);
}
function rpRemoveDeicePlane(i){
  const x=RP.manual.find(m=>m.kind==='deice');if(!x)return;
  x.planes.splice(i,1);rpSaveManual();renderReport();
}
function rpAddManual(){
  const lab=document.getElementById('rpNewLabel'),sub=document.getElementById('rpNewSub');
  const label=lab.value.trim().toUpperCase();if(!label)return lab.focus();
  rpLoadManual();
  RP.manual.push({id:'m:'+Date.now().toString(36),label,sub:sub.value.trim()});
  lab.value='';sub.value='';
  rpSaveManual();renderReport();
}
function rpRemoveManual(id){
  RP.manual=RP.manual.filter(x=>x.id!==id);
  (RP.photos[id]||[]).forEach(p=>{try{URL.revokeObjectURL(p.url);}catch(e){}});
  delete RP.photos[id];
  rpSaveManual();renderReport();
}
function rpSetTeam(k,v){
  rpLoadManual();RP.team[k]=v;rpSaveManual();
  renderReport(true);   // true = ne pas reconstruire le menu (le champ garde le focus)
}
function rpToggleTeamMenu(){RP.teamOpen=!RP.teamOpen;renderReport();}
function rpReset(){
  if(!confirm('Effacer les tâches extra ajoutées à la main et les photos de ce rapport ?'))return;
  Object.values(RP.photos).flat().forEach(p=>{try{URL.revokeObjectURL(p.url);}catch(e){}});
  RP.photos={};RP.manual=[];RP.team={};rpSaveManual();RP.files=null;renderReport();
}

// ── Préparation et envoi ──
async function rpPrepare(){
  if(RP.busy)return;
  RP.busy=true;renderReport();
  try{
    const c=rpCtx(),tag=c.date+'_'+c.shift;
    const crew=await rpSheetPdf('crew'),ops=await rpSheetPdf('ops');
    const files=[
      new File([crew],`Crew-Bus_${tag}.pdf`,{type:'application/pdf'}),
      new File([ops],`Operation_${tag}.pdf`,{type:'application/pdf'})];
    rpExtras().forEach(x=>(RP.photos[x.id]||[]).forEach((p,i)=>files.push(new File([p.blob],rpPhotoName(x,i),{type:p.blob.type||'image/jpeg'}))));
    RP.files=files;RP.sig=rpSignature();RP.at=new Date();RP.err='';
  }catch(e){RP.files=null;RP.err='Impossible de préparer les PDF : '+(e&&e.message||e);}
  RP.busy=false;renderReport();
}
function rpCanShare(){
  try{return!!(navigator.canShare&&RP.files&&navigator.canShare({files:RP.files}));}catch(e){return false;}
}
async function rpShare(){
  if(!RP.files)return;
  try{await navigator.share({files:RP.files,title:rpSubject(),text:rpMailText(true)});}
  catch(e){if(e&&e.name!=='AbortError')alert('Partage impossible : '+(e.message||e));}
}
function rpDownload(){
  (RP.files||[]).forEach((f,i)=>setTimeout(()=>{
    const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);
  },i*350));
}
// Réglages du rapport : copie locale de secours (la synchro serveur peut écraser PARAMS)
function rpParam(k){
  const v=(PARAMS[k]||'').trim();if(v)return v;
  try{return((JSON.parse(localStorage.getItem('report_local_v1')||'{}')[k])||'').trim();}catch(e){return'';}
}
function rpSaveLocalParam(k,v){
  try{const o=JSON.parse(localStorage.getItem('report_local_v1')||'{}');o[k]=v;localStorage.setItem('report_local_v1',JSON.stringify(o));}catch(e){}
}
function rpMailto(){
  const to=rpParam('report_to').replace(/\s*[;,]\s*/g,';'),cc=rpParam('report_cc').replace(/\s*[;,]\s*/g,';');
  const enc=v=>encodeURIComponent(v).replace(/%40/g,'@').replace(/%3B/g,';');
  let body=rpMailText();
  // URL trop longue : certains Outlook ignorent alors tout le mailto → corps raccourci, texte complet copié
  let long=false;
  const build=b=>'mailto:'+enc(to)+'?'+(cc?'cc='+enc(cc)+'&':'')+'subject='+encodeURIComponent(rpSubject())+'&body='+encodeURIComponent(b).replace(/%0A/g,'%0D%0A');
  let url=build(body);
  if(url.length>1800){long=true;body=body.slice(0,400).replace(/\n[^\n]*$/,'')+'\n\n[…] (texte complet copié : colle-le avec Ctrl+V)';url=build(body);rpCopy();}
  location.href=url;
}
function rpDownloadAndMail(){rpDownload();setTimeout(rpMailto,(RP.files||[]).length*350+500);}

// Brouillon .eml (destinataire, objet, texte et PDF déjà joints) : s’ouvre dans Outlook comme un mail à envoyer
function rpB64(buf){
  let s='';const u=new Uint8Array(buf);
  for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));
  return btoa(s);
}
function rpWrap(b){return b.replace(/.{1,76}/g,'$&\r\n').replace(/\r\n$/,'');}
function rpU8b64(str){return rpB64(new TextEncoder().encode(str));}
async function rpBuildEml(){
  const to=rpParam('report_to').replace(/\s*[;,]\s*/g,', '),cc=rpParam('report_cc').replace(/\s*[;,]\s*/g,', ');
  const bd='=_aero_'+Date.now().toString(36);
  const L=['X-Unsent: 1'];
  if(to)L.push('To: '+to);
  if(cc)L.push('Cc: '+cc);
  L.push('Subject: =?UTF-8?B?'+rpU8b64(rpSubject())+'?=','MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+bd+'"','');
  L.push('--'+bd,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',rpWrap(rpU8b64(rpMailText().replace(/\r?\n/g,'\r\n'))));
  for(const f of(RP.files||[])){
    const nm='=?UTF-8?B?'+rpU8b64(f.name)+'?=';
    L.push('--'+bd,`Content-Type: ${f.type||'application/octet-stream'}; name="${nm}"`,'Content-Transfer-Encoding: base64',`Content-Disposition: attachment; filename="${nm}"`,'',rpWrap(rpB64(await f.arrayBuffer())));
  }
  L.push('--'+bd+'--','');
  return new Blob([L.join('\r\n')],{type:'message/rfc822'});
}
async function rpDownloadEml(){
  try{
    const bl=await rpBuildEml();
    const a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download=('Rapport shift '+rpCtx().shift+' '+rpCtx().dl).replace(/[\\/:*?"<>|]/g,'-')+'.eml';
    document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);
  }catch(e){alert('Brouillon impossible : '+(e.message||e));}
}
async function rpCopy(){
  const t=rpMailText();
  try{await navigator.clipboard.writeText(t);}catch(e){const ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();}
  const b=document.getElementById('rpCopyBtn');if(b){const o=b.textContent;b.textContent='✓ Copié';setTimeout(()=>b.textContent=o,1500);}
}

// ── Affichage ──
function rpEsc(v){return esc(v);}
function renderReport(keepTeam){
  const root=document.getElementById('pReport');if(!root)return;
  const c=rpCtx(),st=rpStats(),ex=rpExtras();
  document.getElementById('rpTitle').innerHTML=`<b>${rpEsc(c.shift)}</b><span>${rpEsc(c.dl)}</span>`;
  const tn=rpTeamNames(),tlab=tn.length?'Équipe : '+tn.map(x=>x[1]).join(' · '):'Sélectionner équipe';
  if(!keepTeam){
    document.getElementById('rpTeam').innerHTML=`<button class="rp-teambtn${tn.length?' on':''}" onclick="rpToggleTeamMenu()" aria-expanded="${RP.teamOpen}"><em>${rpEsc(tlab)}</em><span>▾</span></button>`+
      (RP.teamOpen?`<div class="rp-teammenu">${RP_TEAMS.map(([k,l])=>`<label class="rp-teamfld"><span>${l}</span><input type="text" value="${rpEsc(RP.team[k]||'')}" placeholder="Nom(s)" maxlength="60" autocomplete="off" oninput="rpSetTeam('${k}',this.value)" onkeydown="if(event.key==='Enter'){rpToggleTeamMenu()}"></label>`).join('')}<button class="rp-btn rp-primary rp-teamdone" onclick="rpToggleTeamMenu()">Terminé</button></div>`:'');
  }else{const em=document.querySelector('#rpTeam em');if(em)em.textContent=tlab;const bt=document.querySelector('#rpTeam .rp-teambtn');if(bt)bt.classList.toggle('on',tn.length>0);}

  const row=(k,v)=>`<div class="rp-row"><span>${k}</span><b>${v}</b></div>`;
  document.getElementById('rpSummary').innerHTML=
    row('Crew-bus',`${st.arr+st.dep} <small>(${st.arr} arr · ${st.dep} dép)</small>`)+
    row('Opérations',st.ops)+row('Catering',st.cat)+(st.fedex?row('ASL 737',st.fedex):'')+row('Headset',st.hs)+tn.map(([l,n])=>row(rpEsc(l),rpEsc(n))).join('')+
    `<div class="rp-sub">Handling</div>`+
    (st.handling.length?st.handling.map(l=>`<div class="rp-line">${rpEsc(l)}</div>`).join(''):'<div class="rp-line rp-none">Aucun</div>')+
    (st.renting?`<div class="rp-line">WFS renting : ${st.renting}</div>`:'');

  const hasDeice=ex.some(x=>x.kind==='deice');
  document.getElementById('rpExtras').innerHTML=ex.length?ex.map(x=>{
    const ph=RP.photos[x.id]||[];
    // Tâche venue d'Opération : avion / vol / heure en titre, tâche dessous (sans photo)
    const top=x.auto?(x.sub||'—'):rpTaskText(x.label),bot=x.auto?rpTaskText(x.label):(x.kind==='deice'?'':x.sub);
    const planes=x.kind==='deice'?`<div class="rp-chips">${rpDeicePlanes(x).map((p,i)=>`<span class="prefix-tag">${rpEsc(p.reg)}${p.time?` <small>${p.time}</small>`:''}<button onclick="rpRemoveDeicePlane(${i})" aria-label="Retirer">✕</button></span>`).join('')}</div>
      <div class="rp-deice-add"><input type="text" id="rpDeiceReg" placeholder="Immatriculation (ex. OO-TBA)" maxlength="10" onkeydown="if(event.key==='Enter')rpAddDeicePlane()"><button class="rp-btn rp-primary" onclick="rpAddDeicePlane()">+ Avion</button></div>
      <div class="rp-hint">L’heure de départ est ajoutée seule quand l’avion est trouvé dans le FIDS.</div>`:'';
    return`<div class="rp-ex">
      <div class="rp-ex-top">
        <div class="rp-ex-txt"><div class="rp-ex-lab">${rpEsc(top)}</div>${bot?`<div class="rp-ex-sub">${rpEsc(bot)}</div>`:''}</div>
        ${x.auto?'<span class="rp-tag">Opération</span>':`<button class="rp-x" onclick="rpRemoveManual('${x.id}')" aria-label="Supprimer">✕</button>`}
      </div>${planes}
      ${(x.auto||x.kind==='deice')?'':`<div class="rp-ph">
        ${ph.map((p,i)=>`<div class="rp-th"><img src="${p.url}" alt=""><button onclick="rpRemovePhoto('${x.id}',${i})" aria-label="Retirer la photo">✕</button></div>`).join('')}
        <label class="rp-addph">📷 Photo<input type="file" accept="image/*" multiple onchange="rpAddPhotos('${x.id}',this)"></label>
      </div>`}
    </div>`;}).join(''):'<div class="rp-none">Aucune tâche extra pour l’instant.</div>';
  const dz=document.getElementById('rpDeiceBtn');if(dz)dz.style.display=hasDeice?'none':'';

  // Envoi
  const stale=RP.files&&RP.sig!==rpSignature();
  const to=rpParam('report_to');
  let h='';
  if(!to)h+='<div class="rp-warn">Destinataires non définis : ajoute-les dans Paramètres → Rapport de shift.</div>';
  if(RP.err)h+=`<div class="rp-warn">${rpEsc(RP.err)}</div>`;
  if(RP.busy)h+='<button class="rp-btn" disabled>Préparation des PDF…</button>';
  else if(!RP.files||stale){
    h+=(stale?'<div class="rp-warn">Le rapport a changé depuis la préparation : prépare-le à nouveau.</div>':'')+
       '<button class="rp-btn rp-primary" onclick="rpPrepare()">Préparer le rapport</button>'+
       `<div class="rp-hint">Génère les feuilles Crew-Bus et Opération en PDF${rpPhotoCount()?` et rassemble ${rpPhotoCount()} photo(s)`:''}.</div>`;
  }else{
    const kb=f=>Math.max(1,Math.round(f.size/1024))+' ko';
    h+=`<div class="rp-files">${RP.files.map(f=>`<div><span>${rpEsc(f.name)}</span><small>${kb(f)}</small></div>`).join('')}</div>`;
    if(rpCanShare())h+='<button class="rp-btn rp-primary" onclick="rpShare()">Partager…</button>';
    if(!rpCanShare())h+='<button class="rp-btn rp-primary" onclick="rpDownloadEml()">Ouvrir le brouillon Outlook (PDF joints)</button>';
    h+=`<button class="rp-btn" onclick="rpDownloadAndMail()">Télécharger les PDF et ouvrir le mail</button>
        <div class="rp-row2"><button class="rp-btn" onclick="rpDownload()">Télécharger seulement</button><button class="rp-btn" id="rpCopyBtn" onclick="rpCopy()">Copier le texte</button></div>
        <div class="rp-hint">Prêt à ${rpPad(RP.at.getHours())}:${rpPad(RP.at.getMinutes())}. Sur ordinateur : le brouillon Outlook s’ouvre avec destinataire, objet, texte et PDF déjà joints (ouvre le fichier .eml téléchargé).</div>
        <button class="rp-btn rp-ghost" onclick="rpPrepare()">Préparer à nouveau</button>`;
  }
  h+='<button class="rp-btn rp-ghost rp-danger" onclick="rpReset()">Nouveau rapport</button>';
  document.getElementById('rpSend').innerHTML=h;
}

// ── Réglages du rapport (panneau Paramètres) ──
function renderReportSettings(){
  const box=document.getElementById('rpSettings');if(!box)return;
  const f=(id,key,label,ph,type)=>`<label class="rp-set"><span>${label}</span>${type==='area'
    ?`<textarea id="${id}" rows="2" placeholder="${ph}" oninput="rpSetParam('${key}',this.value)">${rpEsc(PARAMS[key]||rpParam(key))}</textarea>`
    :`<input type="text" id="${id}" value="${rpEsc(PARAMS[key]||rpParam(key))}" placeholder="${ph}" oninput="rpSetParam('${key}',this.value)">`}</label>`;
  box.innerHTML='<div class="settings-section-title">📝 RAPPORT DE SHIFT — MAIL</div>'+
    f('rps-to','report_to','Destinataires (séparés par ;)','nom@societe.be; autre@societe.be')+
    f('rps-cc','report_cc','Copie (Cc)','')+
    f('rps-subj','report_subject','Objet ({shift} et {date} remplacés)','Rapport de shift {shift} – {date}')+
    f('rps-hi','report_greeting','Formule d’ouverture','Bonjour,')+
    f('rps-bye','report_closing','Formule de clôture / signature','Cordialement,','area');
}
let _rpSetTimer=null;
function rpSetParam(key,val){
  PARAMS[key]=val;rpSaveLocalParam(key,val);
  clearTimeout(_rpSetTimer);
  _rpSetTimer=setTimeout(()=>saveParamsToStorage(PARAMS),700);
}
