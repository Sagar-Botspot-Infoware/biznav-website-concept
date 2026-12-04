odoo.define('@grenbotspot_portfolio_pages/school_web_page/js/bsi_school_web_page',[],function(require){'use strict';let __exports={};(function(){"use strict";function initReveal(root){var targets=Array.prototype.slice.call(root.querySelectorAll(".bsi-hero > .container, .bsi-section > .container, .bsi-ink-band > .container"));if(!targets.length||typeof window.IntersectionObserver!=="function"){return;}
var viewportHeight=window.innerHeight||document.documentElement.clientHeight;var toAnimate=[];targets.forEach(function(target){var rect=target.getBoundingClientRect();var alreadyVisible=rect.top<viewportHeight&&rect.bottom>0;if(alreadyVisible){target.classList.add("bsi-reveal--in");}else{target.classList.add("bsi-reveal");toAnimate.push(target);}});if(!toAnimate.length){return;}
var observer=new window.IntersectionObserver(function(entries){entries.forEach(function(entry){if(entry.isIntersecting){entry.target.classList.add("bsi-reveal--in");observer.unobserve(entry.target);}});},{threshold:0.12,rootMargin:"0px 0px -8% 0px"});toAnimate.forEach(function(target){observer.observe(target);});}
function initCarousel(root){var carousel=root.querySelector("[data-bsi-carousel]");if(!carousel){return;}
var AUTO_ADVANCE_MS=5000;var slides=Array.prototype.slice.call(carousel.querySelectorAll(".bsi-carousel__slide"));var chips=Array.prototype.slice.call(carousel.querySelectorAll(".bsi-carousel__chip"));var captionTitle=carousel.querySelector(".bsi-carousel__caption-title");var captionDesc=carousel.querySelector(".bsi-carousel__caption-desc");var reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;var current=0;var timerId=null;var touchStartX=null;var paused=false;function restartMeter(chip){var fill=chip.querySelector(".bsi-carousel__chip-fill");if(!fill){return;}
fill.style.animation="none";void fill.offsetWidth;fill.style.animation="";fill.style.animationDuration=AUTO_ADVANCE_MS+"ms";}
function updateCaption(slide){if(!slide){return;}
if(captionTitle){captionTitle.textContent=slide.getAttribute("data-bsi-title")||"";}
if(captionDesc){captionDesc.textContent=slide.getAttribute("data-bsi-desc")||"";}}
function show(index){current=(index+slides.length)%slides.length;slides.forEach(function(slide,i){var isActive=i===current;slide.classList.toggle("is-active",isActive);slide.setAttribute("aria-hidden",isActive?"false":"true");if(isActive){slide.removeAttribute("inert");}else{slide.setAttribute("inert","");}});chips.forEach(function(chip,i){var isActive=i===current;chip.classList.toggle("is-active",isActive);chip.classList.toggle("is-paused",isActive&&paused);chip.setAttribute("aria-selected",isActive?"true":"false");if(isActive&&!reducedMotion&&!paused){restartMeter(chip);}});updateCaption(slides[current]);}
function clearTimer(){if(timerId!==null){window.clearInterval(timerId);timerId=null;}}
function stopAutoAdvance(){paused=true;clearTimer();chips.forEach(function(chip){if(chip.classList.contains("is-active")){chip.classList.add("is-paused");}});}
function startAutoAdvance(){clearTimer();paused=false;chips.forEach(function(chip){chip.classList.remove("is-paused");});if(reducedMotion||slides.length<2){return;}
if(chips[current]){restartMeter(chips[current]);}
timerId=window.setInterval(function(){show(current+1);},AUTO_ADVANCE_MS);}
function goTo(index){show(index);startAutoAdvance();}
chips.forEach(function(chip,i){chip.addEventListener("click",function(){goTo(i);});});carousel.addEventListener("keydown",function(ev){if(ev.key==="ArrowLeft"){ev.preventDefault();goTo(current-1);}else if(ev.key==="ArrowRight"){ev.preventDefault();goTo(current+1);}});carousel.addEventListener("touchstart",function(ev){if(!ev.changedTouches||!ev.changedTouches.length){return;}
touchStartX=ev.changedTouches[0].clientX;stopAutoAdvance();},{passive:true});carousel.addEventListener("touchend",function(ev){if(touchStartX===null||!ev.changedTouches||!ev.changedTouches.length){return;}
var deltaX=ev.changedTouches[0].clientX-touchStartX;touchStartX=null;if(Math.abs(deltaX)<40){startAutoAdvance();return;}
goTo(current+(deltaX<0?1:-1));},{passive:true});carousel.addEventListener("mouseenter",stopAutoAdvance);carousel.addEventListener("mouseleave",startAutoAdvance);carousel.addEventListener("focusin",stopAutoAdvance);carousel.addEventListener("focusout",function(ev){if(!carousel.contains(ev.relatedTarget)){startAutoAdvance();}});show(0);startAutoAdvance();}
function initAccordion(root){var accordion=root.querySelector("[data-bsi-accordion]");if(!accordion){return;}
var section=accordion.closest("section");var visualGroup=section?section.querySelector(".bsi-workflow__visual"):null;var triggers=accordion.querySelectorAll(".bsi-accordion__trigger");triggers.forEach(function(trigger){trigger.addEventListener("click",function(){var panelId=trigger.getAttribute("aria-controls");var panel=document.getElementById(panelId);var expanded=trigger.getAttribute("aria-expanded")==="true";trigger.setAttribute("aria-expanded",expanded?"false":"true");if(panel){if(expanded){panel.setAttribute("hidden","hidden");}else{panel.removeAttribute("hidden");}}
if(!expanded&&visualGroup){var visuals=visualGroup.querySelectorAll("[data-workflow-visual-for]");visuals.forEach(function(visual){if(visual.getAttribute("data-workflow-visual-for")===panelId){visual.removeAttribute("hidden");}else{visual.setAttribute("hidden","hidden");}});}});});}
function initFitCenter(){var snapScroll=document.getElementById("bsi-snap-scroll");if(!snapScroll){return;}
var targets=Array.prototype.slice.call(snapScroll.children);var rafId=null;function recalc(){targets.forEach(function(target){var overflowing=target.scrollHeight>target.clientHeight+2;if(overflowing){target.classList.add("bsi-panel--overflow");}});}
function scheduleRecalc(){if(rafId!==null){return;}
rafId=window.requestAnimationFrame(function(){rafId=null;recalc();});}
recalc();window.addEventListener("resize",scheduleRecalc);window.addEventListener("orientationchange",scheduleRecalc);if(document.fonts&&document.fonts.ready){document.fonts.ready.then(scheduleRecalc);}
window.addEventListener("load",scheduleRecalc);var media=snapScroll.querySelectorAll("img, video");Array.prototype.forEach.call(media,function(el){var isImg=el.tagName==="IMG";if(isImg&&el.complete){return;}
el.addEventListener(isImg?"load":"loadedmetadata",scheduleRecalc);el.addEventListener("error",scheduleRecalc);});}
function initScenes(root){var scenes=Array.prototype.slice.call(root.querySelectorAll("[data-bsi-wa], [data-bsi-bio]"));if(!scenes.length){return;}
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;var WA_CYCLE=11000;var BIO_CYCLE=10000;function inr(n){return"RM"+n.toLocaleString("en-MY");}
function countTo(el,target,ms,format){if(!el){return;}
if(el._raf){window.cancelAnimationFrame(el._raf);}
var startedAt=0;function frame(now){if(!startedAt){startedAt=now;}
var t=Math.min(1,(now-startedAt)/ms);var eased=1-Math.pow(1-t,3);el.textContent=format(Math.round(target*eased));if(t<1){el._raf=window.requestAnimationFrame(frame);}}
el._raf=window.requestAnimationFrame(frame);}
function timeline(scene,cycle,steps){var timers=[];function run(){steps.forEach(function(step){timers.push(window.setTimeout(step.run,step.at));});}
return{start:function(){if(this.on){return;}
this.on=true;run();this.loop=window.setInterval(run,cycle);},stop:function(){this.on=false;window.clearInterval(this.loop);timers.forEach(window.clearTimeout);timers=[];}};}
function buildWa(scene){var reach=scene.querySelector("[data-wa-count]");var unread=scene.querySelector("[data-wa-unread]");var total=parseInt(reach&&reach.getAttribute("data-wa-count"),10)||0;if(reduced){if(reach){reach.textContent=String(total);}
if(unread){unread.textContent="4";}
return null;}
return timeline(scene,WA_CYCLE,[{at:550,run:function(){countTo(reach,total,990,String);}},{at:1700,run:function(){if(unread){unread.textContent="1";}}},{at:3500,run:function(){if(unread){unread.textContent="2";}}},{at:5500,run:function(){if(unread){unread.textContent="3";}}},{at:9700,run:function(){if(reach){reach.textContent="0";}}}]);}
function buildBio(scene){var amount=scene.querySelector("[data-bio-count]");var hours=scene.querySelector("[data-bio-hours]");var present=scene.querySelector("[data-bio-present]");var clock=scene.querySelector("[data-bio-clock]");var payable=parseInt(amount&&amount.getAttribute("data-bio-count"),10)||0;var seats=parseInt(present&&present.getAttribute("data-bio-present"),10)||0;if(clock&&!reduced){var t=new Date(2026,0,1,8,31,4);window.setInterval(function(){t=new Date(t.getTime()+1000);clock.textContent=[t.getHours(),t.getMinutes(),t.getSeconds()].map(function(n){return n<10?"0"+n:String(n);}).join(":");},1000);}
if(reduced){if(amount){amount.textContent=inr(payable);}
if(hours){hours.textContent="18 h 40 m";}
if(present){present.textContent=String(seats);}
return null;}
return timeline(scene,BIO_CYCLE,[{at:4400,run:function(){countTo(present,seats,1200,String);}},{at:5700,run:function(){countTo(amount,payable,1100,inr);countTo(hours,1120,1100,function(mins){var h=Math.floor(mins/60);var m=mins%60;return h+" h "+(m<10?"0"+m:m)+" m";});}},{at:9200,run:function(){if(amount){amount.textContent=inr(0);}
if(hours){hours.textContent="0 h 00 m";}
if(present){present.textContent="0";}}}]);}
scenes.forEach(function(scene){var tl=scene.hasAttribute("data-bsi-wa")?buildWa(scene):buildBio(scene);if(reduced){scene.classList.add("is-on");return;}
if(typeof window.IntersectionObserver!=="function"){scene.classList.add("is-on");if(tl){tl.start();}
return;}
var observer=new window.IntersectionObserver(function(entries){entries.forEach(function(entry){if(entry.isIntersecting){entry.target.classList.add("is-on");if(tl){tl.start();}}else{entry.target.classList.remove("is-on");if(tl){tl.stop();}}});},{threshold:0.3});observer.observe(scene);});}
function initFaq(root){var faq=root.querySelector("[data-bsi-faq]");if(!faq){return;}
var rows=Array.prototype.slice.call(faq.querySelectorAll(".bsi-nq"));var panels=Array.prototype.slice.call(faq.querySelectorAll(".bsi-board__panel"));var board=faq.querySelector(".bsi-board");var lessonNo=faq.querySelector("[data-lesson-no]");var reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;var current=0;var timers=[];function split(el){var words=el.textContent.trim().split(/\s+/);el.textContent="";words.forEach(function(w,i){var span=document.createElement("span");span.className="bsi-w";span.textContent=w;el.appendChild(span);if(i<words.length-1){el.appendChild(document.createTextNode(" "));}});}
if(!reduced){panels.forEach(function(p){Array.prototype.forEach.call(p.querySelectorAll("h3, p"),split);var ws=p.querySelectorAll(".bsi-w");var step=Math.min(34,1400/Math.max(1,ws.length));Array.prototype.forEach.call(ws,function(w,i){w.style.setProperty("--d",Math.round(i*step)+"ms");});});}
function later(fn,ms){timers.push(window.setTimeout(fn,ms));}
function clearTimers(){timers.forEach(window.clearTimeout);timers=[];}
function show(i){if(i===current){return;}
clearTimers();var prev=panels[current];current=i;rows.forEach(function(r,k){r.classList.toggle("is-active",k===i);r.setAttribute("aria-selected",k===i?"true":"false");r.tabIndex=k===i?0:-1;});rows[i].classList.add("is-done");if(lessonNo){lessonNo.textContent=(i<9?"0":"")+(i+1);}
panels.forEach(function(p){p.classList.remove("is-erasing");});if(reduced){panels.forEach(function(p,k){p.classList.toggle("is-active",k===i);});return;}
board.classList.remove("is-wiping","is-writing");void board.offsetWidth;prev.classList.remove("is-active");prev.classList.add("is-erasing");board.classList.add("is-wiping");later(function(){prev.classList.remove("is-erasing");panels.forEach(function(p,k){p.classList.toggle("is-active",k===i);});board.classList.add("is-writing");},560);later(function(){board.classList.remove("is-wiping");},700);}
rows.forEach(function(r,i){r.addEventListener("click",function(){show(i);if(window.innerWidth<992&&board.getBoundingClientRect().top>window.innerHeight*0.6){board.scrollIntoView({block:"nearest",behavior:reduced?"auto":"smooth"});}});r.addEventListener("keydown",function(ev){var map={ArrowDown:i+1,ArrowRight:i+1,ArrowUp:i-1,ArrowLeft:i-1,Home:0,End:rows.length-1};if(!(ev.key in map)){return;}
ev.preventDefault();var j=(map[ev.key]+rows.length)%rows.length;rows[j].focus();show(j);});});if(!reduced&&typeof window.IntersectionObserver==="function"){var io=new window.IntersectionObserver(function(entries){if(entries[0].isIntersecting){io.disconnect();board.classList.add("is-writing");}},{threshold:0.35});io.observe(board);}else{board.classList.add("is-writing");}}
function init(){var page=document.querySelector(".bsi-school-page");if(!page){return;}
initAccordion(page);initCarousel(page);initReveal(page);initScenes(page);initFaq(page);initFitCenter();}
if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",init);}else{init();}})();return __exports;});;


