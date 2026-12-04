odoo.define('@grenbotspot_portfolio_pages/page_cursors/js/bsi_page_cursors',['@web/public/interaction','@web/core/registry'],function(require){'use strict';let __exports={};const{Interaction}=require("@web/public/interaction");const{registry}=require("@web/core/registry");const CLICKABLE="a, button, [role='button'], [role='radio'], [role='tab'], [role='slider'], summary, label, select, input[type='range'], input[type='checkbox'], input[type='radio'], input[type='submit']";const TEXTY="input:not([type='range']):not([type='checkbox']):not([type='radio']):not([type='button']):not([type='submit']), textarea, [contenteditable='true']";const STATES=["bsx-cursor-on","bsx-cursor-in","bsx-cursor-hover","bsx-cursor-press","bsx-cursor-text"];const BsiPageCursor=__exports.BsiPageCursor=class BsiPageCursor extends Interaction{static kind="";static markup="";static clickable="";start(){const fine=window.matchMedia("(hover: hover) and (pointer: fine)").matches;if(!fine||document.querySelector(".bsx-cursor")){return;}
const C=this.constructor;const html=document.documentElement;this.reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;this.clickable=C.clickable?CLICKABLE+", "+C.clickable:CLICKABLE;const cur=document.createElement("div");cur.className="bsx-cursor bsx-cursor--"+C.kind;cur.innerHTML=C.markup;document.body.append(cur);html.classList.add("bsx-cursor-on");this.cur=cur;this.x=-100;this.y=-100;this.themeMount();let shown=false;const loop=()=>{this.raf=requestAnimationFrame(loop);cur.style.transform="translate3d("+this.x+"px,"+this.y+"px,0)";this.themeFrame();};loop();this.addListener(document,"pointermove",(e)=>{if(e.pointerType&&e.pointerType!=="mouse"){return;}
this.x=e.clientX;this.y=e.clientY;if(!shown){shown=true;html.classList.add("bsx-cursor-in");}
const t=e.target instanceof Element?e.target:null;const texty=!!(t&&t.closest(TEXTY));const hover=!texty&&!!(t&&t.closest(this.clickable));html.classList.toggle("bsx-cursor-text",texty);if(hover!==html.classList.contains("bsx-cursor-hover")){html.classList.toggle("bsx-cursor-hover",hover);this.themeHover(hover);}},{passive:true});this.addListener(document,"pointerleave",()=>{shown=false;html.classList.remove("bsx-cursor-in");});this.addListener(document,"pointerdown",(e)=>{if(e.pointerType&&e.pointerType!=="mouse"){return;}
html.classList.add("bsx-cursor-press");this.themePress(e.clientX,e.clientY);});this.addListener(document,"pointerup",()=>html.classList.remove("bsx-cursor-press"));}
themeMount(){}
themeFrame(){}
themeHover(){}
themePress(){}
spawnEffect(className,markup,x,y){const el=document.createElement("div");el.className=className;el.innerHTML=markup;el.style.left=x+"px";el.style.top=y+"px";document.body.appendChild(el);return el;}
destroy(){cancelAnimationFrame(this.raf);if(this.cur){this.cur.remove();document.documentElement.classList.remove(...STATES);}}}
const BsiScissorsCursor=__exports.BsiScissorsCursor=class BsiScissorsCursor extends BsiPageCursor{static selector=".bsl";static kind="scissors";static clickable=".bsl2-unit, .bsl2-tf, .bsl-dial__mk, .bsl-shot";static markup='<svg viewBox="0 0 48 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<g class="bsx-blade bsx-blade--a"><path d="M1.5 15.6 L21 13.2 L22.5 16 Z" fill="#EFECE4" stroke="#8e9bac" stroke-width=".8" stroke-linejoin="round"/>'
+'<path d="M21.5 15 L30.5 10.2" stroke="#7F9AAE" stroke-width="2.6" stroke-linecap="round"/><circle cx="35.5" cy="8.6" r="5.2" fill="none" stroke="#7F9AAE" stroke-width="2.8"/></g>'
+'<g class="bsx-blade bsx-blade--b"><path d="M1.5 16.4 L21 18.8 L22.5 16 Z" fill="#e8eaed" stroke="#8e9bac" stroke-width=".8" stroke-linejoin="round"/>'
+'<path d="M21.5 17 L30.5 21.8" stroke="#7F9AAE" stroke-width="2.6" stroke-linecap="round"/><circle cx="35.5" cy="23.4" r="5.2" fill="none" stroke="#7F9AAE" stroke-width="2.8"/></g>'
+'<circle cx="21" cy="16" r="1.8" fill="#54768E"/></svg>';themePress(x,y){if(this.reduce){return;}
const tones=["#5a3322","#345166","#2a1d18","#b5823f"];for(let i=0;i<5;i++){const c=this.spawnEffect("bsx-clip","",x,y);c.style.background=tones[i%tones.length];const dx=(Math.random()-0.5)*50;const rot=(Math.random()-0.5)*300;c.animate([{transform:"translate(0,0) rotate("+(rot/3)+"deg)",opacity:1},{transform:"translate("+dx+"px,"+(40+Math.random()*40)+"px) rotate("+rot+"deg)",opacity:0},],{duration:700+Math.random()*300,easing:"cubic-bezier(.2,.6,.4,1)"}).onfinish=()=>c.remove();}}}
const KEY='<svg class="bsx-key__svg" viewBox="0 0 48 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<defs><linearGradient id="bsx-key-metal" x1="0" y1="0" x2="0" y2="1">'
+'<stop offset="0" stop-color="#fdfcfd"/><stop offset=".34" stop-color="#D0D8DD"/>'
+'<stop offset=".63" stop-color="#94A4B0"/><stop offset="1" stop-color="#556C7D"/>'
+'</linearGradient></defs>'
+'<g class="bsx-key__body" stroke="#2A3645" stroke-width=".7" stroke-linejoin="round">'
+'<path d="M2.4 10.5H30.4V13.5H2.4Q0.9 13.5 0.9 12Q0.9 10.5 2.4 10.5Z" fill="url(#bsx-key-metal)"/>'
+'<path d="M4.2 13.5H15.2V19.8H13.1V16.7H11.4V19.1H9.2V16.7H7.5V19.8H4.2Z" fill="url(#bsx-key-metal)"/>'
+'<rect x="29.6" y="8.7" width="2.6" height="6.6" rx=".9" fill="#7F9AAE"/>'
+'<rect x="32.6" y="9.8" width="1.5" height="4.4" rx=".6" fill="#94A4B0"/>'
+'<path d="M40 4.6a7.4 7.4 0 1 0 .01 0ZM40 9.4a2.6 2.6 0 1 1-.01 0Z" fill="url(#bsx-key-metal)" fill-rule="evenodd"/>'
+'<path d="M3.4 11.4H29.2" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".6" stroke-linecap="round"/>'
+'<circle cx="40" cy="12" r="4.9" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".7"/>'
+'</g></svg>';const UNLOCK='<svg viewBox="-20 -20 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<circle class="bsx-unlock__ring" r="9" fill="none" stroke="#7F9AAE" stroke-width="1.6"/>'
+'<g class="bsx-unlock__sparks" stroke="#54768E" stroke-width="1.6" stroke-linecap="round">'
+[0,45,90,135,180,225,270,315].map((a)=>'<line x1="0" y1="-12" x2="0" y2="-16" transform="rotate('+a+')"/>').join("")
+'</g><path class="bsx-unlock__hole" d="M0-4.2a2.6 2.6 0 0 1 1.5 4.7L2.4 4H-2.4L-1.5.5A2.6 2.6 0 0 1 0-4.2Z" fill="#54768E"/></svg>';const BsiKeyCursor=__exports.BsiKeyCursor=class BsiKeyCursor extends BsiPageCursor{static selector=".bht";static kind="key";static clickable=".bht-shot";static markup='<div class="bsx-key"><div class="bsx-key__push">'+KEY+"</div></div>";themeMount(){this.body=this.cur.querySelector(".bsx-key__body");this.push=this.cur.querySelector(".bsx-key__push");}
themePress(x,y){if(this.reduce){return;}
this.push.animate([{transform:"translate(0,0)"},{transform:"translate(-2.5px,-2.5px)",offset:0.25},{transform:"translate(-2.5px,-2.5px)",offset:0.75},{transform:"translate(0,0)"},],{duration:520,easing:"ease-out"});this.body.animate([{transform:"scaleY(1)"},{transform:"scaleY(1)",offset:0.22},{transform:"scaleY(.14)",offset:0.5},{transform:"scaleY(.14)",offset:0.66},{transform:"scaleY(1)"},],{duration:520,easing:"cubic-bezier(.45,.05,.25,1)"});const fx=this.spawnEffect("bsx-unlock",UNLOCK,x,y);setTimeout(()=>fx.remove(),800);}}
const PENCIL='<svg class="bsx-pencil__svg" viewBox="0 0 56 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<g class="bsx-pencil__body" stroke-linejoin="round">'
+'<path d="M5 6.3L12 3.5V12.5L5 9.7Z" fill="#E9EEF2" stroke="#B5C3CE" stroke-width=".5"/>'
+'<path d="M.8 8L5 6.3V9.7Z" fill="#323a47"/>'
+'<rect x="12" y="3.5" width="30" height="9" fill="#54768E"/>'
+'<rect x="12" y="3.5" width="30" height="3" fill="#7F9AAE"/>'
+'<rect x="12" y="9.5" width="30" height="3" fill="#3E5A6E"/>'
+'<path d="M14 4.5H40" stroke="#fff" stroke-opacity=".45" stroke-width=".6"/>'
+'<rect x="42" y="3.1" width="5" height="9.8" rx=".8" fill="#cdd2d9" stroke="#8e9bac" stroke-width=".5"/>'
+'<path d="M43.6 3.3V12.7M45.4 3.3V12.7" stroke="#8e9bac" stroke-width=".5"/>'
+'<path d="M47 3.5H51.2Q53.6 3.5 53.6 6V10Q53.6 12.5 51.2 12.5H47Z" fill="#C9D5DE" stroke="#B5C3CE" stroke-width=".5"/>'
+'<path d="M12 3.5H42V12.5H12" fill="none" stroke="#1C2633" stroke-opacity=".55" stroke-width=".5"/>'
+'</g></svg>';const MARK='<svg viewBox="-20 -20 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<circle class="bsx-mark__ring" r="9" fill="none" stroke="#7F9AAE" stroke-width="1.6"/>'
+'<g class="bsx-mark__sparks" stroke="#54768E" stroke-width="1.6" stroke-linecap="round">'
+[0,45,90,135,180,225,270,315].map((a)=>'<line x1="0" y1="-12" x2="0" y2="-16" transform="rotate('+a+')"/>').join("")
+'</g>'
+'<path class="bsx-mark__stroke" d="M-4.4 3.2Q0 -4.6 4.4 -3" fill="none" stroke="#54768E" stroke-width="2.6" stroke-linecap="round"/></svg>';const BsiPencilCursor=__exports.BsiPencilCursor=class BsiPencilCursor extends BsiPageCursor{static selector=".bsi-school-page";static kind="pencil";static clickable=".bsi-carousel__chip, .bsi-accordion__trigger";static markup='<div class="bsx-pencil"><div class="bsx-pencil__push">'+PENCIL+"</div></div>";themeMount(){this.push=this.cur.querySelector(".bsx-pencil__push");}
themePress(x,y){if(this.reduce){return;}
this.push.animate([{transform:"translate(0,0)"},{transform:"translate(-2px,-2px)",offset:0.25},{transform:"translate(-2px,-2px)",offset:0.75},{transform:"translate(0,0)"},],{duration:520,easing:"ease-out"});const fx=this.spawnEffect("bsx-mark",MARK,x,y);setTimeout(()=>fx.remove(),800);}}
const BADGE='<svg class="bsx-badge__svg" viewBox="0 0 34 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<defs><linearGradient id="bsx-badge-card" x1="0" y1="0" x2="1" y2="1">'
+'<stop offset="0" stop-color="#7F9AAE"/><stop offset=".55" stop-color="#54768E"/>'
+'<stop offset="1" stop-color="#3E5A6E"/></linearGradient>'
+'<linearGradient id="bsx-badge-clip" x1="0" y1="0" x2="0" y2="1">'
+'<stop offset="0" stop-color="#D0D8DD"/><stop offset="1" stop-color="#94A4B0"/>'
+'</linearGradient></defs>'
+'<rect x="12.6" y="0.6" width="8.8" height="7.2" rx="2.4" fill="url(#bsx-badge-clip)" stroke="#2A3645" stroke-width=".7"/>'
+'<rect x="15.1" y="2.6" width="3.8" height="2.6" rx="1.3" fill="#2A3645" opacity=".55"/>'
+'<rect x="2.2" y="7.2" width="29.6" height="40.2" rx="4.4" fill="url(#bsx-badge-card)" stroke="#2A3645" stroke-width=".8"/>'
+'<rect x="12.4" y="9.6" width="9.2" height="2.4" rx="1.2" fill="#2A3645" opacity=".5"/>'
+'<rect x="5.4" y="14.4" width="11.6" height="13" rx="2.2" fill="#C9D5DE"/>'
+'<circle cx="11.2" cy="19.2" r="2.6" fill="#54768E"/>'
+'<path d="M6.6 26.6a4.8 4.8 0 0 1 9.2 0Z" fill="#54768E"/>'
+'<rect x="19.2" y="15.4" width="8.6" height="2.1" rx="1" fill="#E9EEF2" opacity=".92"/>'
+'<rect x="19.2" y="19.4" width="6.2" height="2.1" rx="1" fill="#C9D5DE" opacity=".72"/>'
+'<rect x="5.4" y="30.4" width="22.4" height="2.1" rx="1" fill="#E9EEF2" opacity=".58"/>'
+'<rect x="5.4" y="34.2" width="15.2" height="2.1" rx="1" fill="#E9EEF2" opacity=".42"/>'
+'<rect x="21.6" y="38.6" width="6.4" height="5.2" rx="1.2" fill="#C9D5DE"/>'
+'<path d="M23 41.2h3.6M23 42.6h3.6" stroke="#54768E" stroke-width=".7" stroke-linecap="round"/>'
+'<path d="M4 44.6 28.6 9.4" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="3.4" stroke-linecap="round"/>'
+'</svg>';const PUNCH='<svg viewBox="-20 -20 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<circle class="bsx-match__ring" r="9" fill="none" stroke="#7F9AAE" stroke-width="1.6"/>'
+'<g class="bsx-match__sparks" stroke="#15803d" stroke-width="1.6" stroke-linecap="round">'
+[0,45,90,135,180,225,270,315].map((a)=>'<line x1="0" y1="-12" x2="0" y2="-16" transform="rotate('+a+')"/>').join("")
+'</g>'
+'<path class="bsx-match__tick" d="M-4.6 0.4L-1.4 3.6L5 -3.2" fill="none" stroke="#15803d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';const BsiBadgeCursor=__exports.BsiBadgeCursor=class BsiBadgeCursor extends BsiPageCursor{static selector=".bsa";static kind="badge";static clickable=".bsa-tab, .bsa-shot, .bsa-step";static markup='<div class="bsx-badge">'+BADGE+"</div>";themePress(x,y){if(this.reduce){return;}
const g=this.cur.querySelector(".bsx-badge__svg");g.animate([{transform:"rotate(-8deg) translateY(0)"},{transform:"rotate(2deg) translateY(4px)",offset:0.32},{transform:"rotate(-8deg) translateY(0)"},],{duration:440,easing:"cubic-bezier(.3,.8,.3,1)"});const fx=this.spawnEffect("bsx-match",PUNCH,x,y);setTimeout(()=>fx.remove(),800);}}
const DUMBBELL='<svg class="bsx-dumbbell__svg" viewBox="0 0 48 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<defs><linearGradient id="bsx-db-plate" x1="0" y1="0" x2="0" y2="1">'
+'<stop offset="0" stop-color="#7F9AAE"/><stop offset=".5" stop-color="#54768E"/>'
+'<stop offset="1" stop-color="#3E5A6E"/></linearGradient>'
+'<linearGradient id="bsx-db-bar" x1="0" y1="0" x2="0" y2="1">'
+'<stop offset="0" stop-color="#E9EEF2"/><stop offset=".5" stop-color="#B5C3CE"/>'
+'<stop offset="1" stop-color="#7A868F"/></linearGradient></defs>'
+'<rect x="12" y="8.2" width="24" height="3.6" rx="1.2" fill="url(#bsx-db-bar)" stroke="#2A3645" stroke-width=".6"/>'
+'<path d="M18 8.6v2.8M20 8.6v2.8M22 8.6v2.8M26 8.6v2.8M28 8.6v2.8M30 8.6v2.8" stroke="#54768E" stroke-width=".55" stroke-linecap="round" opacity=".7"/>'
+'<rect x="0.6" y="7.6" width="3" height="4.8" rx="1.1" fill="url(#bsx-db-bar)" stroke="#2A3645" stroke-width=".6"/>'
+'<rect x="44.4" y="7.6" width="3" height="4.8" rx="1.1" fill="url(#bsx-db-bar)" stroke="#2A3645" stroke-width=".6"/>'
+'<g class="bsx-db-end bsx-db-end--a">'
+'<rect x="3.2" y="4" width="4" height="12" rx="1.4" fill="url(#bsx-db-plate)" stroke="#2A3645" stroke-width=".7"/>'
+'<rect x="6.8" y="1" width="5.6" height="18" rx="1.8" fill="url(#bsx-db-plate)" stroke="#2A3645" stroke-width=".7"/>'
+'<path d="M8.2 3.2v13.6" stroke="#C9D5DE" stroke-width=".9" stroke-linecap="round" opacity=".75"/></g>'
+'<g class="bsx-db-end bsx-db-end--b">'
+'<rect x="40.8" y="4" width="4" height="12" rx="1.4" fill="url(#bsx-db-plate)" stroke="#2A3645" stroke-width=".7"/>'
+'<rect x="35.6" y="1" width="5.6" height="18" rx="1.8" fill="url(#bsx-db-plate)" stroke="#2A3645" stroke-width=".7"/>'
+'<path d="M37 3.2v13.6" stroke="#C9D5DE" stroke-width=".9" stroke-linecap="round" opacity=".75"/></g>'
+'</svg>';const REP='<svg viewBox="-20 -20 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<circle class="bsx-rep__ring" r="9" fill="none" stroke="#7F9AAE" stroke-width="1.6"/>'
+'<g class="bsx-rep__sparks" stroke="#54768E" stroke-width="1.6" stroke-linecap="round">'
+[0,45,90,135,180,225,270,315].map((a)=>'<line x1="0" y1="-12" x2="0" y2="-16" transform="rotate('+a+')"/>').join("")
+'</g>'
+'<text class="bsx-rep__n" x="0" y="4" text-anchor="middle" font-family="Work Sans, Work Sans, system-ui, sans-serif" font-size="11" font-weight="700" fill="#54768E">+1</text></svg>';const BsiDumbbellCursor=__exports.BsiDumbbellCursor=class BsiDumbbellCursor extends BsiPageCursor{static selector=".bgm";static kind="dumbbell";static clickable=".bgm-tab, .bgm-shot, .bgm-step";static markup='<div class="bsx-dumbbell">'+DUMBBELL+"</div>";themePress(x,y){if(this.reduce){return;}
const g=this.cur.querySelector(".bsx-dumbbell__svg");g.animate([{transform:"rotate(45deg)"},{transform:"rotate(18deg) translate(1px,-3px)",offset:0.35},{transform:"rotate(45deg)"},],{duration:460,easing:"cubic-bezier(.3,.8,.3,1)"});const fx=this.spawnEffect("bsx-rep",REP,x,y);setTimeout(()=>fx.remove(),900);}}
const NOZZLE='<svg class="bsx-nozzle__svg" viewBox="0 0 56 30" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<defs><linearGradient id="bsx-nz-body" x1="0" y1="0" x2="0" y2="1">'
+'<stop offset="0" stop-color="#7F9AAE"/><stop offset=".55" stop-color="#54768E"/><stop offset="1" stop-color="#3E5A6E"/></linearGradient>'
+'<linearGradient id="bsx-nz-metal" x1="0" y1="0" x2="0" y2="1">'
+'<stop offset="0" stop-color="#E9EEF2"/><stop offset=".5" stop-color="#B5C3CE"/><stop offset="1" stop-color="#7A868F"/></linearGradient></defs>'
+'<path d="M1 6.4 L19 4.6 L19.6 8.4 L1.6 9.2 Z" fill="url(#bsx-nz-metal)" stroke="#2A3645" stroke-width=".6" stroke-linejoin="round"/>'
+'<path d="M18 3.2 h22 a5 5 0 0 1 5 5 v4.4 a3 3 0 0 1 -3 3 h-9 l-2.6 6.8 a2 2 0 0 1 -1.9 1.3 h-3.8 a1.4 1.4 0 0 1 -1.3 -1.9 l2.4 -6.2 h-7.8 Z" fill="url(#bsx-nz-body)" stroke="#2A3645" stroke-width=".7" stroke-linejoin="round"/>'
+'<path class="bsx-nz-trigger" d="M29 15.6 q4.6 1 4.8 7.2" fill="none" stroke="#C9D5DE" stroke-width="1.8" stroke-linecap="round"/>'
+'<path d="M24.2 15.6 q-.6 9 9.8 9.4" fill="none" stroke="#2A3645" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>'
+'<path d="M44.6 9.6 q8 -.4 10.6 6" fill="none" stroke="#23262e" stroke-width="3.2" stroke-linecap="round"/>'
+'<path d="M21 6 h17" stroke="#E9EEF2" stroke-width="1" stroke-linecap="round" opacity=".55"/>'
+'</svg>';const GALLON='<svg viewBox="-20 -20 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<circle class="bsx-gal__ring" r="9" fill="none" stroke="#7F9AAE" stroke-width="1.6"/>'
+'<path class="bsx-gal__drop" d="M0 -7 C4 -1 5 2 5 4 a5 5 0 0 1 -10 0 C-5 2 -4 -1 0 -7Z" fill="#54768E"/>'
+'<text class="bsx-gal__n" x="0" y="-12" text-anchor="middle" font-family="Work Sans, Work Sans, system-ui, sans-serif" font-size="8.5" font-weight="700" fill="#54768E">+1 gal</text></svg>';const BsiNozzleCursor=__exports.BsiNozzleCursor=class BsiNozzleCursor extends BsiPageCursor{static selector=".bso";static kind="nozzle";static clickable=".bso-tab, .bso-shot, .bso-pb";static markup='<div class="bsx-nozzle">'+NOZZLE+"</div>";themePress(x,y){if(this.reduce){return;}
const g=this.cur.querySelector(".bsx-nozzle__svg");g.animate([{transform:"rotate(35deg)"},{transform:"rotate(48deg) translate(0,2px)",offset:0.35},{transform:"rotate(35deg)"},],{duration:420,easing:"cubic-bezier(.3,.8,.3,1)"});const fx=this.spawnEffect("bsx-gal",GALLON,x,y);setTimeout(()=>fx.remove(),950);}}
const FOAMDROP='<svg class="bsx-drop__svg" viewBox="0 0 34 36" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<defs><radialGradient id="bsx-dp-a" cx=".38" cy=".34" r=".8">'
+'<stop offset="0" stop-color="#F9FBFC"/><stop offset=".45" stop-color="#C9D5DE"/><stop offset=".8" stop-color="#7F9AAE"/><stop offset="1" stop-color="#54768E"/></radialGradient></defs>'
+'<circle class="bsx-drop__suds" cx="16" cy="18" r="15.5" fill="none" stroke="#7F9AAE" stroke-width="1.6" stroke-dasharray="1.5 4.2" stroke-linecap="round"/>'
+'<path d="M1 1 L19.65 7.64 A11 11 0 1 1 5.26 20.34 Z" fill="url(#bsx-dp-a)" stroke="#3E5A6E" stroke-width="1" stroke-linejoin="round"/>'
+'<ellipse cx="13" cy="14.5" rx="2.6" ry="4.6" transform="rotate(-42 13 14.5)" fill="#ffffff" opacity=".75"/>'
+'<g fill="#ffffff" opacity=".55"><circle cx="21" cy="22" r="2.2"/><circle cx="17.5" cy="25.5" r="1.3"/><circle cx="23.5" cy="17" r="1"/></g>'
+'</svg>';const POP='<svg viewBox="-24 -24 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<circle class="bsx-pop__ring" r="8" fill="none" stroke="#7F9AAE" stroke-width="1.6"/>'
+[0,45,90,135,180,225,270,315].map((a,i)=>'<circle class="bsx-pop__drop" style="--a:'+a+'deg" cx="0" cy="-5" r="'+(i%2?1.6:2.3)+'" fill="#C9D5DE" stroke="#54768E" stroke-width=".7"/>').join("")
+'<path class="bsx-pop__shine" d="M0 -7 L1.6 -1.6 L7 0 L1.6 1.6 L0 7 L-1.6 1.6 L-7 0 L-1.6 -1.6 Z" fill="#ffffff" stroke="#7F9AAE" stroke-width=".8"/>'
+'</svg>';const BsiFoamCursor=__exports.BsiFoamCursor=class BsiFoamCursor extends BsiPageCursor{static selector=".bcw";static kind="foam";static clickable=".bcw-veh, .bcw-svc, .bcw-plan, .bcw-slot, .bcw-task, .bcw-role, .bcw-fprog, .bcw-dial__knob";static markup='<div class="bsx-drop">'+FOAMDROP+"</div>";themeMount(){this.trail=[];if(this.reduce){return;}
for(let i=0;i<6;i++){const b=document.createElement("i");b.className="bsx-trail";b.style.setProperty("--s",String(1-i*0.12));document.body.append(b);this.trail.push({el:b,x:-100,y:-100});}
this.px=-100;this.py=-100;this.speed=0;}
themeFrame(){if(!this.trail.length){return;}
const html=document.documentElement;const show=html.classList.contains("bsx-cursor-in")&&!html.classList.contains("bsx-cursor-text");const v=Math.hypot(this.x-this.px,this.y-this.py);this.px=this.x;this.py=this.y;this.speed+=(v-this.speed)*0.12;const k=show?Math.min(1,this.speed/9):0;const now=performance.now()/1000;let hx=this.x+14,hy=this.y+16;this.trail.forEach((b,i)=>{b.x+=(hx-b.x)*0.32;b.y+=(hy-b.y)*0.32;const wob=Math.sin(now*3+i*1.3)*2.2;b.el.style.transform="translate3d("+(b.x+wob).toFixed(1)+"px,"+(b.y-i*1.4).toFixed(1)+"px,0)";b.el.style.opacity=(k*(1-i*0.13)).toFixed(2);hx=b.x;hy=b.y;});}
themePress(x,y){if(this.reduce){return;}
const fx=this.spawnEffect("bsx-pop",POP,x,y);setTimeout(()=>fx.remove(),900);}
destroy(){(this.trail||[]).forEach((b)=>b.el.remove());super.destroy();}}
const PAPER='<svg class="bsx-paper__svg" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<path d="M1 1 L30 14 L15 16 Z" fill="#E9EEF2" stroke="#3E5A6E" stroke-width="1" stroke-linejoin="round"/>'
+'<path d="M1 1 L15 16 L18 30 Z" fill="#B5C3CE" stroke="#3E5A6E" stroke-width="1" stroke-linejoin="round"/>'
+'<path d="M15 16 L30 14 L18 30 Z" fill="#7F9AAE" stroke="#3E5A6E" stroke-width="1" stroke-linejoin="round"/>'
+'<path d="M1 1 L15 16" stroke="#54768E" stroke-width="1.2"/>'
+'</svg>';const FLIGHT='<svg viewBox="0 0 80 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
+'<path class="bsx-route" d="M6 54 C 20 30, 40 50, 52 22 S 74 8, 76 4" fill="none" stroke="#7F9AAE" stroke-width="1.8" stroke-dasharray="3 4" stroke-linecap="round"/>'
+'<path class="bsx-mini" d="M0 -4 L9 0 L0 4 L2 0 Z" fill="#54768E"/>'
+'</svg>';const BsiPaperPlaneCursor=__exports.BsiPaperPlaneCursor=class BsiPaperPlaneCursor extends BsiPageCursor{static selector=".btt";static kind="paper";static clickable=".btt-seat, .btt-scard__alt, .btt-ptab, .btt-stamp, .btt-range";static markup='<div class="bsx-paper">'+PAPER+"</div>";themePress(x,y){if(this.reduce){return;}
const fx=this.spawnEffect("bsx-flight",FLIGHT,x,y);setTimeout(()=>fx.remove(),1200);}}
registry.category("public.interactions").add("grenbotspot_portfolio_pages.scissors_cursor",BsiScissorsCursor).add("grenbotspot_portfolio_pages.key_cursor",BsiKeyCursor).add("grenbotspot_portfolio_pages.pencil_cursor",BsiPencilCursor).add("grenbotspot_portfolio_pages.badge_cursor",BsiBadgeCursor).add("grenbotspot_portfolio_pages.dumbbell_cursor",BsiDumbbellCursor).add("grenbotspot_portfolio_pages.nozzle_cursor",BsiNozzleCursor).add("grenbotspot_portfolio_pages.foam_cursor",BsiFoamCursor).add("grenbotspot_portfolio_pages.paper_plane_cursor",BsiPaperPlaneCursor);return __exports;});;

/* /portal_rating/static/src/interactions/portal_composer.js */
