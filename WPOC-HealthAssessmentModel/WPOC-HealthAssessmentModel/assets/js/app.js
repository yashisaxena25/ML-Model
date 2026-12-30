/* WPOC Health Assessment — application: helpers, evaluation engine, views, events. 
   Prototype by White Polar Consultancy. Sample data only; requires clinical review before production use. */
/* ============ helpers ============ */
const $=s=>document.querySelector(s);
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderChatMarkdown(value){
 // Only these generated elements enter the chat HTML. All source text is escaped.
 const safeUrl=url=>{
  try{const parsed=new URL(url);return ['https:','http:'].includes(parsed.protocol)&&!parsed.username&&!parsed.password?parsed.href:null}catch{return null}
 };
 function inline(text,depth=0,links=true){
  if(depth>8)return h(text);
  let out='',plain='';
  const flush=()=>{out+=h(plain);plain=''};
  for(let i=0;i<text.length;){
   const rest=text.slice(i);
   const math=rest.match(/^\\(?:\([\s\S]*?\\\)|\[[\s\S]*?\\\])/);
   if(math){plain+=math[0];i+=math[0].length;continue}
   const escape=rest.match(/^\\([\\`*{}\[\]()#+\-.!_>])/);
   if(escape){plain+=escape[1];i+=escape[0].length;continue}
   const code=rest.match(/^`([^`\n]+)`/);
   if(code){flush();out+=`<code>${h(code[1])}</code>`;i+=code[0].length;continue}
   const link=links&&rest.match(/^\[([^\]\n]+)\]\((<[^<>\s]+>|(?:[^\s()]|\([^()\s]*\))+)(?:\s+"[^"\n]*")?\)/);
   if(link){flush();const url=safeUrl(link[2].replace(/^<|>$/g,'')),label=inline(link[1],depth+1,false);out+=url?`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`:label;i+=link[0].length;continue}
   const auto=links&&rest.match(/^<(https?:\/\/[^\s<>]+)>/i);
   if(auto){flush();const url=safeUrl(auto[1]);out+=url?`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(auto[1])}</a>`:h(auto[1]);i+=auto[0].length;continue}
   const emphasis=rest.match(/^(\*\*|__)(\S(?:[^\n]*?\S)?)\1/)||rest.match(/^(\*|_)(\S(?:[^\n]*?\S)?)\1/);
   if(emphasis&&!(emphasis[1].includes('_')&&i>0&&/\w/.test(text[i-1]))){
    flush();const tag=emphasis[1].length===2?'strong':'em';out+=`<${tag}>${inline(emphasis[2],depth+1,links)}</${tag}>`;i+=emphasis[0].length;continue;
   }
   plain+=text[i++];
  }
  flush();return out;
 }
 let source=String(value??'').replace(/\r\n?/g,'\n');
 // Normalize escaped block markers and Markdown hard breaks while retaining commands such as \alpha.
 let inFence=false;
 source=source.split('\n').map(line=>{
  if(/^ {0,3}(?:`{3,}|~{3,})/.test(line)){inFence=!inFence;return line}
  if(inFence)return line;
  if(/^\s*\\(?:#{1,6}(?:\s|$)|-{3,}\s*$)/.test(line))line=line.replace(/^(\s*)\\/,'$1');
  line=line.split(/(`[^`]*`)/).map((part,i)=>i%2?part:part
   .replace(/\\\*\\\*([^*\n]+)\\\*\\\*/g,'**$1**')
   .replace(/\\\*([^*\n]+)\\\*/g,'*$1*')).join('');
  return line.replace(/(?<!\\)\\\s*$/,'');
 }).join('\n');
 const marker=line=>line.match(/^( *)([-+*]|\d+[.)])\s+(.+)$/);
 const heading=line=>line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
 const rule=line=>/^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line);
 const fence=line=>line.match(/^ {0,3}(`{3,}|~{3,})[^\n]*$/);
 function blocks(lines,depth=0){
  if(depth>12)return `<p>${lines.map(line=>inline(line)).join('<br>')}</p>`;
  const out=[];
  for(let i=0;i<lines.length;){
   const line=lines[i];if(!line.trim()){i++;continue}
   const f=fence(line);
   if(f){const code=[];i++;while(i<lines.length&&!lines[i].trim().startsWith(f[1]))code.push(lines[i++]);if(i<lines.length)i++;out.push(`<pre><code>${h(code.join('\n'))}</code></pre>`);continue}
   const title=heading(line);
   if(title){const level=title[1].length;out.push(`<h${level}>${inline(title[2])}</h${level}>`);i++;continue}
   if(rule(line)){out.push('<hr>');i++;continue}
   const first=marker(line);
   if(first){
    const indent=first[1].length,ordered=/^\d/.test(first[2]),tag=ordered?'ol':'ul',items=[];
    while(i<lines.length){
     const match=marker(lines[i]);if(!match||match[1].length!==indent||/^\d/.test(match[2])!==ordered)break;
     const item=[match[3]],contentIndent=indent+match[2].length+1;i++;
     while(i<lines.length){
      const next=lines[i],nextMarker=marker(next),spaces=next.match(/^ */)[0].length;
      if(nextMarker&&spaces<=indent)break;
      if(!next.trim()){let j=i+1;while(j<lines.length&&!lines[j].trim())j++;if(j===lines.length||lines[j].match(/^ */)[0].length<=indent)break;item.push('');i++;continue}
      if(spaces<=indent)break;
      item.push(next.slice(Math.min(spaces,contentIndent)));i++;
     }
     items.push(`<li>${blocks(item,depth+1)}</li>`);
     if(i<lines.length&&!lines[i].trim()){let j=i;while(j<lines.length&&!lines[j].trim())j++;const next=marker(lines[j]||'');if(next&&next[1].length===indent&&/^\d/.test(next[2])===ordered)i=j;else break}
    }
    const start=ordered?Number.parseInt(first[2],10):1;out.push(`<${tag}${ordered&&start!==1?` start="${start}"`:''}>${items.join('')}</${tag}>`);continue;
   }
   const para=[line.trim()];i++;
   while(i<lines.length&&lines[i].trim()&&!heading(lines[i])&&!rule(lines[i])&&!fence(lines[i])&&!marker(lines[i]))para.push(lines[i++].trim());
   out.push(`<p>${para.map(part=>inline(part)).join('<br>')}</p>`);
  }
  return out.join('');
 }
 return blocks(source.split('\n'));
}
const L=s=>s?s.split('|'):[];
const inr=n=>'₹'+Number(n).toLocaleString('en-IN');
const IC={
home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
pulse:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
leaf:'<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15zM5 19l8-8"/>',
steth:'<path d="M6 3v6a4 4 0 0 0 8 0V3M10 13v2a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="11" r="2"/>',
pin:'<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.5a3 3 0 0 1 0 6M21 20c0-2.6-1.5-4.3-3.8-5"/>',
chat:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'};
const ic=k=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;


/* ============ state ============ */
const S={sel:{},q:'',cat:'all',results:null,mlPrediction:null,mlLoading:false,mlError:'',requestId:0,unmappedSymptoms:[],flags:[],crisis:false,open:{},tcond:null,df:{sp:'rec',rt:0,fee:2000,sort:'dist'},hf:{km:10,facilityType:'all',specialty:'all'},selH:null,nearby:{status:'idle',origin:null,places:[],error:'',query:'',requestId:0,map:null,markers:null,radiusCircle:null,tileUrl:window.WPOC_OSM_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png',stale:false,fallback:false},com:'all',cview:'feed',bm:new Set(),liked:new Set(),joined:new Set(['mind']),appts:[],profile:{name:'Asha Kumar',age:'34',sex:'Female',ht:'162',wt:'64',cond:'',allergy:'',meds:'',ec:''},chat:[],chatLoading:false,chatError:'',atab:'overview',relD:'cold',prefs:{ai:'OpenAI',model:'gpt-4o-mini',map:'Google Maps',data:'Connected ML service',anon:true,notif:true}};
try{const x=JSON.parse(localStorage.getItem('cc-demo')||'null');if(x){S.appts=x.appts||[];Object.assign(S.profile,x.profile||{});S.joined=new Set(x.joined||['mind']);S.bm=new Set(x.bm||[])}}catch(e){}
const save=()=>{try{localStorage.setItem('cc-demo',JSON.stringify({appts:S.appts,profile:S.profile,joined:[...S.joined],bm:[...S.bm]}))}catch(e){}};
S.assessment=null;S.chatAssessment=null;S.chatRequestId=0;
function clearAssessmentContext(){
 S.assessment=null;
 if(S.chatAssessment){S.chatAssessment=null;S.chat=[];S.chatError='';S.chatLoading=false;S.chatRequestId++}
}
function resetPrediction(){clearAssessmentContext();S.requestId++;S.mlPrediction=null;S.mlLoading=false;S.mlError='';S.unmappedSymptoms=[];S.results=null;S.flags=[];S.crisis=false}
function bindAssessmentChat(){
 if(!S.assessment||S.mlLoading)return false;
 if(S.chatAssessment!==S.assessment){S.chatRequestId++;S.chat=[];S.chatError='';S.chatLoading=false;S.chatAssessment=S.assessment}
 return true;
}
function openAssessmentChat(){
 if(!bindAssessmentChat())return;
 if(location.hash!=='#assistant')location.hash='assistant';else render();
}

/* ============ ML prediction through the existing FastAPI service ============ */
async function evaluate(){
 const ids=Object.keys(S.sel);if(!ids.length||S.mlLoading)return;
 const requestId=++S.requestId;
 clearAssessmentContext();
 const has=i=>!!S.sel[i],f=[];
 if(has('chestpain')||has('armpain'))f.push('Chest pain or pain spreading to the arm, jaw or back can be a sign of a heart attack.');
 if(has('weakside')||has('slurred'))f.push('Sudden weakness on one side or slurred speech can be signs of a stroke. Note the time symptoms started.');
 if(has('confusion'))f.push('New confusion needs urgent medical assessment.');
 if(has('fever')&&has('neckstiff'))f.push('Fever with a stiff neck can be a sign of meningitis.');
 if(has('hemoptysis'))f.push('Coughing up blood needs urgent medical assessment.');
 if(has('sob')&&S.sel.sob.sev==='Severe')f.push('Severe shortness of breath needs emergency care.');
 if(has('faint'))f.push('Fainting, especially with chest pain or palpitations, needs urgent assessment.');
 if(has('bloodstool'))f.push('Blood in the stool or black, tarry stools needs prompt medical attention.');
 S.flags=f;S.crisis=has('selfharm');S.results=null;S.mlPrediction=null;S.mlError='';S.unmappedSymptoms=[];S.open={};
 location.hash='conditions';
 if(S.crisis){S.mlError='A model prediction was not requested for this selection. Please use the urgent support information above.';render();return}
 const mapped=window.WPOCApi.supportedSymptoms(ids);
 S.unmappedSymptoms=mapped.unsupported.map(SN);
 S.assessment={predicted_condition:null,model_confidence:null,submitted_symptoms:[...mapped.symptoms],unsupported_symptoms:[...S.unmappedSymptoms],assessed_at:new Date().toISOString(),warning_signs:[...f]};
 if(!mapped.symptoms.length){S.mlError='The selected symptoms are not supported by the current ML model. Please choose at least one symptom the model supports, or contact a clinician for guidance.';render();return}
 S.mlLoading=true;render();
 try{const result=await window.WPOCApi.predict(mapped.symptoms);if(requestId===S.requestId){S.mlPrediction=result;S.assessment={...S.assessment,predicted_condition:result.predicted_disease,model_confidence:Number.isFinite(result.confidence)&&result.confidence>=0&&result.confidence<=1?result.confidence:null}}}
 catch(error){if(requestId===S.requestId)S.mlError=error.message||'The prediction could not be completed. Please try again.'}
 finally{if(requestId===S.requestId){S.mlLoading=false;render()}}
}

/* ============ navigation ============ */
const LOGO={l:'assets/img/wpoc-logo.png',d:'assets/img/wpoc-logo-white.png'};
const NAV=[['home','Home dashboard','home'],['check','Check your symptoms','pulse'],['conditions','Possible conditions','list'],['treatment','Treatment & guidance','leaf'],['doctors','Find doctors','steth'],['nearby','Nearby hospitals','pin'],['community','Patient community','users'],['assistant','AI health assistant','chat'],['profile','My health profile','user'],['appointments','My appointments','cal'],['app-settings','Settings','gear']];
function renderNav(v){
 $('#nav').innerHTML=`<a class="brand" href="#home" aria-label="WPOC Health Assessment home"><img class="lg-l" src="${LOGO.l}" alt="White Polar Consultancy"><img class="lg-d" src="${LOGO.d}" alt=""><div class="brand-sub">Health Assessment</div></a>`+
 NAV.map(([id,n,i],k)=>(k===8?'<div class="navsep"></div>':'')+`<a class="nv ${v===id?'on':''}" href="#${id}">${ic(i)}<span>${n}</span></a>`).join('')+
 `<div class="navsep"></div><a class="nv ${v==='admin'?'on':''}" href="#admin">${ic('shield')}<span>Admin panel</span></a>`;
}

/* ============ views ============ */
const V={};
const sevPill=s=>`<span class="pill s${s}">${SEV[s]}</span>`;
const avatar=d=>`<div class="avatar" style="background:${AVC[d.id%AVC.length]}" aria-hidden="true">${h(d.n.replace('Dr. ','').split(' ').map(x=>x[0]).join(''))}</div>`;
const stars=r=>`<span class="pill s3">★ ${r.toFixed(1)}</span>`;
const upcoming=()=>S.appts.filter(a=>!a.cx).sort((a,b)=>(a.date+a.slot).localeCompare(b.date+b.slot));

V.home=()=>{
 const up=upcoming()[0];const ud=up&&DB.doc[up.doc];
 const cat=[['Respiratory',38],['General',34],['Digestive',27],['Mental health',22],['Neurological',19],['Musculoskeletal',15],['Skin-related',11],['Cardiovascular',8]];
 return `<div class="card hero"><div><h1>How are you feeling today, ${h(S.profile.name.split(' ')[0]||'there')}?</h1>
 <p class="sub" style="margin-bottom:0">Pick your symptoms, see which conditions in our reviewed library share them, and find the right specialist nearby. Information only — not a diagnosis.</p>
 <form class="hrow" data-f="homeq"><input id="homeq" placeholder="Search a symptom, e.g. headache" aria-label="Search symptoms"><button class="btn p">Check symptoms</button></form>
 <div class="row sp"><a class="btn" href="#assistant">${ic('chat')} Ask the assistant</a><a class="btn" href="#nearby">${ic('pin')} Care near me</a></div></div>
 <div class="card"><h3>Your care journey</h3><div class="journey">
 <div><i>1</i><b>Symptoms</b><span>Select and describe</span></div><div><i>2</i><b>Conditions</b><span>Informational matches</span></div><div><i>3</i><b>Specialist</b><span>Who to see</span></div><div><i>4</i><b>Care</b><span>Book or get support</span></div></div>
 <p class="tiny muted" style="margin:14px 0 0">Emergency warning signs are checked first, before any routine guidance is shown.</p></div></div>
 <div class="grid g4 sp">${[[DB.sym.filter(s=>s.active).length,'Symptoms in library'],[DB.dis.filter(d=>d.active&&d.status==='Approved').length,'Conditions (reviewed)'],[DB.doc.filter(d=>d.active).length,'Doctors listed'],[DB.com.length,'Support communities']].map(([n,l])=>`<div class="card stat"><b>${n}</b><span>${l}</span></div>`).join('')}</div>
 <div class="grid g2 sp">
 <div class="card"><h2>Your last check</h2>${S.results?`<p class="muted small">${Object.keys(S.sel).length} symptoms · ${S.results.length} possible conditions</p>${S.results.slice(0,3).map(r=>`<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)"><b>${h(r.d.n)}</b><span class="pill pt">${r.level}</span></div>`).join('')}<a class="btn sp" href="#conditions">View results</a>`:`<p class="muted">You haven't checked any symptoms yet in this session.</p><a class="btn p" href="#check">Start a symptom check</a>`}</div>
 <div class="card"><h2>Upcoming appointment</h2>${up?`<div class="row">${avatar(ud)}<div><b>${h(ud.n)}</b><div class="muted small">${SPECS[ud.sp][0]} · ${h(HOS(ud.h).n)}</div><div class="small"><b>${fmtDate(up.date)} at ${up.slot}</b></div></div></div><a class="btn sp" href="#appointments">Manage appointments</a>`:`<p class="muted">No appointments booked.</p><a class="btn" href="#doctors">Find a doctor</a>`}</div>
 <div class="card"><h2>Symptom checks by category this week</h2><p class="tiny muted">Sample platform analytics</p><div class="hbars">${cat.map(([n,v])=>`<div class="hb"><span class="small">${n}</span><div class="bar"><i style="width:${v/38*100}%"></i></div><span class="n small">${v}</span></div>`).join('')}</div></div>
 <div class="alert red"><h2>In an emergency, don't wait</h2><p style="margin:0 0 8px">Call <b>112</b> for chest pain, severe difficulty breathing, signs of stroke (face drooping, arm weakness, slurred speech), heavy bleeding or loss of consciousness.</p><p class="small" style="margin:0">If you're having thoughts of self-harm, call <b>Tele-MANAS 14416</b> (free, 24×7) or 112, or reach out to someone you trust.</p></div></div>`;
};

V.check=()=>`<h1>Check your symptoms</h1><p class="sub">Select everything you're experiencing, then add how severe it is, how long it has lasted and how often it happens. Your selections stay in this session.</p>
 <div class="ck2"><div><div class="card"><input id="symq" value="${h(S.q)}" placeholder="Search 74 symptoms by name" aria-label="Search symptoms" autocomplete="off">
 <div class="chips sp" role="group" aria-label="Categories">${[['all','All']].concat(CATS).map(([id,n])=>`<button class="chip ${S.cat===id?'on':''}" data-a="cat" data-id="${id}">${n}</button>`).join('')}</div></div>
 <div id="symlist"></div></div><aside class="selp" id="selpanel"></aside></div>`;
function symList(){
 const q=S.q.trim().toLowerCase();
 const out=CATS.filter(([c])=>S.cat==='all'||S.cat===c).map(([c,n])=>{
  const list=DB.sym.filter(s=>s.active&&s.c===c&&(!q||s.n.toLowerCase().includes(q)));
  if(!list.length)return '';
  return `<div class="cathead"><h3>${n} symptoms</h3><span class="tiny muted">${list.length}</span></div><div class="chips">${list.map(s=>`<button class="chip ${S.sel[s.id]?'on':''}" data-a="tog" data-id="${s.id}" aria-pressed="${!!S.sel[s.id]}">${S.sel[s.id]?'✓ ':''}${h(s.n)}</button>`).join('')}</div>`}).join('');
 $('#symlist').innerHTML=out||`<div class="card empty sp"><b>No symptoms match "${h(S.q)}"</b><p class="muted">Try another word, or describe it to the AI assistant.</p></div>`;
}
const SEVS=['Mild','Moderate','Severe'],DURS=['Less than a day','1–3 days','4–7 days','1–2 weeks','2–4 weeks','More than a month'],FREQ=['Constant','Comes and goes','Only at certain times'];
const opt=(arr,v)=>arr.map(o=>`<option ${o===v?'selected':''}>${o}</option>`).join('');
function selPanel(){
 const ids=Object.keys(S.sel);
 $('#selpanel').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Selected (${ids.length})</h2>${ids.length?'<button class="btn g sm" data-a="clear">Clear all</button>':''}</div>
 ${ids.length?ids.map(id=>`<div class="selitem"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b>${h(SN(id))}</b><button class="btn g sm" data-a="tog" data-id="${id}" aria-label="Remove ${h(SN(id))}">Remove</button></div>
 <div class="sel3"><select data-s="${id}" data-k="sev" aria-label="Severity">${opt(SEVS,S.sel[id].sev)}</select><select data-s="${id}" data-k="dur" aria-label="Duration">${opt(DURS,S.sel[id].dur)}</select><select data-s="${id}" data-k="freq" aria-label="Frequency">${opt(FREQ,S.sel[id].freq)}</select></div></div>`).join(''):'<p class="muted small">Tap symptoms on the left to add them here.</p>'}
 <button class="btn p sp" style="width:100%" data-a="eval" ${ids.length&&!S.mlLoading?'':'disabled'} ${S.mlLoading?'aria-busy="true"':''}>${S.mlLoading?'Checking symptoms…':'Evaluate symptoms'}</button>
 <p class="tiny muted" style="margin:10px 0 0">The symptom check uses the connected ML service. Its result is informational, not a diagnosis.</p></div>`;
}

const fld=(t,arr,cls='')=>`<div class="${cls}"><h4>${t}</h4><ul class="l">${arr.map(x=>`<li>${h(x)}</li>`).join('')}</ul></div>`;
const resultInfo=(info,key,label)=>Array.isArray(info[key])&&info[key].length?fld(label,info[key]):'';
const crisisBox=()=>`<div class="alert red"><h2>You don't have to go through this alone</h2><p style="margin:0">You selected thoughts of self-harm. Please talk to someone now: call <b>Tele-MANAS 14416</b> (free, 24×7) or emergency services on <b>112</b>, or tell someone you trust how you're feeling. If you're outside India, call your local emergency number.</p></div>`;
V.conditions=()=>{
 if(S.mlPrediction||S.mlLoading||S.mlError||S.crisis){
  const ids=Object.keys(S.sel),supported=ids.filter(i=>!S.unmappedSymptoms.includes(SN(i))),info=S.mlPrediction?.information||{};
  return `${S.crisis?crisisBox():''}${S.flags.length?`<div class="alert red ${S.crisis?'sp':''}"><h2>Seek urgent medical attention</h2><p style="margin:0 0 6px">Some of your symptoms can be signs of a medical emergency. Call <b>112</b> or go to the nearest emergency department now — don't wait to read the results below.</p><ul class="l">${S.flags.map(f=>`<li>${h(f)}</li>`).join('')}</ul><div class="row sp"><a class="btn r" href="#nearby">Find 24×7 emergency care</a></div></div>`:''}
  <h1 class="${S.flags.length||S.crisis?'sp2':''}">Possible conditions</h1><p class="sub">Based on your symptom check: ${ids.map(i=>`<span class="tag">${h(SN(i))}</span>`).join('')} <a href="#check" class="small">Edit symptoms</a></p>
  <div class="alert blue small"><b>This is an informational model prediction, not a diagnosis.</b> The existing ML service returns one possible pattern. A qualified clinician can assess your health concerns.</div>
  ${S.unmappedSymptoms.length?`<div class="alert amb small"><b>Some selected symptoms were not sent to the model:</b> ${S.unmappedSymptoms.map(h).join(', ')}. The result uses only the supported symptoms listed here.</div>`:''}
  <div class="card sp small"><b>Symptoms sent to the model:</b> ${supported.length?supported.map(i=>`<span class="tag">${h(SN(i))}</span>`).join(' '):'None'}<p class="tiny muted" style="margin:8px 0 0">The current model uses symptom presence only. Severity, duration, and frequency selections do not change its prediction.</p></div>
  ${S.mlLoading?`<div class="card sp" role="status" aria-live="polite"><span class="pill pt">Checking symptoms…</span><p class="muted" style="margin-bottom:0">Contacting the ML service for a prediction.</p></div>`:''}
  ${S.mlError?`<div class="alert red sp" role="alert"><b>Prediction unavailable</b><p style="margin:6px 0 0">${h(S.mlError)}</p><a class="btn sm sp" href="#check">Review symptoms</a>${S.assessment?' <button class="btn sm g sp" data-a="assessment-chat">Ask the assistant</button>':''}</div>`:''}
  ${S.mlPrediction?`<div class="card sp"><div class="eyebrow">ML MODEL RESULT</div><h2 style="margin-top:8px">${h(S.mlPrediction.predicted_disease)}</h2>${info.description?`<p>${h(info.description)}</p>`:''}<div class="kv">${resultInfo(info,'symptoms','Commonly listed symptoms')}${resultInfo(info,'causes','Possible causes')}${resultInfo(info,'risk_factors','Risk factors')}${info.when_to_seek_help?`<div class="warn"><h4>When to seek help</h4><p>${h(info.when_to_seek_help)}</p></div>`:''}${resultInfo(info,'prevention','Prevention information')}${info.specialist?`<div><h4>Suggested specialist</h4><p>${h(info.specialist)}</p></div>`:''}</div><p class="tiny muted">${h(S.mlPrediction.disclaimer||'This educational prediction is not a medical diagnosis.')}</p><div class="row sp"><a class="btn sm" href="#treatment">Treatment & guidance</a><button class="btn sm g" data-a="assessment-chat">Ask the assistant</button></div></div>`:''}`;
 }
 if(!S.results)return `<h1>Possible conditions</h1><div class="card empty"><h2>No symptoms evaluated yet</h2><p class="muted">Select your symptoms first and we'll show conditions in our reviewed library that share them.</p><a class="btn p" href="#check">Check your symptoms</a></div>`;
 const ids=Object.keys(S.sel);
 return `${S.crisis?crisisBox():''}
 ${S.flags.length?`<div class="alert red ${S.crisis?'sp':''}"><h2>Seek urgent medical attention</h2><p style="margin:0 0 6px">Some of your symptoms can be signs of a medical emergency. Call <b>112</b> or go to the nearest emergency department now — don't wait to read the results below.</p><ul class="l">${S.flags.map(f=>`<li>${h(f)}</li>`).join('')}</ul><div class="row sp"><a class="btn r" href="#nearby">Find 24×7 emergency care</a></div></div>`:''}
 <h1 class="${S.flags.length||S.crisis?'sp2':''}">Possible conditions</h1>
 <p class="sub">Based on ${ids.length} symptom${ids.length>1?'s':''}: ${ids.map(i=>`<span class="tag">${h(SN(i))}</span>`).join('')} <a href="#check" class="small">Edit symptoms</a></p>
 <div class="alert blue small"><b>These are informational matches, not a diagnosis.</b> The match level shows how many of the symptoms listed for each condition in our reviewed library match yours — it is not a probability. Only a qualified clinician can diagnose you.</div>
 ${S.results.length?S.results.map(r=>{const d=r.d,o=S.open[d.id];return `<div class="card sp"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${h(d.n)}</h2><div class="row">${sevPill(d.sev)}<span class="pill pt">${r.level}</span></div></div>
 <div class="row sp" style="flex-wrap:nowrap"><div class="bar" style="flex:1;max-width:260px"><i style="width:${r.m/r.t*100}%"></i></div><span class="small muted">Matches ${r.m} of ${r.t} symptoms listed for this condition</span></div>
 <div class="sp">${r.mk.map(x=>`<span class="tag b">${h(SN(x))}</span>`).join('')}${r.ms.map(x=>`<span class="tag">${h(SN(x))}</span>`).join('')}</div>
 <p style="margin:12px 0 0">${h(d.ov)}</p>
 ${o?`<div class="kv">${fld('Common symptoms',[...d.k,...d.s].map(SN))}${fld('Possible causes',L(d.ca))}${fld('Risk factors',L(d.ri))}${fld('When to seek medical attention',L(d.se),'warn')}<div><h4>Recommended specialist</h4><p style="margin:4px 0">${SPECS[d.sp][0]}</p><h4 class="sp">Severity indicator</h4>${sevPill(d.sev)}</div>${fld('Possible diagnostic tests',L(d.te))}${fld('General treatment approaches',L(d.tx))}${fld('Preventive measures',L(d.pr))}</div>`:''}
 <div class="row sp"><button class="btn sm" data-a="open" data-id="${d.id}" aria-expanded="${!!o}">${o?'Hide details':'More details'}</button><button class="btn sm" data-a="treat" data-id="${d.id}">Treatment & guidance</button><button class="btn sm" data-a="findsp" data-id="${d.sp}">Find a ${SPECS[d.sp][0]}</button><button class="btn sm g" data-a="askai" data-id="${d.id}">Ask the assistant</button></div></div>`}).join(''):`<div class="card empty sp"><b>No conditions in our library share these symptoms.</b><p class="muted">If you feel unwell, please see a general physician.</p><a class="btn" href="#doctors">Find a general physician</a></div>`}
 <p class="tiny muted sp">Matching uses the Disease–Symptom relationships managed in the admin panel. Key symptoms carry more weight; severity and duration adjust the ranking.</p>`;
};

V.treatment=()=>{
 if(S.mlPrediction){const info=S.mlPrediction.information||{};return `<h1>Treatment & healthcare guidance</h1><p class="sub">General information returned by the existing ML service. It does not provide a clinician's treatment plan, and this tool does not diagnose or prescribe.</p><div class="card sp"><div class="eyebrow">MODEL RESULT</div><h2>${h(S.mlPrediction.predicted_disease)}</h2>${info.description?`<p>${h(info.description)}</p>`:''}<div class="kv">${resultInfo(info,'causes','Possible causes')}${resultInfo(info,'risk_factors','Risk factors')}${info.when_to_seek_help?`<div class="warn"><h4>When to seek help</h4><p>${h(info.when_to_seek_help)}</p></div>`:''}${resultInfo(info,'prevention','Prevention information')}${info.specialist?`<div><h4>Suggested specialist</h4><p>${h(info.specialist)}</p></div>`:''}</div><div class="alert blue small sp">The current backend does not provide treatment recommendations for this result. Ask a qualified clinician for care guidance.</div><a class="btn sm" href="#conditions">Back to prediction</a></div>`}
 const order=S.results?[...S.results.map(r=>r.d),...DB.dis.filter(d=>!S.results.some(r=>r.d===d))]:DB.dis;
 const d=DN(S.tcond)||order[0];S.tcond=d.id;
 return `<h1>Treatment & healthcare guidance</h1><p class="sub">General, medically reviewed information about how conditions are usually managed. WPOC Health Assessment never prescribes medicines or doses — your doctor will decide what's right for you.</p>
 <label class="f" style="max-width:420px">Condition<select data-a2="tcond">${order.filter(x=>x.active).map(x=>`<option value="${x.id}" ${x.id===d.id?'selected':''}>${h(x.n)}${S.results&&S.results.some(r=>r.d===x)?' — from your check':''}</option>`).join('')}</select></label>
 <div class="row sp"><h2 style="margin:0">${h(d.n)}</h2>${sevPill(d.sev)}<span class="pill">Review status: ${d.status} (sample content)</span></div>
 <div class="alert red sp"><h3>When immediate medical attention is required</h3><ul class="l">${L(d.se).map(x=>`<li>${h(x)}</li>`).join('')}</ul></div>
 <div class="grid g2 sp"><div class="card"><h3>General treatment approaches</h3><ul class="l">${L(d.tx).map(x=>`<li>${h(x)}</li>`).join('')}</ul></div>
 <div class="card"><h3>Lifestyle and dietary recommendations</h3><ul class="l">${L(d.li).map(x=>`<li>${h(x)}</li>`).join('')}</ul></div>
 <div class="card"><h3>Preventive healthcare</h3><ul class="l">${L(d.pr).map(x=>`<li>${h(x)}</li>`).join('')}</ul></div>
 <div class="card"><h3>Suggested specialist</h3><p style="margin:4px 0 12px"><b>${SPECS[d.sp][0]}</b>. Tests they may consider: ${L(d.te).map(h).join(', ')}.</p><button class="btn p" data-a="findsp" data-id="${d.sp}">Find a ${SPECS[d.sp][0]}</button></div></div>
 <p class="tiny muted sp">About this condition: ${h(d.ov)}</p>`;
};

const recSpecs=()=>S.results?[...new Set(S.results.slice(0,4).map(r=>r.d.sp))]:[];
function docFilter(){
 const f=S.df,rec=recSpecs();
 let l=DB.doc.filter(d=>d.active&&d.rt>=f.rt&&d.fee<=f.fee);
 if(f.sp==='rec'&&rec.length)l=l.filter(d=>rec.includes(d.sp));else if(f.sp!=='rec'&&f.sp!=='all')l=l.filter(d=>d.sp==+f.sp);
 const k={dist:(a,b)=>dist(HOS(a.h))-dist(HOS(b.h)),rt:(a,b)=>b.rt-a.rt,fee:(a,b)=>a.fee-b.fee,exp:(a,b)=>b.exp-a.exp}[f.sort];
 return l.sort(k);
}
const docCard=d=>{const H=HOS(d.h);return `<div class="card"><div class="row" style="flex-wrap:nowrap;align-items:flex-start">${avatar(d)}<div><h3 style="margin:0">${h(d.n)}</h3><div class="small" style="color:var(--teal);font-weight:700">${SPECS[d.sp][0]}</div><div class="tiny muted">${SPECS[d.sp][1]} · ${d.exp} yrs experience</div></div></div>
 <div class="row sp">${stars(d.rt)}<span class="tiny muted">${d.rv} reviews</span><span class="pill">${inr(d.fee)}</span><span class="pill">${dist(H).toFixed(1)} km</span></div>
 <p class="small" style="margin:10px 0 0"><b>${h(H.n)}</b><br><span class="muted">${h(H.addr)}</span><br>Available ${d.days.join(', ')}</p>
 <div class="row sp"><button class="btn p sm" data-a="book" data-id="${d.id}">Book appointment</button><button class="btn sm" data-a="docp" data-id="${d.id}">View profile</button><button class="btn sm" data-a="contact" data-id="${d.id}">Contact</button><button class="btn g sm" data-a="loc" data-id="${d.h}">Location</button></div></div>`};
V.doctors=()=>{
 const f=S.df,rec=recSpecs();if(f.sp==='rec'&&!rec.length)f.sp='all';
 const l=docFilter();
 return `<h1>Recommended doctors</h1><p class="sub">${rec.length?`Specialists relevant to your possible conditions: ${rec.map(i=>`<span class="tag b">${SPECS[i][0]}</span>`).join('')}`:'Run a symptom check to get specialist recommendations, or browse all doctors.'}</p>
 <div class="card"><div class="grid g4"><label class="f">Specialisation<select data-a2="df.sp">${rec.length?`<option value="rec" ${f.sp==='rec'?'selected':''}>Recommended for you</option>`:''}<option value="all" ${f.sp==='all'?'selected':''}>All specialisations</option>${SPECS.map((s,i)=>`<option value="${i}" ${f.sp==i&&f.sp!=='all'&&f.sp!=='rec'?'selected':''}>${s[0]}</option>`).join('')}</select></label>
 <label class="f">Minimum rating<select data-a2="df.rt">${[0,4,4.5,4.7].map(v=>`<option value="${v}" ${f.rt==v?'selected':''}>${v?v+'+ stars':'Any rating'}</option>`).join('')}</select></label>
 <label class="f">Max fee: ${inr(f.fee)}<input type="range" min="500" max="2000" step="100" value="${f.fee}" data-a2="df.fee" style="width:100%"></label>
 <label class="f">Sort by<select data-a2="df.sort">${[['dist','Distance'],['rt','Rating'],['fee','Fee (low to high)'],['exp','Experience']].map(([v,n])=>`<option value="${v}" ${f.sort===v?'selected':''}>${n}</option>`).join('')}</select></label></div></div>
 <p class="small muted sp">${l.length} doctor${l.length===1?'':'s'} · distances from your demo location (MG Road, Bengaluru)</p>
 ${l.length?`<div class="grid g3">${l.map(docCard).join('')}</div>`:`<div class="card empty"><b>No doctors match these filters.</b><p class="muted">Try raising the fee limit or lowering the minimum rating.</p></div>`}`;
};

function nearbyResults(){return window.WPOCApi.filterNearbyPlaces(S.nearby.places,S.nearby.origin,{radiusKm:S.hf.km,facilityType:S.hf.facilityType,specialty:S.hf.specialty})}
function facilityLabel(place){return ({hospital:'Hospital',clinic:'Clinic',doctor:'Doctor’s office',other:'Healthcare facility'})[window.WPOCApi.facilityCategory(place)]}
function facilityName(place){return /\(name not listed\)$/i.test(place.name||'')?`Unnamed ${facilityLabel(place).toLowerCase()}`:(place.name||`Unnamed ${facilityLabel(place).toLowerCase()}`)}
function facilityAddress(place){
 const tags=place.tags||{};
 const address=tags['addr:full']||[tags['addr:housenumber'],tags['addr:street'],tags['addr:suburb']||tags['addr:neighbourhood'],tags['addr:city']||tags['addr:town']||tags['addr:village'],tags['addr:postcode'],tags['addr:state'],tags['addr:country']].filter(Boolean).join(', ');
 return address||'Address not listed by Geoapify; use the map pin for its mapped location.';
}
function specialtyOptions(){return [...new Set(S.nearby.places.flatMap(place=>window.WPOCApi.facilitySpecialties(place)))].sort((a,b)=>a.localeCompare(b))}
function nearbyPlaceList(places){
 return places.length?places.map(place=>`<article class="hosp ${String(place.id)===String(S.selH)?'on':''}" data-nearby-id="${h(String(place.id))}" data-a="nearby-select" tabindex="0" role="button" aria-label="Select ${h(facilityName(place))}"><div class="row" style="justify-content:space-between"><b>${h(facilityName(place))}</b><span class="pill">${place.distance.toFixed(1)} km</span></div><div class="small muted">${h(facilityLabel(place))} · ${h(facilityAddress(place))}</div>${place.specialties.length?`<div class="tiny" style="margin-top:4px">Specialty: ${place.specialties.map(h).join(', ')}</div>`:''}</article>`).join(''):'<div class="card empty"><b>No healthcare facilities found within this radius.</b><p class="muted">Try a larger radius or another location. Place coverage varies by area.</p></div>';
}
function nearbyDetail(place){
 if(!place)return '<div class="card empty sp"><b>Select a place to see its details.</b></div>';
 const lat=Number(place.lat),lon=Number(place.lon),coords=`${lat},${lon}`,osmUrl=`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`;
 const specials=place.specialties?.length?`<p class="tiny muted">Specialty tags: ${place.specialties.map(h).join(', ')}</p>`:'';
 const emergency=String(place.tags?.emergency||'').toLowerCase()==='yes'?'<span class="pill s1">Emergency service listed</span>':'';
 const phone=place.tags?.phone||place.tags?.['contact:phone'];
 return `<div class="card sp"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${h(facilityName(place))}</h2>${emergency}</div><p class="small" style="margin:8px 0 4px">${h(facilityLabel(place))} · ${place.distance.toFixed(1)} km away</p><p class="small muted" style="margin:4px 0">${h(facilityAddress(place))}</p>${specials}${phone?`<p class="small">Phone: <a href="tel:${encodeURIComponent(phone)}">${h(phone)}</a></p>`:''}<div class="row sp"><a class="btn p sm" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coords)}" target="_blank" rel="noopener">Get directions</a><a class="btn sm" href="${osmUrl}" target="_blank" rel="noopener">View location on OpenStreetMap</a></div></div>`;
}
function selectNearbyPlace(id){
 const place=nearbyResults().find(item=>String(item.id)===String(id));if(!place)return;
 S.selH=String(id);
 document.querySelectorAll('[data-nearby-id]').forEach(card=>card.classList.toggle('on',card.dataset.nearbyId===String(id)));
 const detail=$('#nearby-detail');if(detail)detail.innerHTML=nearbyDetail(place);
 const marker=S.nearby.markers?.get(String(id));if(marker){S.nearby.map?.panTo(marker.getLatLng());marker.openPopup()}
}
function addNearbyMarkers(places){
 if(!S.nearby.map||!window.L)return;
 if(!S.nearby.markers)S.nearby.markers=new Map();
 const wanted=new Set(places.map(place=>String(place.id)));
 for(const [id,marker] of S.nearby.markers){if(!wanted.has(id)){S.nearby.map.removeLayer(marker);S.nearby.markers.delete(id)}}
 for(const place of places){
  if(S.nearby.markers.has(String(place.id)))continue;
  const marker=window.L.marker([place.lat,place.lon]).addTo(S.nearby.map);
  marker.bindPopup(`<b>${h(facilityName(place))}</b><br>${h(facilityLabel(place))} · ${place.distance.toFixed(1)} km`);
  marker.on('click',()=>selectNearbyPlace(place.id));
  S.nearby.markers.set(String(place.id),marker);
 }
}
let nearbyRadiusUpdateQueued=false;
function updateNearbyRadius(value){
 S.hf.km=Math.max(1,Math.min(10,Number(value)||1));
 const label=$('#nearby-radius-value');if(label)label.textContent=`Within ${S.hf.km} km`;
 if(S.nearby.radiusCircle)S.nearby.radiusCircle.setRadius(S.hf.km*1000);
 if(nearbyRadiusUpdateQueued)return;
 nearbyRadiusUpdateQueued=true;
 requestAnimationFrame(()=>{
  nearbyRadiusUpdateQueued=false;
  const places=nearbyResults();
  const count=$('#nearby-result-count');if(count)count.textContent=`${places.length} ${places.length===1?'facility':'facilities'} within ${S.hf.km} km of ${S.nearby.origin?.label||'your search location'}.`;
  if(S.selH&&!places.some(place=>String(place.id)===String(S.selH)))S.selH=places[0]?String(places[0].id):null;
  const list=$('#nearby-results');if(list)list.innerHTML=nearbyPlaceList(places);
  const selected=places.find(place=>String(place.id)===String(S.selH));
  const detail=$('#nearby-detail');if(detail)detail.innerHTML=nearbyDetail(selected);
  addNearbyMarkers(places);
 });
}
function mountNearbyMap(){
 const host=$('#nearby-map');if(!host||!S.nearby.origin)return;
 if(!window.L){host.innerHTML='<div class="map-message">The interactive map could not load. You can still use the facility list and directions links.</div>';return}
 const origin=S.nearby.origin,places=nearbyResults();
 S.nearby.map=window.L.map(host,{scrollWheelZoom:false}).setView([origin.latitude,origin.longitude],13);
 window.L.tileLayer(S.nearby.tileUrl||'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}).addTo(S.nearby.map);
 S.nearby.radiusCircle=window.L.circle([origin.latitude,origin.longitude],{radius:Number(S.hf.km)*1000,color:'#0a7d72',weight:2,fillColor:'#0a7d72',fillOpacity:.07}).addTo(S.nearby.map);
 window.L.circleMarker([origin.latitude,origin.longitude],{radius:7,color:'#fff',weight:2,fillColor:'#2459bf',fillOpacity:1}).addTo(S.nearby.map).bindPopup(`Search location: ${h(origin.label||'Selected location')}`);
 addNearbyMarkers(places);
 requestAnimationFrame(()=>S.nearby.map?.invalidateSize());
 if(S.selH&&S.nearby.markers.has(String(S.selH)))S.nearby.markers.get(String(S.selH)).openPopup();
}
async function fetchNearby(request){
 const requestId=++S.nearby.requestId;S.nearby.status='searching';S.nearby.origin=null;S.nearby.places=[];S.nearby.error='';S.nearby.stale=false;S.nearby.fallback=false;S.hf.specialty='all';S.selH=null;render();
 try{const data=await window.WPOCApi.searchNearby(request);if(requestId!==S.nearby.requestId)return;S.nearby.origin=data.origin;S.nearby.places=data.places.filter(place=>Number.isFinite(Number(place.lat))&&Number.isFinite(Number(place.lon)));S.nearby.status='ready';S.nearby.error='';S.nearby.stale=!!data.stale;S.nearby.fallback=!!data.fallback_used;S.selH=nearbyResults()[0]?String(nearbyResults()[0].id):null}
 catch(error){if(requestId!==S.nearby.requestId)return;S.nearby.status='error';S.nearby.error=error.message||'Nearby places could not be loaded. Try again.';S.nearby.origin=null;S.nearby.places=[]}
 render();
}
async function useCurrentLocation(){
 const requestId=++S.nearby.requestId;S.nearby.status='locating';S.nearby.origin=null;S.nearby.places=[];S.nearby.error='';S.nearby.query='';S.selH=null;render();
 try{const coords=await window.WPOCApi.getCurrentPosition();if(requestId!==S.nearby.requestId)return;await fetchNearby(coords)}
 catch(error){if(requestId!==S.nearby.requestId)return;S.nearby.status=error.code==='PERMISSION_DENIED'?'denied':'error';S.nearby.error=error.message||'Your location could not be determined.';render()}
}
V.nearby=()=>{
 const f=S.hf,n=S.nearby,l=nearbyResults(),specialties=specialtyOptions();
 if(S.selH&&!l.some(place=>String(place.id)===String(S.selH)))S.selH=l[0]?String(l[0].id):null;
 if(!S.selH&&l[0])S.selH=String(l[0].id);
 const busy=n.status==='locating'||n.status==='searching',selected=l.find(place=>String(place.id)===String(S.selH));
 const status=n.status==='locating'?'<div class="alert blue small sp" role="status">Waiting for your browser location permission…</div>':n.status==='searching'?'<div class="alert blue small sp" role="status">Searching Geoapify for nearby healthcare facilities…</div>':n.error?`<div class="alert red small sp" role="alert">${h(n.error)}</div>`:n.status==='ready'?(n.stale?'<div class="alert amb small sp">Showing a cached result because Geoapify is temporarily unavailable.</div>':`<p class="tiny muted sp"><span id="nearby-result-count">${l.length} ${l.length===1?'facility':'facilities'} within ${f.km} km of ${h(n.origin.label||'your search location')}.</span> Distances are straight-line; routes may be longer. Search checks up to 10 km and returns at most 60 places.</p>`):'';
 const specialtySelect=specialties.length?`<select data-a2="hf.specialty"><option value="all">All mapped specialties</option>${specialties.map(value=>`<option value="${h(value)}" ${f.specialty===value?'selected':''}>${h(value)}</option>`).join('')}</select>`:`<select disabled aria-describedby="specialty-note"><option>No specialty tags available</option></select><small id="specialty-note" class="tiny muted">Geoapify returned no specialty categories for these results.</small>`;
 return `<h1>Nearby hospitals & clinics</h1><p class="sub">Find mapped healthcare facilities near your current location or a place you search for.</p>
 <div class="card"><div class="row" style="justify-content:space-between"><div class="small">${n.origin?`Search point: <b>${h(n.origin.label||'Selected location')}</b>`:'No location selected yet.'}</div><button class="btn sm" data-a="geo" ${busy?'disabled':''}>${ic('pin')} ${n.status==='locating'?'Finding location…':'Use my location'}</button></div>
 <form class="hrow" data-f="nearby-search"><label class="sr-only" for="nearby-query">Search by city or address</label><input id="nearby-query" name="location" value="${h(n.query)}" placeholder="Search a city, address or postal code" autocomplete="street-address" required ${busy?'disabled':''}><button class="btn p" ${busy?'disabled':''}>Search this place</button></form><p class="tiny muted">Device coordinates are sent to the configured nearby service for this search. Search by city or address if you prefer not to share precise location.</p>
 <div class="grid g4 sp"><label class="f"><span id="nearby-radius-value">Within ${f.km} km</span><input type="range" min="1" max="10" step="1" value="${f.km}" data-a2="hf.km" aria-label="Search radius in kilometres" ${n.status!=='ready'?'disabled':''}></label>
 <label class="f">Facility type<select data-a2="hf.facilityType" ${n.status!=='ready'?'disabled':''}><option value="all" ${f.facilityType==='all'?'selected':''}>All types</option><option value="hospital" ${f.facilityType==='hospital'?'selected':''}>Hospitals</option><option value="clinic" ${f.facilityType==='clinic'?'selected':''}>Clinics</option><option value="doctor" ${f.facilityType==='doctor'?'selected':''}>Doctor’s offices</option><option value="other" ${f.facilityType==='other'?'selected':''}>Other facilities</option></select></label>
 <label class="f">Specialisation${specialtySelect}</label><div class="f"><span>Ratings & fees</span><p class="tiny muted" style="margin:8px 0 0">Not provided in this place data, so these filters are unavailable.</p></div></div></div>
 ${status}
 <div class="grid g2 sp" style="align-items:start"><div><div class="mapbox">${n.origin?'<div id="nearby-map" aria-label="Interactive map of the selected location and matching facilities"></div>':'<div class="map-message">Search for a place or use your location to load the map.</div>'}</div>
 <p class="tiny muted" style="margin:8px 0">Place search powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a>; map tiles and underlying place data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Report a map issue</a>.</p>
 <div id="nearby-detail">${nearbyDetail(selected)}</div></div>
 <div class="grid" style="gap:10px" id="nearby-results">${n.status!=='ready'?`<div class="card empty"><b>${n.status==='idle'?'Choose a location to begin':'Nearby places will appear here'}</b><p class="muted">The search runs only after you request it.</p></div>`:nearbyPlaceList(l)}</div></div>`;
};

V.community=()=>{
 const c=S.com,cm=DB.com.find(x=>x.id===c);
 let posts=DB.posts.filter(p=>!p.hidden&&(c==='all'||p.c===c));
 if(S.cview==='saved')posts=DB.posts.filter(p=>!p.hidden&&S.bm.has(p.id));
 const rec=S.results?DB.com.filter(x=>S.results.slice(0,5).some(r=>r.d.id===x.dis)):[];
 return `<h1>Patient community</h1><p class="sub">Connect with people living with similar conditions. Posts are anonymous by default, and you choose what health details to share.</p>
 ${rec.length?`<div class="alert blue small">Communities related to your recent check: ${rec.map(x=>`<button class="btn g sm" data-a="com" data-id="${x.id}">${h(x.n)}</button>`).join('')}</div>`:''}
 <div class="grid sp" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));align-items:start">
 <div class="grid" style="gap:10px"><div class="hosp ${c==='all'&&S.cview==='feed'?'on':''}" data-a="com" data-id="all" role="button" tabindex="0"><b>All discussions</b></div>
 ${DB.com.filter(x=>x.active).map(x=>`<div class="hosp ${c===x.id&&S.cview==='feed'?'on':''}" data-a="com" data-id="${x.id}" role="button" tabindex="0"><div class="row" style="justify-content:space-between"><b>${h(x.n)}</b>${S.joined.has(x.id)?'<span class="pill s1">Joined</span>':''}</div><div class="tiny muted">${x.mem.toLocaleString('en-IN')} members · ${h(x.d)}</div></div>`).join('')}
 <div class="hosp ${S.cview==='saved'?'on':''}" data-a="saved" role="button" tabindex="0"><b>Bookmarked posts</b> <span class="tiny muted">(${S.bm.size})</span></div>
 <div class="card small"><h3>Community guidelines</h3><ul class="l"><li>Share experiences, not prescriptions or doses.</li><li>Respect privacy — never post someone else's health details.</li><li>Report misinformation; moderators and medical reviewers check every report.</li></ul></div></div>
 <div style="grid-column:span 2;min-width:min(100%,300px)">
 ${cm&&S.cview==='feed'?`<div class="card"><div class="row" style="justify-content:space-between"><div><h2 style="margin:0">${h(cm.n)}</h2><p class="small muted" style="margin:4px 0 0">${h(cm.d)} Related condition: ${h(DN(cm.dis).n)}</p></div><button class="btn ${S.joined.has(cm.id)?'':'p'}" data-a="join" data-id="${cm.id}">${S.joined.has(cm.id)?'Leave group':'Join group'}</button></div></div>`:''}
 ${S.cview==='feed'?`<form class="card sp" data-f="post"><h3>Start a discussion</h3><div class="grid" style="gap:10px"><select id="pc" aria-label="Community">${DB.com.map(x=>`<option value="${x.id}" ${x.id===c?'selected':''}>${h(x.n)}</option>`).join('')}</select><input id="pt" placeholder="Title — ask a question or share an experience" required maxlength="120"><textarea id="pb" placeholder="Write your post. Avoid sharing names, phone numbers or test reports." required maxlength="2000"></textarea>
 <label class="ck"><input type="checkbox" id="pa" ${S.prefs.anon?'checked':''}> Post anonymously (shown as "Member ####")</label>
 <label class="ck"><input type="checkbox" id="pcons" required> I consent to sharing the health information in this post with this community.</label>
 <div><button class="btn p">Post</button></div></div></form>`:''}
 <div class="card sp">${posts.length?posts.map(p=>`<article class="post"><div class="row tiny muted"><b style="color:var(--ink)">${h(p.a)}</b><span>· ${h(DB.com.find(x=>x.id===p.c).n)}</span><span>· ${h(p.d)}</span></div><h3 style="margin:6px 0 4px">${h(p.t)}</h3><p style="margin:0">${h(p.b)}</p>
 <div class="row sp"><button class="btn sm ${S.liked.has(p.id)?'p':''}" data-a="like" data-id="${p.id}" aria-pressed="${S.liked.has(p.id)}">♥ ${p.lk+(S.liked.has(p.id)?1:0)}</button><button class="btn sm" data-a="bm" data-id="${p.id}" aria-pressed="${S.bm.has(p.id)}">${S.bm.has(p.id)?'Bookmarked':'Bookmark'}</button><button class="btn g sm" data-a="report" data-id="${p.id}">Report</button></div>
 ${p.cm.map(([a,t])=>`<div style="margin:10px 0 0 14px;padding-left:12px;border-left:2px solid ${a==='Moderator'?'var(--teal)':'var(--line)'}"><div class="tiny"><b>${h(a)}</b>${a==='Moderator'?' <span class="pill pt">Moderator</span>':''}</div><div class="small">${h(t)}</div></div>`).join('')}
 <form class="row" data-f="cmt" data-id="${p.id}" style="margin-top:10px"><input placeholder="Add a supportive comment" aria-label="Comment" style="flex:1" required maxlength="600"><button class="btn sm">Reply</button></form></article>`).join(''):`<div class="empty"><b>${S.cview==='saved'?'No bookmarked posts yet.':'No discussions yet.'}</b><p class="muted">${S.cview==='saved'?'Bookmark useful posts to find them here.':'Start the first one above.'}</p></div>`}</div></div></div>`;
};

/* ---- AI assistant (local retrieval demo; production: POST /api/v1/ai/chat) ---- */
function ai(q){
 const t=q.toLowerCase();
 if(/suicid|kill myself|self[- ]?harm|end my life|hurt myself|want to die|don'?t want to live/.test(t))return{cls:'crisis',html:`I'm really sorry you're feeling this way, and I'm glad you said something. Please reach out for support right now: call <b>Tele-MANAS 14416</b> (free, 24×7) or <b>112</b>, or tell someone you trust what's going on. If you're outside India, call your local emergency number. I'm happy to keep talking with you too.`,src:['Safety protocol']};
 if(/(i |i'm|im |my |having|have ).{0,25}(chest pain|can'?t breathe|cannot breathe|face (is )?drooping|slurred speech|severe bleeding|fainted|passing out|seizure)/.test(t))return{cls:'crisis',html:`This could be a medical emergency. <b>Call 112 or go to the nearest emergency department now</b> — please don't wait for online information. If someone is with you, ask them to help.`,src:['Emergency warning signs protocol']};
 if(/\b(dose|dosage|mg|how many (tablets|pills)|how much .{0,20}take|prescri\w*|which (medicine|medication|drug|antibiotic|tablet)|what (medicine|medication|drug|antibiotic|tablet)|should i take)\b/.test(t))return{html:`I can't recommend specific medicines or doses — that needs a clinician who knows your history, other medicines and allergies. I can explain how a condition is generally treated, or help you write down questions to ask your doctor or pharmacist. Would that help?`,src:['AI guardrail: no prescribing']};
 const gk=Object.keys(GLOSS).find(k=>new RegExp('\\b'+k.replace('-','\\-')+'\\b').test(t)||(k==='platelet'&&t.includes('platelet')));
 const dm=DB.dis.find(d=>d.active&&(t.includes(d.n.toLowerCase())||d.al.split(' ').some(a=>a.length>2&&new RegExp('\\b'+a+'\\b').test(t))));
 if(/question|prepare|ask (my|the) doctor/.test(t)){const d=dm||(S.results&&S.results[0]&&S.results[0].d);
  return{html:`Here are questions you could take to your ${d?SPECS[d.sp][0].toLowerCase():'doctor'}${d?` about <b>${h(d.n)}</b>`:''}:<ul class="l"><li>What could be causing my symptoms, and what else could it be?</li><li>Which tests do I need${d?` (for example ${h(L(d.te)[0])})`:''}, and what will they show?</li><li>What are my treatment options and their side effects?</li><li>What warning signs mean I should seek urgent care?</li><li>What lifestyle changes would help most?</li><li>When should I come back for follow-up?</li></ul>Tip: bring a list of your symptoms with dates, and all medicines you take.`,src:d?[d.n+' (conditions library)']:['Patient preparation guide']}}
 if(gk&&!dm)return{html:h(GLOSS[gk]),src:['Medical terminology glossary']};
 if(/which (doctor|specialist)|who should i see|what kind of doctor/.test(t)&&!dm){const rs=recSpecs();return{html:rs.length?`Based on your recent symptom check, relevant specialists are: <b>${rs.map(i=>SPECS[i][0]).join(', ')}</b>. If you're unsure, a General Physician is a good first step and can refer you.`:`A <b>General Physician</b> is a good first step for most new symptoms — they can examine you and refer you to the right specialist. Run a symptom check and I can be more specific.`,src:['Specialisations table']}}
 if(dm)return{html:`<b>${h(dm.n)}</b> — ${h(dm.ov)}<br><br><b>Commonly listed symptoms:</b> ${[...dm.k,...dm.s].slice(0,6).map(SN).map(h).join(', ')}.<br><b>Usually managed by:</b> ${SPECS[dm.sp][0]}.<br><b>Seek care if:</b> ${h(L(dm.se)[0])}.${gk?`<br><br>${h(GLOSS[gk])}`:''}<br><br>I can't tell whether you have this condition — only a clinician can diagnose it.`,src:[dm.n+' (conditions library)'].concat(gk?['Medical terminology glossary']:[])};
 if(/my symptoms|my results|selected/.test(t)){if(!S.results)return{html:`You haven't run a symptom check yet. <a href="#check">Select your symptoms</a> and I'll explain the results in plain language.`,src:[]};
  return{html:`You selected: ${Object.keys(S.sel).map(SN).map(h).join(', ')}. In our library, the conditions sharing the most of these are ${S.results.slice(0,3).map(r=>`<b>${h(r.d.n)}</b> (${r.level.toLowerCase()})`).join(', ')}. These are informational matches, not a diagnosis.${S.flags.length?' <b>Some of your symptoms are warning signs — please seek urgent care.</b>':''} Ask me about any of them.`,src:['Your symptom check','Conditions library']}}
 const sm=DB.sym.filter(s=>t.includes(s.n.toLowerCase().split(' ')[0])&&s.n.length>3).slice(0,3);
 if(sm.length){const ds=DB.dis.filter(d=>d.active&&sm.some(s=>d.k.includes(s.id)||d.s.includes(s.id))).slice(0,5);
  return{html:`<b>${sm.map(s=>h(s.n)).join(', ')}</b> can be part of several conditions in our library, including ${ds.map(d=>h(d.n)).join(', ')}. Symptoms alone can't tell them apart — duration, severity and other signs matter. You can <a href="#check">run a full symptom check</a> or ask me about any of these conditions.`,src:['Symptoms library','Conditions library']}}
 return{html:`I can explain symptoms, conditions in our library, medical terms (try "what is HbA1c?"), suggest which specialist to see, or help you prepare questions for your doctor. What would you like to know?`,src:[]};
}
V.assistant=()=>{
 if(!S.chat.length)S.chat.push({me:0,content:'Hi! I can share general health information. I can help explain symptoms and health topics, but I can’t diagnose or recommend medicines or doses.',html:`Hi! I can share general health information. I can help explain symptoms and health topics, but I can’t diagnose or recommend medicines or doses.`,src:[]});
 const sugg=['Explain my symptom results','What is HbA1c?','Which specialist should I see?','Questions to ask my doctor about migraine','What dose of paracetamol should I take?'];
 return `<h1>AI health assistant</h1><p class="sub">Get clear, general health information in everyday language. The assistant can’t diagnose or recommend medicines or doses.</p>
 <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);align-items:start" id="aigrid"><div class="card chat">${S.chatAssessment?`<p class="sub small">Discussing your recent assessment${S.chatAssessment.predicted_condition?`: Possible ${h(S.chatAssessment.predicted_condition)}`:' (prediction unavailable)'}.</p>`:''}<div class="msgs" id="msgs" aria-live="polite">${S.chat.map(m=>`<div class="msg ${m.me?'me':'ai'} ${m.cls||''}">${m.me?h(m.t):m.html}${!m.me&&m.src&&m.src.length?`<div class="src">Sources: ${m.src.map(h).join(' · ')}</div>`:''}</div>`).join('')}${S.chatLoading?'<div class="msg ai" role="status">Preparing a reply…</div>':''}</div>
 <div class="chips" style="margin-top:10px">${sugg.map(s=>`<button class="chip" data-a="sugg" data-t="${h(s)}">${h(s)}</button>`).join('')}</div>
 <form class="chatin" data-f="chat"><input id="chatq" placeholder="Ask about a symptom, condition or medical term" aria-label="Message" autocomplete="off" maxlength="1200" ${S.chatLoading?'disabled':''}><button class="btn p" ${S.chatLoading?'disabled':''}>${S.chatLoading?'Sending…':'Send'}</button></form>${S.chatError?`<div class="alert red small sp" role="alert">${h(S.chatError)}</div>`:''}</div>
 <div class="card small"><h3>How this works</h3><ul class="l"><li>Messages are sent to the existing backend at <code>POST /chat</code>.</li><li>Chat replies require an Anthropic API key configured in the backend environment.</li><li>The backend includes an urgent-symptom response and general health information guardrails.</li><li>Do not share names or other identifying details.</li></ul><button class="btn sm sp" data-a="clearchat">Clear conversation</button></div></div>`;
};

V.profile=()=>{const p=S.profile,bmi=p.ht&&p.wt?(p.wt/((p.ht/100)**2)):0;
 return `<h1>My health profile</h1><p class="sub">Optional details that help personalise guidance. Stored in this browser for the demo; in production it's encrypted and visible only to you and clinicians you choose.</p>
 <form class="card" data-f="profile"><div class="grid g3">
 ${[['name','Full name','text'],['age','Age','number'],['ht','Height (cm)','number'],['wt','Weight (kg)','number'],['ec','Emergency contact','text']].map(([k,l,t])=>`<label class="f">${l}<input name="${k}" type="${t}" value="${h(p[k])}"></label>`).join('')}
 <label class="f">Sex<select name="sex">${opt(['Female','Male','Other','Prefer not to say'],p.sex)}</select></label></div>
 <div class="grid g3 sp"><label class="f">Known conditions<textarea name="cond" placeholder="e.g. asthma since childhood">${h(p.cond)}</textarea></label><label class="f">Allergies<textarea name="allergy" placeholder="e.g. penicillin">${h(p.allergy)}</textarea></label><label class="f">Current medicines<textarea name="meds" placeholder="Name only — doses are managed by your doctor">${h(p.meds)}</textarea></label></div>
 <div class="row sp"><button class="btn p">Save profile</button>${bmi?`<span class="pill pt">BMI ${bmi.toFixed(1)}</span><span class="tiny muted">BMI is a rough screening measure, not a diagnosis.</span>`:''}</div></form>`};

const fmtDate=s=>new Date(s+'T00:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'});
V.appointments=()=>{const l=S.appts.slice().sort((a,b)=>(a.date+a.slot).localeCompare(b.date+b.slot));
 return `<h1>My appointments</h1><p class="sub">Bookings made in this demo are kept in your browser. In production they're written to the Appointments table and confirmed by the clinic.</p>
 ${l.length?`<div class="card scroll"><table class="stack"><thead><tr><th>Doctor</th><th>Specialisation</th><th>When</th><th>Where</th><th>Reason</th><th>Status</th><th></th></tr></thead><tbody>${l.map(a=>{const d=DB.doc[a.doc];return `<tr><td><b>${h(d.n)}</b></td><td>${SPECS[d.sp][0]}</td><td style="white-space:nowrap">${fmtDate(a.date)}, ${a.slot}</td><td>${h(HOS(d.h).n)}</td><td>${h(a.reason||'—')}</td><td>${a.cx?'<span class="pill s4">Cancelled</span>':'<span class="pill s1">Requested</span>'}</td><td>${a.cx?'':`<button class="btn sm" data-a="cxl" data-id="${a.id}">Cancel</button>`}</td></tr>`}).join('')}</tbody></table></div>`:`<div class="card empty"><h2>No appointments yet</h2><p class="muted">Find a doctor and book a slot — it will appear here.</p><a class="btn p" href="#doctors">Find doctors</a></div>`}`};

V['app-settings']=()=>{const p=S.prefs;
 return `<h1>Settings</h1><p class="sub">Account preferences and the integration switches that make this prototype production-ready.</p>
 <div class="grid g2"><form class="card" data-f="prefs"><h2>Integrations</h2><div class="grid" style="gap:12px">
 <label class="f">Data source<select name="data">${opt(['Sample data (local)','REST API — staging','REST API — production'],p.data)}</select></label>
 <label class="f">AI provider<select name="ai">${opt(['OpenAI','Azure OpenAI','Anthropic','Other (adapter)'],p.ai)}</select></label>
 <label class="f">Model<input name="model" value="${h(p.model)}"></label>
 <label class="f">Maps provider<select name="map">${opt(['Google Maps','Mapbox','OpenStreetMap (Leaflet)'],p.map)}</select></label></div>
 <h2 class="sp2">Privacy & notifications</h2><label class="ck"><input type="checkbox" name="anon" ${p.anon?'checked':''}> Post anonymously in communities by default</label><label class="ck sp"><input type="checkbox" name="notif" ${p.notif?'checked':''}> Appointment reminders</label>
 <div class="row sp"><button class="btn p">Save settings</button></div></form>
 <div class="card"><h2>About this prototype</h2><ul class="l small"><li>All data is sample data and must be reviewed by qualified clinicians before production use.</li><li>Every screen reads through a single data layer that mirrors the planned REST API, so switching the data source doesn't change the UI.</li><li>Location uses the browser Geolocation API with permission; this preview uses a demo location.</li><li>The schema and endpoints are documented in <a href="#admin" data-a="atab" data-id="schema">Admin → Schema & APIs</a>.</li></ul><button class="btn sp" data-a="reset">Reset demo data</button></div></div>`};

/* ---- Admin ---- */
const TABLES=[['Users','id PK · email · password_hash · role (patient, doctor, reviewer, admin) · created_at'],['UserHealthProfiles','id PK · user_id FK→Users · dob · sex · height_cm · weight_kg · conditions · allergies · medications (encrypted)'],['Symptoms','id PK · name · category · description · is_red_flag · is_active'],['UserSelectedSymptoms','id PK · user_id FK · evaluation_id · symptom_id FK→Symptoms · severity · duration · frequency'],['Diseases','id PK · name · overview · causes · risk_factors · severity_level · when_to_seek_care · specialization_id FK · review_status · reviewed_by FK→Users · is_active'],['DiseaseSymptoms','disease_id FK · symptom_id FK · weight (key | common) · PK(disease_id, symptom_id)'],['Treatments','id PK · disease_id FK · approach · lifestyle · prevention · diagnostic_tests · review_status'],['Doctors','id PK · user_id FK · name · specialization_id FK · qualifications · experience_years · hospital_id FK · fee · rating · is_active'],['Specializations','id PK · name · description'],['Hospitals','id PK · name · type · address · lat · lng · phone · has_emergency · is_active'],['DoctorAvailability','id PK · doctor_id FK · weekday · start_time · end_time · slot_minutes'],['Appointments','id PK · user_id FK · doctor_id FK · slot_at · reason · status'],['Communities','id PK · name · disease_id FK · description · is_active'],['CommunityMembers','community_id FK · user_id FK · joined_at · role'],['CommunityPosts','id PK · community_id FK · user_id FK · is_anonymous · title · body · consent_given · report_count · moderation_status'],['CommunityComments','id PK · post_id FK · user_id FK · body · moderation_status'],['AIChatHistory','id PK · user_id FK · session_id · role · message · sources (json) · guardrail_flags · created_at']];
const APIS=[['GET','/api/v1/symptoms?category=&q='],['POST','/api/v1/evaluations  {symptoms:[{id,severity,duration,frequency}]}'],['GET','/api/v1/conditions/:id'],['GET','/api/v1/conditions/:id/treatments'],['GET','/api/v1/doctors?specialization=&lat=&lng=&radiusKm=&minRating=&maxFee='],['GET','/api/v1/hospitals/nearby?lat=&lng=&radiusKm='],['POST','/api/v1/appointments'],['GET/POST','/api/v1/communities/:id/posts'],['POST','/api/v1/posts/:id/report'],['POST','/api/v1/ai/chat  (server-side provider adapter + RAG)'],['*','/api/v1/admin/*  (role: admin or medical reviewer)']];
const tog=(kind,id,on)=>`<label class="ck"><input type="checkbox" data-a="act" data-k="${kind}" data-id="${id}" ${on?'checked':''}> ${on?'Active':'Inactive'}</label>`;
V.admin=()=>{const t=S.atab;const tabs=[['overview','Overview'],['symptoms','Symptoms'],['conditions','Conditions'],['rel','Disease–symptom links'],['doctors','Doctors'],['hospitals','Hospitals'],['communities','Communities & moderation'],['ai','AI configuration'],['schema','Schema & APIs']];
 let b='';const rep=DB.posts.filter(p=>p.rep&&p.hidden&&!p.resolved);
 if(t==='overview')b=`<div class="grid g4">${[[DB.sym.length,'Symptoms'],[DB.dis.length,'Conditions'],[DB.dis.filter(d=>d.status!=='Approved').length,'Awaiting review'],[rep.length,'Reports to moderate']].map(([n,l])=>`<div class="card stat"><b>${n}</b><span>${l}</span></div>`).join('')}</div><div class="alert amb sp small"><b>Medical review workflow:</b> new or edited content starts as Draft → In review → Approved by an authorised medical reviewer. Only approved, active conditions are used by the symptom engine and the AI assistant.</div>`;
 if(t==='symptoms')b=`<form class="card row" data-f="addsym"><input id="ns" placeholder="New symptom name" required style="flex:2"><select id="nc" style="flex:1">${CATS.map(([c,n])=>`<option value="${c}">${n}</option>`).join('')}</select><button class="btn p">Add symptom</button></form><div class="card sp scroll"><table class="stack"><thead><tr><th>Symptom</th><th>Category</th><th>Linked conditions</th><th>Status</th></tr></thead><tbody>${DB.sym.map(s=>`<tr><td>${h(s.n)}</td><td>${CATS.find(c=>c[0]===s.c)[1]}</td><td class="n">${DB.dis.filter(d=>d.k.includes(s.id)||d.s.includes(s.id)).length}</td><td>${tog('sym',s.id,s.active)}</td></tr>`).join('')}</tbody></table></div>`;
 if(t==='conditions')b=`<form class="card row" data-f="adddis"><input id="nd" placeholder="New condition name" required style="flex:2"><select id="ndsp" style="flex:1">${SPECS.map((s,i)=>`<option value="${i}">${s[0]}</option>`).join('')}</select><button class="btn p">Add as draft</button></form><div class="card sp scroll"><table class="stack"><thead><tr><th>Condition</th><th>Severity</th><th>Specialist</th><th>Review status</th><th>Active</th><th></th></tr></thead><tbody>${DB.dis.map(d=>`<tr><td><b>${h(d.n)}</b></td><td>${sevPill(d.sev)}</td><td>${SPECS[d.sp][0]}</td><td><select data-a2="dstat" data-id="${d.id}" aria-label="Review status" style="min-width:130px">${opt(['Draft','In review','Approved'],d.status)}</select></td><td>${tog('dis',d.id,d.active)}</td><td><button class="btn sm" data-a="edis" data-id="${d.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>`;
 if(t==='rel'){const d=DN(S.relD);b=`<div class="card"><label class="f" style="max-width:420px">Condition<select data-a2="relD">${DB.dis.map(x=>`<option value="${x.id}" ${x.id===d.id?'selected':''}>${h(x.n)}</option>`).join('')}</select></label><p class="small muted">Tap a symptom to cycle: not linked → common → <b>key</b>. Key symptoms carry double weight in matching.</p>${CATS.map(([c,n])=>`<h3 class="sp">${n}</h3><div class="chips">${DB.sym.filter(s=>s.c===c).map(s=>{const k=d.k.includes(s.id),m=d.s.includes(s.id);return `<button class="chip ${k?'k2':m?'on':''}" data-a="rel" data-id="${s.id}">${k?'Key · ':m?'Common · ':''}${h(s.n)}</button>`}).join('')}</div>`).join('')}</div>`}
 if(t==='doctors')b=`<div class="card scroll"><table class="stack"><thead><tr><th>Doctor</th><th>Specialisation</th><th>Hospital</th><th>Fee</th><th>Rating</th><th>Status</th></tr></thead><tbody>${DB.doc.map(d=>`<tr><td><b>${h(d.n)}</b></td><td>${SPECS[d.sp][0]}</td><td>${h(HOS(d.h).n)}</td><td class="n">${inr(d.fee)}</td><td class="n">${d.rt}</td><td>${tog('doc',d.id,d.active)}</td></tr>`).join('')}</tbody></table></div>`;
 if(t==='hospitals')b=`<div class="card scroll"><table class="stack"><thead><tr><th>Name</th><th>Area</th><th>Type</th><th>Emergency</th><th>Doctors</th><th>Status</th></tr></thead><tbody>${DB.hosp.map(H=>`<tr><td><b>${h(H.n)}</b></td><td>${h(H.area)}</td><td>${H.type}</td><td>${H.er?'24×7':'—'}</td><td class="n">${DB.doc.filter(d=>d.h===H.id).length}</td><td>${tog('hosp',H.id,H.active)}</td></tr>`).join('')}</tbody></table></div>`;
 if(t==='communities')b=`<div class="card"><h2>Moderation queue</h2>${rep.length?rep.map(p=>`<div class="post"><div class="row tiny muted"><span class="pill s4">${p.rep} reports · possible misinformation</span><span>${h(DB.com.find(x=>x.id===p.c).n)}</span><span>${h(p.a)}</span></div><h3 style="margin:6px 0 2px">${h(p.t)}</h3><p class="small" style="margin:0">${h(p.b)}</p><div class="row sp"><button class="btn sm" data-a="mod" data-k="restore" data-id="${p.id}">Restore post</button><button class="btn r sm" data-a="mod" data-k="remove" data-id="${p.id}">Remove & notify author</button></div></div>`).join(''):'<p class="muted">Nothing waiting for review.</p>'}</div><div class="card sp scroll"><table class="stack"><thead><tr><th>Community</th><th>Condition</th><th>Members</th><th>Posts</th><th>Status</th></tr></thead><tbody>${DB.com.map(c=>`<tr><td><b>${h(c.n)}</b></td><td>${h(DN(c.dis).n)}</td><td class="n">${c.mem.toLocaleString('en-IN')}</td><td class="n">${DB.posts.filter(p=>p.c===c.id).length}</td><td>${tog('com',c.id,c.active)}</td></tr>`).join('')}</tbody></table></div>`;
 if(t==='ai')b=`<div class="grid g2"><div class="card"><h2>Provider</h2><p class="small">Provider: <b>${h(S.prefs.ai)}</b> · Model: <b>${h(S.prefs.model)}</b> · Keys stored in server secrets. <a href="#app-settings">Change in Settings</a></p><h3 class="sp">Safety guardrails</h3>${['Detect emergency symptoms and show urgent-care guidance first','Detect self-harm language and show crisis resources','Refuse prescription medicine and dosage recommendations','Never state a diagnosis; label matches as informational','Answer only from approved sources; say so when unsure','Log guardrail triggers to AIChatHistory for review'].map(x=>`<label class="ck" style="margin:6px 0"><input type="checkbox" checked disabled> ${x}</label>`).join('')}</div>
 <div class="card"><h2>Approved knowledge sources (RAG)</h2>${DB.src.map((s,i)=>`<div class="row" style="justify-content:space-between;padding:10px 0;border-top:1px solid var(--line)"><div><b class="small">${h(s.n)}</b><div class="tiny muted">${h(s.t)}</div></div><div class="row"><span class="pill ${s.st==='Approved'?'s1':'s3'}">${s.st}</span>${s.st!=='Approved'?`<button class="btn sm" data-a="srcok" data-id="${i}">Approve</button>`:''}</div></div>`).join('')}</div></div>`;
 if(t==='schema')b=`<div class="grid g2"><div class="card"><h2>Database schema (PostgreSQL)</h2><div class="scroll"><table><tbody>${TABLES.map(([n,c],i)=>`<tr><td style="white-space:nowrap"><b>${i+1}. ${n}</b></td><td class="small muted">${c}</td></tr>`).join('')}</tbody></table></div></div>
 <div class="card"><h2>REST API</h2><div class="scroll"><table><tbody>${APIS.map(([m,p])=>`<tr><td><span class="pill pt">${m}</span></td><td><code class="small">${h(p)}</code></td></tr>`).join('')}</tbody></table></div><h3 class="sp">Architecture</h3><ul class="l small"><li>Frontend: Next.js (React) — these screens become components</li><li>Backend: FastAPI or Node — data layer swaps sample arrays for these endpoints</li><li>Database: PostgreSQL / Supabase with row-level security</li><li>Auth: role-based (patient, doctor, reviewer, admin)</li><li>AI: provider adapter + vector index over approved sources</li><li>Maps: provider adapter (Google Maps first)</li></ul></div></div>`;
 return `<h1>Admin panel</h1><p class="sub">Manage medical content, doctors, communities and AI settings. Changes here update the live demo straight away.</p><div class="tabs" role="tablist">${tabs.map(([id,n])=>`<button class="${t===id?'on':''}" data-a="atab" data-id="${id}" role="tab" aria-selected="${t===id}">${n}</button>`).join('')}</div>${b}`};

/* ============ modals ============ */
function modal(html){$('#layer').innerHTML=`<div class="modal" data-a="close"><div class="box" role="dialog" aria-modal="true">${html}</div></div>`;const f=$('#layer .box input,#layer .box select,#layer .box button');f&&f.focus()}
const closeM=()=>$('#layer').innerHTML='';
let tt;function toast(m){clearTimeout(tt);const e=document.createElement('div');e.className='toast';e.textContent=m;document.querySelectorAll('.toast').forEach(x=>x.remove());document.body.appendChild(e);tt=setTimeout(()=>e.remove(),2600)}
function nextDates(d){const out=[],dn=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];const t=new Date();for(let i=1;out.length<6&&i<21;i++){const x=new Date(t);x.setDate(t.getDate()+i);if(d.days.includes(dn[x.getDay()]))out.push(x.toISOString().slice(0,10))}return out}
function bookM(id){const d=DB.doc[id];const ds=nextDates(d);const r=S.results&&S.results.find(x=>x.d.sp===d.sp);
 modal(`<div class="row" style="flex-wrap:nowrap">${avatar(d)}<div><h2 style="margin:0">Book with ${h(d.n)}</h2><div class="small muted">${SPECS[d.sp][0]} · ${h(HOS(d.h).n)} · ${inr(d.fee)}</div></div></div>
 <form data-f="book" data-id="${id}" class="grid sp" style="gap:12px"><label class="f">Date<select id="bd">${ds.map(x=>`<option value="${x}">${fmtDate(x)}</option>`).join('')}</select></label>
 <label class="f">Time<div class="chips" id="bslots">${d.slots.map((s,i)=>`<label class="chip"><input type="radio" name="slot" value="${s}" ${i?'':'checked'} style="width:auto;min-height:0"> ${s}</label>`).join('')}</div></label>
 <label class="f">Reason for visit<input id="br" value="${h(r?'Possible '+r.d.n.toLowerCase()+' — symptom check':'')}" maxlength="140"></label>
 <p class="tiny muted" style="margin:0">Demo booking — no request is sent to a clinic.</p><div class="row"><button class="btn p">Request appointment</button><button type="button" class="btn" data-a="close">Cancel</button></div></form>`)}
function docM(id){const d=DB.doc[id],H=HOS(d.h);
 modal(`<div class="row" style="flex-wrap:nowrap;align-items:flex-start">${avatar(d)}<div><h2 style="margin:0">${h(d.n)}</h2><div style="color:var(--teal);font-weight:700">${SPECS[d.sp][0]}</div><div class="small muted">${SPECS[d.sp][1]}</div></div></div>
 <div class="row sp">${stars(d.rt)}<span class="small muted">${d.rv} reviews</span><span class="pill">${d.exp} years</span><span class="pill">${inr(d.fee)} per consultation</span></div>
 <div class="kv"><div><h4>Hospital / clinic</h4>${h(H.n)}<br><span class="small muted">${h(H.addr)}</span></div><div><h4>Availability</h4>${d.days.join(', ')}<br><span class="small muted">${d.slots.join(' · ')}</span></div><div><h4>Languages</h4>${d.lang}</div><div><h4>Contact</h4>${h(H.phone)}</div></div>
 <h3 class="sp">Patient reviews</h3>${[0,1].map(k=>`<div class="small" style="padding:8px 0;border-top:1px solid var(--line)">★★★★★ ${REVIEWS[(d.id+k)%4]} <span class="tiny muted">— sample review</span></div>`).join('')}
 <div class="row sp"><button class="btn p" data-a="book" data-id="${d.id}">Book appointment</button><button class="btn" data-a="contact" data-id="${d.id}">Contact</button><button class="btn" data-a="loc" data-id="${d.h}">View location</button><button class="btn g" data-a="close">Close</button></div>`)}
function contactM(id){const d=DB.doc[id],H=HOS(d.h),em=d.n.replace('Dr. ','').toLowerCase().replace(/ /g,'.')+'@example-clinic.in';
 modal(`<h2>Contact ${h(d.n)}</h2><div class="kv"><div><h4>Clinic phone</h4><b>${h(H.phone)}</b></div><div><h4>Email</h4><b>${h(em)}</b></div><div><h4>Address</h4>${h(H.addr)}</div></div>
 <p class="tiny muted sp">Sample contact details. In production, in-app secure messaging replaces direct email.</p><div class="row sp"><button class="btn" data-a="copy" data-t="${h(H.phone)}">Copy phone</button><button class="btn" data-a="copy" data-t="${h(em)}">Copy email</button><button class="btn g" data-a="close">Close</button></div>`)}
function edisM(id){const d=DN(id);modal(`<h2>Edit condition</h2><form data-f="edis" data-id="${id}" class="grid" style="gap:12px"><label class="f">Name<input name="n" value="${h(d.n)}" required></label><label class="f">Overview<textarea name="ov">${h(d.ov)}</textarea></label>
 <div class="grid g3"><label class="f">Severity<select name="sev">${[1,2,3,4].map(s=>`<option value="${s}" ${d.sev==s?'selected':''}>${SEV[s]}</option>`).join('')}</select></label><label class="f">Specialist<select name="sp">${SPECS.map((s,i)=>`<option value="${i}" ${d.sp==i?'selected':''}>${s[0]}</option>`).join('')}</select></label></div>
 <label class="f">When to seek care (one per line)<textarea name="se">${h(L(d.se).join('\n'))}</textarea></label><label class="f">General treatment approaches (one per line)<textarea name="tx">${h(L(d.tx).join('\n'))}</textarea></label>
 <p class="tiny muted" style="margin:0">Saving sends the condition back to "In review" until a medical reviewer approves it.</p><div class="row"><button class="btn p">Save for review</button><button type="button" class="btn" data-a="close">Cancel</button></div></form>`)}

/* ============ render & events ============ */
function render(){
 let v=(location.hash||'#home').slice(1);if(!V[v])v='home';
 if(S.nearby.map){S.nearby.map.remove();S.nearby.map=null;S.nearby.markers=null;S.nearby.radiusCircle=null}
 renderNav(v);$('#ttl').textContent=v==='admin'?'Admin panel':(NAV.find(n=>n[0]===v)||['','WPOC Health Assessment'])[1];
 $('#main').innerHTML=`<div class="wrap">${V[v]()}</div>`;
 if(v==='check'){symList();selPanel()}
 if(v==='nearby')mountNearbyMap();
 if(v==='assistant'){const m=$('#msgs');m.scrollTop=m.scrollHeight;const g=$('#aigrid');if(innerWidth<900)g.style.gridTemplateColumns='1fr'}
}
let lastV='';
addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(v==='assistant'&&lastV==='conditions')bindAssessmentChat();render();if(v!==lastV){scrollTo(0,0);lastV=v}});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
 if(a==='close'){if(e.target===el||el.tagName==='BUTTON')closeM();return}
 if(a==='act'){return}
 const A={
 cat(){S.cat=id;render()},
 tog(){resetPrediction();if(S.sel[id])delete S.sel[id];else S.sel[id]={sev:'Moderate',dur:'1–3 days',freq:'Constant'};symList();selPanel()},
 clear(){resetPrediction();S.sel={};symList();selPanel()},
 eval(){evaluate()},
 'assessment-chat'(){openAssessmentChat()},
 open(){S.open[id]=!S.open[id];render()},
 treat(){S.tcond=id;location.hash='treatment'},
 findsp(){S.df.sp=String(id);location.hash='doctors';render()},
 askai(){if(S.chatAssessment){S.chatRequestId++;S.chatLoading=false;S.chatAssessment=null;S.chat=[];S.chatError=''}location.hash='assistant';send('Tell me about '+DN(id).n)},
 book(){bookM(+id)},docp(){docM(+id)},contact(){contactM(+id)},
 loc(){closeM();S.selH=null;location.hash='nearby';render()},
 'nearby-select'(){selectNearbyPlace(id)},
 geo(){useCurrentLocation()},
 copy(){const t=el.dataset.t;try{navigator.clipboard.writeText(t).then(()=>toast('Copied '+t),()=>toast(t))}catch(x){toast(t)}},
 com(){S.com=id;S.cview='feed';render()},saved(){S.cview='saved';render()},
 join(){S.joined.has(id)?S.joined.delete(id):S.joined.add(id);save();toast(S.joined.has(id)?'Joined the group':'Left the group');render()},
 like(){const n=+id;S.liked.has(n)?S.liked.delete(n):S.liked.add(n);render()},
 bm(){const n=+id;S.bm.has(n)?S.bm.delete(n):S.bm.add(n);save();render()},
 report(){const p=DB.posts.find(x=>x.id==id);p.rep=(p.rep||0)+1;p.hidden=true;p.resolved=false;toast('Reported. A moderator will review this post.');render()},
 sugg(){send(el.dataset.t)},
 clearchat(){S.chatRequestId++;S.chatLoading=false;S.chat=[];S.chatError='';render()},
 cxl(){const ap=S.appts.find(x=>x.id==id);ap.cx=true;save();toast('Appointment cancelled');render()},
 reset(){try{localStorage.removeItem('cc-demo')}catch(x){}S.appts=[];S.bm=new Set();S.joined=new Set(['mind']);S.sel={};resetPrediction();S.chatRequestId++;S.chatLoading=false;S.chat=[];S.chatError='';toast('Demo data reset');render()},
 atab(){S.atab=id;if(location.hash!=='#admin')location.hash='admin';else render()},
 rel(){const d=DN(S.relD);if(d.k.includes(id)){d.k=d.k.filter(x=>x!==id)}else if(d.s.includes(id)){d.s=d.s.filter(x=>x!==id);d.k.push(id)}else d.s.push(id);render()},
 edis(){edisM(id)},
 mod(){const p=DB.posts.find(x=>x.id==id);if(el.dataset.k==='restore'){p.hidden=false;p.rep=0}else{p.resolved=true;DB.posts=DB.posts.filter(x=>x!==p)}toast(el.dataset.k==='restore'?'Post restored':'Post removed and author notified');render()},
 srcok(){DB.src[+id].st='Approved';toast('Source approved for retrieval');render()}};
 if(A[a]){e.preventDefault();A[a]()}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeM();if((e.key==='Enter'||e.key===' ')&&e.target.matches('[role=button][data-a]')){e.preventDefault();e.target.click()}});
document.addEventListener('input',e=>{const t=e.target;
 if(t.id==='symq'){S.q=t.value;symList();return}
 if(t.dataset.a2==='hf.km'){updateNearbyRadius(t.value);return}
 if(t.dataset.a2&&t.type==='range'){const [o,k]=t.dataset.a2.split('.');S[o][k]=+t.value;const lab=t.closest('label');if(lab)lab.firstChild.textContent=k==='km'?`Within ${t.value} km`:`Max fee: ${inr(t.value)}`;clearTimeout(t._t);t._t=setTimeout(render,250)}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.s){resetPrediction();S.sel[t.dataset.s][t.dataset.k]=t.value;return}
 if(t.dataset.a==='act'){const m={sym:DB.sym,dis:DB.dis,doc:DB.doc,hosp:DB.hosp,com:DB.com}[t.dataset.k];const x=m.find(y=>String(y.id)===t.dataset.id);x.active=t.checked;toast((x.n)+(t.checked?' activated':' deactivated'));render();return}
 const k=t.dataset.a2;if(!k||t.type==='range')return;
 if(k==='tcond'){S.tcond=t.value;render()}
 else if(k==='relD'){S.relD=t.value;render()}
 else if(k==='dstat'){DN(t.dataset.id).status=t.value;toast('Review status updated');render()}
 else{const [o,f]=k.split('.');S[o][f]=f==='rt'?+t.value:t.value;if(o==='hf')S.selH=null;render()}});
document.addEventListener('submit',e=>{const f=e.target,k=f.dataset.f;if(!k)return;e.preventDefault();
 if(k==='homeq'){S.q=$('#homeq').value;S.cat='all';location.hash='check'}
 if(k==='nearby-search'){const place=$('#nearby-query').value.trim();if(!place)return;S.nearby.query=place;fetchNearby({location:place})}
 if(k==='chat'){const q=$('#chatq').value.trim();if(q)send(q)}
 if(k==='book'){const d=DB.doc[+f.dataset.id];const slot=(f.querySelector('input[name=slot]:checked')||{}).value||d.slots[0];S.appts.push({id:Date.now(),doc:d.id,date:$('#bd').value,slot,reason:$('#br').value.trim()});save();closeM();toast(`Requested ${d.n}, ${fmtDate($('#bd')?$('#bd').value:'')||''} ${slot}`.replace(/,\s+$/,''));render()}
 if(k==='post'){const id=Date.now();DB.posts.unshift({id,c:$('#pc').value,a:$('#pa').checked?'Member '+String(id).slice(-4):S.profile.name||'You',t:$('#pt').value.trim(),b:$('#pb').value.trim(),lk:0,cm:[],d:'Just now'});S.com=$('#pc').value;toast('Posted to the community');render()}
 if(k==='cmt'){const p=DB.posts.find(x=>x.id==f.dataset.id);const v=f.querySelector('input').value.trim();if(v){p.cm.push([S.prefs.anon?'Member '+String(Date.now()).slice(-4):S.profile.name,v]);render()}}
 if(k==='profile'){const fd=new FormData(f);for(const [a,b] of fd)S.profile[a]=b;save();toast('Profile saved');render()}
 if(k==='prefs'){const fd=new FormData(f);S.prefs.anon=false;S.prefs.notif=false;for(const [a,b] of fd)S.prefs[a]=(a==='anon'||a==='notif')?true:b;toast('Settings saved');render()}
 if(k==='addsym'){const n=$('#ns').value.trim();if(n){DB.sym.push({id:'u'+Date.now(),n,c:$('#nc').value,active:true});toast('Symptom added');render()}}
 if(k==='adddis'){const n=$('#nd').value.trim();if(n){const id='u'+Date.now();DB.dis.push({id,n,al:'',sev:2,sp:+$('#ndsp').value,ch:0,k:[],s:[],ov:'Draft — overview to be written.',ca:'',ri:'',se:'',te:'',tx:'',li:'',pr:'',active:true,status:'Draft'});S.relD=id;toast('Draft created — link symptoms, then send for review');render()}}
 if(k==='edis'){const d=DN(f.dataset.id),fd=new FormData(f);d.n=fd.get('n');d.ov=fd.get('ov');d.sev=+fd.get('sev');d.sp=+fd.get('sp');d.se=fd.get('se').split('\n').map(x=>x.trim()).filter(Boolean).join('|');d.tx=fd.get('tx').split('\n').map(x=>x.trim()).filter(Boolean).join('|');d.status='In review';closeM();toast('Saved — awaiting medical review');render()}
});
async function send(q){
 const message=String(q||'').trim();if(!message||S.chatLoading)return;
 const requestId=++S.chatRequestId;
 const history=S.chat.slice(-8).map(m=>({role:m.me?'user':'assistant',content:(m.me?m.t:(m.content||'')).slice(0,1200)})).filter(m=>m.content).slice(0,8);
 S.chat.push({me:1,t:message});S.chatLoading=true;S.chatError='';
 if(location.hash!=='#assistant')location.hash='assistant';else render();
 try{const reply=await window.WPOCApi.sendChat(message,history,S.chatAssessment);if(requestId!==S.chatRequestId)return;const content=reply.reply.trim();S.chat.push({me:0,content,html:renderChatMarkdown(content),src:[],cls:reply.urgent?'urgent':''})}
 catch(error){if(requestId===S.chatRequestId)S.chatError=error.message||'The health guide could not reply. Please try again.'}
 finally{if(requestId===S.chatRequestId){S.chatLoading=false;render();const input=$('#chatq');input&&input.focus()}}
}
render();lastV=location.hash.slice(1);
