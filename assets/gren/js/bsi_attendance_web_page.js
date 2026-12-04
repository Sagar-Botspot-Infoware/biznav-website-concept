odoo.define('@grenbotspot_portfolio_pages/attendance_web_page/js/bsi_attendance_web_page',['@web/public/interaction','@web/core/registry'],function(require){'use strict';let __exports={};const{Interaction}=require("@web/public/interaction");const{registry}=require("@web/core/registry");const CAPS=[[0.08,0.26],[0.26,0.45],[0.45,0.64],[0.64,0.84],[0.84,1.01]];const STATUS=["Enrolled","Kiosk idle","Capturing","Matched","Checked in","Logged"];const CHIPWIN={door:[0.06,0.3],reader:[0.12,0.34],kiosk:[0.3,0.66],board:[0.6,0.86],ring:[0.68,0.96]};function hasWebGL(){try{const c=document.createElement("canvas");return!!(window.WebGLRenderingContext&&(c.getContext("webgl2")||c.getContext("webgl")));}catch{return false;}}
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};function findScroller(){const w=document.getElementById("wrapwrap");if(w){const oy=getComputedStyle(w).overflowY;if((oy==="auto"||oy==="scroll")&&w.scrollHeight>w.clientHeight+1){return w;}}
return window;}
class BsiAttendancePage{constructor(root){this.root=root;this.handlers=[];}
$(s){return this.root.querySelector(s);}
$$(s){return Array.from(this.root.querySelectorAll(s));}
on(t,ev,fn,o){if(!t){return;}t.addEventListener(ev,fn,o);this.handlers.push([t,ev,fn,o]);}
start(){this.reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;this.scroller=findScroller();this.hero=this.$("[data-bsa-hero]");this.journey=this.$("[data-bsa-journey]");this.modules=this.$("[data-bsa-modules]");this.intro=this.$(".bsa-stage__intro");this.hint=this.$(".bsa-stage__hint");this.caps=this.$$(".bsa-cap");this.crumbsBox=this.$(".bsa-crumbs");this.crumbs=this.$$(".bsa-crumbs li");this.tickN=this.$("[data-tick-n]");this.canvas=this.$("[data-bsa-canvas]");this.chips={};this.$$("[data-chip]").forEach((c)=>{this.chips[c.dataset.chip]=c;});this.kioskTxt=this.$("[data-chip-kiosk]");this.steps=this.$$(".bsa-step");this.views=this.$$(".bsa-view");this.fill=this.$(".bsa-steps__fill");this.stepNo=this.$("[data-step-no]");this.status=this.$("[data-step-status]");this.shots=this.$$(".bsa-shot");this.tabs=this.$$(".bsa-tab");this.shotTitle=this.$("[data-shot-title]");this.shotDesc=this.$("[data-shot-desc]");this.track=this.$(".bsa-mods__track");this.cards=this.$$(".bsa-mcard");this.mIdx=this.$("[data-mod-idx]");this.mBar=this.$("[data-mod-bar]");this.sp=0;this.ja=-1;this.lvl=-1;this.shot=0;this.onScroll=()=>{if(this.raf){return;}
this.raf=requestAnimationFrame(()=>{this.raf=null;this.measure();});};this.on(window,"scroll",this.onScroll,{passive:true});if(this.scroller!==window){this.on(this.scroller,"scroll",this.onScroll,{passive:true});}
this.on(window,"resize",this.onScroll);if(!this.reduce){this.on(window,"pointermove",(e)=>this.parallax(e),{passive:true});}
this.steps.forEach((s,i)=>this.on(s,"click",()=>this.scrollToProg(this.journey,(i+0.5)/this.steps.length)));this.tabs.forEach((t,i)=>this.on(t,"click",()=>this.setShot(i)));this.shots.forEach((f,i)=>this.on(f,"click",()=>this.setShot(i)));const cover=this.$(".bsa-cover");this.on(cover,"mouseenter",()=>{this.paused=true;});this.on(cover,"mouseleave",()=>{this.paused=false;});if(!this.reduce&&this.shots.length){this.timer=setInterval(()=>{if(!this.paused&&!document.hidden){this.setShot((this.shot+1)%this.shots.length);}},5000);}
this.setShot(0);this.setupFaq();this.setupFace();this.measure();this.on(window,"resize",()=>{if(this.h3d){this.h3d.setOffsets(...this.offsets());}});if(this.hero&&hasWebGL()){this.mount3d();}else if(this.hero){this.hero.classList.add("is-3d-failed");}}
destroy(){this.dead=true;this.handlers.forEach(([t,ev,fn,o])=>t.removeEventListener(ev,fn,o));this.handlers=[];clearInterval(this.timer);clearTimeout(this.faqT);if(this.fly){this.fly.remove();}
if(this.ftnIo){this.ftnIo.disconnect();}
if(this.f3d){this.f3d.dispose();this.f3d=null;}
if(this.raf){cancelAnimationFrame(this.raf);}
if(this.io){this.io.disconnect();}
if(this.h3d){this.h3d.dispose();}}
async mount3d(){const url=this.hero.dataset.attend3dUrl;if(!this.canvas||!url){return;}
try{const m=await import(url);if(this.dead){return;}
const[h,st]=this.offsets();this.h3d=await m.mountEntrance(this.canvas,{ambient:!this.reduce,heroOffset:h,stageOffset:st,onFrame:(a)=>this.placeChips(a),onReady:()=>this.hero.classList.add("is-3d-ready"),});if(this.dead){this.h3d.dispose();return;}
this.h3d.setProgress(this.sp);if("IntersectionObserver"in window){this.io=new IntersectionObserver(([e])=>this.h3d&&this.h3d.setActive(e.isIntersecting));this.io.observe(this.hero);}}catch(err){console.warn("[bsi] 3D entrance failed to load",err);this.hero.classList.add("is-3d-failed");}}
offsets(){const w=window.innerWidth;return w>=1000?[-11,-7]:w>=700?[-7,-4]:[0,0];}
placeChips(a){const p=this.sp;Object.entries(this.chips).forEach(([name,el])=>{const q=a[name];const win=CHIPWIN[name];if(!q||!win){return;}
el.style.transform=`translate3d(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px, 0)`;el.classList.toggle("is-on",q.vis&&p>=win[0]&&p<win[1]);});if(this.kioskTxt){const t=p<0.48?"Reading face":"Matched · 0.94";if(this.kioskTxt.textContent!==t){this.kioskTxt.textContent=t;}}}
viewH(){return this.scroller===window?window.innerHeight:this.scroller.clientHeight;}
viewTop(){return this.scroller===window?0:this.scroller.getBoundingClientRect().top;}
scrollY(){return this.scroller===window?window.scrollY:this.scroller.scrollTop;}
prog(el){if(!el){return 0;}
const top=el.getBoundingClientRect().top-this.viewTop();const tot=el.offsetHeight-this.viewH();return tot>0?clamp(-top/tot):0;}
scrollToProg(el,p){if(!el){return;}
const top=el.getBoundingClientRect().top-this.viewTop()+this.scrollY();const tot=el.offsetHeight-this.viewH();this.scroller.scrollTo({top:top+p*tot,behavior:this.reduce?"auto":"smooth"});}
setupFace(){this.ftn=this.$("[data-bsa-ftn]");if(!this.ftn){return;}
this.ftnSteps=this.$$(".bsa-ftn__step");this.ftnRows=this.$$("[data-ftn-row]");this.ftnFill=this.$("[data-ftn-fill]");this.ftnV={};this.$$("[data-ftn-v]").forEach((e)=>{this.ftnV[e.dataset.ftnV]=e;});this.ftnStage=-1;if(!hasWebGL()){return;}
this.ftnIo=new IntersectionObserver(([e])=>{if(e.isIntersecting&&!this.f3dLoading){this.mountFace();}
if(this.f3d){this.f3d.setActive(e.isIntersecting);}},{rootMargin:"300px 0px"});this.ftnIo.observe(this.ftn);}
async mountFace(){this.f3dLoading=true;const url=this.ftn.dataset.face3dUrl;const el=this.$("[data-ftn-canvas]");if(!url||!el){return;}
try{const m=await import(url);if(this.dead){return;}
this.f3d=await m.mountFace(el,{still:this.reduce,onReady:()=>this.ftn.classList.add("is-3d-ready"),});if(this.dead){this.f3d.dispose();this.f3d=null;return;}
this.measure();}catch(err){console.warn("face scene unavailable",err);}}
faceScene(p){if(this.f3d){this.f3d.setProgress(p);}
const edges=[0,0.2,0.38,0.62,0.82];const st=edges.filter((e)=>p>=e).length-1;if(this.ftnFill){this.ftnFill.style.width=`${(p * 100).toFixed(1)}%`;}
if(st!==this.ftnStage){this.ftnStage=st;this.ftnSteps.forEach((li,i)=>{li.classList.toggle("is-active",i===st);li.classList.toggle("is-done",i<st);});}
const V=this.ftnV;const set=(k,v)=>{if(V[k]&&V[k].textContent!==v){V[k].textContent=v;}};set("face",p>=0.12?"Found":"Searching");set("blink",p>=0.3?"Live":"Waiting");const fr=Math.min(3,Math.ceil(3*ss(0.38,0.6,p)));set("frames",String(fr));set("nums",String(Math.round(512*ss(0.4,0.6,p))));const k=ss(0.66,0.8,p);const score=k>0?0.5+0.43*k:0;set("score",score?`${score.toFixed(2)}${score >= 0.86 ? " match" : ""}`:"Waiting");if(V.meter){V.meter.style.width=`${(score * 100).toFixed(1)}%`;}
const reached=[p>=0.12,p>=0.3,p>=0.6,score>=0.86,p>=0.86];this.ftnRows.forEach((r,i)=>{r.classList.toggle("is-on",i<=st);r.classList.toggle("is-ok",reached[i]);r.classList.toggle("is-current",i===st);});}
setupFaq(){this.faq=this.$("[data-bsa-faq]");if(!this.faq){return;}
this.tags=this.$$(".bsa-tag");this.rPanels=this.$$(".bsa-reader__panel");this.reader=this.$(".bsa-reader");this.dock=this.$(".bsa-reader__dock");this.dockNo=this.$("[data-dock-no]");this.dockQ=this.$("[data-dock-q]");this.rState=this.$("[data-reader-state]");this.rTime=this.$("[data-reader-time]");this.rNo=this.$("[data-reader-no]");this.fi=0;const n=this.tags.length;this.tags.forEach((t,i)=>{this.on(t,"click",()=>{if(i!==this.fi){this.setFaq(i,true);}
if(window.innerWidth<992&&this.reader.getBoundingClientRect().top>window.innerHeight*0.6){this.reader.scrollIntoView({block:"nearest",behavior:this.reduce?"auto":"smooth"});}});this.on(t,"keydown",(e)=>{const k={ArrowDown:i+2,ArrowUp:i-2,ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:n-1}[e.key];if(k===undefined){return;}
e.preventDefault();const j=Math.min(n-1,Math.max(0,k));this.tags[j].focus();if(j!==this.fi){this.setFaq(j,true);}});});this.showAnswer(0);}
setFaq(i,animate){clearTimeout(this.faqT);if(this.fly){this.fly.remove();this.fly=null;}
this.fi=i;this.tags.forEach((t,k)=>{t.classList.toggle("is-active",k===i);t.setAttribute("aria-selected",k===i?"true":"false");t.tabIndex=k===i?0:-1;});const card=this.tags[i].querySelector(".bsa-tag__card");if(!animate||this.reduce||!card.animate){this.showAnswer(i);return;}
this.reader.classList.add("is-reading");this.reader.classList.remove("is-pulse");if(this.rState){this.rState.textContent="Reading";}
const from=card.getBoundingClientRect();const to=this.dock.getBoundingClientRect();const fly=card.cloneNode(true);fly.classList.add("bsa-fly");Object.assign(fly.style,{left:`${from.left}px`,top:`${from.top}px`,width:`${from.width}px`,height:`${from.height}px`});this.root.appendChild(fly);this.fly=fly;const sx=to.width/from.width;const sy=to.height/from.height;const dx=to.left-from.left;const dy=to.top-from.top;const anim=fly.animate([{transform:"translate(0,0) rotate(0deg) scale(1,1)",opacity:1},{transform:`translate(${dx * 0.55}px,${dy * 0.55 - 40}px) rotate(-10deg) scale(${(1 + sx) / 2},${(1 + sy) / 2})`,opacity:1,offset:0.6},{transform:`translate(${dx}px,${dy}px) rotate(-4deg) scale(${sx},${sy})`,opacity:1},],{duration:620,easing:"cubic-bezier(.45,.05,.25,1)",fill:"forwards"});anim.onfinish=()=>{if(this.fly===fly){fly.remove();this.fly=null;}
if(this.fi===i){this.showAnswer(i);}};}
showAnswer(i){const t=this.tags[i];if(this.dockNo){this.dockNo.textContent=String(i+1).padStart(2,"0");}
if(this.dockQ){this.dockQ.textContent=t.querySelector(".bsa-tag__q").textContent;}
this.rPanels.forEach((p,k)=>p.classList.toggle("is-active",k===i));if(this.rNo){this.rNo.textContent=String(i+1).padStart(2,"0");}
if(this.rTime){const d=new Date();this.rTime.textContent=[d.getHours(),d.getMinutes(),d.getSeconds()].map((v)=>String(v).padStart(2,"0")).join(":");}
if(this.rState){this.rState.textContent="Verified";}
this.reader.classList.remove("is-reading");if(!this.reduce){this.reader.classList.remove("is-pulse");void this.reader.offsetWidth;this.reader.classList.add("is-pulse");this.faqT=setTimeout(()=>this.reader.classList.remove("is-pulse"),1400);}}
setShot(i){this.shot=i;const n=this.shots.length;this.shots.forEach((f,k)=>{let off=k-i;if(off>n/2){off-=n;}
if(off<-n/2){off+=n;}
const a=Math.abs(off);f.style.transform=`translate(-50%,-50%) translateX(${off * 58}%) translateZ(${-a * 240}px) rotateY(${-off * 30}deg)`;f.style.opacity=a>1?0.3:a===0?1:0.72;f.style.zIndex=10-a;f.classList.toggle("is-active",off===0);});this.tabs.forEach((t,k)=>{t.classList.toggle("is-active",k===i);t.setAttribute("aria-selected",k===i?"true":"false");});const f=this.shots[i];if(f&&this.shotTitle){this.shotTitle.textContent=f.dataset.title;this.shotDesc.textContent=f.dataset.desc;}}
parallax(e){const mx=(e.clientX/window.innerWidth)*2-1;const my=(e.clientY/window.innerHeight)*2-1;this.$$("[data-rot]").forEach((el)=>{const r=+el.dataset.rot;const ry=+(el.dataset.ry||0);const rx=+(el.dataset.rx||0);el.style.transform=`rotateX(${rx - my * r}deg) rotateY(${ry + mx * r}deg)`;});}
heroScene(sp){if(this.h3d){this.h3d.setProgress(sp);}
const introO=1-ss(0.012,0.08,sp);if(this.intro){this.intro.style.opacity=introO;this.intro.style.transform=`translateY(${(-44 * (1 - introO)).toFixed(1)}px)`;this.intro.style.pointerEvents=introO>0.5?"auto":"none";}
if(this.hint){this.hint.style.opacity=introO;}
if(this.tickN){this.tickN.textContent=String(118+Math.round(ss(0,1,sp)*14));}
this.caps.forEach((c,i)=>{const[a,b]=CAPS[i]||[2,2];c.classList.toggle("is-active",sp>=a&&sp<b);c.classList.toggle("is-past",sp>=b);});const lvl=sp<0.14?0:sp<0.34?1:sp<0.56?2:sp<0.8?3:4;if(lvl!==this.lvl){this.lvl=lvl;this.crumbs.forEach((li,i)=>{li.classList.toggle("is-active",i===lvl);li.classList.toggle("is-done",i<lvl);});const act=this.crumbs[lvl];if(act&&this.crumbsBox&&this.crumbsBox.scrollWidth>this.crumbsBox.clientWidth){this.crumbsBox.scrollTo({left:act.offsetLeft-(this.crumbsBox.clientWidth-act.offsetWidth)/2,behavior:this.reduce?"auto":"smooth",});}}}
measure(){if(this.hero){this.sp=this.prog(this.hero);this.heroScene(this.sp);}
if(this.ftn){this.faceScene(this.reduce?0.74:this.prog(this.ftn));}
if(this.journey&&this.steps.length){const n=this.steps.length;const jp=this.prog(this.journey);const ja=Math.min(n-1,Math.floor(jp*n));if(this.fill){this.fill.style.height=`${(jp * 100).toFixed(2)}%`;}
if(ja!==this.ja){this.ja=ja;this.steps.forEach((s,i)=>{s.classList.toggle("is-active",i===ja);s.classList.toggle("is-done",i<ja);});this.views.forEach((v,i)=>{v.classList.toggle("is-active",i===ja);v.classList.toggle("is-past",i<ja);});if(this.stepNo){this.stepNo.textContent=String(ja+1);}
if(this.status){this.status.textContent=STATUS[ja]||"";}}}
if(this.modules&&this.track&&this.cards.length){const mp=this.prog(this.modules);const vw=this.root.clientWidth;const CW=this.cards[0].offsetWidth;const GAP=24;const nC=this.cards.length;const pad=Math.max(vw<768?20:28,(vw-1240)/2+28);const total=nC*CW+(nC-1)*GAP;const shift=Math.max(0,total-(vw-2*pad))*mp;this.track.style.paddingLeft=`${pad}px`;this.track.style.transform=`translate3d(${(-shift).toFixed(1)}px,0,0)`;this.cards.forEach((c,i)=>{const cx=pad+i*(CW+GAP)+CW/2-shift;const off=(cx-vw/2)/vw;c.style.transform=`translateZ(${(-Math.abs(off) * 180).toFixed(1)}px) rotateY(${(-off * 32).toFixed(2)}deg)`;c.style.opacity=(1-Math.min(0.55,Math.abs(off)*0.7)).toFixed(3);});if(this.mIdx){this.mIdx.textContent="0"+(Math.min(nC-1,Math.round(mp*(nC-1)))+1);}
if(this.mBar){this.mBar.style.width=`${(mp * 100).toFixed(1)}%`;}}}}
const BsiAttendancePageInteraction=__exports.BsiAttendancePageInteraction=class BsiAttendancePageInteraction extends Interaction{static selector=".bsa";start(){this.page=new BsiAttendancePage(this.el);this.page.start();}
destroy(){if(this.page){this.page.destroy();}}}
registry.category("public.interactions").add("grenbotspot_portfolio_pages.attendance_page",BsiAttendancePageInteraction);return __exports;});;


