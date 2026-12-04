odoo.define('@grenbotspot_portfolio_pages/school_hostel3d/js/bsi_school_hostel3d',['@web/public/interaction','@web/core/registry'],function(require){'use strict';let __exports={};const{Interaction}=require("@web/public/interaction");const{registry}=require("@web/core/registry");const CAPS=[[0.11,0.31],[0.31,0.5],[0.5,0.69],[0.69,0.87],[0.87,1.01]];const CHIPWIN={wing:[0.12,0.3],floor:[0.32,0.5],room:[0.56,0.88],bed:[0.74,1.01]};const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};const loadModule=(url)=>import(url);function hasWebGL(){try{const c=document.createElement("canvas");return!!(window.WebGLRenderingContext&&(c.getContext("webgl2")||c.getContext("webgl")));}catch{return false;}}
function findScroller(){const w=document.getElementById("wrapwrap");if(w){const oy=getComputedStyle(w).overflowY;if((oy==="auto"||oy==="scroll")&&w.scrollHeight>w.clientHeight+1){return w;}}
return window;}
class BsiHostelHero{constructor(root){this.root=root;this.handlers=[];this.dead=false;}
$(s){return this.root.querySelector(s);}
$$(s){return Array.from(this.root.querySelectorAll(s));}
on(t,ev,fn,o){if(!t){return;}t.addEventListener(ev,fn,o);this.handlers.push([t,ev,fn,o]);}
start(){this.reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;this.scroller=findScroller();this.hero=this.$("[data-bsi-hero]");if(!this.hero){return;}
this.intro=this.$(".bsi-hero__intro");this.hint=this.$(".bsi-hero__hint");this.caps=this.$$(".bsi-cap");this.crumbsBox=this.$(".bsi-crumbs");this.crumbs=this.$$(".bsi-crumbs li");this.chips={};this.$$("[data-chip]").forEach((c)=>{this.chips[c.dataset.chip]=c;});this.bedTxt=this.$("[data-bed-text]");this.modeBtns=this.$$("[data-mode]");this.sp=0;this.lvl=-1;this.mode="Day";this.onScroll=()=>{if(this.raf){return;}
this.raf=requestAnimationFrame(()=>{this.raf=null;this.measure();});};this.on(window,"scroll",this.onScroll,{passive:true});if(this.scroller!==window){this.on(this.scroller,"scroll",this.onScroll,{passive:true});}
this.on(window,"resize",()=>{this.onScroll();if(this.h3d){this.h3d.setOffsets(...this.offsets());}});this.on(this.$("[data-bsi-explore]"),"click",(e)=>{e.preventDefault();this.scrollToProg(this.hero,0.2);});this.modeBtns.forEach((b)=>this.on(b,"click",()=>this.setMode(b.dataset.mode)));this.measure();if(hasWebGL()){this.mount3d();}else{this.root.classList.add("is-3d-failed");}}
destroy(){this.dead=true;this.handlers.forEach(([t,ev,fn,o])=>t.removeEventListener(ev,fn,o));this.handlers=[];if(this.raf){cancelAnimationFrame(this.raf);}
if(this.io){this.io.disconnect();}
if(this.h3d){this.h3d.dispose();}}
async mount3d(){const el=this.$("[data-bsi-canvas]");const url=this.root.dataset.hostel3dUrl;if(!el||!url){return;}
try{const m=await loadModule(url);if(this.dead){return;}
const[h,s]=this.offsets();this.h3d=await m.mountHostel(el,{ambient:!this.reduce,mode:this.mode,heroOffset:h,stageOffset:s,onFrame:(a)=>this.placeChips(a),onReady:()=>this.root.classList.add("is-3d-ready"),});if(this.dead){this.h3d.dispose();return;}
this.h3d.setProgress(this.sp);if("IntersectionObserver"in window){this.io=new IntersectionObserver(([e])=>this.h3d&&this.h3d.setActive(e.isIntersecting));this.io.observe(this.hero);}}catch(err){console.warn("[bsi] 3D hostel failed to load",err);this.root.classList.add("is-3d-failed");}}
offsets(){const w=window.innerWidth;return w>=1000?[-11,-7]:w>=700?[-7,-4]:[0,0];}
viewH(){return this.scroller===window?window.innerHeight:this.scroller.clientHeight;}
viewTop(){return this.scroller===window?0:this.scroller.getBoundingClientRect().top;}
scrollY(){return this.scroller===window?window.scrollY:this.scroller.scrollTop;}
prog(el){if(!el){return 0;}
const top=el.getBoundingClientRect().top-this.viewTop();const tot=el.offsetHeight-this.viewH();return tot>0?clamp(-top/tot):0;}
scrollToProg(el,p){if(!el){return;}
const top=el.getBoundingClientRect().top-this.viewTop()+this.scrollY();const tot=el.offsetHeight-this.viewH();this.scroller.scrollTo({top:top+p*tot,behavior:this.reduce?"auto":"smooth"});}
setMode(m){this.mode=m;this.modeBtns.forEach((b)=>{const on=b.dataset.mode===m;b.classList.toggle("is-active",on);b.setAttribute("aria-pressed",on?"true":"false");});if(this.h3d){this.h3d.setMode(m);}}
placeChips(a){const p=this.sp;Object.entries(this.chips).forEach(([name,el])=>{const q=a[name];const win=CHIPWIN[name];if(!q||!win){return;}
el.style.transform=`translate3d(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px, 0)`;el.classList.toggle("is-on",q.vis&&p>=win[0]&&p<win[1]);});if(this.bedTxt){const t=p>0.93?"Bed B · Allocated":"Bed B · Free";if(this.bedTxt.textContent!==t){this.bedTxt.textContent=t;}}}
measure(){const sp=this.prog(this.hero);this.sp=sp;if(this.h3d){this.h3d.setProgress(sp);}
const heroO=1-ss(0.012,0.07,sp);if(this.intro){this.intro.style.opacity=heroO;this.intro.style.transform=`translateY(${(-50 * (1 - heroO)).toFixed(1)}px)`;this.intro.style.pointerEvents=heroO>0.5?"auto":"none";}
if(this.hint){this.hint.style.opacity=heroO;}
this.caps.forEach((c,i)=>{const[a,b]=CAPS[i]||[2,2];c.classList.toggle("is-active",sp>=a&&sp<b);c.classList.toggle("is-past",sp>=b);});const lvl=sp<0.12?0:sp<0.32?1:sp<0.56?2:sp<0.87?3:4;if(lvl!==this.lvl){this.lvl=lvl;this.crumbs.forEach((li,i)=>{li.classList.toggle("is-active",i===lvl);li.classList.toggle("is-done",i<lvl);});const act=this.crumbs[lvl];if(act&&this.crumbsBox&&this.crumbsBox.scrollWidth>this.crumbsBox.clientWidth){this.crumbsBox.scrollTo({left:act.offsetLeft-(this.crumbsBox.clientWidth-act.offsetWidth)/2,behavior:this.reduce?"auto":"smooth",});}}}}
const BsiHostelHeroInteraction=__exports.BsiHostelHeroInteraction=class BsiHostelHeroInteraction extends Interaction{static selector=".bsi-sm";start(){this.hero=new BsiHostelHero(this.el);this.hero.start();}
destroy(){if(this.hero){this.hero.destroy();}}}
registry.category("public.interactions").add("grenbotspot_portfolio_pages.school_hostel3d",BsiHostelHeroInteraction);return __exports;});;


