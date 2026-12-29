(()=>{
const track=document.getElementById('process-scroll-track'),panel=track.querySelector('.process-scroll-sticky'),nodes=[...track.querySelectorAll('.process-node')],next=track.querySelector('#next-node'),meter=track.querySelector('.process-scroll-meter'),bars=[...meter.children],counter=track.querySelector('.process-scroll-count'),mast=document.querySelector('.mast');
let step=0,top=0,raf=0,internal=false,active=-1;const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function current(){return Math.max(0,nodes.findIndex(n=>n.getAttribute('aria-pressed')==='true'))}
function show(i){if(current()!==i){internal=true;try{nodes[i].click()}finally{internal=false}}if(active!==i){active=i;counter.textContent=String(i+1).padStart(2,'0')+' / '+String(nodes.length).padStart(2,'0');meter.setAttribute('aria-valuenow',String(i+1));bars.forEach((b,j)=>{b.classList.toggle('passed',j<i);b.classList.toggle('current',j===i)})}}
function measure(){const header=mast.getBoundingClientRect().height;const available=Math.max(200,innerHeight-header-24);track.style.setProperty('--p12-room',available+'px');top=header+8;track.style.setProperty('--p12-top',top+'px');step=Math.max(220,Math.round(available*.68));track.style.setProperty('--p12-travel',step*nodes.length+'px');schedule()}
function update(){raf=0;if(!step)return;const distance=top-track.getBoundingClientRect().top;show(clamp(Math.floor(distance/step),0,nodes.length-1))}
function schedule(){if(!raf)raf=requestAnimationFrame(update)}
function jump(i){if(internal||!step)return;const start=scrollY+track.getBoundingClientRect().top-top;const target=start+(i+.16)*step;show(i);window.scrollTo({top:target,behavior:'instant'});schedule()}
nodes.forEach((n,i)=>n.addEventListener('click',()=>jump(i)));next.addEventListener('click',()=>jump(current()));
window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',measure,{passive:true});if(window.ResizeObserver)new ResizeObserver(measure).observe(mast);measure();update();
})();
