(()=>{
 const root=document.documentElement,d=document;
 const pairs=window.BARANG.pairs,overrides=window.BARANG.overrides;
 const lookup=new Map();
 for(const [fa,en] of pairs){if(!lookup.has(fa))lookup.set(fa,[fa,en]);if(!lookup.has(en))lookup.set(en,[fa,en]);}
 function add(key,fa,en){lookup.set(key,[fa,en])}
 for(const [key,fa,en] of overrides){add(key,fa,en)}
 const normalize=v=>v.trim().replace(/\s+/gu,' ');
 const isFa=v=>/[\u0600-\u06ff]/u.test(v);
 function pair(s){
  const k=normalize(s);if(!k)return null;
  if(lookup.has(k))return lookup.get(k);
  let m=k.match(/^Piece (\d+) (moved|selected)\.$/);
  if(m)return ['تصویر '+m[1]+(m[2]==='moved'?' جابه‌جا شد.':' انتخاب شد.'),k];
  m=k.match(/^Independent artwork (\d+)\. Drag or use arrow keys to move\.$/);
  if(m)return ['اثر مستقل '+m[1]+'؛ بکشید یا از کلیدهای جهت‌نما استفاده کنید.',k];
  m=k.match(/^Artwork region (\d+)\. Arrow keys move; Enter reveals another artwork\.$/);
  if(m)return ['اثر '+m[1]+'؛ کلیدهای جهت‌نما برای جابه‌جایی و Enter برای اثر تازه.',k];
  m=k.match(/^Set (\d+)$/);if(m)return ['ترکیب '+m[1],k];
  m=k.match(/^(.+?)\s+\/\s+(.+)$/u);
  if(m&&isFa(m[1])!==isFa(m[2])) return isFa(m[1])?[m[1],m[2]]:[m[2],m[1]];
  return null;
 }
 function all(sel,action){d.querySelectorAll(sel).forEach(action)}
 function omit(sel){all(sel,e=>e.dataset.i18nOmit='true')}
 function only(sel,lang){all(sel,e=>e.dataset.langOnly=lang)}
 // Silent duplicate copies, while retaining the approved English technical terms.
 omit('#about .s14-kicker span[lang=en],#about .s14-en,#about .s14-caption,#about .s14-values small,#about .s14-film-link small,#about .s14-art-label small,#about .s14-tabs small,#about .s14-skip span');
 omit('#film .cinema-copy p:not(.cinema-note),#film .cinema-label span[dir=ltr],#film .cinema-kicker,#system .process-scroll-label .lat');
 const capTitle=d.getElementById('cap10-title');
 capTitle.removeAttribute('lang');capTitle.removeAttribute('dir');
 capTitle.innerHTML='<span data-lang-only="fa" lang="fa" dir="rtl">سامانه‌های تولید هوشمند</span><span data-lang-only="en" lang="en" dir="ltr">Systems for<br>Intelligent Production</span>';
 omit('#services .cap10-intro-copy>h3,#services .cap10-actions small,#services .cap10-explore span,#services .cap10-footer>div:first-child>p,#services .cap10-values small,#services .cap10-contact small,#services .cap10-note span,#cap10-discuss small');
 only('#services .cap10-intro-copy>p[lang=fa],#services .cap10-copy>p[lang=fa],#services .cap10-copy>h4,#cap10-dialog-fa,#cap10-dialog-detail','fa');
 only('#services .cap10-intro-copy>p[lang=en],#services .cap10-copy>p[lang=en],#cap10-dialog-en','en');
 omit('.chapter-list a small');
 // The technical name and glossary acronym stay in their original English spelling.
 all('#services .cap10-copy>h3,#cap10-dialog-title,#glossary .term-en,#hero-chapter .collage-word,#hero-chapter .collage-ey',e=>e.dataset.i18nKeep='true');
 // Use stable values for untranslated form choices.
 all('select option:not([value])',e=>e.value=e.textContent);
 const textRecords=new WeakMap(),attrRecords=new WeakMap();
 const attrs=['title','aria-label','placeholder','alt'];
 const skip=e=>!e||!!e.closest('script,style,svg,textarea,[data-i18n-omit],[data-i18n-keep],[data-lang-only],.locale-switch');
 let lang='fa';
 try{const q=new URLSearchParams(location.search).get('lang');lang=q==='en'||q==='fa'?q:(localStorage.getItem('barang-website-language')==='en'?'en':'fa')}catch{}
 function localizeText(n){
  if(n.nodeType!==3||skip(n.parentElement))return;
  const raw=n.nodeValue,r=textRecords.get(n);
  let rec=r;
  if(!rec||raw!==rec.last){
   const p=pair(raw);if(!p){textRecords.delete(n);return}
   rec={pair:p,pre:(raw.match(/^\s*/u)||[''])[0],post:(raw.match(/\s*$/u)||[''])[0],last:raw};
   textRecords.set(n,rec);
  }
  const v=rec.pre+rec.pair[lang==='fa'?0:1]+rec.post;
  rec.last=v;if(n.nodeValue!==v)n.nodeValue=v;
  const el=n.parentElement;if(el.hasAttribute('lang')&&['fa','en'].includes(el.getAttribute('lang')))el.setAttribute('lang',lang);
  if(el.hasAttribute('dir')&&['fa','en'].includes(el.getAttribute('lang'))&&el.matches('h2,h3,h4,p,small,label'))el.setAttribute('dir',lang==='fa'?'rtl':'ltr');
 }
 function localizeAttr(el,attr){
  if(skip(el)||!el.hasAttribute(attr))return;
  let records=attrRecords.get(el);if(!records){records=new Map();attrRecords.set(el,records)}
  const raw=el.getAttribute(attr);let rec=records.get(attr);
  if(!rec||rec.last!==raw){const p=pair(raw);if(!p){records.delete(attr);return}rec={pair:p,last:raw};records.set(attr,rec)}
  const val=rec.pair[lang==='fa'?0:1];rec.last=val;if(raw!==val)el.setAttribute(attr,val);
 }
 function localizeTree(x){
  if(x.nodeType===3){localizeText(x);return}
  if(x.nodeType!==1||skip(x))return;
  const walker=d.createTreeWalker(x,NodeFilter.SHOW_TEXT);while(walker.nextNode())localizeText(walker.currentNode);
  for(const a of attrs){localizeAttr(x,a);x.querySelectorAll('['+a+']').forEach(el=>localizeAttr(el,a))}
 }
 // Future changes from the existing interactive controllers are localized in place.
 // Their event handlers, data attributes, image layers and state remain unchanged.
 const observer=new MutationObserver(records=>{
  for(const r of records){
   if(r.type==='characterData'){localizeText(r.target)}
   else if(r.type==='attributes'){localizeAttr(r.target,r.attributeName)}
   else for(const n of r.addedNodes)localizeTree(n);
  }
 });
 function setLanguage(next,save=true){
  lang=next==='en'?'en':'fa';
  root.lang=lang;root.dir=lang==='fa'?'rtl':'ltr';root.dataset.siteLang=lang;
  d.title='BARANG — '+(lang==='fa'?'برنگ | هنر تولید':'The Art of Production');
  all('.locale-switch button',b=>b.setAttribute('aria-pressed',String(b.dataset.locale===lang)));
  observer.disconnect();localizeTree(d.body);
  observer.observe(d.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
  if(save){try{localStorage.setItem('barang-website-language',lang)}catch{}try{const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u.href)}catch{}}
  // Keep the page in its current section; recalculate responsive header/scroll metrics.
  requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 all('.locale-switch button',b=>b.addEventListener('click',()=>setLanguage(b.dataset.locale)));
 setLanguage(lang,false);
 window.BARANGSiteLanguage={set:setLanguage,get:()=>lang,translate:(s,l=lang)=>{const a=pair(s);return a?a[l==='fa'?0:1]:s}};
})();
