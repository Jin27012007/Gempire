// Salvar e carregar: grava um império, estraga o estado, carrega de volta e compara. Depois recarrega a
// página (abre o jogo do zero), carrega o slot pelo menu e compara de novo; por fim deixa o jogo rodar.
const {boot,populate,report}=require('./boot');
const FP=()=>{const r=v=>Math.round(Number(v)||0),nz=o=>Object.keys(o||{}).filter(k=>Number(o[k])).sort().map(k=>k+':'+o[k]).join(',');return JSON.stringify({min:r(state.minerals),tec:r(state.tech),census:nz(state.census),str:Object.fromEntries(Object.entries(state.structures||{}).filter(([k,v])=>Number(v))),
    col:Object.values(PLANETS).filter(p=>p.colonized).map(p=>p.id).sort(),mat:(state.matriarchs||[]).length,fd:state.firstDiamond&&state.firstDiamond.name,
    eco:Object.values(PLANETS).map(p=>p.economy?nz(p.economy.census):'').join('|')});};
(async()=>{const {page,errs,done}=await boot();await populate(page);await page.waitForTimeout(4000);
    await page.evaluate(()=>{setTimeSpeed(0);});await page.waitForTimeout(600);const fp=FP.toString();
    const a=await page.evaluate(`(${fp})()`);const saved=await page.evaluate(()=>saveGame('slot3',true));if(saved===false)errs.push('saveGame devolveu false');
    await page.evaluate(()=>{state.census.quartz=0;state.minerals=1;Object.values(PLANETS).forEach(p=>{if(p.id!=='homeworld')p.colonized=false;});});
    const loaded=await page.evaluate(()=>{const r=loadGame('slot3');setTimeSpeed(0);return r;});if(loaded===false)errs.push('loadGame devolveu false');await page.waitForTimeout(2500);
    await page.evaluate(()=>{setTimeSpeed(0);});const b=await page.evaluate(`(${fp})()`);
    if(a!==b)errs.push('o estado carregado é diferente do salvo:\n'+diff(a,b));
    // recomeça do zero (mesmo navegador: o localStorage continua) e carrega pelo menu
    await page.reload();await page.waitForTimeout(2500);const l2=await page.evaluate(()=>{const r=loadGame('slot3');setTimeSpeed(0);return r;});if(l2===false)errs.push('loadGame após recarregar devolveu false');
    await page.waitForTimeout(4000);await page.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(y=>/Pular tutorial/.test(y.textContent));if(x)x.click();setTimeSpeed(0);});
    const c=await page.evaluate(`(${fp})()`);if(a!==c)errs.push('após recarregar a página o estado é diferente:\n'+diff(a,c));
    await page.evaluate(()=>{setTimeSpeed(1);});await page.waitForTimeout(8000);// o jogo continua rodando sem erros
    await page.evaluate(()=>{try{localStorage.removeItem(getSaveKey('slot3'));}catch(e){}});
    const ok=report('salvar/carregar',errs,'slot salvo, carregado e recarregado');await done();process.exit(ok?0:1);})();
function diff(a,b){a=JSON.parse(a);b=JSON.parse(b);return Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).map(k=>'  '+k+': '+JSON.stringify(a[k]).slice(0,160)+' → '+JSON.stringify(b[k]).slice(0,160)).join('\n');}
