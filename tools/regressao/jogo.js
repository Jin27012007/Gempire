// Partida: deixa o jogo correr passando por todas as telas, dispara os desastres em duas colônias e
// confere que nada lança erro nem deixa números inválidos no estado.
const {boot,populate,report}=require('./boot');
(async()=>{const {page,errs,done}=await boot();await populate(page);const notes=[];
    const screens=await page.evaluate(()=>[...new Set([...document.querySelectorAll('[onclick*="switchScreen("]')].map(b=>(b.getAttribute('onclick').match(/switchScreen\('([^']+)'/)||[])[1]).filter(Boolean))]);
    for(const s of screens){await page.evaluate(s=>switchScreen(s),s);await page.waitForTimeout(2500);}notes.push('telas: '+screens.join(', '));
    await page.evaluate(()=>switchScreen('throne'));
    const other=await page.evaluate(()=>Object.keys(PLANETS).find(id=>id!=='homeworld'&&PLANETS[id].colonized));
    for(const pid of ['homeworld',other]){const r=await page.evaluate(pid=>{const p=PLANETS[pid],T=GempireDisasters.trigger,done=[];for(const k of Object.keys(T)){try{T[k](p);done.push(k);}catch(e){console.error('desastre '+k+': '+e.message);}}return done;},pid);notes.push(pid+': '+r.length+' desastres');await page.waitForTimeout(3000);}
    await page.waitForTimeout(25000);
    const bad=await page.evaluate(()=>{const out=[];const walk=(o,p,d)=>{if(d>4||!o||typeof o!=='object')return;for(const k of Object.keys(o)){const v=o[k];if(typeof v==='number'&&!Number.isFinite(v))out.push(p+'.'+k+'='+v);else if(v&&typeof v==='object'&&!Array.isArray(v))walk(v,p+'.'+k,d+1);}};
        walk({minerals:state.minerals,tech:state.tech,essence:state.essence,census:state.census,structures:state.structures},'state',0);Object.values(PLANETS).forEach(p=>walk(p.economy&&{census:p.economy.census,structures:p.economy.structures},p.id,0));return out;});
    if(bad.length)errs.push('números inválidos no estado: '+bad.slice(0,10).join(', '));
    const ok=report('partida',errs,notes.join(' · '));await done();process.exit(ok?0:1);})();
