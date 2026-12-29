(()=>{const h=document.getElementById('hero-chapter'),st=h.querySelector('.collage-stage');
const {ids,ratios,families,layouts}=window.BARANG.collage;
function nextScene(n,i,origin=n){
 const family=families.find(g=>g.includes(origin))||ids.map((_,k)=>k);
 const start=family.indexOf(n);for(let step=1;step<=family.length;step++){
  const k=family[(start+step+family.length)%family.length];if(k!==n&&ids[k][i]!=null)return k;
 }
 for(let step=1;step<ids.length;step++){const k=(n+step)%ids.length;if(ids[k][i]!=null)return k}
 return n;
}
const url=(n,i)=>'var(--new-'+ids[n][i]+')';
function configure(el,n,i){
 const id=ids[n][i],count=ids[n].length,positions=layouts[n].pos, mobile=layouts[n].mob,p=positions[i],m=mobile[i];
 el.style.setProperty('--individual',url(n,i));el.style.setProperty('--ratio',ratios[id-1]);
 el.style.setProperty('--card-x',p[0]+'%');el.style.setProperty('--card-y',p[1]+'%');el.style.setProperty('--card-r',p[2]+'deg');
 el.style.setProperty('--mobile-x',m[0]+'%');el.style.setProperty('--mobile-y',m[1]+'%');
 el.style.setProperty('--hidden-art',url(nextScene(n,i,n),i));el.dataset.artId=id;el.setAttribute('aria-label','Independent artwork '+id+'. Drag or use arrow keys to move.');
}
function size(){h.style.setProperty('--stage-w',st.clientWidth+'px');h.style.setProperty('--stage-h',st.clientHeight+'px')}size();new ResizeObserver(size).observe(st);
window.BARANGindividual={ids,configure,url,nextScene};
})();
