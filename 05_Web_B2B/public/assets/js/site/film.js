(()=>{const d=document,chapter=d.getElementById('film'),screen=d.getElementById('cinema-screen'),video=d.getElementById('filmvideo'),file=d.getElementById('filmfile'),status=d.getElementById('filmstatus'),fit=d.getElementById('cinema-fit'),full=d.getElementById('cinema-full');let url=null;
const FT=(window.BARANG.texts||{}).film||{},TX=(k,fb)=>(FT[k]&&FT[k].fa)||fb;
const syncHeader=()=>d.documentElement.style.setProperty('--cinema-header',Math.ceil(d.querySelector('.mast').getBoundingClientRect().height)+'px');syncHeader();new ResizeObserver(syncHeader).observe(d.querySelector('.mast'));
const play=d.getElementById('play'),pick=d.getElementById('pickfilm');
pick.onclick=()=>file.click();
let playingEmbedded=false,playRequested=false;
function source(blob,auto){
 video.pause();if(url&&url.startsWith('blob:'))URL.revokeObjectURL(url);
 url=typeof blob==='string'?blob:URL.createObjectURL(blob);video.hidden=false;screen.classList.remove('is-loaded');
 notice(TX('preparing','در حال آماده‌سازی فیلم…'));playRequested=auto;video.src=url;video.load();
 if(auto)video.play().catch(()=>{});
}
play.onclick=()=>{
 if(url){video.hidden=false;video.play().catch(()=>{notice('برای پخش، کنترل پخش ویدئو را فشار دهید.')});return}
 try{
  playingEmbedded=true;source(window.BARANG.film,true);
 }catch(e){notice('پخش فایل ممکن نیست. از MP4 با H.264 یا WebM استفاده کنید.',true)}
};
function notice(text,error=false){status.textContent=text;status.dataset.error=String(error)}
file.addEventListener('change',()=>{if(!file.files.length)return;playingEmbedded=false;source(file.files[0],true)});
video.addEventListener('loadedmetadata',()=>{screen.classList.add('is-loaded');notice(playingEmbedded?TX('ready','فیلم رسمی برنگ آماده پخش است.'):'پیش‌نمایش محلی فیلم آماده است.');});
video.addEventListener('error',()=>{screen.classList.remove('is-loaded');video.hidden=true;if(url&&url.startsWith('blob:')){URL.revokeObjectURL(url);url=null}notice('پخش فایل ممکن نیست. از MP4 با H.264 یا WebM استفاده کنید.',true)});
fit.onclick=()=>{const current=screen.dataset.fit==='auto'?(innerWidth<=700?'contain':'cover'):screen.dataset.fit;const next=current==='cover'?'contain':'cover';screen.dataset.fit=next;fit.textContent=next==='contain'?TX('fill','پر کردن صفحه'):TX('orig','اندازه اصلی');fit.setAttribute('aria-pressed',String(next==='contain'));fit.title=next==='contain'?TX('fillTitle','پر کردن قاب (ممکن است تصویر برش بخورد)'):TX('origTitle','نمایش بدون برش');};
function syncFit(){if(screen.dataset.fit==='auto'){fit.textContent=innerWidth<=700?TX('fill','پر کردن صفحه'):TX('orig','اندازه اصلی');fit.setAttribute('aria-pressed',String(innerWidth<=700))}}syncFit();addEventListener('resize',syncFit,{passive:true});
full.onclick=async()=>{try{if(d.fullscreenElement){await d.exitFullscreen()}else if(screen.requestFullscreen){await screen.requestFullscreen()}else if(!video.hidden&&video.webkitEnterFullscreen){video.webkitEnterFullscreen()}else{notice('تمام صفحه در این مرورگر در دسترس نیست.',true)}}catch(e){if(!video.hidden&&video.webkitEnterFullscreen)video.webkitEnterFullscreen();else notice('تمام صفحه در این مرورگر در دسترس نیست.',true)}};d.addEventListener('fullscreenchange',()=>full.setAttribute('aria-pressed',String(d.fullscreenElement===screen)));
new IntersectionObserver(es=>es.forEach(e=>{d.body.classList.toggle('cinema-active',e.intersectionRatio>.55);if(e.intersectionRatio<.2&&!video.paused)video.pause()}),{threshold:[0,.2,.55,1]}).observe(chapter);
})();
