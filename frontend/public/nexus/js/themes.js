(()=>{
  const root=document.documentElement;
  const buttons=[...document.querySelectorAll('[data-theme-toggle]')];
  const colors={lumen:'#100e18',marigold:'#DDE3E8'};
  function setTheme(theme){
    if(!Object.hasOwn(colors,theme))theme='lumen';
    const dark=theme==='lumen';
    root.dataset.theme=theme;
    buttons.forEach(b=>{
      b.setAttribute('aria-checked',String(dark));
      b.title=dark?'Switch to light mode':'Switch to dark mode';
    });
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',colors[theme]);
    try{localStorage.setItem('nexus-theme',theme)}catch{}
    window.dispatchEvent(new CustomEvent('nexus:theme',{detail:theme}));
  }
  buttons.forEach(b=>b.addEventListener('click',()=>setTheme(root.dataset.theme==='lumen'?'marigold':'lumen')));
  setTheme(root.dataset.theme||'lumen');
})();
