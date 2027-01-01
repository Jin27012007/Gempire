// Primeira pessoa no salão do trono: os braços da Diamante do jogador aparecem, fazem os gestos de espera e lançam
// cada cinese numa Gem (efeito no ar e na Gem). Tira fotos em FOTOS=pasta se pedido.
const {boot,populate,report}=require('./boot');const fs=require('fs'),path=require('path');
(async()=>{const {page,errs,done}=await boot();await populate(page);const notes=[],dir=process.env.FOTOS;if(dir)fs.mkdirSync(dir,{recursive:true});
    const shot=async n=>{if(dir)await page.screenshot({path:path.join(dir,n+'.png')});};
    await page.evaluate(()=>{state.founding=state.founding||{};state.founding.firstGemCreated=true;state.firstGameStarted=true;switchScreen('throne');try{GempireRooms3D.sync();}catch(e){}});
    let on=false;for(let i=0;i<30&&!on;i++){await page.waitForTimeout(1000);on=await page.evaluate(()=>{try{GempireRooms3D.sync();}catch(e){}return GempireRooms3D.active()&&!!GempireRooms3D._FP.P;});}
    if(!on){errs.push('os braços em primeira pessoa não apareceram');report('primeira',errs);await done();process.exit(1);}
    await page.evaluate(c=>{if(c){const [h,g]=c.split(',');state.firstDiamond.colorHex=h;state.firstDiamond.glowHex=g;}},process.env.COR||'');
    await page.evaluate(ts=>{window.__TS=ts;window.__NEAR=1;if(window.__COR)0;if(state.drawerOpen)toggleDrawer(false);},process.env.TS||'1');await page.waitForTimeout(1500);await shot('0-espera');
    const KS=(process.env.KS||'Pirocinese,Eletrocinese,Criocinese,Telecinese,Geocinese,Cristalocinese,Ilusão,Fitocinese').split(',');
    for(const k of KS){const r=await page.evaluate(k=>{const fd=state.firstDiamond;fd.kinesis=Object.assign({},fd.kinesis||{},{name:k,colorSignature:String(fd.colorHex||'').replace('#','').toLowerCase().padStart(6,'0').slice(-6)});
            const S=GempireRooms3D._S;S.tyaw=0;S.tpitch=-.2;if(window.__NEAR){const E=S.eye,L=S.ents.filter(e=>e.mesh&&e.kind!=='diamond'&&e.mesh.caste!=='diamond'&&!e.hide&&!e.fus&&e.z<E[2]-4).sort((a,b)=>Math.hypot(a.x-E[0],a.z-E[2])-Math.hypot(b.x-E[0],b.z-E[2]));const g=L[0];if(g){S.hover=g.id;const dx=g.x-E[0],dz=g.z-E[2];S.tyaw=S.yaw=Math.atan2(-dx,-dz);S.tpitch=S.pitch=Math.atan2(g.y+1-E[1],Math.hypot(dx,dz));}}const F=GempireRooms3D._FP;F.cd=0;F.noIdle=1;F.ts=+(window.__TS||1);return GempireRooms3D.cast();},k);
        if(!r){errs.push('cinese não lançada: '+k);continue;}
        const nm=k.normalize('NFD').replace(/[^\w]/g,'');
        // fotos em instantes do relógio próprio do gesto (a cena pode rodar devagar no navegador de teste)
        const at=async v=>{for(let i=0;i<200;i++){const d=await page.evaluate(()=>{const F=GempireRooms3D._FP;return F.cast?F.vt-F.cast.t0:99;});if(d>=v)return;await page.waitForTimeout(60);}};
        const T=(process.env.TT||'.3,.75,1.3').split(',').map(Number);for(let i=0;i<T.length;i++){await at(T[i]);await shot(nm+'-'+(i+1));}
        const hit=await page.evaluate(()=>Object.keys(GempireRooms3D._S.kfx||{}).length+Object.keys(GempireRooms3D._S.poofs||{}).length);notes.push(k+(hit?'':' (sem alvo)'));
        await page.evaluate(()=>{GempireRooms3D._FP.ts=4;});for(let i=0;i<100;i++){if(await page.evaluate(()=>!GempireRooms3D._FP.cast&&!Object.keys(GempireRooms3D._S.kfx||{}).length))break;await page.waitForTimeout(150);}}
    const ok=report('primeira',errs,notes.join(', '));await done();process.exit(ok?0:1);})();
