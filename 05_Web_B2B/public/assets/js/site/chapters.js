(()=>{
const d=document,b=d.body,root=d.documentElement,sections=[...d.querySelectorAll('main>section')],meter=d.querySelector('.scroll-meter span'),indicator=d.querySelector('.chapter-indicator'),count=indicator.querySelector('b'),label=indicator.querySelector('span'),toggle=indicator.querySelector('.motion-toggle'),rail=[...d.querySelectorAll('.chapter-rail a')],nav=[...d.querySelectorAll('.mast nav a,.mobile-nav a')],reduce=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)');
const {names,en,accents}=window.BARANG.chapters;
// chapter-rail texts edited in the panel («نوار فصل‌ها»), with the built-in ones as default
const CT=(t,d)=>t&&t.fa||d,TX=window.BARANG.texts&&window.BARANG.texts.chapters||{},esc=s=>String(s).replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));
const clamp=(v,a=0,z=1)=>Math.max(a,Math.min(z,v));const mix=(a,z,t)=>a+(z-a)*t;const ease=x=>x*x*(3-2*x);
let wanted=true,enabled=!reduce.matches,active=-1,raf=0,settle=0,px=0,py=0;
const film=d.querySelector('.film-screen');
const vals={hero:0,film:1,px:0,py:0};
const reveal=[...d.querySelectorAll('.section-head,.lookbook-head,.film-copy,.principle,.look-grid figure,.gallery .tile,.knowledge>div,.route-grid .route,.about-grid>div,.contact-grid>div,.final-cta .wrap,.palette-chip,.study-step h3,.study-step p,.study-en,.manifesto-motion h2,.manifesto-motion p')];
// Reveals start only once observed; content stays readable if JS is disabled or user tabs into it.
const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in-view');observer.unobserve(e.target)}}),{threshold:0,rootMargin:'0px 0px -18px 0px'}):null;
reveal.forEach((el,i)=>{el.classList.add('motion-reveal');el.style.setProperty('--reveal-delay',`${(i%3)*55}ms`);if(observer&&el.getBoundingClientRect().top>innerHeight-20)observer.observe(el);else el.classList.add('in-view')});
const chapter=d.createElement('dialog');chapter.className='chapter-dialog';chapter.id='chapter-dialog';chapter.setAttribute('aria-labelledby','chapter-dialog-title');chapter.innerHTML='<div class="chapter-dialog-head"><div><span class="lat">'+esc(CT(TX.dialogCode,'BARANG / EXHIBITION INDEX'))+'</span><h2 id="chapter-dialog-title">'+esc(CT(TX.dialogTitle,'فصل‌های برنگ'))+'</h2></div><button type="button" class="chapter-close" aria-label="'+esc(CT(TX.dialogClose,'بستن'))+'">×</button></div><div class="chapter-list"></div>';
b.append(chapter);const list=chapter.querySelector('.chapter-list');sections.forEach((section,i)=>{const link=d.createElement('a');link.href='#'+section.id;link.innerHTML=`<span dir="ltr">${String(i+1).padStart(2,'0')}</span><strong>${names[i]}</strong><small dir="ltr">${en[i]}</small><i style="--chapter-color:${accents[i]}"></i>`;link.onclick=e=>{e.preventDefault();chapter.close();go(i)};list.append(link)});const chapterLinks=[...list.children];
const go=i=>{i=clamp(i,0,sections.length-1);sections[i].scrollIntoView({block:'start',behavior:enabled?'smooth':'instant'});};
indicator.querySelector('.chapter-open').onclick=()=>chapter.showModal();chapter.querySelector('.chapter-close').onclick=()=>chapter.close();indicator.querySelector('.chapter-prev').onclick=()=>go(active-1);indicator.querySelector('.chapter-next-btn').onclick=()=>go(active+1);
function setMotion(on){wanted=on;enabled=on&&!reduce.matches;b.classList.toggle('motion-pause',!enabled);toggle.setAttribute('aria-pressed',String(enabled));toggle.textContent=enabled?CT(TX.motionOn,'حرکت: روشن'):CT(TX.motionOff,'حرکت: خاموش');root.style.scrollBehavior=enabled?'':'auto';if(!enabled){reveal.forEach(e=>{e.classList.add('in-view');observer?.unobserve(e)});px=py=0;d.querySelectorAll('.process-text').forEach(el=>el.getAnimations().forEach(a=>a.cancel()))}schedule()}
function update(){raf=0;const vh=innerHeight,y=scrollY,h=Math.max(1,root.scrollHeight-vh);let n=0;const bounds=sections.map(s=>s.getBoundingClientRect());bounds.forEach((r,i)=>{if(r.top<=vh*.39)n=i});if(y>=h-3)n=sections.length-1;
 meter.style.transform=`scaleX(${clamp(y/h)})`;if(n!==active){active=n;root.style.setProperty('--active-accent',accents[n]);count.textContent=String(n+1).padStart(2,'0')+' / '+String(sections.length).padStart(2,'0');label.textContent=names[n];[rail,chapterLinks].forEach(group=>group.forEach((a,i)=>i===n?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current')));nav.forEach(a=>(a.hash==='#home'?n===0:!!sections[n].querySelector(a.hash)||a.hash==='#'+sections[n].id)?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));indicator.querySelector('.chapter-prev').disabled=n===0;indicator.querySelector('.chapter-next-btn').disabled=n===sections.length-1;}
 const fr=film.getBoundingClientRect();const large=innerWidth>900;
 const targets={hero:0,film:enabled&&large?ease(clamp((vh-fr.top)/(vh*.69))):1,px:enabled&&fine.matches&&large?px:0,py:enabled&&fine.matches&&large?py:0};
 let diff=0;Object.keys(vals).forEach(k=>{vals[k]=enabled?mix(vals[k],targets[k],.17):targets[k];if(Math.abs(vals[k]-targets[k])<.001)vals[k]=targets[k];diff=Math.max(diff,Math.abs(vals[k]-targets[k]));});
 film.style.setProperty('--film-open',vals.film.toFixed(4));
 if(diff>.002)schedule();
}
function schedule(){if(!raf)raf=requestAnimationFrame(update)}

toggle.onclick=()=>setMotion(!wanted);reduce.addEventListener?.('change',()=>setMotion(wanted));addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});setMotion(true);update();
})();
