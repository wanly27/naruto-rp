(()=>{"use strict";
const KEY="shinobi-theme";
const read=()=>{try{return localStorage.getItem(KEY)==="dark"?"dark":"light"}catch(e){return document.documentElement.dataset.theme==="dark"?"dark":"light"}};
const paint=t=>{
 const theme=t==="dark"?"dark":"light";
 document.documentElement.dataset.theme=theme;
 try{localStorage.setItem(KEY,theme)}catch(e){}
 document.querySelectorAll("[data-theme-toggle]").forEach(b=>{
  const dark=theme==="dark";
  const icon=b.querySelector("[data-theme-icon]");
  const label=b.querySelector("[data-theme-label]");
  if(icon)icon.textContent=dark?"☀":"☾";
  if(label)label.textContent=dark?"Светлая тема":"Тёмная тема";
  b.setAttribute("aria-label",dark?"Переключить на светлую тему":"Переключить на тёмную тему");
  b.title=dark?"Переключить на светлую тему":"Переключить на тёмную тему";
 });
};
paint(read());
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-theme-toggle]");
 if(!b)return;
 paint(document.documentElement.dataset.theme==="dark"?"light":"dark");
});
window.addEventListener("storage",e=>{if(e.key===KEY)paint(e.newValue==="dark"?"dark":"light")});
})();