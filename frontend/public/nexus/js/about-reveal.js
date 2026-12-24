(()=>{
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return;
 const groups=document.querySelectorAll('.about-lead h2,.about-lead p,.about-card h3,.about-card p');
 const io=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(!entry.isIntersecting)return;
   io.unobserve(entry.target);
   if(window.nexusMotion?.paused)return;
   const letters=[...entry.target.querySelectorAll('.cine-letter,.reactive-letter')];
   const heading=entry.target.matches('h2,h3');
   window.nexusTextReveal?.(letters,{start:30,spacing:heading?45:22,duration:heading?570:420,cap:heading?550:260,mask:heading});
 }),{threshold:.15});
 groups.forEach(e=>io.observe(e));
})();
