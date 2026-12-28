// Cenários das colônias (gempire-venues3d.js): abre todas as estruturas e os seus interiores em vários
// planetas, o Jardim de Infância também com dano e lava, um duelo, um torneio e o tribunal em sessão.
const {boot,populate,report}=require('./boot');const fs=require('fs'),path=require('path');
const PLAN=(process.argv[2]||'homeworld,ignis_prime,caelum_gelidus').split(',');
(async()=>{const {page,errs,done}=await boot();await populate(page);const notes=[];
    const shot=async n=>{if(process.env.FOTOS){fs.mkdirSync(path.join(__dirname,'fotos'),{recursive:true});await page.screenshot({path:path.join(__dirname,'fotos','cen-'+n+'.png')});}};
    const open=async(pid,k,o)=>{const n0=errs.length;const ok=await page.evaluate(([pid,k,o])=>{GempireVenues._V.scene=null;return GempireVenues.open(pid,k,o);},[pid,k,o||{}]);
        if(!ok){errs.push(pid+'/'+k+': não abriu');return false;}
        let ready=false;for(let i=0;i<180&&!ready&&errs.length===n0;i++){await page.waitForTimeout(500);ready=await page.evaluate(()=>!!GempireVenues._V.scene);}
        if(!ready){errs.push(pid+'/'+k+': cena não ficou pronta');return false;}
        await page.waitForTimeout(1800);const d=await page.evaluate(()=>GempireVenues._V.scene.desc||'');if(!d)errs.push(pid+'/'+k+': sem descrição');
        await shot(pid+'-'+k+(o&&o.inside?'-dentro':''));if(errs.length>n0)errs.push('↑ em '+pid+'/'+k);return true;};
    let n=0;
    for(const pid of PLAN){const L=await page.evaluate(pid=>GempireVenues.list(pid),pid);if(!L.includes('kindergarten'))errs.push(pid+': sem Jardim de Infância apesar dos Injetores');
        for(const k of L){if(await open(pid,k))n++;if(await page.evaluate(k=>['temple','arena','tower_sea','tower_celest','tower_incand','tower_sky'].includes(k),k))if(await open(pid,k,{inside:true}))n++;}}
    // Jardim de Infância danificado e com lava
    await page.evaluate(()=>{const p=PLANETS.homeworld;p.hazards=p.hazards||{};p.hazards.kgUntil=Date.now()+6e5;p.hazards.lava={};});
    if(await open('homeworld','kindergarten')){n++;const d=await page.evaluate(()=>GempireVenues._V.scene.desc);if(!/lava/i.test(d))errs.push('Jardim com lava: a descrição não menciona a lava');}
    await page.evaluate(()=>{const p=PLANETS.homeworld;p.hazards.kgUntil=0;delete p.hazards.lava;});
    // a Gem que emerge da parede tem de aparecer em algum momento
    const em=await page.evaluate(async()=>{for(let i=0;i<40;i++){const K=GempireVenues._V.E&&GempireVenues._V.E.kg;if(K&&K.em.some(g=>!g.e.hide))return true;await new Promise(r=>setTimeout(r,500));}return false;});if(!em)errs.push('Jardim: nenhuma Gem emergiu da parede em 20 s');
    // duelo livre e torneio de campeãs na arena
    if(await page.evaluate(()=>GempireVenues.list('homeworld').includes('arena'))){await open('homeworld','arena',{duel:true});await page.waitForTimeout(6000);
        if(!await page.evaluate(()=>!!GempireVenues._V.duel))errs.push('arena: o duelo não começou');await shot('duelo');notes.push('duelo');
        const T={bouts:[{a:{gem:'Ametista',color:'#a855f7',weapon:'machado',name:'Campeã A',owner:'Diamante 1'},b:{gem:'Jaspe',color:'#f97316',weapon:'lança',name:'Campeã B',owner:'Diamante 2'},win:1}],winner:1};
        await page.evaluate(T=>GempireVenues.tournament(T),T);{let ok=false;for(let i=0;i<180&&!ok;i++){await page.waitForTimeout(500);ok=await page.evaluate(()=>!!GempireVenues._V.duel);}if(ok)notes.push('torneio');else errs.push('torneio: a luta não começou');}
        await page.waitForTimeout(4000);await shot('torneio');}else notes.push('homeworld sem arena: duelo não testado');
    // aristocratas passeando nos salões: alguém tem de andar
    if(await open('homeworld','temple',{inside:true})){const mv=await page.evaluate(async()=>{const C=GempireVenues._V.scene&&GempireVenues._V.scene.court;if(!C||!C.pairs.length)return 'sem corte';const p0=C.pairs.map(P=>P.m[0].x+','+P.m[0].z).join();await new Promise(r=>setTimeout(r,9000));return C.pairs.map(P=>P.m[0].x+','+P.m[0].z).join()!==p0?'ok':'parada';});
        if(mv!=='ok')errs.push('salão do templo: as aristocratas não andaram ('+mv+')');}
    await page.evaluate(()=>GempireVenues.close());
    const ok=report('cenários',errs,n+' cenas em '+PLAN.join(', ')+(notes.length?' · '+notes.join(', '):''));await done();process.exit(ok?0:1);})();
