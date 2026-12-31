(()=>{
 const root=document.documentElement,d=document;
 const pairs=window.BARANG.pairs,overrides=window.BARANG.overrides;
 const LANGS={fa:0,en:1,es:2};
 const lookup=new Map();
 // A key may arrive twice (two-language legacy pair and a full triple): keep the most complete record.
 const put=(key,p)=>{if(!key)return;const cur=lookup.get(key);if(!cur||(cur[2]||'')===''&&p[2])lookup.set(key,p)};
 for(const p of pairs){const fa=p[0],en=p[1],es=p.length>2&&p[2]!==undefined&&p[2]!==null?p[2]:null;const t=[fa,en,es&&String(es).trim()!==''?es:en];if(fa)put(fa,t);if(en)put(en,t);if(t[2])put(t[2],t)}
 for(const [key,fa,en,es] of overrides){const t=[fa,en,es&&String(es).trim()!==''?es:en];lookup.set(key,t);if(fa)put(fa,t);if(en)put(en,t)}
 // Strings the interactive controllers write at run time (collage editor, physics, film, services dialog, chapter rail).
 const STATIC=[
  ['حرکت: روشن','Motion: on','Movimiento: activado'],['حرکت: خاموش','Motion: off','Movimiento: desactivado'],
  ['فقط کلاژ / Art only','فقط کلاژ / Art only','Solo collage'],['نمایش متن / Show text','نمایش متن / Show text','Mostrar texto'],['نمایش متن','Show text','Mostrar texto'],['نمایش بدون متن','Hide text','Ocultar texto'],
  ['Select an artwork piece.','Select an artwork piece.','Selecciona una pieza de la obra.'],['Original scene restored.','Original scene restored.','Escena original restaurada.'],
  ['Layout exported. Keep the JSON to reload it.','Layout exported. Keep the JSON to reload it.','Diseño exportado. Guarda el JSON para volver a cargarlo.'],
  ['Saved layout loaded.','Saved layout loaded.','Diseño guardado cargado.'],['Could not load this layout file.','Could not load this layout file.','No se pudo cargar este archivo de diseño.'],
  ['Artwork piece','Artwork piece','Pieza de la obra'],
  ['New artwork revealed · keep exploring','New artwork revealed · keep exploring','Nueva obra revelada · sigue explorando'],['Original collage restored','Original collage restored','Collage original restaurado'],
  ['View mode · scroll freely','View mode · scroll freely','Modo vista · desplaza libremente'],['Grab & throw · reveal the artwork below','Grab & throw · reveal the artwork below','Toma y lanza · revela la obra que hay debajo'],
  ['Grab & release · replace with new artwork','Grab & release · replace with new artwork','Toma y suelta · reemplaza por una nueva obra'],['Reset custom layout in Edit collage to play.','Reset custom layout in Edit collage to play.','Restaura el diseño personalizado en «Edit collage» para jugar.'],
  ['Shaken · grab any piece','Shaken · grab any piece','Sacudido · toma cualquier pieza'],['Tap Reveal to play · View to scroll','Tap Reveal to play · View to scroll','Toca «Reveal» para jugar · «View» para desplazar'],
  ['در حال آماده‌سازی فیلم…','Preparing the film…','Preparando la película…'],['برای پخش، کنترل پخش ویدئو را فشار دهید.','To play, press the video playback controls.','Para reproducir, pulsa los controles del vídeo.'],
  ['پخش فایل ممکن نیست. از MP4 با H.264 یا WebM استفاده کنید.','This file cannot be played. Use MP4 with H.264 or WebM.','Este archivo no se puede reproducir. Usa MP4 con H.264 o WebM.'],
  ['فیلم رسمی برنگ آماده پخش است.','The official BARANG film is ready to play.','La película oficial de BARANG está lista para reproducirse.'],['پیش‌نمایش محلی فیلم آماده است.','Local preview of the film is ready.','La vista previa local de la película está lista.'],
  ['پر کردن صفحه','Fill the screen','Llenar la pantalla'],['اندازه اصلی','Original size','Tamaño original'],['پر کردن قاب (ممکن است تصویر برش بخورد)','Fill the frame (the picture may be cropped)','Llenar el marco (la imagen puede recortarse)'],['نمایش بدون برش','Show without cropping','Mostrar sin recortes'],['تمام صفحه در این مرورگر در دسترس نیست.','Full screen is not available in this browser.','La pantalla completa no está disponible en este navegador.'],
  ['متن کپی شد.','Text copied.','Texto copiado.'],['متن انتخاب شد؛ برای کپی از Ctrl+C استفاده کنید.','Text selected; press Ctrl+C to copy.','Texto seleccionado; pulsa Ctrl+C para copiar.'],
  ['اطلاعات فرم بررسی شد. این پیش‌نمایش به سرور متصل نیست و درخواست ارسال نشده است.','Form data checked. This preview is not connected to a server and nothing was sent.','Datos del formulario revisados. Esta vista previa no está conectada a un servidor y no se envió nada.'],
 ];
 // texts that come from the panel are translatable the same way as the built-in ones
 for(const t of Object.values(window.BARANG.texts||{})){if(t&&typeof t==='object'&&t.fa){STATIC.push([t.fa,t.en||t.fa,t.es||t.en||t.fa])}}
 for(const [fa,en,es] of STATIC){const t=[fa,en,es];put(fa,t);put(en,t);put(es,t)}
 const normalize=v=>v.trim().replace(/\s+/gu,' ');
 const isFa=v=>/[\u0600-\u06ff]/u.test(v);
 const NUM=s=>s.replace(/[0-9]+/g,m=>m.replace(/\d/g,x=>'۰۱۲۳۴۵۶۷۸۹'[x]));
 function pair(s){
  const k=normalize(s);if(!k)return null;
  if(lookup.has(k))return lookup.get(k);
  let m=k.match(/^Piece (\d+) (moved|selected)\.$/);
  if(m)return ['تصویر '+NUM(m[1])+(m[2]==='moved'?' جابه‌جا شد.':' انتخاب شد.'),k,m[2]==='moved'?'Pieza '+m[1]+' movida.':'Pieza '+m[1]+' seleccionada.'];
  m=k.match(/^Independent artwork (\d+)\. Drag or use arrow keys to move\.$/);
  if(m)return ['اثر مستقل '+NUM(m[1])+'؛ بکشید یا از کلیدهای جهت‌نما استفاده کنید.',k,'Obra independiente '+m[1]+'. Arrastra o usa las flechas del teclado para moverla.'];
  m=k.match(/^Artwork region (\d+)\. Arrow keys move; Enter reveals another artwork\.$/);
  if(m)return ['اثر '+NUM(m[1])+'؛ کلیدهای جهت‌نما برای جابه‌جایی و Enter برای اثر تازه.',k,'Región de la obra '+m[1]+'. Las flechas la mueven; Intro revela otra obra.'];
  m=k.match(/^Artwork piece (\d+)$/);
  if(m)return ['قطعه تصویر '+NUM(m[1]),k,'Pieza de la obra '+m[1]];
  m=k.match(/^Set (\d+)$/);if(m)return ['ترکیب '+NUM(m[1]),k,'Conjunto '+m[1]];
  m=k.match(/^(.+?)\s+\/\s+(.+)$/u);
  if(m&&isFa(m[1])!==isFa(m[2])) return isFa(m[1])?[m[1],m[2],m[2]]:[m[2],m[1],m[2]];
  return null;
 }
 function all(sel,action){d.querySelectorAll(sel).forEach(action)}
 function omit(sel){all(sel,e=>e.dataset.i18nOmit='true')}
 function only(sel,lang){all(sel,e=>e.dataset.langOnly=lang)}
 // Silent duplicate copies, while retaining the approved English technical terms.
 omit('#about .s14-kicker span[lang=en],#about .s14-edition,#about .s14-caption,#about .s14-values small,#about .s14-film-link small,#about .s14-art-label small,#about .s14-tabs small,#about .s14-skip span,#about .s14-en');
 omit('#film .cinema-copy p:not(.cinema-note),#film .cinema-label span[dir=ltr],#film .cinema-kicker,#system .process-scroll-label .lat');
 only('#services .cap10-intro-copy>p[lang=fa],#services .cap10-copy>p[lang=fa],#services .cap10-copy>h4,#cap10-dialog-fa,#cap10-dialog-detail','fa');
 only('#services .cap10-intro-copy>p[lang=en],#services .cap10-copy>p[lang=en],#cap10-dialog-en','en');
 // English blocks that have their own Spanish sibling stay English only in the English mode.
 all('#cap10-dialog-en',e=>e.dataset.langHide='es');
 omit('.chapter-list a small');
 // The technical name and glossary acronym stay in their original English spelling.
 all('#services .cap10-copy>h3,#cap10-dialog-title,#glossary .term-en,#hero-chapter .collage-word,#hero-chapter .collage-ey',e=>e.dataset.i18nKeep='true');
 // Use stable values for untranslated form choices.
 all('select option:not([value])',e=>e.value=e.textContent);
 const textRecords=new WeakMap(),attrRecords=new WeakMap();
 const attrs=['title','aria-label','placeholder','alt'];
 let lang='fa';
 const valid=l=>l in LANGS;
 const skip=e=>!e||!!e.closest('script,style,svg,textarea,[data-i18n-omit],[data-i18n-keep],.locale-switch')||(lang==='es'?!!e.closest('[data-lang-only="fa"],[data-lang-hide="es"]'):!!e.closest('[data-lang-only]'));
 try{const q=new URLSearchParams(location.search).get('lang');const stored=localStorage.getItem('barang-website-language');lang=valid(q)?q:(valid(stored)?stored:(valid(root.dataset.defaultLang)?root.dataset.defaultLang:'fa'))}catch{lang=valid(root.dataset.defaultLang)?root.dataset.defaultLang:'fa'}
 function localizeText(n){
  if(n.nodeType!==3||skip(n.parentElement))return;
  const raw=n.nodeValue,r=textRecords.get(n);
  let rec=r;
  if(!rec||raw!==rec.last){
   const p=pair(raw);if(!p){textRecords.delete(n);return}
   rec={pair:p,pre:(raw.match(/^\s*/u)||[''])[0],post:(raw.match(/\s*$/u)||[''])[0],last:raw};
   textRecords.set(n,rec);
  }
  let pre=rec.pre,post=rec.post;
  const text=rec.pair[LANGS[lang]];
  // Persian typography allows a space before the comma; when the translated fragment is only punctuation that space is dropped,
  // and a fragment ending in a comma gets the space after it that the Persian text carried in its next line
  if(lang!=='fa'&&/^[,.;:!?]/.test(text)&&/\s$/u.test(pre))pre=pre.replace(/\s$/u,'');
  if((lang!=='fa'&&/[,;:.]$/.test(text)||lang==='fa'&&/،$/.test(text))&&post==='')post=' ';
  const v=pre+text+post;
  rec.last=v;if(n.nodeValue!==v)n.nodeValue=v;
  const el=n.parentElement;
  if(el.hasAttribute('lang')&&valid(el.getAttribute('lang')))el.setAttribute('lang',lang);
  if(el.hasAttribute('dir')&&valid(el.getAttribute('lang'))&&el.matches('h2,h3,h4,p,small,label'))el.setAttribute('dir',lang==='fa'?'rtl':'ltr');
 }
 function localizeAttr(el,attr){
  if(skip(el)||!el.hasAttribute(attr))return;
  let records=attrRecords.get(el);if(!records){records=new Map();attrRecords.set(el,records)}
  const raw=el.getAttribute(attr);let rec=records.get(attr);
  if(!rec||rec.last!==raw){const p=pair(raw);if(!p){records.delete(attr);return}rec={pair:p,last:raw};records.set(attr,rec)}
  const val=rec.pair[LANGS[lang]];rec.last=val;if(raw!==val)el.setAttribute(attr,val);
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
 const TITLES={fa:'برنگ | هنر تولید',en:'The Art of Production',es:'El arte de la producción'};
 function setLanguage(next,save=true){
  lang=valid(next)?next:'fa';
  root.lang=lang;root.dir=lang==='fa'?'rtl':'ltr';root.dataset.siteLang=lang;
  // browser tab: inner pages carry their own title per language (window.BARANG.pageTitles), the home page uses the brand title
  const pt=window.BARANG.pageTitles;
  d.title=pt&&pt[lang]?pt[lang]:'BARANG — '+TITLES[lang];
  // search-engine description of an inner page in the current language (window.BARANG.pageDescriptions)
  const pd=window.BARANG.pageDescriptions,md=d.querySelector('meta[name="description"]');if(pd&&pd[lang]&&md){md.setAttribute('content',pd[lang])}
  all('.locale-switch button',b=>b.setAttribute('aria-pressed',String(b.dataset.locale===lang)));
  observer.disconnect();localizeTree(d.body);
  observer.observe(d.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
  if(save){try{localStorage.setItem('barang-website-language',lang)}catch{}try{const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u.href)}catch{}}
  // Keep the page in its current section; recalculate responsive header/scroll metrics.
  requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 all('.locale-switch button',b=>b.addEventListener('click',()=>setLanguage(b.dataset.locale)));
 setLanguage(lang,false);
 window.BARANGSiteLanguage={set:setLanguage,get:()=>lang,langs:['fa','en','es'],
  translate:(s,l=lang)=>{const a=pair(s);return a?a[LANGS[l]]:s},
  tr:(fa,en,es)=>{const a=pair(fa);return a?a[LANGS[lang]]:(lang==='fa'?fa:lang==='en'?en:es)}};
})();
