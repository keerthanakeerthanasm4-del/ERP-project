
(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const intro=document.getElementById('intro'),frame=document.getElementById('frame');
 let opening=true, lastChapter='', animations=[];
 if('scrollRestoration' in history)history.scrollRestoration='manual';
 window.scrollTo({top:0,left:0,behavior:'instant'});
 const visible=el=>el.getClientRects().length>0 && getComputedStyle(el).visibility!=='hidden';
 function animate(el,frames,options){if(!el||reduced.matches||window.nexusMotion?.paused)return;const a=el.animate(frames,{fill:'backwards',easing:'cubic-bezier(.22,1,.36,1)',...options});animations.push(a);a.onfinish=()=>{animations=animations.filter(x=>x!==a)};}
 // Silk reveal: headlines rise through an invisible mask, one letter at a time.
 // Supporting text uses a lighter fade so long passages remain responsive.
 function revealLetters(letters,{start=30,spacing=52,duration=620,cap=650,mask=false}={}){
   if(reduced.matches||window.nexusMotion?.paused)return;
   const frames=mask?[
     {opacity:0,transform:'translateY(12px)',clipPath:'inset(100% -0.24em -0.24em -0.24em)'},
     {opacity:.9,transform:'translateY(3px)',clipPath:'inset(12% -0.24em -0.24em -0.24em)',offset:.63},
     {opacity:1,transform:'none',clipPath:'inset(-0.24em -0.24em -0.24em -0.24em)'}
   ]:[
     {opacity:0,transform:'translateY(5px)'},
     {opacity:1,transform:'none'}
   ];
   letters.forEach((l,i)=>{
     const delay=start+Math.min(i*spacing,cap);
     animate(l,frames,{duration,delay,easing:'cubic-bezier(.32,.08,.30,1)'});
   });
 }
 window.nexusTextReveal=revealLetters;
 function prepareHeading(el){if(el.dataset.letters)return;el.dataset.letters='1';let letterIndex=0;const t=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let nodes=[];while(t.nextNode())nodes.push(t.currentNode);for(const n of nodes){if(!n.textContent.trim()||n.parentElement.closest('.cine-letter'))continue;let frag=document.createDocumentFragment();for(const word of n.textContent.split(/(\s+)/)){if(!word)continue;if(/^\s+$/.test(word)){frag.append(document.createTextNode(word));continue;}const w=document.createElement('span');w.className='cine-word';w.setAttribute('aria-hidden','true');for(const c of Array.from(word)){const l=document.createElement('span');l.className='cine-letter';l.style.setProperty('--letter',letterIndex++);l.textContent=c;w.append(l)}frag.append(w)}n.replaceWith(frag)} }
 document.querySelectorAll('.form-panel h2,.visualbottom h2,.form-panel .sub,.visualbottom p,.intro-name,.intro-tag,.about-lead h2,.about-card h3').forEach(el=>{el.setAttribute('aria-label',el.innerText||el.textContent);prepareHeading(el)});
 if(!reduced.matches&&!window.nexusMotion?.paused){
   revealLetters([...intro.querySelectorAll('.intro-name .cine-letter')],{start:1000,spacing:65,duration:800,cap:650,mask:true});
   revealLetters([...intro.querySelectorAll('.intro-tag .cine-letter')],{start:1700,spacing:25,duration:750,cap:650});
 }
 function revealRoute(){if(opening||reduced.matches||window.nexusMotion?.paused)return;animations.forEach(a=>a.cancel());animations=[];
 const mode=window.nexusMotion?.mode||'home';
 const groups=[...frame.querySelectorAll('.hero-copy h1,.form-panel h2,.visualbottom h2,.hero-copy .eyebrow,.description,.form-panel .eyebrow,.form-panel .sub,.visualbottom p,.visualtop,.echo-index,.echo-art-note,.form-panel label,.formfoot,.actions a,.form-panel .primary,.navcenter,.navright a')].filter(visible);
 const main=mode==='home'?document.getElementById('heroTitle'):document.getElementById(mode==='login'?'loginTitle':'signupTitle');
 for(const el of groups){const letters=[...el.querySelectorAll('.char,.cine-letter,.reactive-letter')];const big=el===main||el.matches('.visualbottom h2');let start=el===main?40:el.matches('.visualbottom h2')?80:el.matches('.description,.form-panel .sub,.visualbottom p')?200:el.matches('.form-panel label,.formfoot,.form-panel .primary,.actions a')?140:60;let spacing=big?52:22;let duration=big?620:420;
   if(letters.length){revealLetters(letters,{start,spacing,duration,cap:big?650:260,mask:big})}
   else animate(el,[{opacity:0,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration,delay:start});
 }
 for(const el of [...frame.querySelectorAll('.brand,.field input,.field .show,.statusbar > span,.scroll-control,.chapter-dots,.annotation,.art-label')].filter(visible))animate(el,[{opacity:0,filter:'none'},{opacity:1,filter:'none'}],{duration:300,delay:70});
 }
 function animateHomeText(){
   if(reduced.matches||window.nexusMotion?.paused)return;
   const letters=[...frame.querySelectorAll('.hero-copy h1 .char')];
   letters.forEach((letter,i)=>animate(letter,[
     {opacity:0},{opacity:1}
   ],{duration:1,delay:120+i*85,easing:'steps(1, end)'}));
   const supporting=[...frame.querySelectorAll('.hero-copy .description .reactive-letter')];
   supporting.forEach((letter,i)=>animate(letter,[{opacity:0},{opacity:1}],{
     duration:1,delay:120+letters.length*85+150+i*35,easing:'steps(1, end)'
   }));
 }
 function closeIntro(){if(!opening)return;opening=false;intro.classList.add('is-out');document.body.classList.remove('opening');frame.inert=false;window.scrollTo({top:0,left:0,behavior:'instant'});if(window.nexusMotion?.mode==='home')animateHomeText();else revealRoute();setTimeout(()=>{intro.hidden=true},340)}
 frame.inert=true;
 intro.querySelector('button').addEventListener('click',closeIntro);
 if(reduced.matches||location.hash&&location.hash!=='#home'){closeIntro();intro.hidden=true}else{setTimeout(closeIntro,4500)}
 window.addEventListener('nexus:route',()=>{lastChapter='';requestAnimationFrame(revealRoute)});
 document.getElementById('pause').addEventListener('click',()=>{if(window.nexusMotion.paused){animations.forEach(a=>a.cancel());animations=[]}});
 const lines=[...document.querySelectorAll('#ribbons path')], constellation=document.querySelector('.constellation'), network=constellation.querySelector('path');
 let lastDraw=0;
 window.lumenOptics=(p,t,paused)=>{if(opening||paused||reduced.matches)return; if(t-lastDraw<.048)return;lastDraw=t;
   // Chapter 1: soft ribbons; Chapter 2: a lens-like twist; Chapter 3: path assembly.
   const twist=Math.sin(Math.PI*p), emergence=Math.max(0,(p-.62)/.38);const ring=document.querySelector('.radial-field');if(ring)ring.style.transform=`rotate(${p*175+t*3}deg) scale(${1+.075*twist})`;
   lines.forEach((l,i)=>{const off=(i-5.5)*11, flow=Math.sin(t*.34+i*.11)*11;const x=620+130*Math.sin(p*Math.PI*1.6), y=350-160*twist; l.setAttribute('d',`M ${220+140*p} ${760+off} C ${x-310} ${680+off+flow}, ${x+230*twist} ${y+260+off}, ${x+90} ${y+off} S ${x-180+420*p} ${30+off}, 1300 ${95+off*2}`);l.style.opacity=String((.12+.55*twist)*(1-emergence*.75)*(i%3===0?.55:1));});
   constellation.style.opacity=String(emergence*.70);network.style.strokeDashoffset=String(1-emergence);
   const ch=document.getElementById('chapter').textContent;if(ch!==lastChapter){lastChapter=ch;if(!opening && lastChapter!=='01 / 03'){for(const id of ['eyebrow','description','chapter'])animate(document.getElementById(id),[{opacity:0,clipPath:'inset(0 100% 0 0)',filter:'none'},{opacity:1,clipPath:'inset(0 0 0 0)',filter:'none'}],{duration:560,delay:id==='description'?90:0});}}
 };
})();
