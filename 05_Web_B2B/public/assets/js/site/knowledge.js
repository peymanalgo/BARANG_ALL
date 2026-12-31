(()=>{
 const root=document.getElementById('glossary'),catalog=document.getElementById('kb-source-catalog'),
 explorer=document.getElementById('kb-explorer'),topicList=document.getElementById('kb-topic-list'),
 branchList=document.getElementById('kb-branch-list'),branchCount=document.getElementById('kb-branch-count'),
 readerScroll=document.getElementById('kb-reader-scroll'),readerTitle=document.getElementById('kb-reader-title'),
 readerCategory=document.getElementById('kb-reader-category'),readerKind=document.getElementById('kb-reader-kind'),
 readerBody=document.getElementById('kb-reader-body'),locationBar=document.getElementById('kb-location'),
 back=document.getElementById('kb-nav-back'),forward=document.getElementById('kb-nav-forward');
 const make=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
 const lang=()=>{const l=document.documentElement.lang;return l==='es'?'es':l==='en'?'en':'fa'},tr=(fa,en,es)=>lang()==='fa'?fa:lang()==='es'?(es||en):en;
 const num=n=>new Intl.NumberFormat(lang()==='fa'?'fa-IR':lang()==='es'?'es-ES':'en-US').format(n);
 const cloneChildren=node=>[...node.children].map(x=>x.cloneNode(true));
 const unique=arr=>[...new Set(arr)];
 const getTitle=(node)=>node.querySelector('.kb-source-title,.kb-source-term-title');
 const titleText=(entry)=>entry.title.querySelector('[data-lang-only="'+lang()+'"]')?.textContent.trim()||entry.title.textContent.trim();
 const records=new Map(),subjects=[];
 const aboutNode=catalog.querySelector('.kb-record-about');
 const about={id:aboutNode.id,kind:'about',parent:aboutNode.id,title:getTitle(aboutNode),body:[...aboutNode.querySelectorAll('.kb-intro-content')],related:[],terms:[]};
 records.set(about.id,about);
 for(const node of catalog.querySelectorAll('.kb-record-topic')){
   const topic={id:node.id,kind:'research',parent:node.id,title:getTitle(node),
    body:[...node.querySelectorAll('.kb-detail > .kb-article,.kb-detail > .kb-references')],
    terms:[],related:unique([...node.querySelectorAll('.kb-reading a[data-kb-jump],.kb-article a[data-kb-jump]')].map(a=>a.dataset.kbJump))};
   records.set(topic.id,topic);subjects.push(topic);
   for(const termNode of node.querySelectorAll('.kb-source-term')){
     const term={id:termNode.id,kind:'definition',parent:topic.id,title:getTitle(termNode),
      body:[...termNode.querySelectorAll('.kb-term-source > .kb-draft')],
      related:unique((termNode.dataset.kbRelated||'').split(/\s+/).filter(Boolean).concat([...termNode.querySelectorAll('.kb-term-source a[data-kb-jump]')].map(a=>a.dataset.kbJump))),
      alias:termNode.getAttribute('data-term-search')||''};
     records.set(term.id,term);topic.terms.push(term.id);
   }
 }
 // the topic the explorer opens on is chosen in the panel («موضوع پیش‌فرض»); an unknown or missing choice falls back to the core record
 const wanted=(window.BARANG.texts||{}).kbDefaultTopic;
 const defaultId=wanted&&records.has(wanted)?wanted:(records.has('kb-core')?'kb-core':subjects[0].id);
 let state={id:defaultId,step:'topics',topicScroll:0,branchScroll:0,readerScroll:0};
 let timeline=[{...state}],cursor=0;
 function branchIds(rec){
   if(rec.kind==='about')return subjects.map(x=>x.id);
   const parent=records.get(rec.parent);
   // A single navigation list: research, related concepts, and the subject's definitions.
   // No repeated cards, no separate bottom panel and no disclosure accordions.
   return unique([parent.id,...(rec.kind==='definition'?[rec.id,...rec.related]:[]),...parent.related,...parent.terms]).filter(id=>records.has(id));
 }
 function kindText(rec){
  return rec.kind==='definition'?tr('مدخل تخصصی','Technical entry','Entrada técnica'):rec.kind==='research'?tr('پژوهش','Research article','Artículo de investigación'):tr('درباره دانشنامه','About the encyclopedia','Acerca de la enciclopedia');
 }
 function save(){
  state.topicScroll=topicList.scrollTop;state.branchScroll=branchList.scrollTop;state.readerScroll=readerScroll.scrollTop;
  timeline[cursor]={...state};
 }
 function push(next){
  save();
  timeline=timeline.slice(0,cursor+1);timeline.push({...next});cursor=timeline.length-1;state={...next};render();
 }
 function step(next,focus=false){
  state.step=next;explorer.dataset.step=next;
  for(const btn of explorer.querySelectorAll('[data-kb-step]'))btn.setAttribute('aria-pressed',String(btn.dataset.kbStep===next));
  timeline[cursor]={...state};
  if(focus&&typeof matchMedia==='function'&&matchMedia('(max-width: 1020px)').matches){
    const id=next==='topics'?'kb-topics-heading':next==='branches'?'kb-branches-heading':'kb-reader-title';
    document.getElementById(id)?.focus({preventScroll:true});
  }
 }
 function rows(parent,list,mode,active){
  const fragment=document.createDocumentFragment();
  for(const id of list){
   const rec=records.get(id);if(!rec)continue;
   const row=make('div','kb-browser-row');row.setAttribute('role','listitem');
   const button=make('button','kb-branch-row');button.type='button';
   button.dataset[mode==='topic'?'kbSubject':'kbOpen']=id;
   if(id===active)button.setAttribute('aria-current','page');
   const copy=make('span','kb-row-copy'),name=make('span','kb-row-title');
   name.replaceChildren(...cloneChildren(rec.title));copy.append(name);
   if(mode==='branch'&&(rec.kind==='research'||rec.kind==='about'||rec.parent!==records.get(state.id).parent)){
     const sub=make('span','kb-row-sub');
     sub.textContent=rec.kind==='definition'?titleText(records.get(rec.parent)):kindText(rec);copy.append(sub);
   }
   button.append(copy);
   if(mode==='topic'&&rec.kind==='research'){
     const count=make('span','kb-row-count');count.textContent=num(branchIds(rec).length-1);button.append(count);
   }
   const arrow=make('span','kb-row-arrow');arrow.setAttribute('aria-hidden','true');button.append(arrow);
   row.append(button);fragment.append(row);
  }
  parent.replaceChildren(fragment);
 }
 function crumb(label,cls,id){
  const item=make(id?'button':'span',cls||'kb-location-current');
  item.textContent=label;if(id){item.type='button';item.dataset.kbSubject=id}else item.setAttribute('aria-current','page');
  locationBar.append(item);
 }
 function renderLocation(rec){
  locationBar.replaceChildren();
  crumb(tr('دانشنامه','Encyclopedia','Enciclopedia'),'kb-location-link',about.id);
  if(rec.kind==='about')return;
  const parent=records.get(rec.parent);
  const sep=make('span','kb-location-sep');sep.setAttribute('aria-hidden','true');locationBar.append(sep);
  crumb(titleText(parent),rec.kind==='definition'?'kb-location-link':'kb-location-current',rec.kind==='definition'?parent.id:null);
  if(rec.kind==='definition'){
    const sep=make('span','kb-location-sep');sep.setAttribute('aria-hidden','true');locationBar.append(sep);crumb(titleText(rec),'kb-location-current',null);
  }
 }
 function render(){
  const rec=records.get(state.id)||records.get(defaultId);
  rows(topicList,[about.id,...subjects.map(t=>t.id)],'topic',rec.parent);
  const list=branchIds(rec);
  rows(branchList,list,'branch',rec.id);
  branchCount.textContent=num(list.length);
  const branchHeading=document.getElementById('kb-branches-heading');
  branchHeading.textContent=tr('شاخه‌های مرتبط','Explore branches','Explorar ramas');
  readerTitle.replaceChildren(...cloneChildren(rec.title));readerKind.textContent=kindText(rec);
  readerCategory.textContent=rec.kind==='definition'?titleText(records.get(rec.parent)):'';
  readerCategory.hidden=rec.kind!=='definition';
  readerBody.replaceChildren(...rec.body.map(x=>x.cloneNode(true)));
  if(rec.kind==='about'){
   const note=make('p','kb-source-note');
   note.textContent=tr('تعاریف فارسی بر اساس سند تخصصی برنگ ارائه شده‌اند؛ نسخه انگلیسی ترجمه و بازنویسی تخصصی فشرده است.','The Persian definitions are based on BARANG’s specialist document; the English edition uses concise editorial translations.','Las definiciones en persa se basan en el documento especializado de BARANG; las ediciones inglesa y española son traducciones editoriales concisas.');
   readerBody.append(note);
  }
  renderLocation(rec);back.disabled=cursor<=0;forward.disabled=cursor>=timeline.length-1;
  back.setAttribute('aria-label',tr('بازگشت به مدخل قبلی','Go back','Atrás'));forward.setAttribute('aria-label',tr('رفتن به مدخل بعدی','Go forward','Adelante'));
  topicList.scrollTop=state.topicScroll||0;branchList.scrollTop=state.branchScroll||0;readerScroll.scrollTop=state.readerScroll||0;
  step(state.step);
 }
 function selectSubject(id){
  if(!records.has(id))return;const rec=records.get(id);if(rec.kind==='definition')return;
  if(state.id===id){step('branches',true);return}
  push({id,step:'branches',topicScroll:topicList.scrollTop,branchScroll:0,readerScroll:0});step('branches',true);
 }
 function openEntry(id){
  if(!records.has(id))return;
  if(id===state.id){step('reader',true);return}
  push({id,step:'reader',topicScroll:topicList.scrollTop,branchScroll:0,readerScroll:0});
  step('reader',true);
  if(!matchMedia('(max-width: 1020px)').matches)readerTitle.focus({preventScroll:true});
 }
 function goHistory(index){
  if(index<0||index>=timeline.length)return;
  save();cursor=index;state={...timeline[cursor]};render();
 }
 root.addEventListener('click',ev=>{
  const subject=ev.target.closest?.('[data-kb-subject]');
  if(subject){selectSubject(subject.dataset.kbSubject);return}
  const target=ev.target.closest?.('[data-kb-open],[data-kb-jump]');
  if(target){
    if(target.tagName==='A'&&(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey))return;
    const id=target.dataset.kbOpen||target.dataset.kbJump;
    if(records.has(id)){ev.preventDefault();openEntry(id)}return;
  }
  const nav=ev.target.closest?.('[data-kb-step]');if(nav){step(nav.dataset.kbStep,true)}
 });
 back.addEventListener('click',()=>goHistory(cursor-1));
 forward.addEventListener('click',()=>goHistory(cursor+1));
 function openHash(){
  const id=location.hash.slice(1);
  if(records.has(id)){openEntry(id);root.scrollIntoView({block:'start',behavior:'auto'})}
 }
 window.addEventListener('hashchange',openHash);
 new MutationObserver(()=>{save();render()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 render();if(records.has(location.hash.slice(1)))requestAnimationFrame(openHash);
})();
