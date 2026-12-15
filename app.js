'use strict';
const el = id => document.getElementById(id);
const sections = ['Olvasmány','Szókincs','Nyelvtan','Reading','Listening','Writing','Gyakorlás','Lecketeszt','Saját teszt','Munkafüzet'];
let slow = load('slow', false);
let activeAudio = null;
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem('angolapp8.' + key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('angolapp8.' + key, JSON.stringify(value)); } catch {}
}
let unit = Math.max(0, lessons.findIndex(l => l.id === load('lesson','hello')));
function readLearningMode(){try{return sessionStorage.getItem('angolapp8.learningMode')||'normal'}catch{return 'normal'}}
function persistLearningMode(m){try{sessionStorage.setItem('angolapp8.learningMode',m)}catch{}}
let level = readLearningMode();
if (!['normal','btmn','sni'].includes(level)) level = 'normal';
let tab = 0, round, context, source, playback = 0;
const buffers = new Map();
const current = () => lessons[unit];
const content = el('content');
function node(tag, text, cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function button(label, click, cls) {
  const b = node('button', label, cls);
  b.type = 'button'; b.addEventListener('click', click); return b;
}
function english(tag, text, cls) {
  const n = node(tag,text,cls); n.lang = 'en'; return n;
}
function detail(label, parent) {
  const d = node('details'); d.append(node('summary',label)); parent.append(d); return d;
}
function stopAudio() {
  playback++;
  if(neuralPlayer){neuralPlayer.onended=null;neuralPlayer.onerror=null;neuralPlayer.pause();neuralPlayer=null;}
  if (activeAudio) {
    activeAudio.textContent = activeAudio.dataset.idle;
    activeAudio.setAttribute('aria-label',activeAudio.dataset.label);
    activeAudio = null;
  }
  if('speechSynthesis' in window)window.speechSynthesis.cancel();
  if (source) { source.onended = null; try { source.stop(); } catch {} source = null; }
  el('soundStatus').textContent = '';
}
let neuralPlayer=null;
function play(trigger,group,from,to,id,onEnd) {
 const same=activeAudio===trigger;stopAudio();if(same)return;
 activeAudio=trigger;trigger.textContent=trigger.dataset.idle==='▶'?'■':'■ Leállítás';trigger.setAttribute('aria-label','Leállítás');
 const token=playback,lesson=lessons.find(l=>l.id===id);
 if(!lesson){stopAudio();return}
 const whole=['reading','short'].includes(group)&&from===0&&to===lesson[group].length-1;
 let i=from;
 function next(){
  if(token!==playback)return;
  if(i>to){stopAudio();onEnd?.();return}
  const path=id+'/'+group+(whole?'full':i)+'.mp3';
  const urls=['audio/neural-v1/'+path,'https://raw.githubusercontent.com/lajkogabor1968/angolapp-8/main/audio/neural-v1/'+path];let attempt=0;
  function open(){
   if(token!==playback)return;
   if(attempt>=urls.length){stopAudio();el('soundStatus').textContent='Az Emma hangfájl még nem érhető el. Használd a szöveges kiejtést.';return}
   const audio=new Audio(urls[attempt++]);neuralPlayer=audio;audio.playbackRate=slow?.78:1;let handled=false;
   const fail=()=>{if(handled||token!==playback||neuralPlayer!==audio)return;handled=true;audio.pause();open()};
   audio.onended=()=>{if(handled||token!==playback)return;handled=true;i=whole?to+1:i+1;next()};
   audio.onerror=fail;audio.play().catch(fail);
  }open();
 }next();
}
function listenButton(group, from, to, caption, label, id=current().id,onEnd) {
  const b=button(caption,()=>play(b,group,from,to,id,onEnd),'listen');
  b.dataset.idle=caption;
  b.dataset.label=label;
  b.setAttribute('aria-label',label);
  b.title=label;
  return b;
}
function speedSwitch() {
  const label=node('label',undefined,'speed');
  const input=node('input'); input.type='checkbox'; input.checked=slow;
  input.addEventListener('change',()=>{
    slow=input.checked; save('slow',slow); stopAudio();
  });
  label.append(input,document.createTextNode('Lassú hang'));
  return label;
}
function sectionNav() {
  const nav=el('tabs');
  nav.replaceChildren();
  const go=i=>{tab=i;activate();};
  const addTab=i=>{
    const b=button(sections[i],()=>go(i));
    b.setAttribute('aria-current',String(tab===i)); nav.append(b);
  };
  [0,1,2].forEach(addTab);
  const select=node('select'); select.setAttribute('aria-label','Gyakorlófeladatok');
  const placeholder=node('option','Feladatok'); placeholder.value='';placeholder.disabled=true;
  select.append(placeholder);
  ['Olvasásértés','Hallásértés','Írás','Vegyes gyakorlás'].forEach((name,i)=>{
    const option=node('option',name);option.value=String(i+3);select.append(option);
  });
  select.value=tab>=3 && tab<=6 ? String(tab) : '';
  select.classList.toggle('selected',select.value!=='');
  select.addEventListener('change',()=>go(Number(select.value)));
  nav.append(select); addTab(7); addTab(8); if(wb8Data[current().id])addTab(9);
}
function chooseNav(parent, names, selected, action) {
  parent.replaceChildren();
  names.forEach((name,i)=>{
    const b=button(name,()=>action(i));
    b.setAttribute('aria-current',String(i===selected));parent.append(b);
  });
}
function bookLessonFinder(){const root=el('tabs');const old=document.getElementById('bookLessonFinder');if(old)old.remove();const d=node('details');d.id='bookLessonFinder';d.style.cssText='margin:.7rem 0;padding:.7rem;border:1px solid currentColor;border-radius:10px';d.append(node('summary','📘 Tankönyvi leckék és kapcsolódó feladatok'));const label=node('label','Keresés leckecím, leckekód vagy nyelvtan szerint');const input=node('input');input.type='search';input.placeholder='Pl. 1b, future, hello';input.style.cssText='display:block;width:100%;padding:.6rem;font:inherit';label.append(input);const out=node('div'),status=node('p');status.setAttribute('role','status');d.append(label,status,out);root.before(d);const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();function draw(){out.replaceChildren();let q=norm(input.value),n=0;lessons.forEach((l,i)=>{const grammar=Array.isArray(l.grammar)?l.grammar.map(x=>Array.isArray(x)?x[0]:x.title||x.topic||'').join(' '):'';if(q&&!norm(l.id+' '+l.title+' '+(l.theme||'')+' '+grammar).includes(q))return;n++;const card=node('details');card.append(node('summary',l.title+(unit===i?' · aktuális':'')),node('p','Ajánlott a tankönyv '+l.id+' leckéjének feldolgozásakor vagy utána. Válaszd ki a gyakorlandó készséget.'));const share=node('a','Megosztható leckelink');share.href='?lecke='+encodeURIComponent(l.id)+'&mode='+encodeURIComponent(level);share.style.display='block';card.append(share);for(const j of [0,1,2,3,4,5,6,7]){const task=node('a',sections[j]);task.href='?lecke='+encodeURIComponent(l.id)+'&feladat='+j+'&mode='+encodeURIComponent(level);task.style.cssText='display:inline-block;padding:.5rem;margin:.15rem;border:1px solid currentColor;border-radius:8px';task.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();history.replaceState(null,'',task.href);unit=i;tab=j;save('lesson',current().id);activate()};card.append(task)}out.append(card)});if(!q||norm('1d future mondatalkotás unit 1 operation future játék').includes(q)){const card=node('details');card.append(node('summary','1D és Module 1 zárójáték'),node('p','1D gyakorlása a Module 1 leckéi után; zárójáték a teljes modul feldolgozása után.'));for(const [title,href] of [['1D mondatalkotás','1d-future.html'],['Operation Future','unit1-operation-future.html']]){const a=node('a',title);a.href=href;a.style.display='block';card.append(a)}out.append(card);n++;}status.textContent=n+' találat'}input.oninput=draw;draw();}
function activate() {
  stopAudio();round=null;content.replaceChildren();
  document.body.classList.toggle('sni',level==='sni');el('level').value=level;const ms=document.getElementById('mode-help');if(ms)ms.textContent={sni:'SNI: apró lépések, sok magyarázat, ismételhető körök.',btmn:'BTMN: fokozatos nehezítés, kérhető segítség.',normal:'Normál: önálló gyakorlás.'}[level];
  chooseNav(el('chapters'),lessons.map((l,i)=>i?l.title:'Hello · Ismétlés'),unit,i=>{
    unit=i;tab=0;save('lesson',current().id);activate();
  });
  sectionNav();bookLessonFinder();
  el('lesson').textContent=tab===8?'Egyéni gyakorlás':current().title;
  el('theme').textContent=tab===8?'':current().theme;
  if(tab===0) reading();
  else if(tab===1) {vocabulary();if(level!=='normal')developmentalPractice();}
  else if(tab===2) grammar();
  else if(tab===8)customSetup();
  else if(tab===9)wb8Home();
  else introduction();
  const saved=restoreRound();if(saved)content.prepend(button(saved.closed||saved.index>=saved.items.length?'Korábbi eredmény megnyitása':'Korábbi kör folytatása',()=>{round=saved;show()},'primary'));
  const settings=detail('Tanári ponthatárok – helyi beállítás',content);const field=node('input');field.value=teacherBounds().slice(1).join(',');field.setAttribute('aria-label','Ponthatárok százalékban');settings.append(field,button('Mentés a következő körhöz',()=>{const a=[0,...field.value.split(',').map(x=>x.trim()?Number(x):NaN)];if(!validBounds(a)){alert('Négy növekvő százalékértéket adj meg.');return}save('classworkBounds',a);alert('Mentve a következő körhöz.')}));
}
function studyTranslation(parent,hu) {
  if(!hu)return;
  const item=detail('Magyarul',parent);
  item.open=level!=='normal';
  const meaning=node('p',hu);meaning.lang='hu';item.append(meaning);
}
function readingRows(parent,group) {
  const rows=current()[group];
  const bar=node('div',undefined,'reader-tools');
  const main=listenButton(group,0,rows.length-1,'▶ Felolvasás','Teljes olvasmány felolvasása');
  const list=node('div',undefined,'sentences');
  const help=button('Kiejtés',()=>{
    setHelp(help.getAttribute('aria-pressed')!=='true');
  });
  function setHelp(visible) {
    help.setAttribute('aria-pressed',String(visible));
    list.classList.toggle('with-help',visible);
  }
  setHelp(true);
  bar.append(main,help);
  parent.append(bar,list);
  rows.forEach(([en,hu,phon],i)=>{
    const r=node('div',undefined,'row audio-row'),words=node('div');
    words.append(english('p',en,'en'));studyTranslation(words,hu);words.append(node('p','Kiejtés: '+phon,'phon'));
    r.append(words,listenButton(group,i,i,'▶','Felolvasás: '+en));
    list.append(r);
  });
}
function audioHeading(title) {
  const h=node('div',undefined,'audio-heading');h.append(node('h3',title),speedSwitch());
  content.append(h);
}
function reading() {const arcade=node('a','🕹️ Word Arcade – szókártyák és 7 játékmód');arcade.href='word-arcade.html?lecke='+encodeURIComponent(current().id)+'&mode='+encodeURIComponent(level);arcade.style.cssText='display:block;padding:14px;background:#14596a;color:white;border-radius:12px;font-weight:bold;margin:8px 0';content.append(arcade);
  audioHeading('Olvasmány');
  if (level==='sni') {readingRows(content,'short');readingRows(detail('Hosszabb olvasmány',content),'reading');}
  else readingRows(content,'reading');
  if(current().poster) {
    const poster=detail('Recycling Day · Program',content);
    const posterMeanings=['Április tizenötödike.','Gladstone Iskola','Műanyag · Üveg · Fém · Papír'];
    const posterSounds=['Dö fiftínsz öv Éjpröl.','Gledsztóun szkúl.','Plesztik. Glász. Metöl. Péjpö.'];
    current().poster.forEach((line,i)=>{
      if(!posterMeanings[i]){poster.append(node('p',line));return;}
      const r=node('div',undefined,'row audio-row'),words=node('div');
      words.append(english('p',line));studyTranslation(words,posterMeanings[i]);
      const ph=detail('Kiejtés magyar betűkkel',words);ph.append(node('p',posterSounds[i]));
      r.append(words,listenButton('poster',i,i,'▶','Felolvasás: '+line));poster.append(r);
    });
    
  }
  const [title,prompt,examples]=current().talk;
  const d=detail('Beszédgyakorlat · '+title,content);
  d.append(node('p',prompt),english('p',examples,'en'));
}
let vocabMode='mixed';
const vocabKey=(lesson,i)=>lesson.id+'|'+lesson.vocab[i][0]+'|'+lesson.vocab[i][1];
function difficultWords(){return load('vocabDifficult',{});}
function wordQuestion(i,mode,lesson=current()){
  const [en,hu,phon]=lesson.vocab[i], key=vocabKey(lesson,i);
  if(mode==='mixed')mode=(level==='sni'?['enhu','huen','listen']:['enhu','huen','listen','write'])[i%(level==='sni'?3:4)];
  const extra={wordKey:key,wordEn:en,wordHu:hu,wordIndex:i,lessonId:lesson.id};
  if(mode==='write'){
    if(level==='sni'){
      const others=[...new Set(lesson.vocab.filter(w=>w[1]!==hu&&w[0]!==en).map(w=>w[0]))];
      return choices(['Válaszd ki az angol szót! '+hu,en,...others],{...extra,context:'Első betű: '+en[0]});
    }
    return {...extra,prompt:'Írd be angolul: '+hu,answer:en,hint:'Első betű: '+en[0]+' · '+phon,wordWrite:true};
  }
  const dir=mode==='huen'?1:0, answer=lesson.vocab[i][1-dir],term=lesson.vocab[i][dir];
  const others=[...new Set(lesson.vocab.filter(w=>w[dir]!==term&&w[1-dir]!==answer).map(w=>w[1-dir]))];
  return choices([mode==='listen'?'Hallgasd meg a szót! Mit jelent?':dir?'Hogyan mondod angolul? '+term:'Mit jelent magyarul? '+term,answer,...others],{...extra,...(mode==='listen'?{wordAudio:i}:{})});
}
function wordRound(mode=vocabMode){
  const lesson=current(),hard=difficultWords();
  let ids=lesson.vocab.map((_,i)=>i);
  if(mode==='hard')ids=ids.filter(i=>hard[vocabKey(lesson,i)]);
  const limit=level==='sni'?5:level==='btmn'?8:10;
  return shuffled(ids).slice(0,limit).map(i=>wordQuestion(i,mode==='hard'?'mixed':mode,lesson));
}
function flashcards(){
  stopAudio();content.replaceChildren();
  const lesson=current(),ids=shuffled(lesson.vocab.map((_,i)=>i)),hard=difficultWords(),learned=load('learned',{});
  let index=0,reverse=false,known=0;
  function draw(){
    stopAudio();content.replaceChildren();
    content.append(node('h3','Szókártyák'),button('Vissza a szókincshez',activate));
    if(index>=ids.length){content.append(node('p','Végignézted az összes kártyát! '+known+' szót már tudsz.','success'),button('Új kör',flashcards,'primary'),button('Szóteszt indítása',()=>{vocabMode='mixed';startRound(wordRound());},'primary'));return;}
    const i=ids[index],[en,hu,phon]=lesson.vocab[i],key=vocabKey(lesson,i);
    const meter=node('progress');meter.max=ids.length;meter.value=index;meter.setAttribute('aria-label','Szókártyák haladása');content.append(node('p',(index+1)+' / '+ids.length),meter);
    const switcher=button(reverse?'Magyar → angol':'Angol → magyar',()=>{reverse=!reverse;draw();});content.append(switcher);
    const card=node('div',undefined,'panel');
    card.append(reverse?node('p',hu,'question'):english('p',en,'question'));
    if(!reverse)card.append(listenButton('vocab',i,i,'▶ Meghallgatás','Szó meghallgatása',lesson.id),speedSwitch());
    const reveal=button('Mutasd a megoldást',()=>{
      reveal.remove();
      card.append(reverse?english('p',en,'question'):node('p',hu,'question'));if(phon){const box=node('div',undefined,'flashcard-pronunciation');box.lang='hu';box.style.cssText='display:block;width:fit-content;max-width:100%;margin:12px 0;padding:10px 16px;border:1px solid #d5bd71;border-radius:10px;background:#fff2c7;color:#473507';const label=node('small','Kiejtési segítség (magyar betűkkel)');label.style.cssText='display:block;font-weight:600;margin-bottom:4px';const value=node('div',phon);value.style.cssText='font-size:1.1rem;font-weight:500;overflow-wrap:anywhere';box.append(label,value);card.append(box)};
      if(reverse)card.append(listenButton('vocab',i,i,'▶ Meghallgatás','Szó meghallgatása',lesson.id),speedSwitch());
      const bar=node('div',undefined,'actions');
      function next(ok){learned[key]=ok;hard[key]=!ok;save('learned',learned);save('vocabDifficult',hard);if(ok)known++;index++;draw();}
      bar.append(button('Még gyakorlom',()=>next(false)),button('Tudom',()=>next(true),'primary'));card.append(bar);
    },'primary');card.append(reveal);content.append(card);
  }draw();
}
function vocabulary() {
  audioHeading('Szókincs');
  const panel=node('div',undefined,'panel');
  panel.append(node('h4','Szótanulás és szótesztek'),node('p','Válassz gyakorlási módot! Minden feladat után azonnali visszajelzést kapsz.'));
  const tools=node('div',undefined,'actions');
  tools.append(button('Szókártyák',flashcards,'primary'));const arcade=node('a','🕹️ Word Arcade – szókártyák és 7 játékmód');arcade.href='word-arcade.html?lecke='+encodeURIComponent(current().id)+'&mode='+encodeURIComponent(level);arcade.style.cssText='display:block;padding:14px;background:#14596a;color:white;border-radius:12px;font-weight:bold;margin:8px 0';content.append(arcade);
  const modes=[['enhu','Angol → magyar'],['huen','Magyar → angol'],['listen','Hallás utáni szófelismerés'],['write',level==='sni'?'Angol szó kiválasztása':'Angol szó beírása'],['mixed','Vegyes szóteszt']];
  modes.forEach(([mode,label])=>tools.append(button(label,()=>{vocabMode=mode;startRound(wordRound(mode));})));
  const hardCount=current().vocab.filter((_,i)=>difficultWords()[vocabKey(current(),i)]).length;
  const hardButton=button('Nehéz szavak ismétlése ('+hardCount+')',()=>{vocabMode='hard';const items=wordRound();if(items.length)startRound(items);else activate();});hardButton.disabled=!hardCount;tools.append(hardButton);panel.append(tools);content.append(panel);
  content.append(node('h4','Szótár és kiejtés'));
  const search=node('input'); search.type='search'; search.placeholder='Keresés angolul vagy magyarul'; search.setAttribute('aria-label','Szókincs keresése');
  const filter=button('Csak a még nem megtanult szavak',()=>{onlyNew=!onlyNew;filter.setAttribute('aria-pressed',String(onlyNew));refresh();});
  let onlyNew=false; const learned=load('learned',{}); const rows=[];
  const summary=node('p',undefined,'note'); content.append(search,filter,summary);
  function refresh(){const term=search.value.trim().toLocaleLowerCase('hu'); let visible=0; for(const x of rows){const show=(!onlyNew||!learned[x.key])&&x.text.includes(term);x.row.hidden=!show;x.row.style.display=show?'':'none';if(show)visible++;} summary.textContent=rows.filter(x=>learned[x.key]).length+' / '+rows.length+' megtanult szó · '+visible+' látható';}
  filter.setAttribute('aria-pressed','false'); search.addEventListener('input',refresh);
  current().vocab.forEach(([en,hu,phon],i)=>{
    const r=node('div',undefined,'row audio-row'),words=node('div');
    words.append(english('span',en,'en'),node('span',' – '+hu),node('p',phon,'phon'));
    const key=current().id+'|'+en+'|'+hu; const mark=button(learned[key]?'✓ Tudom':'Tanulom',()=>{learned[key]=!learned[key];save('learned',learned);mark.textContent=learned[key]?'✓ Tudom':'Tanulom';mark.setAttribute('aria-pressed',String(!!learned[key]));refresh();}); mark.setAttribute('aria-pressed',String(!!learned[key]));
    words.append(mark);r.append(words,listenButton('vocab',i,i,'▶','Felolvasás: '+en));content.append(r);rows.push({row:r,key,text:(en+' '+hu).toLocaleLowerCase('hu')});
  });refresh();
}
const grammarPronunciation={"I play football every day.":"Áj pléj futbol evri déj.","She is reading now.":"Sí iz ríding náu.","We went to the cinema yesterday.":"Ví vent tö dö szinömö jesztödéj.","Tom is taller than Ben.":"Tom iz tólö den Ben.","I get up at seven on Monday.":"Áj get ap et szevön on mandéj.","Where were you yesterday? I was at home.":"Veö vör jú jesztödéj? Áj voz et hóum.","This film is not as exciting as the book.":"Disz film iz not ez ikszájting ez dö buk.","I am going to recycle these bottles.":"Áj em góuing tö riszájkl díz botlz.","Is she going to come? No, she isn’t.":"Iz sí góuing tö kam? Nóu, sí izönt.","People will use flying cars.":"Pípl vil júz flájing káz.","I think it will rain. I promise I’ll call. I’ll carry your bag.":"Áj think it vil réjn. Áj promisz ájl kól. Ájl keri jó beg.","In a few years from now, things may change.":"In ö fjú jíöz from náu, thingz méj cséjndzs.","I am going to visit Grandma. / I’ll help you.":"Áj em góuing tö vizit grendmá. / Ájl help jú.","These bags are heavy. I’ll help you.":"Díz begz á hevi. Ájl help jú.","There is no soil, so we cannot grow vegetables.":"Deör iz nóu szojl, szóu ví kenot gróu vedzstöblz."};
function developmentalPractice(){content.append(node('h3','Fejlesztő gyakorlás'),node('p',level==='sni'?'Egy rövid kérdés, két válasz. Bármennyiszer ismételhetsz.':'Fokozatos gyakorlás, kérhető segítséggel.','note'));for(const [kind,title] of [['enhu','Angol → magyar'],['huen','Magyar → angol'],['listen','Hallás utáni felismerés'],['mixed','Vegyes ismétlés']])content.append(button(title,()=>{vocabMode=kind;startRound(wordRound(kind))}));}
function grammar() {
  content.append(node('h3','Nyelvtan'),speedSwitch());
  current().grammar.forEach(([title,en,hu,rule],i)=>{
    const d=detail(title,content);
    d.open=level==='sni'||i===0;
    if(level!=='normal')d.append(node('p','1. Olvasd el a szabályt. 2. Nézd meg a példát. 3. Hallgasd meg, és mondd utána.','note'));d.append(node('p',rule),english('p',en,'en'),node('p','Magyarul: '+hu));
    const phon=current().grammar[i][4]||grammarPronunciation[en];
    if(phon)d.append(node('p','Kiejtés: '+phon,'phon'));
    d.append(listenButton('grammar',i,i,'▶ Kiejtés meghallgatása','Emma hangja: '+en));
  });
}
function shuffled(xs) {
  const arr=xs.slice();
  for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}
  return arr;
}
function choices(row, extra={}) {
  const [prompt,answer,...others]=row;
  return {prompt,answer,options:shuffled([answer,...shuffled(others).slice(0,level==='sni'?1:2)]),...extra};
}
function normalized(text) {
  return text.toLowerCase().replace(/[’‘]/g,"'").replace(/\bwon't\b/g,'will not')
    .replace(/\b(\w+)'ll\b/g,'$1 will').replace(/\bi'm\b/g,'i am')
    .replace(/\b(you|we|they)'re\b/g,'$1 are').replace(/\b(he|she|it)'s\b/g,'$1 is')
    .replace(/[-‐‑–]/g,' ').replace(/[^a-z0-9'\s]/g,'').trim().replace(/\s+/g,' ');
}
function writingItem(row) {
  const [prompt,answer,...alternatives]=row;
  if(level==='sni') {
    const parts=answer.replace(/[.?!]$/,'').split(' '),word=parts.pop();
    return {prompt,context:parts.join(' ')+' ____',answer:word,hint:'A hiányzó szó első betűje: '+word[0]+'.'};
  }
  return {prompt,answer,alternatives,hint:'Mondatkezdés: '+answer.split(' ').slice(0,2).join(' ')+' …'};
}
function vocabItem(i,lesson=current()) {
  const words=lesson.vocab,dir=level==='normal' && i%2===1?1:0;
  const [term,translation]=[words[i][dir],words[i][1-dir]];
  const others=shuffled(words.filter(w=>w[1-dir]!==translation)).slice(0,2).map(w=>w[1-dir]);
  return choices([(dir?'Hogyan mondod angolul? ':'Mit jelent? ')+term,translation,...others]);
}
const practiceKinds=['Szókincs','Mondatok és nyelvtan','Olvasásértés','Hallásértés','Írás'];
let selection;
function customPool(lesson,kind) {
  const limit=level==='sni'?2:level==='btmn'?3:Infinity;
  if(kind===0)return lesson.vocab.map((_,i)=>vocabItem(i,lesson));
  if(kind===1)return (level==='sni'?lesson.q.slice(0,4):lesson.q).map(q=>choices(q));
  if(kind===2)return [...competenceReading(lesson),...lesson.readQs.slice(0,level==='sni'?2:4).map(q=>choices(q,{read:true,lessonId:lesson.id}))];
  if(kind===3)return [...lesson.listen.slice(0,limit).map(([script,...q],i)=>choices(q,{audio:i,transcript:script,lessonId:lesson.id})),...competenceListening(lesson)];
  return lesson.writing.slice(0,limit).map(writingItem);
}
function customItems() {
  const groups=[];
  for(const u of selection.units)for(const k of selection.kinds)groups.push(shuffled(customPool(lessons[u],k)));
  const items=[];
  while(items.length<selection.count){
    const active=shuffled(groups.filter(group=>group.length));
    if(!active.length)break;
    for(const group of active){items.push(group.pop());if(items.length===selection.count)break;}
  }
  return shuffled(items);
}
function customSetup() {
  selection ||= {units:[unit],kinds:[0,1],count:10};
  content.append(node('h3','Saját teszt'));
  function checkboxes(title,names,key) {
    const field=node('fieldset');field.append(node('legend',title));
    names.forEach((name,i)=>{
      const label=node('label',undefined,'speed');
      const check=node('input');check.type='checkbox';check.checked=selection[key].includes(i);
      check.addEventListener('change',()=>{
        selection[key]=check.checked?[...selection[key],i]:selection[key].filter(j=>j!==i);update();
      });
      label.append(check,document.createTextNode(name));field.append(label,document.createTextNode(' '));
    });
    content.append(field);
  }
  checkboxes('Leckék',lessons.map(l=>l.title),'units');
  checkboxes('Feladattípusok',practiceKinds,'kinds');
  const label=node('label','Kérdések száma '),count=node('select');
  for(const n of [5,10,15,20]){const o=node('option',String(n));o.value=String(n);count.append(o);}
  count.value=String(selection.count);count.addEventListener('change',()=>{selection.count=Number(count.value);update();});
  label.append(count);content.append(label);
  const bar=node('div',undefined,'actions'),start=button('Kezdés',()=>startRound(customItems()),'primary');
  bar.append(start);content.append(bar);
  function update(){const n=customItems().length;start.disabled=!n;start.textContent=n?'Kezdés · '+n+' feladat':'Válassz leckét és feladattípust';}
  update();
}

function questions() {
  if(tab===1)return wordRound();
  if(tab===8)return customItems();
  if(tab===9)return wb8Items();
  const l=current(), easy=level==='sni', mid=level==='btmn';
  const comprehension=[...competenceReading(l),...l.readQs.slice(0,easy?2:4).map(row=>choices(row,{read:true,lessonId:l.id}))];
  const listening=[...l.listen.slice(0,easy?2:3).map(([script,...row],i)=>choices(row,{audio:i,transcript:script,lessonId:l.id})),...competenceListening(l)];
  const writing=l.writing.slice(0,easy?2:mid?3:l.writing.length).map(writingItem);
  const vocab=l.vocab.map((_,i)=>vocabItem(i));
  const gram=l.q.map(row=>choices(row));
  if(tab===3) return comprehension;
  if(tab===4) return listening;
  if(tab===5) return writing;
  if(tab===6) return shuffled([...competenceReading(l),...shuffled(listening.filter(q=>!q.competencyKind)).slice(0,easy?1:2),...competenceListening(l),...shuffled(vocab).slice(0,easy?2:mid?3:4),...shuffled(gram.slice(0,easy?4:gram.length)).slice(0,easy?2:mid?3:4)]);
  return shuffled([...competenceReading(l),...shuffled(listening.filter(q=>!q.competencyKind)).slice(0,easy?1:2),...competenceListening(l),...shuffled(writing).slice(0,easy?1:2),...shuffled(vocab).slice(0,easy?1:mid?2:3),...shuffled(easy?gram.slice(0,4):gram).slice(0,easy?2:mid?3:4)]);
}
const infos=[
  'Olvasd el a szöveget, majd válaszolj!',
  'Hallgasd meg a részletet, majd válassz!',
  'Írd be a választ angolul!',
  'Gyakorold a rövid olvasott és hallott szövegek értelmezését, a szókincset és a nyelvtant!',
  'Az elsőre helyes válaszokért jár pont.'
];
function introduction() {
  const items=questions();
  content.append(node('h3',sections[tab]),node('p',infos[tab-3]));
  if(tab===7) {
    const best=load('best',{})[current().id+'-'+level];
    if(best!==undefined)content.append(node('p','Eddigi legjobb: '+best+'%','note'));
  }
  content.append(button('Kezdés · '+items.length+' feladat',()=>startRound(items),'primary'));
}
function advanceRound(r){if(r.closed||!r.solved||r.index>=r.items.length)return false;r.index++;r.attempts=0;r.solved=false;return true;}
function roundEvaluation(r){const max=r.items.length,done=Math.min(max,r.index+(r.solved?1:0)),pct=max?100*r.first/max:0;const bounds=r.bounds||[0,40,60,75,90];let grade=1;for(let i=1;i<bounds.length;i++)if(pct>=bounds[i])grade=i+1;return {max,done,pct,grade,reason:'Elérte a '+bounds[grade-1]+'%-os határt'+(grade<5?', a következő jegyhez '+bounds[grade]+'% kell.':'.')};}
function roundStatus(r,showResult=false){
  const e=roundEvaluation(r),progress='Pont: '+r.first+'/'+e.max+' · Teljesítve: '+e.done+'/'+e.max;
  if(!showResult)return progress;
  return progress+' ('+(e.max?Math.round(100*e.done/e.max):0)+'%) · '+e.pct.toFixed(1)+'% · '+(r.unheard?'Hangértési hiány: nincs érvényes jegyjavaslat ('+r.unheard+' feladat)':'Jegyjavaslat: '+e.grade+' ('+e.reason+')')+' · Oldalelhagyás: '+(r.leaves||0);
}
const roundKey=()=> 'angolapp8.round.v1.'+current().id+'.'+tab+'.'+level;
function saveRound(){if(round&&round.key)try{sessionStorage.setItem(round.key,JSON.stringify(round))}catch{}}
function restoreRound(){try{const r=JSON.parse(sessionStorage.getItem(roundKey()));return r&&r.key===roundKey()&&Array.isArray(r.items)&&r.items.length&&Number.isInteger(r.index)&&r.index>=0&&r.index<=r.items.length?r:null}catch{return null}}
document.addEventListener('visibilitychange',()=>{if(round&&!round.closed&&round.index<round.items.length&&document.hidden){round.leaves=(round.leaves||0)+1;saveRound();}});
function validBounds(a){return a.length===5&&a[0]===0&&a.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=100&&(!i||v>a[i-1]));}
function teacherBounds(){const a=load('classworkBounds',[0,40,60,75,90]);return validBounds(a)?a:[0,40,60,75,90]}
function archiveRound(r){if(!r||!r.key)return;try{const k=r.key+'.archive',a=JSON.parse(sessionStorage.getItem(k)||'[]');a.push(r);sessionStorage.setItem(k,JSON.stringify(a.slice(-20)))}catch{}}
function startRound(items,review=false) {
  if(!items.length)return;
  const previous=restoreRound();if(previous){if(!previous.closed&&previous.index<previous.items.length&&!confirm('Új kör indul. A korábbi részeredményt megőrizzük. Folytatod?'))return;archiveRound(previous);}
  round={items,index:0,first:0,fixed:0,missed:[],attempts:0,review,solved:false,leaves:0,bounds:teacherBounds(),extraAnswer:'',extraMark:0,key:roundKey()};saveRound();
  show();
}
function show() {
  stopAudio();content.replaceChildren();
  if(round.closed||round.index>=round.items.length){finish();return;}
  const q=round.items[round.index], total=round.items.length;
  const title=node('h3',sections[tab]+' · '+(round.index+1)+' / '+total);
  title.tabIndex=-1;content.append(title);title.focus({preventScroll:true});
  const meter=node('progress');meter.max=total;meter.value=round.index;meter.setAttribute('aria-label','Teljesített feladat');content.append(meter);const live=node('p',roundStatus(round),'note');live.id='round-live';live.setAttribute('role','status');content.append(live,button('Órai munka lezárása',()=>{if(confirm('A hátralévő feladatok 0 pontot érnek. Lezárod?')){round.closed=true;saveRound();show()}}));
  const material=detail('Elsajátítandó tananyag – szókincs és nyelvtan',content);const lesson=lessons.find(l=>l.id===q.lessonId)||current();lesson.vocab.forEach(v=>material.append(node('p',v.slice(0,2).join(' – '))));if(q.hint)material.append(node('p',q.hint));
  if(q.read){
    const r=detail('Olvasmány megnyitása',content);r.open=tab===3||level==='sni';
    (lessons.find(l=>l.id===q.lessonId)||current())[level==='sni'?'short':'reading'].forEach(([en,hu])=>{
      r.append(english('p',en));if(level==='sni')r.append(node('p',hu,'note'));
      else if(level==='btmn')detail('Magyarul',r).append(node('p',hu));
    });
  }

  const label=node('p',q.prompt,'question');label.id='taskPrompt';content.append(label);if(level!=='normal'){const h=level==='sni'?content:detail('Hogyan kezdjem?',content);h.append(node('p',q.options?'Olvasd el a kérdést. Nézd meg a válaszokat. Koppints a helyesre.':'Írd be a hiányzó választ, majd nyomd meg az Ellenőrzés gombot.','note'));if(q.hint)h.append(node('p',q.hint,'note'));}
  let heard=q.audio===undefined||!!round.solved;
  if(q.audio!==undefined){
    const bar=node('div',undefined,'reader-tools');
    const note=node('p','Hallgasd végig a hangot, utána válaszolhatsz.','note');
    bar.append(listenButton('listen',q.audio,q.audio,'▶ Meghallgatás','Hangrészlet meghallgatása',q.lessonId,()=>{heard=true;if(!round.solved)box.querySelectorAll('button').forEach(b=>b.disabled=false);note.textContent='Most válaszolhatsz.'}),speedSwitch());bar.append(note);
    const skip=button('Hanghiba – tovább nem értékelhetőként',()=>{if(round.solved||heard||!confirm('A hallásértési feladat nem lesz értékelhető. Tovább?'))return;stopAudio();round.unheard=(round.unheard||0)+1;round.solved=true;saveRound();if(advanceRound(round)){saveRound();show()}});skip.disabled=!!round.solved;bar.append(skip);
    content.append(bar);
  }
  if(q.wordAudio!==undefined){
    const bar=node('div',undefined,'reader-tools');
    bar.append(listenButton('vocab',q.wordAudio,q.wordAudio,'▶ Meghallgatás','Szó meghallgatása',q.lessonId),speedSwitch());content.append(bar);
  }
  if(q.context)content.append(english('p',q.context,'en'));
  const box=node('div',undefined,'options'), feedback=node('div',undefined,'status'),actions=node('div',undefined,'actions');
  feedback.setAttribute('role','status');content.append(box,feedback,actions);
  let completed=!!round.solved, check, input;
  function done(correct, revealed=false) {
    if(completed||!heard)return;
    if(!correct) {
      if(round.attempts++===0){round.missed.push(q);if(q.wordKey){const hard=difficultWords();hard[q.wordKey]=true;save('vocabDifficult',hard);}}
      saveRound();feedback.className='retry';feedback.textContent='Még nem pontos. Próbáld újra!';
      if(!actions.childElementCount)actions.append(button('Segítség – helyes válasz megmutatása',()=>{round.attempts=Math.max(1,round.attempts);saveRound();feedback.textContent='Minta: '+q.answer+' · Most te add meg a helyes választ!';if(input)input.focus()}));
      if(input)input.focus();
      return;
    }
    completed=true;
    if(q.wordKey){const hard=difficultWords();hard[q.wordKey]=!(correct&&!round.attempts);save('vocabDifficult',hard);}
    if(correct && !round.attempts)round.first++;
    if(correct && round.attempts)round.fixed++;round.solved=true;saveRound();live.textContent=roundStatus(round);meter.value=round.index+1;
    box.querySelectorAll('button,input').forEach(b=>b.disabled=true);
    feedback.className=correct?'success':'retry';
    feedback.textContent=(correct?(round.attempts?'Sikerült javítanod! ':'Helyes! '):'Megoldás: ')+q.answer;
    if(q.transcript)feedback.append(english('p',q.transcript));
    if(q.wordKey){feedback.append(node('p',q.wordEn+' – '+q.wordHu),listenButton('vocab',q.wordIndex,q.wordIndex,'▶ Kiejtés','Szó kiejtése',q.lessonId));}
    actions.replaceChildren(button(round.index+1===total?'Eredmény':'Tovább',()=>{if(!advanceRound(round))return;saveRound();show();},'primary'));
    actions.firstChild.focus({preventScroll:true});
  }
  if(q.options) {
    q.options.forEach(s=>{const b=button(s,()=>{const correct=s===q.answer;if(!correct)b.disabled=true;done(correct);});b.disabled=!heard;box.append(b);});
  } else {
    input=node('input');input.setAttribute('aria-labelledby','taskPrompt');input.lang='en';input.autocomplete='off';input.spellcheck=false;
    check=()=>{if(!input.value.trim()){feedback.textContent='Először írj be egy választ.';input.focus();return;}
      done([q.answer,...(q.alternatives||[])].some(s=>normalized(s)===normalized(input.value)));};
    input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!completed){e.preventDefault();check();}});
    box.append(input);
    if(level==='sni' && q.hint)box.append(node('p',q.hint,'note'));
    if(level==='btmn'&&q.hint)detail('Kérek segítséget',box).append(node('p',q.hint));
    box.append(button('Ellenőrzés',check,'primary'));
  }
  if(round.solved){box.querySelectorAll('button,input').forEach(b=>b.disabled=true);feedback.textContent='Helyes megoldás: '+q.answer;actions.replaceChildren(button(round.index+1===total?'Eredmény':'Tovább',()=>{if(!advanceRound(round))return;saveRound();show()},'primary'));meter.value=round.index+1;}
}
function finish() {
  const total=round.items.length,pct=total?Math.round(round.first/total*100):0;
  content.append(node('h3',round.review?'Javítógyakorlás eredménye':'Eredmény'),
    node('p',pct+'% · '+round.first+' / '+total+' elsőre helyes válasz.','question'));
  content.append(node('p',roundStatus(round,true),'note'),node('p','Helyi eredmény – mutasd meg a tanárodnak. A végleges jegyet a tanár adja.','note'));
  if(pct===100)content.append(node('p','Gratulálok! Minden feladatot elsőre megoldottál.','success'));
  else if(pct>=70)content.append(node('p','Ügyes munka! A hibás feladatok ismétlésével még jobb lehetsz.','note'));
  else content.append(node('p','Minden gyakorlással fejlődsz. Próbáld meg újra a hibás feladatokat!','note'));
  if(round.fixed)content.append(node('p','Újabb próbálkozással megoldva: '+round.fixed+'.'));
  if(tab===7 && !round.review && !round.unheard) {
    const best=load('best',{}),key=current().id+'-'+level;best[key]=Math.max(best[key]??0,pct);
    save('best',best);
    content.append(node('p','Ezen az eszközön a legjobbad: '+best[key]+'%','note'));
  }
  if(!round.review&&!round.unheard&&roundEvaluation(round).done===total&&round.first/total>=.75){
    const extra=detail('Extra – önálló kommunikáció (0–4 külön pont)',content);extra.open=true;
    extra.append(node('p','Írj négy összefüggő angol mondatot a lecke témájához kapcsolódó új élethelyzetről. Legyen benne kérdés, válasz és indoklás. Használj legalább két tanult kifejezést.'),node('p','Tanári kézi értékelés: 1 pont érthető helyzet, 1 pont kérdés és válasz, 1 pont indoklás, 1 pont két helyesen használt tanult kifejezés. Az alapjegy változatlan.'));
    const a=node('textarea');a.value=round.extraAnswer||'';const m=node('select');for(let i=0;i<=4;i++){const o=node('option',String(i));o.value=String(i);m.append(o)}m.value=String(round.extraMark||0);const status=node('p','Extra: '+m.value+'/4 – helyi, nem hitelesített tanári pont');
    a.oninput=()=>{round.extraAnswer=a.value;round.extraMark=0;m.value='0';status.textContent='Extra: 0/4';saveRound()};m.onchange=()=>{round.extraMark=a.value.trim()?Number(m.value):0;m.value=String(round.extraMark);status.textContent='Extra: '+m.value+'/4';saveRound()};extra.append(a,m,status);
  }
  const bar=node('div',undefined,'actions');content.append(bar);
  if(round.missed.length)bar.append(button('Hibás feladatok újra ('+round.missed.length+')',()=>startRound(round.missed.slice(),true),'primary'));
  if(tab===8)bar.append(button('Összeállítás módosítása',activate));
  if(tab===9)bar.append(button('Vissza a munkafüzethez',activate));
  if(tab===1){bar.append(button('Vissza a szókincshez',activate));if(vocabMode==='hard'&&!wordRound().length){bar.append(button('Új vegyes szóteszt',()=>{vocabMode='mixed';startRound(wordRound());}));return;}}
  bar.append(button('Új kör',()=>startRound(questions())),button('Vissza a leckéhez',()=>{tab=0;activate();}));
}
el('level').addEventListener('change',e=>{level=e.target.value;persistLearningMode(level);activate();});
const directParams=new URLSearchParams(location.search);
const directUnit=lessons.findIndex(l=>l.id===directParams.get('lecke'));
if(directUnit>=0){unit=directUnit;const requestedTab=Number(directParams.get('feladat'));if(Number.isInteger(requestedTab)&&[0,1,2,3,4,5,6,7,9].includes(requestedTab))tab=requestedTab;}
if(['normal','btmn','sni'].includes(directParams.get('mode'))){level=directParams.get('mode');persistLearningMode(level);const u=new URL(location.href);u.searchParams.delete('mode');history.replaceState(null,'',u.href);}
// 2026-12-10: életközeli kompetenciafejlesztés, eredeti hangfájlok megőrzésével.
const competencyContexts20261210={"hello":["Hi Sam! I usually cycle to school, but my bike broke yesterday. I'm taking the bus today. It leaves at 7:20, so I'll meet you at school.","How is the writer travelling today?","By bus.","By bike.","On foot.","Why has the plan changed?","The bike broke yesterday.","The bus is broken.","School starts later."],"1a":["Eco Club: We're going to collect paper on Friday. Bring clean cardboard too, but take batteries to the special collection box near the office. The event finishes at four.","Where should batteries go?","In the special box near the office.","With the paper.","In the garden.","What can you bring to the paper collection?","Clean cardboard.","Used batteries.","Glass bottles."],"1b":["Hi Ella! Our 3D printer is working again. Tomorrow we're going to print a replacement part for the school robot. It will save money because we won't need to buy a new robot.","What will they print?","A replacement part.","A new phone.","A whole school robot.","Why will this save money?","They won't have to buy a new robot.","Printing is always free.","They will sell the school."],"1c":["Hi Max! We're going to visit Grandma on Saturday. We've already bought the train tickets. I think we'll arrive at noon, but I'll call you if the train is late.","What is already arranged?","The train tickets.","The weather.","The arrival time for certain.","What will the writer do if the train is late?","Call Max.","Buy a robot.","Cancel the visit immediately."]};
const competencyListening20261210={"hello":[0,"Hogyan jár általában iskolába?","Gyalog.","Biciklivel.","Busszal."],"1a":[1,"Mennyi ideig tart a program?","Két órán át.","Egy órán át.","Négy órán át."],"1b":[1,"Mi az előnye a repülő autóknak a beszélő szerint?","Időt takarítanak meg.","Olcsók lesznek.","Nem kell hozzájuk energia."],"1c":[0,"Mit szeretne maga csinálni a beszélő?","Vacsorát főzni.","Mosogatni.","Bevásárolni."]};
function competenceReading(l){
 const r=competencyContexts20261210[l.id];if(!r)return [];
 const context=r[0];return [r.slice(1,5),r.slice(5,9)].map((q,i)=>choices(q,{context,lessonId:l.id,competencyKind:'reading',hint:i?'Keresd a két összefüggő információt a szövegben.':'Keresd meg a kérdéshez tartozó kulcsszót.'}));
}
function competenceListening(l){
 const r=competencyListening20261210[l.id];if(!r||!l.listen[r[0]])return [];
 return [choices(r.slice(1),{audio:r[0],transcript:l.listen[r[0]][0],lessonId:l.id,competencyKind:'listening',hint:'A teljes üzenetet hallgasd meg, ne csak egy szót.'})];
}

activate();

