// Sala do trono em 3D: entra no trono, roda os eventos (audiência, Pérola, supervisoras, baile, invasão,
// poof de uma Gem) e confere que nada quebra. Tira fotos em ./fotos/ se FOTOS=1.
const {boot,populate,report}=require('./boot');const fs=require('fs'),path=require('path');
(async()=>{const {page,errs,done}=await boot();await populate(page);const notes=[];const shot=async n=>{if(process.env.FOTOS){fs.mkdirSync(path.join(__dirname,'fotos'),{recursive:true});await page.screenshot({path:path.join(__dirname,'fotos','trono-'+n+'.png')});}};
    await page.evaluate(()=>{state.founding=state.founding||{};state.founding.firstGemCreated=true;state.firstGameStarted=true;switchScreen('throne');try{GempireRooms3D.sync();}catch(e){console.error(e);}});
    let on=false;for(let i=0;i<30&&!on;i++){await page.waitForTimeout(1000);on=await page.evaluate(()=>{try{GempireRooms3D.sync();}catch(e){}return GempireRooms3D.active();});}
    if(!on){errs.push('a sala do trono 3D não ficou ativa');report('trono',errs);await done();process.exit(1);}
    await page.waitForTimeout(3000);await shot('salao');
    const step=async(nome,fn,wait)=>{const n0=errs.length;let r;try{r=await page.evaluate(fn);}catch(e){errs.push(nome+': '+e.message);}await page.waitForTimeout(wait||4000);notes.push(nome+(r===false?' (não disponível)':''));if(errs.length>n0)errs.push('↑ durante: '+nome);await shot(nome);};
    await step('audiência',()=>{GempireRooms3D.audience();});
    await step('fechar diálogo',()=>{try{GempireRooms3D.closeDlg();}catch(e){}},800);
    for(const k of ['hs','dm','mg'])await step('supervisora '+k,k=>{GempireRooms3D.offCall(k);setTimeout(()=>{try{GempireRooms3D.closeDlg();}catch(e){}},1500);},2500);
    await step('baile',()=>{const r=GempireRooms3D.gala();return r===false?false:!!GempireRooms3D._S.gala||r;},9000);
    await step('fim do baile',()=>{try{GempireRooms3D.endGala(true);}catch(e){}},2000);
    await step('invasão',()=>{const r=GempireRooms3D.raid({n:3});return r===false?false:!!GempireRooms3D._S.raid;},12000);
    await step('poof',()=>{const S=GempireRooms3D._S,e=(S.ents||[]).find(x=>x.mesh&&!/dia|statue/.test(String(x.id)));return e?GempireRooms3D.poof(e):false;},5000);
    // por último: a Pérola desperta (abre a criação da Pérola, que cobre a tela) e é formada
    await step('pérola desperta',()=>{GempireRooms3D.pearlAwaken();},6000);
    await step('formar a pérola',()=>{const b=[...document.querySelectorAll('button')].find(x=>/Formar a Pérola/.test(x.textContent));if(!b)return false;b.click();},3000);
    const ok=report('trono',errs,notes.join(', '));await done();process.exit(ok?0:1);})();
