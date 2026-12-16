// 把相鄰的幾個 h2 段落改為分頁標籤；沒有 JavaScript 時照原順序全部顯示
function makeTabs(heads,names,label){
if(heads.some(h=>!h))return;
const bar=document.createElement('div');bar.className='tabs';bar.setAttribute('role','tablist');bar.setAttribute('aria-label',label);
heads[0].before(bar);
let last=bar;
const tabs=heads.map((h,i)=>{
  const p=document.createElement('div');p.id='panel-'+(i+1);p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby','tab-'+(i+1));
  let n=h;while(n&&(n===h||!['H2','FOOTER'].includes(n.tagName))){const x=n.nextElementSibling;n.tagName==='HR'?n.remove():p.append(n);n=x}
  last.after(p);last=p;
  const b=document.createElement('button');b.type='button';b.id='tab-'+(i+1);b.setAttribute('role','tab');b.setAttribute('aria-controls',p.id);b.textContent=names[i];
  bar.append(b);
  b.onclick=()=>{show(i);history.replaceState(null,'','#'+h.id);if(bar.getBoundingClientRect().top<=0)p.scrollIntoView()};
  p.addEventListener('beforematch',()=>show(i));
  return {b,p};
});
const show=k=>tabs.forEach(({b,p},i)=>{const on=i===k;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;on?p.removeAttribute('hidden'):p.setAttribute('hidden','until-found')});
bar.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(!d)return;e.preventDefault();const t=tabs[(tabs.findIndex(x=>x.b===document.activeElement)+d+tabs.length)%tabs.length].b;t.focus();t.click()};
const go=hash=>{const el=hash&&document.getElementById(decodeURIComponent(hash.slice(1)));const k=el?tabs.findIndex(x=>x.p.contains(el)):-1;if(k>=0){show(k);el.scrollIntoView()}};
show(0);go(location.hash);
addEventListener('hashchange',()=>go(location.hash));
document.querySelectorAll('#TOC a').forEach(a=>a.addEventListener('click',()=>go(a.hash)));
}
