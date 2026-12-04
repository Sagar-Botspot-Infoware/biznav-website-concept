odoo.define('@grenbotspot_portfolio_pages/gym_web_page/js/bsi_gym_web_page',['@web/public/interaction','@web/core/registry'],function(require){'use strict';let __exports={};const{Interaction}=require("@web/public/interaction");const{registry}=require("@web/core/registry");const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));const ss=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x);};const CAPS=[[0.06,0.13],[0.13,0.38],[0.38,0.63],[0.63,0.88],[0.88,1.01]];const STOPS=[0.13,0.38,0.63,0.88];function hasWebGL2(){try{return!!(window.WebGL2RenderingContext&&document.createElement("canvas").getContext("webgl2"));}catch{return false;}}
const BsiGymPage=__exports.BsiGymPage=class BsiGymPage{constructor(root){this.root=root;this.cleanups=[];this.scroller=this.findScroller();this.reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;this.setup();}
findScroller(){let el=this.root.parentElement;while(el&&el!==document.body){const oy=getComputedStyle(el).overflowY;if((oy==="auto"||oy==="scroll")&&el.scrollHeight>el.clientHeight){return el;}
el=el.parentElement;}
return window;}
$(s){return this.root.querySelector(s);}
$$(s){return Array.from(this.root.querySelectorAll(s));}
on(el,ev,fn,opt){if(!el){return;}
el.addEventListener(ev,fn,opt);this.cleanups.push(()=>el.removeEventListener(ev,fn,opt));}
viewH(){return this.scroller===window?window.innerHeight:this.scroller.clientHeight;}
prog(el){if(!el){return 0;}
const r=el.getBoundingClientRect();const top=this.scroller===window?0:this.scroller.getBoundingClientRect().top;const travel=el.offsetHeight-this.viewH();if(travel<=0){return 0;}
return clamp((top-r.top)/travel);}
setup(){this.hero=this.$("[data-bgm-hero]");this.intro=this.$(".bgm-stage__intro");this.hint=this.$(".bgm-stage__hint");this.caps=this.$$(".bgm-cap");this.crumbsBox=this.$(".bgm-crumbs");this.crumbs=this.$$(".bgm-crumbs li");this.canvas=this.$("[data-bgm-canvas]");this.tickN=this.$("[data-tick-n]");this.journey=this.$("[data-bgm-journey]");this.steps=this.$$(".bgm-step");this.views=this.$$(".bgm-view");this.fill=this.$(".bgm-steps__fill");this.stepNo=this.$("[data-gstep-no]");this.ja=-1;this.mods=this.$("[data-bgm-mods]");this.track=this.$(".bgm-mods__track");this.cards=this.$$(".bgm-mcard");this.mIdx=this.$("[data-mod-idx]");this.mBar=this.$("[data-mod-bar]");this.shots=this.$$(".bgm-shot");this.tabs=this.$$(".bgm-tab");this.shotTitle=this.$("[data-shot-title]");this.shotDesc=this.$("[data-shot-desc]");this.shot=0;this.lvl=-1;this.sp=0;this.onScroll=()=>{if(this.raf){return;}
this.raf=requestAnimationFrame(()=>{this.raf=null;this.measure();});};this.on(window,"scroll",this.onScroll,{passive:true});if(this.scroller!==window){this.on(this.scroller,"scroll",this.onScroll,{passive:true});}
this.on(window,"resize",this.onScroll);this.steps.forEach((st,i)=>this.on(st,"click",()=>{if(!this.journey){return;}
const r=this.journey.getBoundingClientRect();const travel=this.journey.offsetHeight-this.viewH();const top=(this.scroller===window?window.scrollY:this.scroller.scrollTop)+r.top;this.scroller.scrollTo({top:top+((i+0.5)/this.steps.length)*travel,behavior:this.reduce?"auto":"smooth"});}));const pick=(i)=>{this.setShot(i);this.startShots();};this.tabs.forEach((t,i)=>this.on(t,"click",()=>pick(i)));this.shots.forEach((f,i)=>this.on(f,"click",()=>pick(i)));const cover=this.$(".bgm-cover");if(cover){this.on(cover,"mouseenter",()=>{this.paused=true;});this.on(cover,"mouseleave",()=>{this.paused=false;});this.on(cover,"focusin",()=>{this.paused=true;});this.on(cover,"focusout",()=>{this.paused=false;});}
if(this.shots.length){this.setShot(0);this.on(window,"resize",()=>this.setShot(this.shot));if(!this.reduce){this.startShots();if("IntersectionObserver"in window&&cover){this.coverIO=new IntersectionObserver(([e])=>{this.coverVisible=e.isIntersecting;},{threshold:0.25});this.coverIO.observe(cover);}else{this.coverVisible=true;}}}
this.setupFaq();this.measure();if(this.hero&&this.canvas&&hasWebGL2()){this.mount3d();}else if(this.hero){this.hero.classList.add("is-3d-failed");}}
destroy(){this.dead=true;if(this.raf){cancelAnimationFrame(this.raf);}
if(this.timer){clearInterval(this.timer);}
if(this.coverIO){this.coverIO.disconnect();}
clearTimeout(this.faqT);this.cleanups.forEach((f)=>f());this.cleanups=[];if(this.tour&&this.tour.renderer){this.tour.renderer.dispose();}}
setupFaq(){this.faq=this.$("[data-bgm-faq]");if(!this.faq){return;}
this.plates=this.$$(".bgm-plate");this.panels=this.$$(".bgm-console__panel");this.segs=this.$$(".bgm-console__seg");this.machine=this.$(".bgm-machine");this.pin=this.$(".bgm-pin");this.pulley=this.$(".bgm-machine__pulley");this.faqNo=this.$("[data-faq-no]");this.faqKg=this.$("[data-faq-kg]");this.fi=0;this.spin=0;const n=this.plates.length;this.plates.forEach((p,i)=>{this.on(p,"click",()=>{if(i!==this.fi){this.setFaq(i,true);}
const c=this.$(".bgm-console");if(c&&window.innerWidth<992&&c.getBoundingClientRect().top>this.viewH()*0.62){c.scrollIntoView({block:"nearest",behavior:this.reduce?"auto":"smooth"});}});this.on(p,"keydown",(e)=>{const k={ArrowDown:i+1,ArrowRight:i+1,ArrowUp:i-1,ArrowLeft:i-1,Home:0,End:n-1}[e.key];if(k===undefined){return;}
e.preventDefault();const j=(k+n)%n;this.plates[j].focus();this.setFaq(j,true);});});this.on(window,"resize",()=>this.placePin());this.setFaq(0,false);}
setFaq(i,animate){clearTimeout(this.faqT);this.fi=i;this.plates.forEach((p,k)=>{p.classList.toggle("is-active",k===i);p.setAttribute("aria-selected",k===i?"true":"false");p.tabIndex=k===i?0:-1;});this.panels.forEach((p,k)=>p.classList.toggle("is-active",k===i));this.segs.forEach((g,k)=>g.classList.toggle("is-on",k<=i));if(this.faqNo){this.faqNo.textContent=String(i+1).padStart(2,"0");}
if(this.faqKg){this.faqKg.textContent=this.plates[i].dataset.kg;}
const lift=()=>{this.plates.forEach((p,k)=>p.classList.toggle("is-lifted",k<=i));this.machine.classList.add("is-up");this.pin.classList.add("is-up");this.spin+=120;if(this.pulley){this.pulley.style.transform=`rotate(${this.spin}deg)`;}};if(!animate||this.reduce){this.placePin();this.pin.classList.remove("is-out");lift();return;}
this.plates.forEach((p)=>p.classList.remove("is-lifted"));this.machine.classList.remove("is-up");this.pin.classList.remove("is-up");this.pin.classList.add("is-out");this.faqT=setTimeout(()=>{this.placePin();this.pin.classList.remove("is-out");this.faqT=setTimeout(lift,280);},300);}
placePin(){const p=this.plates&&this.plates[this.fi];if(!p||!this.pin){return;}
this.pin.style.top=`${p.offsetTop + p.offsetHeight / 2}px`;}
startShots(){if(this.reduce||!this.shots.length){return;}
if(this.timer){clearInterval(this.timer);}
this.timer=setInterval(()=>{if(!this.paused&&!document.hidden&&this.coverVisible){this.setShot((this.shot+1)%this.shots.length);}},4200);}
setShot(i){this.shot=i;const n=this.shots.length;const narrow=window.innerWidth<768;this.shots.forEach((f,k)=>{let off=k-i;if(off>n/2){off-=n;}
if(off<-n/2){off+=n;}
const a=Math.abs(off);const x=narrow?off*70:off*52;f.style.transform=`translate(-50%,-50%) translateX(${x}%) translateZ(${-a * 260}px) rotateY(${-off * 32}deg)`;f.style.opacity=a>1?0:a===0?1:(narrow?0.35:0.62);f.style.visibility=a>1?"hidden":"visible";f.style.zIndex=10-a;f.classList.toggle("is-active",off===0);f.setAttribute("aria-hidden",off===0?"false":"true");});this.tabs.forEach((t,k)=>{t.classList.toggle("is-active",k===i);t.setAttribute("aria-selected",k===i?"true":"false");});const f=this.shots[i];if(f&&this.shotTitle){this.shotTitle.textContent=f.dataset.title;this.shotDesc.textContent=f.dataset.desc;}}
async mount3d(){const url=this.hero.dataset.gym3dUrl;if(!url){return;}
try{const{mountTour}=await import(url);if(this.dead){return;}
this.tour=mountTour(this.canvas,{reduced:this.reduce,getProgress:()=>(this.reduce?0.25:this.sp),brand:"GYM",});this.hero.classList.add("is-3d-ready");}catch(err){console.warn("[bsi] 3D club tour failed to load",err);this.hero.classList.add("is-3d-failed");}}
heroScene(sp){this.sp=sp;const introO=1-ss(0.012,0.07,sp);if(this.intro){this.intro.style.opacity=introO;this.intro.style.transform=`translateY(${(-44 * (1 - introO)).toFixed(1)}px)`;this.intro.style.pointerEvents=introO>0.5?"auto":"none";}
if(this.hint){this.hint.style.opacity=introO;}
if(this.tickN){this.tickN.textContent=String(94+Math.round(ss(0.05,0.9,sp)*118));}
this.caps.forEach((c,i)=>{const[a,b]=CAPS[i]||[2,2];c.classList.toggle("is-active",sp>=a&&sp<b);c.classList.toggle("is-past",sp>=b);});const lvl=STOPS.filter((t)=>sp>=t).length;if(lvl!==this.lvl){this.lvl=lvl;this.crumbs.forEach((li,i)=>{li.classList.toggle("is-active",i===lvl);li.classList.toggle("is-done",i<lvl);});const act=this.crumbs[lvl];if(act&&this.crumbsBox&&this.crumbsBox.scrollWidth>this.crumbsBox.clientWidth){this.crumbsBox.scrollTo({left:act.offsetLeft-(this.crumbsBox.clientWidth-act.offsetWidth)/2,behavior:this.reduce?"auto":"smooth",});}}}
measure(){if(this.hero){this.heroScene(this.prog(this.hero));}
if(this.journey&&this.steps.length){const n=this.steps.length;const jp=this.prog(this.journey);const ja=Math.min(n-1,Math.floor(jp*n));if(this.fill){this.fill.style.height=`${(jp * 100).toFixed(2)}%`;}
if(ja!==this.ja){this.ja=ja;this.steps.forEach((st,i)=>{st.classList.toggle("is-active",i===ja);st.classList.toggle("is-done",i<ja);});this.views.forEach((v,i)=>{v.classList.toggle("is-active",i===ja);v.classList.toggle("is-past",i<ja);});if(this.stepNo){this.stepNo.textContent=String(ja+1);}}}
if(this.mods&&this.track&&window.innerWidth>991){const r=this.mods.getBoundingClientRect();const vh=this.viewH();const span=r.height+vh;const p=clamp((vh-r.top)/span);const max=Math.max(0,this.track.scrollWidth-this.mods.clientWidth);this.track.style.transform=`translate3d(${(-p * max).toFixed(1)}px,0,0)`;if(this.mBar){this.mBar.style.width=`${(8 + p * 92).toFixed(1)}%`;}
if(this.mIdx){const n=Math.min(this.cards.length,1+Math.round(p*(this.cards.length-1)));this.mIdx.textContent=String(n).padStart(2,"0");}}else if(this.track){this.track.style.transform="";}}}
const BsiGymPageInteraction=__exports.BsiGymPageInteraction=class BsiGymPageInteraction extends Interaction{static selector=".bgm";setup(){this.page=new BsiGymPage(this.el);}
destroy(){if(this.page){this.page.destroy();}}}
registry.category("public.interactions").add("grenbotspot_portfolio_pages.gym_page",BsiGymPageInteraction);return __exports;});;


