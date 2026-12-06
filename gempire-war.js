/* =========================================================================
 * GEMPIRE · Guerra
 *
 * A guerra surge de duas crises que fugiram do controle:
 *  - Guerra contra nativos: a hostilidade dos seres biológicos de um mundo
 *    colonizado fica em 85 ou mais por 90 segundos.
 *  - Guerra civil: a rebelião ganha escala imperial: duas colônias em
 *    insurreição com uma delas rebelde, três em insurreição, ou uma Diamante
 *    rebelde comandando uma colônia em insurreição.
 *
 * Cada guerra tem uma frente (0–100, controle imperial; começa em 50).
 * A cada 10 segundos as forças se chocam: guarnição, batalhões das Hessonitas,
 * naves em órbita, torres de defesa e a Diamante no comando contra o poder
 * inimigo (hostilidade e população nativa, ou força e membros rebeldes).
 * Postura: Defensiva (perdas menores, avança devagar), Ofensiva (decide rápido,
 * sangra mais) e Cerco (exige Nave de Guerra: desgasta o inimigo com poucas perdas).
 *
 * Diamante no comando: reforça muito a frente, mas pode cair em combate quando
 * a frente vai mal. Caída em campo inimigo, pode ser estilhaçada pelo inimigo
 * (morte por terceiros: abre a Era do Luto). Se a frente se recupera, a gema
 * é resgatada. A Suprema nunca vai à frente, mas pode intervir com a cinese.
 *
 * Fim: vitória (frente 100), derrota (frente 0) ou paz negociada (frente ≥ 30).
 * Estado em state.war.
 * ========================================================================= */
(function(){
    'use strict';
    const TICK=10;
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const fmt=n=>Math.round(Number(n)||0).toLocaleString('pt-BR');
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const dur=s=>typeof formatDuration==='function'?formatDuration(s):Math.ceil(s)+'s';
    const activeId=()=>state.activeColonyPlanetId||'homeworld';
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const chronicle=(t,d,i)=>{if(typeof addChronicle==='function')addChronicle(t,d,i);};
    const econ=p=>p.id===activeId()?state:ensurePlanetEconomy(p,false);
    const censusOf=p=>econ(p).census||{};
    const structuresOf=p=>econ(p).structures||{};
    const toneOf=m=>(window.DIAMOND_TONES||{})[m&&m.personalityId]||'grand';
    const matriarchs=()=>state.matriarchs||[];
    const byId=id=>matriarchs().find(m=>m.id===id)||null;
    const essence=()=>typeof essenceValue==='function'?essenceValue(state.essence):Number(state.essence)||0;
    const STANCES={
        defend:{label:'Defensiva',desc:'Segura a linha: perdas menores, avanço lento.',move:.6,hold:.75,cas:.7,attr:.8,risk:.7},
        offensive:{label:'Ofensiva',desc:'Decide a guerra depressa, com mais baixas dos dois lados.',move:1.35,hold:1,cas:1.4,attr:1.4,risk:1.5},
        siege:{label:'Cerco orbital',desc:'Naves de Guerra bombardeiam: a linha quase não recua, o inimigo se desgasta e há poucas baixas.',move:.5,hold:.5,cas:.4,attr:1.7,risk:.5}
    };
    const KIND={bio:{label:'Guerra contra nativos',icon:'🧬'},rebel:{label:'Guerra civil',icon:'⚑'}};
    const SHIP_POWER={war:30,elite:10,excursion:4,diamond:45,ruby:2};

    function W(){
        const w=state.war=state.war&&typeof state.war==='object'?state.war:{};
        w.active=Array.isArray(w.active)?w.active:[];w.history=Array.isArray(w.history)?w.history:[];
        w.cooldowns=w.cooldowns&&typeof w.cooldowns==='object'?w.cooldowns:{};w.heat=w.heat&&typeof w.heat==='object'?w.heat:{};
        w.reinforcements=Array.isArray(w.reinforcements)?w.reinforcements:[];
        w.nextId=Math.max(1,Number(w.nextId)||1);
        if(state.imperialLaws&&state.imperialLaws.fusionPolicy!=='Rubis e Topázios')state.imperialLaws.fusionPolicy='Rubis e Topázios';w.acc=Number(w.acc)||0;w.check=Number(w.check)||0;w.kinesisAt=Number(w.kinesisAt)||0;
        return w;
    }
    const natives=p=>window.GempireDisasters&&p.organicLifePresent?GempireDisasters._hz(p).natives:null;
    const resistanceOf=p=>window.GempireResistance?GempireResistance._res(p):null;
    const phase=p=>window.GempireResistance&&p.resistance?GempireResistance.phase(p):0;
    function warOn(planetId){return W().active.find(x=>x.planets.includes(planetId))||null;}
    function rebelDiamond(){return matriarchs().find(m=>m.courtStatus==='rebel'&&Object.values(PLANETS).some(p=>p.colonized&&p.governor==='matriarch_'+m.id))||null;}
    // Homeworld nunca vira mundo rebelde (limite 79), como no módulo de Resistência.
    function bumpRes(p,n){const r=p&&resistanceOf(p);if(r)r.strength=Math.min(p.id==='homeworld'?79:100,clamp(r.strength+n));}
    function wlog(war,text){war.log.unshift({text,at:now()});war.log.length=Math.min(war.log.length,10);}

    // ------------------------------------------------------------ deflagração
    function checkOutbreak(sec){
        const w=W(),t=now();
        Object.values(PLANETS).forEach(p=>{
            if(!p.colonized)return;const N=natives(p);if(!N)return;
            const hot=N.hostility>=85&&!(N.truceUntil>t)&&!warOn(p.id)&&!(w.cooldowns['bio:'+p.id]>t);
            w.heat[p.id]=hot?(Number(w.heat[p.id])||0)+sec:0;
            if(w.heat[p.id]>=90){w.heat[p.id]=0;declare('bio',[p.id]);}
        });
        if(!W().active.some(x=>x.kind==='rebel')&&!(w.cooldowns.rebel>t)){
            const hot=Object.values(PLANETS).filter(p=>p.colonized&&phase(p)>=3),rd=rebelDiamond();
            const rdWorld=rd?hot.find(p=>p.governor==='matriarch_'+rd.id):null;
            if((hot.length>=2&&hot.some(p=>phase(p)>=4))||hot.length>=3||rdWorld)declare('rebel',hot.map(p=>p.id),rd?rd.id:null);
        }
    }
    function declare(kind,planetIds,rebelDiamondId){
        const w=W(),main=PLANETS[planetIds[0]];if(!main)return null;
        const rd=rebelDiamondId?byId(rebelDiamondId):null;
        const enemyName=kind==='bio'?'os nativos de '+main.shortName:rd?'as rebeldes de '+rd.name:'a resistência rebelde';
        const killerName=kind==='bio'?'pelos nativos de '+main.shortName:rd?'pelas rebeldes de '+rd.name:'pela resistência rebelde';
        const war={id:'war'+(w.nextId++),kind,planets:planetIds.slice(),title:kind==='bio'?'Guerra contra os nativos de '+main.shortName:'Guerra civil'+(rd?' contra '+rd.name:''),
            enemyName,killerName,front:50,stance:'defend',commanderId:null,fallen:null,startedAt:now(),eon:typeof imperialCalendar==='function'?imperialCalendar().eon:null,
            rebelDiamondId:rebelDiamondId||null,plan:0,squad:null,fusion:null,battles:0,losses:{poofed:0,shattered:0,enemy:0},log:[],ratio:.5};
        w.active.push(war);if(window.gempireEvent)gempireEvent('war',planetIds[0],{warId:war.id,warKind:kind,enemy:enemyName});
        wlog(war,'A guerra começou: '+enemyName+' pegaram em armas.');
        chronicle(war.title,kind==='bio'?'A retaliação dos seres biológicos de '+main.shortName+' virou guerra aberta.':'A rebelião ganhou escala imperial em '+planetIds.map(id=>PLANETS[id]?.shortName).join(', ')+'.','Guerra declarada');
        notify('⚔ '+war.title+'! Defina a postura e quem comanda a frente.',true);
        if(window.GempireAristocracy&&GempireAristocracy.interrupt)GempireAristocracy.interrupt('rebels','a guerra em '+main.shortName);
        // Duras veem glória; gentis temem a matança.
        matriarchs().forEach(m=>{if(m.courtStatus!=='court')return;const t=toneOf(m),d=t==='harsh'?3:t==='gentle'?-3:0;if(d&&!(d<0&&window.diamondBallGrace&&diamondBallGrace(m)))m.loyalty=clamp((Number(m.loyalty)||0)+d);});
        refresh();return war;
    }

    // ------------------------------------------------------------ forças
    function shipsAt(p){return (state.shipFleet||[]).filter(s=>s&&s.planetId===p.id&&s.status!=='travelling'&&s.status!=='war_transit');}
    function warShips(war){return war.planets.reduce((a,id)=>a+shipsAt(PLANETS[id]||{}).filter(s=>s.type==='war').length,0);}
    function commanderPower(m){
        if(!m)return {flat:0,mult:1};
        const au=Number.isFinite(m.authority)?m.authority:50,t=toneOf(m);
        return {flat:(40+au*.8)*(t==='harsh'?1.3:t==='gentle'?.85:t==='cerebral'?1.1:1)+15*Math.min(4,typeof diamondWeaponsOf==='function'?diamondWeaponsOf(m.name):0),mult:1.2};
    }
    function empirePower(war){
        let f=0;
        war.planets.forEach(id=>{const p=PLANETS[id];if(!p)return;
            f+=window.GempireResistance?GempireResistance.garrison(p)+GempireResistance.deployedSoldiers(p)*1.3:0;
            f+=shipsAt(p).reduce((a,s)=>a+(SHIP_POWER[s.type]||0)*(Number.isFinite(s.hull)?Math.max(.2,s.hull/100):1),0);
            const st=structuresOf(p),wpn=typeof planetDiamondWeapons==='function'?planetDiamondWeapons(p):0;f+=(Number(st.defense_tower)||0)*12*(1+.25*wpn)+(Number(st.shield_generator)||0)*8;
        });
        const c=commanderPower(byId(war.commanderId)),hc=war.hcmd?hessPower(war.hcmd.rec):null;
        f+=fusionPower(war)+tfusionPower(war);
        if(window.GempireKinArms)f+=GempireKinArms.power(war);
        if(hc)return (f+hc.flat)*hc.mult*(Number(war.intelUntil)>now()?1.1:1);
        return (f+c.flat)*c.mult*(Number(war.intelUntil)>now()?1.1:1)*(window.GempireMoveset?GempireMoveset.mods(war):{enemy:1,empire:1,cas:1,risk:1,hold:1}).empire;
    }
    function enemyPower(war){
        if(war.kind==='bio'){
            const p=PLANETS[war.planets[0]],N=natives(p);if(!p||!N)return 0;
            const pop=Math.max(0,Number(p.organicLifePopulation)||0),hf=window.GempireXeno?GempireXeno.hostilityFactor(p):1;
            return (N.hostility*1.2+Math.log10(pop+1)*8*hf)*(window.GempireMoveset?GempireMoveset.mods(war):{enemy:1,empire:1,cas:1,risk:1,hold:1}).enemy;
        }
        let e=war.planets.reduce((a,id)=>{const p=PLANETS[id],r=p&&resistanceOf(p);return a+(r?r.strength*2.2+(window.GempireAttributes&&r.members>0?GempireAttributes.tactic(p,r,window.GempireResistance&&GempireResistance.fusions?GempireResistance.fusions(p):[]).eff:r.members)*1.5+(Number(p.offColors?.hidden)||0)+(window.GempireResistance&&GempireResistance.fusionPower?GempireResistance.fusionPower(p)*1.2:0):0);},0);
        const rd=byId(war.rebelDiamondId);if(rd&&rd.courtStatus==='rebel')e+=80;
        return e*(window.GempireMoveset?GempireMoveset.mods(war):{enemy:1,empire:1,cas:1,risk:1,hold:1}).enemy;
    }
    function stats(war){const F=empirePower(war),E=enemyPower(war);return {F,E,ratio:F/(F+E+1)};}

    // ------------------------------------------------------------ batalha
    function battle(war){
        const t=now(),S=STANCES[war.stance]||STANCES.defend;
        if(war.stance==='siege'&&!warShips(war))war.stance='defend';
        // A Diamante no comando luta com os golpes da cinese dela.
        if(window.GempireMoveset)GempireMoveset.onBattle(war,byId(war.commanderId));
        // Soldadas com armas de cinese golpeiam: algumas poofam o inimigo na hora.
        if(window.GempireKinArms)GempireKinArms.onBattle(war,wlog);
        const MV=window.GempireMoveset?GempireMoveset.mods(war):{enemy:1,empire:1,cas:1,risk:1,hold:1};
        const {F,E,ratio}=stats(war);war.ratio=ratio;war.battles++;
        // Guerra civil: cada batalha ensina os dois lados na arena em que as rebeldes lutam.
        if(war.kind!=='bio'&&window.GempireAttributes&&window.GempireResistance&&war.battles%6===0)war.planets.forEach(id=>{const p=PLANETS[id],r=p&&p.resistance;if(!r||!(r.members>0))return;const t=GempireAttributes.tactic(p,r,GempireResistance.fusions(p));war.tactic=t.tactic;const mc=Object.keys(r.memberCastes||{}).filter(k=>r.memberCastes[k]>0),attr=t.tactic==='choque'?'cmb':'cun';GempireAttributes.grow('empire',p.id,Object.keys(censusOf(p)),attr,.5);GempireAttributes.grow('rebels',p.id,mc,attr,.5);});
        let move=(ratio-.5)*12*S.move+(Math.random()*3-1.5);
        // Recuo: a postura segura a linha (o cerco orbital mais que todas) e, abaixo de 50%,
        // os defensores lutam no próprio terreno: a frente cede cada vez mais devagar.
        if(move<0){move*=(S.hold??1)*MV.hold;if(war.front<50)move*=.4+.6*war.front/50;}
        war.front=clamp(war.front+move);
        // Baixas imperiais: Gems poofadas; em campo inimigo podem ser estilhaçadas depois.
        const main=PLANETS[war.planets[Math.floor(Math.random()*war.planets.length)]];
        const enemyField=war.front<40,cas=Math.round(Math.min(12,E/45)*(1-ratio)*S.cas*(war.hcmd?.85:1)*MV.cas*(.6+Math.random()*.8));
        if(cas>0&&main&&window.GempireGemFate){const c=censusOf(main),caste=(Number(c.ruby)||0)>0&&Math.random()<.3?'ruby':'quartz';
            const n=GempireGemFate.poof(main,caste,Math.min(Number(c[caste])||0,cas),{reason:'Poofada na guerra',enemyField});war.losses.poofed+=n;if(window.GempireKinArms)GempireKinArms.lose(war,n);}
        if(war.front<35&&main&&window.GempireGemFate&&Math.random()<.3){const s=GempireGemFate.enemyShatter(main,.15,'Campo de batalha');if(s){war.losses.shattered+=s;wlog(war,s+' Gem(s) caídas foram estilhaçadas pelo inimigo.');}}
        // Desgaste do inimigo.
        const attr=Math.min(8,F/60)*ratio*S.attr*(.6+Math.random()*.8);
        war.losses.enemy+=attr;
        if(war.kind==='bio'){const p=PLANETS[war.planets[0]],N=natives(p);if(N)N.hostility=clamp(N.hostility-attr*.6);if(p&&war.stance==='offensive')p.organicLifePopulation=Math.round((Number(p.organicLifePopulation)||0)*.995);
            if(war.front<30&&p&&window.GempireDisasters&&Math.random()<.05){const lost=GempireDisasters.destroyStructures(p,1);if(lost.length)wlog(war,'Os nativos destruíram: '+lost.join(', ')+'.');}
            if(N&&N.hostility<70)N.hostility=Math.min(70,N.hostility+.5); // a guerra mantém a fúria viva até acabar
        }else war.planets.forEach(id=>{const p=PLANETS[id];if(!p||!window.GempireResistance)return;const r=resistanceOf(p);
            if(war.front<30)bumpRes(p,1);else GempireResistance.reduce(p,attr/war.planets.length);
            if(r.strength<20)r.strength=20; // a guerra só termina na frente
        });
        fleetBattle(war,ratio);
        // Galaxy Warp na frente pode ser derrubado quando a linha cede.
        war.planets.forEach(id=>{const p=PLANETS[id];if(p&&p.galaxyWarpBuilt&&war.front<55&&Math.random()<.015+(55-war.front)/55*.05)destroyWarp(war,p);});
        // Sem Warp, ou com reforços viajando de nave, o inimigo ganha tempo: se recupera e planeja emboscadas.
        const shipping=W().reinforcements.some(r=>r.warId===war.id&&(r.via==='ship'||r.via==='fleet')),warpDown=war.planets.some(id=>PLANETS[id]&&!PLANETS[id].galaxyWarpBuilt);
        if(shipping||warpDown){const k=shipping?1:.35;war.plan=clamp((Number(war.plan)||0)+6*k);war.front=clamp(war.front-.4*k);
            if(war.kind==='bio'){const N=natives(PLANETS[war.planets[0]]);if(N)N.hostility=clamp(N.hostility+.8*k);}else war.planets.forEach(id=>bumpRes(PLANETS[id],.8*k));}
        // A fusão Rubi pode ser poofada: todas as Rubis que a formam caem juntas.
        autoFusions(war);
        if(war.fusion&&Math.random()<.10*(1-ratio)*S.risk*(war.fusion.coord?.7:1)){const fp=PLANETS[war.fusion.planetId];const n=fp&&window.GempireGemFate?GempireGemFate.poof(fp,'ruby',Math.min(war.fusion.n,rubiesAt(fp)),{reason:'Fusão Rubi poofada',enemyField:war.front<40}):0;war.losses.poofed+=n;war.fusion=null;war.fusionCd=now()+60000;if(n){wlog(war,'A fusão Rubi foi poofada: '+n+' Rubis caíram de uma vez.');notify('A fusão Rubi foi poofada!',true);}}
        if(war.tfusion&&war.tfusion.until>now()&&Math.random()<.08*(1-ratio)*S.risk){const fp=PLANETS[war.tfusion.planetId];const n=fp&&window.GempireGemFate?GempireGemFate.poof(fp,'topaz',Math.min(war.tfusion.n,topazAt(fp)),{reason:'Fusão Topázio poofada',enemyField:war.front<40}):0;war.losses.poofed+=n;war.tfusion=null;if(n){wlog(war,'A fusão Topázio foi poofada: '+n+' Topázios caíram juntas.');notify('A fusão Topázio foi poofada!',true);}}
        if(war.tfusion&&war.tfusion.until<=now())war.tfusion=null;
        // Aristocratas sem escolta completa são alvos.
        war.planets.forEach(id=>{const p=PLANETS[id];if(!p)return;const e=escort(p);if(e.nobles&&e.coverage<1&&Math.random()<(1-e.coverage)*.08&&window.GempireDisasters){const hit=GempireDisasters.hitGems(p,1,.2,NOBLE_CASTES);if(hit.poofed||hit.shattered){war.losses.poofed+=hit.poofed;war.losses.shattered+=hit.shattered;wlog(war,'Uma aristocrata sem escolta foi atingida em '+p.shortName+(hit.shattered?' e estilhaçada':'')+'.');}}});
        commanderRisk(war);
        // Penalidades depois do choque (Warp caído, reforços em trânsito) não podem prender a guerra em 99,9%.
        if(war.front>=99.5)end(war,'victory');else if(war.front<=.5)end(war,'defeat');
    }
    function commanderRisk(war){
        const S=STANCES[war.stance]||STANCES.defend,m=byId(war.commanderId);
        if(war.hcmd&&war.front<45){
            const risk=(.012+Math.max(0,45-war.front)/45*.05)*S.risk*.9;
            if(Math.random()<risk){const h=war.hcmd;war.hcmd=null;war.fallen={hess:true,rec:h.rec,from:h.from,since:h.since,name:hessName(h.rec),at:now()};
                wlog(war,'A general '+hessName(h.rec)+' foi poofada em combate. A gema dela está no campo.');
                chronicle('General caída: '+hessName(h.rec),'A Hessonita que comandava a frente contra '+war.enemyName+' foi poofada em combate.','General poofada');
                notify('⚠ A general '+hessName(h.rec)+' foi poofada na frente! Recupere a frente ou resgate a gema.',true);}
        }
        if(war.fallen&&war.fallen.hess){
            const f=war.fallen;
            if(war.front>=45){wlog(war,'As tropas recuperaram o campo e a gema da general '+f.name+'.');returnHess(war,f,'resgatada');war.fallen=null;return;}
            if(war.front<30&&Math.random()<.06){killHess(war,f);return;}
            // Reformada, ela escapa sozinha, a não ser que o inimigo domine o campo.
            if(now()-(f.at||0)>420000){if(war.front<30&&Math.random()<.5)killHess(war,f);else{wlog(war,'A general '+f.name+' se reformou e escapou do campo.');returnHess(war,f,'reformada');war.fallen=null;}}
            return;
        }
        if(m&&war.front<45){
            const fp=PLANETS[war.planets[0]],guarded=diamondGuarded(fp,m.id);
            const risk=(.012+Math.max(0,45-war.front)/45*.05)*S.risk*(toneOf(m)==='gentle'?.8:1)*(guarded?.6:1)*(window.GempireMoveset?GempireMoveset.mods(war).risk:1);
            // A dupla de Topázios se funde e recebe o golpe no lugar da Diamante.
            if(Math.random()<risk&&guarded&&Math.random()<.6){const n=window.GempireGemFate?GempireGemFate.poof(fp,'topaz',TOPAZ_PAIR,{reason:'Protegendo '+m.name,enemyField:war.front<40}):0;war.losses.poofed+=n;wlog(war,'As Topázios de '+m.name+' se fundiram e receberam o golpe por ela ('+n+' poofada(s)).');notify('As Topázios salvaram '+m.name+'!');}
            else if(Math.random()<risk){
                m.prevStatus='court';m.courtStatus='poofed';m.poofCause='Caiu em combate em '+(PLANETS[war.planets[0]]?.shortName||'campo');m.reformAt=now()+(420+Math.random()*240)*1000;
                war.fallen={id:m.id,name:m.name};war.commanderId=null;
                wlog(war,m.name+' foi poofada em combate. A gema dela está no campo de batalha.');
                chronicle(m.name+' caiu em combate',m.name+' foi poofada lutando contra '+war.enemyName+'. A gema ficou no campo.','Diamante poofada');
                notify('⚠ '+m.name+' foi poofada na frente! Recupere a frente ou resgate a gema.',true);
            }
        }
        const f=war.fallen;if(!f)return;const fm=byId(f.id);
        if(!fm){war.fallen=null;return;}
        if(fm.courtStatus!=='poofed'){
            // Reformou-se: se o inimigo domina o campo, metade das vezes é estilhaçada antes de escapar.
            if(war.front<30&&Math.random()<.5)kill(war,fm);else{wlog(war,fm.name+' se reformou e escapou do campo.');war.fallen=null;}
            return;
        }
        if(war.front>=45){wlog(war,'As tropas recuperaram o campo e resgataram a gema de '+fm.name+'.');notify('A gema de '+fm.name+' foi resgatada.');war.fallen=null;return;}
        if(war.front<30&&Math.random()<.06)kill(war,fm);
    }
    // ------------------------------------------------------------ Hessonitas no comando
    // Uma general Hessonita escolhida pelo nome deixa a colônia dela e vai para a frente. A força vem
    // da ficha (Combate, Astúcia, Destreza e rank); as formações dela reduzem as baixas em 15%.
    // Caída, a gema fica no campo como a de uma Diamante, mas a morte dela não abre a Era do Luto.
    const RANKF={S:1.15,A:1.05,B:1,C:.92,D:.85,E:.8};
    function hessName(g){return g?(window.GempireRoster?GempireRoster.fullName(g):'Hessonita'):'Hessonita';}
    function hessPower(g){if(!g)return {flat:0,mult:1};const a=g.a||[0,0,0,0,0];return {flat:(20+a[4]*1.1+a[3]*.7+a[2]*.2)*(RANKF[g.r]||1),mult:1.1};}
    function hessCandidates(){
        if(!window.GempireRoster)return [];
        return GempireRoster._all().filter(e=>e.pid&&e.g.c==='hessonite'&&PLANETS[e.pid]?.colonized&&(Number(censusOf(PLANETS[e.pid]).hessonite)||0)>0)
            .map(e=>({e,pw:hessPower(e.g).flat})).sort((a,b)=>(b.e.g.f?1:0)-(a.e.g.f?1:0)||b.pw-a.pw);
    }
    function assignHess(id,gemId){
        const war=find(id);if(!war)return;
        if(war.commanderId||war.hcmd){notify('A frente já tem comando. Chame-o de volta antes.',true);return;}
        const c=hessCandidates().find(x=>x.e.g.id===Number(gemId));if(!c){notify('Essa Hessonita não está disponível.',true);return;}
        const p=PLANETS[c.e.pid],rec=GempireRoster.take(p,c.e.g.id);if(!rec)return;
        addGems(p,'hessonite',-1);war.hcmd={rec,from:p.id,since:war.battles};
        wlog(war,'A general '+hessName(rec)+' (Combate '+rec.a[4]+', Astúcia '+rec.a[3]+') saiu de '+p.shortName+' e assumiu a frente.');
        notify(hessName(rec)+' assumiu o comando da frente.');refresh();
    }
    // Volta à colônia de origem (ou à frente, se a origem não existir mais). Cada guerra ensina Combate.
    function returnHess(war,h,how){
        const p=PLANETS[h.from]&&PLANETS[h.from].colonized?PLANETS[h.from]:PLANETS[war.planets[0]];if(!p||!h.rec)return;
        // Só aprende quem lutou: pelo menos 6 combates no comando (1 minuto).
        const fought=war.battles-(Number(h.since)||0);if(fought>=6)h.rec.a[4]+=Math.min(6,1+Math.floor(fought/15));
        addGems(p,'hessonite',1);GempireRoster.put(p,h.rec);
    }
    function recallHess(id){const war=find(id);if(!war||!war.hcmd)return;const h=war.hcmd;war.hcmd=null;returnHess(war,h);wlog(war,'A general '+hessName(h.rec)+' voltou a '+(PLANETS[h.from]?.shortName||'sua colônia')+'.');refresh();}
    function killHess(war,f){
        war.fallen=null;if(window.GempireGemFate)GempireGemFate.stats().shattered+=1;war.losses.shattered+=1;
        wlog(war,'A general '+f.name+' foi estilhaçada '+(war.killerName||'pelo inimigo')+'.');
        chronicle('General estilhaçada: '+f.name,'A gema da Hessonita foi estilhaçada '+(war.killerName||'pelo inimigo')+' no campo de batalha.','General perdida');
        notify('A general '+f.name+' foi estilhaçada.',true);war.front=clamp(war.front-5);
    }
    function kill(war,m){
        war.fallen=null;const killer=war.killerName||('pelo inimigo');
        if(window.GempireCourt&&GempireCourt.shatterDiamond)GempireCourt.shatterDiamond(m.id,{killer});
        wlog(war,m.name+' foi estilhaçada '+killer+'.');
        war.kind==='rebel'?war.planets.forEach(id=>bumpRes(PLANETS[id],10)):(()=>{const N=natives(PLANETS[war.planets[0]]);if(N)N.hostility=clamp(N.hostility+10);})();
        war.front=clamp(war.front-10);
    }

    // ------------------------------------------------------------ fim da guerra
    function end(war,result){
        const w=W(),t=now(),main=PLANETS[war.planets[0]],cmd=byId(war.commanderId);
        w.active=w.active.filter(x=>x!==war);
        if(war.squad){const sp=PLANETS[war.squad.planetId];if(sp)addGems(sp,'ruby',SQUAD);const sh=war.squad.shipId&&(state.shipFleet||[]).find(x=>x.id===war.squad.shipId);if(sh){sh.status='orbital';sh.warTarget=null;}war.squad=null;}war.fusion=null;war.tfusion=null;
        if(war.fallen&&war.fallen.hess){const f=war.fallen;if(result==='defeat'&&Math.random()<.6)killHess(war,f);else{returnHess(war,f);wlog(war,'A gema da general '+f.name+' foi recolhida.');}war.fallen=null;}
        if(war.fallen){const fm=byId(war.fallen.id);if(fm&&result==='defeat'&&Math.random()<.6)kill(war,fm);else if(fm)wlog(war,'A gema de '+fm.name+' foi recolhida.');war.fallen=null;}
        if(war.hcmd){const h=war.hcmd;war.hcmd=null;returnHess(war,h);if(result==='victory')chronicle('General vitoriosa: '+hessName(h.rec),'Comandou a vitória contra '+war.enemyName+' e voltou a '+(PLANETS[h.from]?.shortName||'sua colônia')+' com mais experiência de combate.','Combate '+h.rec.a[4]);}
        let summary='';
        if(result==='victory'){
            if(war.kind==='bio'){const N=natives(main);if(N){N.hostility=0;N.truceUntil=t+60*60000;}if(main)main.organicLifePopulation=Math.round((Number(main.organicLifePopulation)||0)*.75);summary='Os nativos foram subjugados: 60 min de paz forçada, população nativa −25%.';}
            else{war.planets.forEach(id=>{const p=PLANETS[id];if(p&&window.GempireResistance)GempireResistance.reduce(p,60,'Derrotada na guerra civil');});
                if(window.GempireTemperament)war.planets.forEach(id=>{const p=PLANETS[id];if(p)GempireTemperament.onRebelsLost(p,12,true);});
                war.planets.forEach(id=>{const p=PLANETS[id];if(p&&window.GempireResistance&&GempireResistance.breakFusions)GempireResistance.breakFusions(p,1,'foram poofadas e se desfizeram');});
                const rd=byId(war.rebelDiamondId);if(rd&&rd.courtStatus==='rebel'){rd.prevStatus='rebel';rd.courtStatus='poofed';rd.poofCause='Derrotada na guerra civil';rd.reformAt=t+600000;summary=rd.name+' foi derrotada e poofada: decida na Corte se ela será embolhada. ';}
                summary+='A resistência perdeu 60 de força em todas as frentes.';}
            if(cmd){cmd.authority=clamp((Number.isFinite(cmd.authority)?cmd.authority:50)+10);cmd.loyalty=clamp((Number(cmd.loyalty)||0)+5);}
            if(window.GempireAristocracy&&GempireAristocracy.occasion)GempireAristocracy.occasion('combat',main?.id,[cmd?cmd.id:null],'Vitória: '+war.title);
            matriarchs().forEach(m=>{if(m.courtStatus==='court'&&toneOf(m)==='harsh')m.loyalty=clamp((Number(m.loyalty)||0)+3);});
            chronicle('Vitória: '+war.title,summary,'Guerra vencida');notify('Vitória! '+war.title+' terminou.');
        }else if(result==='defeat'){
            if(war.kind==='bio'){if(main){main.warOccupiedUntil=t+15*60000;if(window.GempireDisasters){const lost=GempireDisasters.destroyStructures(main,2);if(lost.length)summary='Destruídas: '+lost.join(', ')+'. ';}const N=natives(main);if(N)N.hostility=60;}summary+=(main?.shortName||'A colônia')+' ficou sitiada por 15 min: produção a 30%.';}
            else{war.planets.forEach(id=>{const r=resistanceOf(PLANETS[id]);if(r)r.strength=Math.max(r.strength,PLANETS[id]?.id==='homeworld'?79:85);});Object.values(PLANETS).forEach(p=>{if(p.colonized)p.dissent=Math.min(100,(Number(p.dissent)||0)+15);});summary='Os rebeldes dominaram as frentes e a dissidência explodiu no Império.';}
            if(cmd)cmd.authority=clamp((Number.isFinite(cmd.authority)?cmd.authority:50)-12);
            matriarchs().forEach(m=>{if(m.courtStatus==='court')m.loyalty=clamp((Number(m.loyalty)||0)-4);});
            chronicle('Derrota: '+war.title,summary,'Guerra perdida');notify('Derrota: '+war.title+'.',true);
        }else{
            summary=war.kind==='bio'?'Tratado de paz com os nativos: 45 min de trégua.':'Armistício com os rebeldes: 20 min de trégua e −20 de força rebelde.';
            chronicle('Paz: '+war.title,summary,'Paz negociada');notify('Paz firmada: '+war.title+'.');
        }
        w.cooldowns[war.kind==='bio'?'bio:'+war.planets[0]:'rebel']=t+20*60000;
        w.history.unshift({title:war.title,kind:war.kind,result,battles:war.battles,losses:war.losses,commander:cmd?cmd.name:null,endedAt:t,eon:typeof imperialCalendar==='function'?imperialCalendar().eon:null,summary});
        w.history.length=Math.min(w.history.length,8);
        refresh();
    }

    // ------------------------------------------------------------ ordens
    function find(id){return W().active.find(x=>x.id===id)||null;}
    function setStance(id,stance){const war=find(id);if(!war||!STANCES[stance])return;if(stance==='siege'&&!warShips(war)){notify('O cerco exige uma Nave de Guerra em órbita de um planeta da frente.',true);return;}war.stance=stance;wlog(war,'Postura: '+STANCES[stance].label+'.');refresh();}
    function commanders(){return matriarchs().filter(m=>m.courtStatus==='court'&&!(Number(m.isolatedUntil)>now())&&!(state.court?.missions||[]).some(x=>x.ownerId===m.id)&&!W().active.some(w=>w.commanderId===m.id));}
    function assign(id,mid){
        const war=find(id);if(!war)return;
        if(!mid){if(war.commanderId){const m=byId(war.commanderId);wlog(war,(m?m.name:'A comandante')+' voltou à Corte.');}war.commanderId=null;refresh();return;}
        if(war.hcmd){notify('Uma general Hessonita comanda a frente. Chame-a de volta antes.',true);return;}
        const m=byId(mid);if(!m||!commanders().includes(m)){notify('Essa Diamante não pode ir à frente agora.',true);return;}
        war.commanderId=m.id;wlog(war,m.name+' assumiu o comando da frente.');
        const t=toneOf(m);if(t==='harsh')m.loyalty=clamp((Number(m.loyalty)||0)+3);else if(t==='gentle'&&!(window.diamondBallGrace&&diamondBallGrace(m)))m.loyalty=clamp((Number(m.loyalty)||0)-2);
        notify(m.name+' foi à frente da '+war.title.toLowerCase()+'.');refresh();
    }
    // ------------------------------------------------------------ reforços
    // Reforços não custam materiais: custam as próprias Gems, que podem morrer na chegada.
    // Pelo Galaxy Warp chegam quase na hora; sem Warp só por Nave de Guerra, e durante a
    // viagem o inimigo se reorganiza e prepara uma emboscada para o desembarque.
    const setCensusOf=(p,c)=>{if(p.id===activeId())state.census=c;else ensurePlanetEconomy(p,false).census=c;};
    function addGems(p,caste,n){const c=Object.assign({},censusOf(p));c[caste]=Math.max(0,(Number(c[caste])||0)+n);setCensusOf(p,c);}
    function shatterGems(p,caste,n){n=Math.min(n,Math.floor(Number(censusOf(p)[caste])||0));if(n<=0)return 0;addGems(p,caste,-n);if(window.GempireGemFate)GempireGemFate.stats().shattered+=n;if(window.GempireOffColors)GempireOffColors.sync(p);try{window.dispatchEvent(new CustomEvent('gempire-gem-fate',{detail:{planet:p.id,caste:caste,n:n,kind:'shatter'}}));}catch(e){}return n;}
    const freeQuartz=p=>Math.max(0,(Number(censusOf(p).quartz)||0)-(p.id==='homeworld'?20:8));
    function warShipsIdleAt(p){return (state.shipFleet||[]).filter(s=>s&&s.type==='war'&&s.status==='orbital'&&s.planetId===p.id);}
    function routes(war){
        const target=PLANETS[war.planets[0]],out=[];if(!target)return out;
        Object.values(PLANETS).filter(p=>p.colonized&&!war.planets.includes(p.id)&&!warOn(p.id)).forEach(p=>{
            const q=freeQuartz(p);if(q<5)return;
            if(p.galaxyWarpBuilt&&target.galaxyWarpBuilt)out.push({via:'warp',from:p.id,n:Math.min(30,q),secs:15});
            const ship=warShipsIdleAt(p)[0];
            if(ship)out.push({via:'ship',from:p.id,shipId:ship.id,n:Math.min(Number(ship.capacity)||50,q),secs:typeof getSpaceTravelSeconds==='function'?getSpaceTravelSeconds(p.id,target.id):180});
        });
        return out.sort((a,b)=>(a.via==='warp'?0:1)-(b.via==='warp'?0:1)||b.n-a.n);
    }
    function reinforce(id,via){
        const war=find(id);if(!war)return;const w=W();
        if(w.reinforcements.some(r=>r.warId===id&&r.via===(via||'warp'))){notify('Já há reforços a caminho por essa rota.',true);return;}
        const all=routes(war),r=all.find(x=>!via||x.via===via);
        if(!r){notify(via==='ship'?'Nenhuma Nave de Guerra em órbita de uma colônia em paz com Quartzos livres.':!PLANETS[war.planets[0]]?.galaxyWarpBuilt?'O Galaxy Warp da frente foi destruído: envie os reforços numa Nave de Guerra.':'Nenhuma colônia em paz tem Quartzos livres ligados por Galaxy Warp.',true);return;}
        const src=PLANETS[r.from];addGems(src,'quartz',-r.n);
        if(r.via==='ship'){const ship=(state.shipFleet||[]).find(x=>x.id===r.shipId);if(ship){ship.status='war_transit';ship.warTarget=war.planets[0];}}
        w.reinforcements.push({warId:id,via:r.via,from:r.from,to:war.planets[0],n:r.n,shipId:r.shipId||null,eta:now()+r.secs*1000});
        wlog(war,r.n+' Quartzos partiram de '+src.shortName+(r.via==='warp'?' pelo Galaxy Warp.':' numa Nave de Guerra ('+dur(r.secs)+' de viagem). O inimigo vai usar esse tempo.'));
        notify(r.n+' Quartzos a caminho da frente'+(r.via==='ship'?' por nave.':' pelo Warp.'));refresh();
    }
    function arriveReinforcements(){
        const w=W(),t=now();
        w.reinforcements=w.reinforcements.filter(r=>{
            const war=find(r.warId),p=PLANETS[r.to];
            // Warp destruído no meio da travessia: as Gems voltam à origem.
            if(r.via==='warp'&&p&&!p.galaxyWarpBuilt){const src=PLANETS[r.from];if(src)addGems(src,'quartz',r.n);if(war)wlog(war,'O Warp caiu durante a travessia: os reforços voltaram a '+(src?.shortName||'origem')+'.');return false;}
            if(r.eta>t)return true;
            if(r.via==='fleet'){if(p)landFleet(r,war,p);return false;}
            const ship=r.shipId?(state.shipFleet||[]).find(x=>x.id===r.shipId):null;
            if(ship){ship.status='orbital';ship.planetId=r.to;ship.warTarget=null;}
            if(!p)return false;
            addGems(p,'quartz',r.n);
            if(!war)return false;
            // Desembarque sob fogo: pelo Warp, só quando a frente está perdida; por nave, a emboscada preparada.
            let dead=0,poofed=0;
            if(r.via==='warp'&&war.front<40){dead=shatterGems(p,'quartz',Math.round(r.n*(40-war.front)/40*.15));}
            if(r.via==='ship'&&war.plan>5){const hit=Math.round(r.n*war.plan/100*.4);dead=shatterGems(p,'quartz',Math.round(hit*.3));poofed=window.GempireGemFate?GempireGemFate.poof(p,'quartz',hit-dead,{reason:'Emboscada no desembarque',enemyField:war.front<40}):0;war.losses.poofed+=poofed;war.plan=Math.max(0,war.plan-40);}
            war.losses.shattered+=dead;
            wlog(war,r.n+' Quartzos chegaram'+(r.via==='ship'?' de nave':' pelo Warp')+(dead||poofed?': '+(poofed?poofed+' poofada(s)':'')+(dead&&poofed?', ':'')+(dead?dead+' estilhaçada(s) no desembarque':''):'')+'.');
            if(dead)notify(dead+' reforço(s) morreram no desembarque em '+p.shortName+'.',true);
            return false;});
    }
    // ------------------------------------------------------------ frota de guerra
    // Naves armadas em órbita da frente disparam a cada combate. O inimigo responde
    // contra os cascos: uma nave a 0% é destruída (a Nave Diamante só fica avariada).
    // Longe da guerra, as naves se reparam (mais rápido com um Estaleiro).
    const CANNONS={
        war:{n:4,dmg:9,armor:100,label:'4 canhões de energia pesados'},
        elite:{n:2,dmg:5,armor:70,label:'2 canhões de energia leves'},
        excursion:{n:1,dmg:3,armor:50,label:'1 canhão de baixa potência'},
        diamond:{n:6,dmg:12,armor:160,label:'baterias colossais'}
    };
    const TROOPS=['quartz','ruby','topaz','agate'];
    const SENDABLE=new Set(['war','elite','excursion']);
    const hullOf=s=>{if(!Number.isFinite(s.hull))s.hull=100;return s.hull;};
    const passengersOf=s=>typeof getShipPassengerCount==='function'?getShipPassengerCount(s):0;
    function frontShips(war){return war.planets.flatMap(id=>PLANETS[id]?shipsAt(PLANETS[id]):[]);}
    function armedAtFront(war){return frontShips(war).filter(s=>CANNONS[s.type]&&hullOf(s)>0);}
    function shipVolley(s){const c=CANNONS[s.type];return c?c.n*c.dmg*hullOf(s)/100:0;}
    function volleyOf(war){return armedAtFront(war).reduce((a,s)=>a+shipVolley(s),0);}
    function loseShip(war,s){
        if(passengersOf(s)){s.hull=1;return;}
        state.shipFleet=(state.shipFleet||[]).filter(x=>x!==s);state.ships=Math.max(0,(Number(state.ships)||0)-1);
        wlog(war,'💥 '+s.name+' foi derrubada em órbita de '+(PLANETS[s.planetId]?.shortName||'?')+'.');
        notify(s.name+' foi destruída na guerra!',true);chronicle('Nave perdida: '+s.name,'Derrubada pelo fogo de '+war.enemyName+'.','−1 nave');
    }
    function fleetBattle(war,ratio){
        const ships=armedAtFront(war);if(!ships.length){war.lastVolley=null;return;}
        const siege=war.stance==='siege',v=volleyOf(war)*(siege?1.5:1)*(.7+Math.random()*.6),notes=[];
        war.losses.enemy+=v*.1;
        if(war.kind==='bio'){
            const p=PLANETS[war.planets[0]],N=natives(p);if(N)N.hostility=clamp(N.hostility-v*.035);
            if(p)p.organicLifePopulation=Math.round((Number(p.organicLifePopulation)||0)*(1-Math.min(.01,v/20000)));
        }else war.planets.forEach(id=>{const p=PLANETS[id];if(!p||!window.GempireResistance)return;
            GempireResistance.reduce(p,v*.03/war.planets.length);const r=resistanceOf(p);
            if(r&&r.members>0&&Math.random()<Math.min(.4,v/200)){const fallen=GempireResistance.takeMembers(p,1);if(window.GempireGemFate&&fallen&&Object.keys(fallen).length)GempireGemFate.poofRebels(p,fallen,'Atingida pelos canhões');notes.push('uma rebelde poofada em '+p.shortName);}
            const wl=window.GempireArmory?GempireArmory.bomb(p,v):0;if(wl)notes.push(wl+' arma(s) destruída(s) nas forjas de '+p.shortName);
            if(r&&r.strength<20)r.strength=20;
        });
        war.front=clamp(war.front+Math.min(1.5,v/70));
        // Fogo antiaéreo: arcos, armas rebeldes ou a fúria dos nativos contra os cascos.
        const armed=war.kind==='bio'?0:Math.max(0,...war.planets.map(id=>window.GempireArmory&&PLANETS[id]?GempireArmory.armedShare(PLANETS[id]):0));
        ships.forEach(s=>{const c=CANNONS[s.type],ch=(1-ratio)*.16*(war.front<40?1.5:1)*(war.kind==='bio'?.5:1)*(siege?.6:1);if(Math.random()>=ch)return;
            s.hull=Math.max(0,hullOf(s)-(4+Math.random()*8)*(1+armed*.5)*100/c.armor);
            if(s.type==='diamond'&&s.hull<10)s.hull=10;
            if(s.hull<=0)loseShip(war,s);
            else if(s.hull<30&&!s.warnedHull){s.warnedHull=true;wlog(war,s.name+' está muito avariada ('+Math.round(s.hull)+'%). Retire-a da frente para reparos.');}
        });
        war.lastVolley={dmg:Math.round(v),ships:ships.length,note:notes.join(' · '),at:now()};
    }
    function repairShips(sec){
        (state.shipFleet||[]).forEach(s=>{if(!s||s.status!=='orbital'||!Number.isFinite(s.hull)||s.hull>=100)return;const p=PLANETS[s.planetId];if(!p||warOn(p.id))return;
            s.hull=Math.min(100,s.hull+sec*((Number(structuresOf(p).shipyard)||0)>0?.5:.12));if(s.hull>=30)s.warnedHull=false;});
    }
    // Envio de uma nave armada à frente, com tropas escolhidas.
    const fleetForm={};
    function form(war){const f=fleetForm[war.id]=fleetForm[war.id]||{ship:'',troops:{}};return f;}
    function reserveOf(p,c){return c==='quartz'?(p.id==='homeworld'?20:8):0;}
    function freeTroops(p,c){return Math.max(0,Math.floor(Number(censusOf(p)[c])||0)-reserveOf(p,c));}
    function frontCandidates(war){
        return (state.shipFleet||[]).filter(s=>s&&SENDABLE.has(s.type)&&s.status==='orbital'&&!passengersOf(s)&&PLANETS[s.planetId]&&PLANETS[s.planetId].colonized&&!warOn(s.planetId)&&hullOf(s)>20)
            .sort((a,b)=>(a.type==='war'?0:1)-(b.type==='war'?0:1)||hullOf(b)-hullOf(a));
    }
    function setForm(id,key,val){const war=find(id);if(!war)return;const f=form(war);if(key==='ship'){f.ship=String(val||'');f.troops={};}else if(TROOPS.includes(key))f.troops[key]=Math.max(0,Math.floor(Number(val)||0));}
    function sendToFront(id){
        const war=find(id);if(!war)return;const f=form(war),ship=frontCandidates(war).find(s=>s.id===f.ship);
        if(!ship){notify('Escolha uma nave armada em órbita de uma colônia em paz.',true);return;}
        const src=PLANETS[ship.planetId],target=PLANETS[war.planets[0]];if(!src||!target)return;
        const key='front-'+war.id,picked=window.GempireRoster?GempireRoster.mergePicks(key,{}):{};
        const troops={};TROOPS.forEach(c=>{const n=Math.max(Number(f.troops[c])||0,Number(picked[c])||0);if(n>0)troops[c]=Math.min(n,freeTroops(src,c));});
        const total=Object.values(troops).reduce((a,b)=>a+b,0),cap=Number(ship.capacity)||0;
        if(total>cap){notify('A '+ship.name+' leva no máximo '+cap+' Gems ('+total+' escolhidas).',true);return;}
        Object.entries(troops).forEach(([c,n])=>addGems(src,c,-n));
        const roster=window.GempireRoster&&total?GempireRoster.embark(src,troops,key):[];
        const secs=typeof getSpaceTravelSeconds==='function'?getSpaceTravelSeconds(src.id,target.id):180;
        ship.status='war_transit';ship.warTarget=target.id;ship.warHome=src.id;
        W().reinforcements.push({warId:war.id,via:'fleet',from:src.id,to:target.id,troops,roster,n:total,shipId:ship.id,eta:now()+secs*1000});
        delete fleetForm[war.id];
        wlog(war,ship.name+' partiu de '+src.shortName+' para a frente'+(total?' com '+troopText(troops):' sem tropas')+' ('+dur(secs)+'). O inimigo vai usar esse tempo.');
        notify(ship.name+' a caminho da frente.');rerender();refresh();
    }
    function troopText(t){return Object.entries(t||{}).filter(([,n])=>n>0).map(([c,n])=>{const l=FOUNDING_GEM_DATA[c]?.label||c;return n+' '+(n>1&&!/s$/.test(l)?l+'s':l);}).join(', ');}
    function landFleet(r,war,p){
        const ship=(state.shipFleet||[]).find(x=>x.id===r.shipId);
        if(ship){ship.status='orbital';ship.planetId=r.to;ship.warTarget=null;}
        Object.entries(r.troops||{}).forEach(([c,n])=>addGems(p,c,n));
        if(window.GempireRoster&&r.roster&&r.roster.length)GempireRoster.arrive(p,r.roster);
        if(!war)return;
        let poofed=0,dead=0;
        if(war.plan>5){
            Object.entries(r.troops||{}).forEach(([c,n])=>{const hit=Math.round(n*war.plan/100*.4*(c==='topaz'?.6:1)),d=shatterGems(p,c,Math.round(hit*.3));dead+=d;poofed+=window.GempireGemFate?GempireGemFate.poof(p,c,hit-d,{reason:'Emboscada no desembarque',enemyField:war.front<40}):0;});
            if(ship){ship.hull=Math.max(5,hullOf(ship)-war.plan*.3*100/(CANNONS[ship.type]?.armor||100));}
            war.losses.poofed+=poofed;war.losses.shattered+=dead;war.plan=Math.max(0,war.plan-40);
        }
        wlog(war,(ship?ship.name:'A nave')+' chegou à frente'+(r.n?' com '+troopText(r.troops):'')+(dead||poofed?': emboscada no desembarque, '+poofed+' poofada(s)'+(dead?', '+dead+' estilhaçada(s)':''):'')+'. Os canhões entram em combate.');
        if(dead)notify(dead+' Gem(s) morreram no desembarque em '+p.shortName+'.',true);
    }
    function withdraw(shipId){
        const s=(state.shipFleet||[]).find(x=>x.id===shipId);if(!s||s.status!=='orbital')return;
        const home=[s.warHome,'homeworld',...Object.keys(PLANETS)].map(id=>PLANETS[id]).find(p=>p&&p.colonized&&!warOn(p.id)&&p.id!==s.planetId);
        if(!home){notify('Nenhuma colônia em paz para receber a nave.',true);return;}
        if(typeof sendFleetShip==='function')sendFleetShip(s.id,home.id,{});
        if(s.status==='travelling'){const war=warOn(s.planetId);if(war)wlog(war,s.name+' deixou a frente rumo a '+home.shortName+' para reparos.');}
        refresh();
    }
    function hullBar(v){const c=v>=60?'#6ee7b7':v>=30?'#f2cf86':'#fb7185';return '<span class="war-hull"><i style="width:'+clamp(v)+'%;background:'+c+'"></i></span>';}
    function fleetSection(war){
        const at=frontShips(war).filter(s=>CANNONS[s.type]||s.type==='ruby'),lv=war.lastVolley,f=form(war),cands=frontCandidates(war);
        let h='<div class="war-label">Frota de guerra</div>';
        if(at.length)h+=at.map(s=>{const c=CANNONS[s.type],hv=hullOf(s);return '<div class="war-ship"><span><b>'+esc(s.name)+'</b> · '+esc(PLANETS[s.planetId]?.shortName||'')+(c?'<small>'+esc(c.label)+' · salva '+fmt(shipVolley(s))+'</small>':'<small>sem armamento</small>')+'</span>'+hullBar(hv)+'<small class="war-hull-n">'+Math.round(hv)+'%</small>'+(s.status==='orbital'&&s.type!=='diamond'?'<button class="btn" onclick="GempireWar.withdraw(\''+s.id+'\')">Retirar</button>':'')+'</div>';}).join('');
        else h+='<small class="war-sub">Nenhuma nave armada em órbita da frente.</small>';
        if(lv)h+='<small class="war-sub">💥 Última salva: <b>'+fmt(lv.dmg)+'</b> de '+lv.ships+' nave(s)'+(war.stance==='siege'?' (cerco: ×1,5)':'')+(lv.note?' · '+esc(lv.note):'')+'</small>';
        const coming=W().reinforcements.filter(r=>r.warId===war.id&&r.via==='fleet');
        coming.forEach(r=>{const s=(state.shipFleet||[]).find(x=>x.id===r.shipId);h+='<small class="war-sub">🛸 '+esc(s?s.name:'Nave')+' chega em '+dur((r.eta-now())/1000)+(r.n?' com '+esc(troopText(r.troops)):'')+'</small>';});
        if(!cands.length){h+='<small class="war-sub">Para enviar naves à frente: Nave de Guerra, da Elite ou de Excursão em órbita de uma colônia em paz, com casco acima de 20% e sem passageiras.</small>';return h;}
        const ship=cands.find(s=>s.id===f.ship)||null,src=ship?PLANETS[ship.planetId]:null;
        h+='<details class="ui-more war-send"'+(f.open||ship?' open':'')+' ontoggle="GempireWar._fo(\''+war.id+'\',this.open)"><summary>🛸 Enviar nave com reforços ('+cands.length+' disponível'+(cands.length>1?'is':'')+')</summary><div class="gr-pick-scope">';
        h+='<label class="war-field"><span>Nave</span><select onchange="GempireWar.setForm(\''+war.id+'\',\'ship\',this.value);GempireWar.rerender()"><option value="">Escolha a nave…</option>'+cands.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===f.ship?' selected':'')+'>'+esc(s.name)+' · '+esc(PLANETS[s.planetId].shortName)+' · casco '+Math.round(hullOf(s))+'% · leva '+(Number(s.capacity)||0)+'</option>').join('')+'</select></label>';
        if(ship){
            h+='<div class="war-troops">'+TROOPS.map(c=>{const mx=Math.min(freeTroops(src,c),Number(ship.capacity)||0);return '<label class="war-field"><span>'+esc(FOUNDING_GEM_DATA[c]?.label||c)+' <small>('+fmt(freeTroops(src,c))+' livres)</small></span><input type="number" min="0" max="'+mx+'" data-gem-type="'+c+'" value="'+(Number(f.troops[c])||0)+'" '+(mx?'':'disabled')+' oninput="GempireWar.setForm(\''+war.id+'\',\''+c+'\',this.value)"></label>';}).join('')+'</div>';
            if(window.GempireRoster)h+=GempireRoster.picker('front-'+war.id,src.id,{only:TROOPS});
            const secs=typeof getSpaceTravelSeconds==='function'?getSpaceTravelSeconds(src.id,war.planets[0]):180;
            h+='<button class="btn btn-pink btn-block" onclick="GempireWar.sendToFront(\''+war.id+'\')">Enviar '+esc(ship.name)+' · '+dur(secs)+' de viagem</button><small class="war-sub">Os canhões disparam a cada combate e ajudam a segurar a linha; no cerco, disparam 50% mais. O inimigo atira de volta nos cascos. Durante a viagem ele prepara uma emboscada para o desembarque.</small>';
        }
        return h+'</div></details>';
    }
    function destroyWarp(war,p){
        p.galaxyWarpBuilt=false;if(window.gempireEvent)gempireEvent('warpLost',p.id,{warId:war.id,by:war.kind==='bio'?'os nativos':'os rebeldes'});const e=econ(p);if(e.structures)e.structures.galaxy_warp=0;if(p.structures)p.structures.galaxy_warp=0;
        wlog(war,(war.kind==='bio'?'Os nativos':'Os rebeldes')+' destruíram o Galaxy Warp de '+p.shortName+'. Reforços agora só por Nave de Guerra.');
        chronicle('Galaxy Warp destruído em '+p.shortName,(war.kind==='bio'?'Os nativos':'Os rebeldes')+' derrubaram o Warp: o teleporte de Gems para a frente foi cortado.','Warp perdido');
        notify('⚠ O Galaxy Warp de '+p.shortName+' foi destruído!',true);
    }
    // ------------------------------------------------------------ Rubis
    // Missões solo de Rubis exigem um esquadrão de 5. Rubis são as únicas Gems que podem se fundir.
    const SQUAD=5,SQUAD_SECS=30,FUSION_SECS=60,FUSION_CD=180;
    function rubiesAt(p){return Math.max(0,Math.floor(Number(censusOf(p).ruby)||0));}
    function rubyShipSource(war){
        const target=PLANETS[war.planets[0]];if(!target)return null;let best=null;
        (state.shipFleet||[]).filter(sh=>sh&&sh.type==='ruby'&&sh.status==='orbital').forEach(sh=>{const p=PLANETS[sh.planetId];if(!p||!p.colonized||war.planets.includes(p.id)||warOn(p.id)||rubiesAt(p)<SQUAD)return;
            const secs=typeof getSpaceTravelSeconds==='function'?getSpaceTravelSeconds(p.id,target.id,2.5):90;if(!best||secs<best.secs)best={p,ship:sh,secs};});
        return best;
    }
    function squadPlanet(war){return war.planets.map(id=>PLANETS[id]).find(p=>p&&rubiesAt(p)>=SQUAD)||null;}
    function squad(id,kind){
        const war=find(id);if(!war)return;
        if(war.squad){notify('Um esquadrão de Rubis já está em missão.',true);return;}
        if(kind==='rescue'&&!war.fallen){notify('Não há gema de Diamante caída para resgatar.',true);return;}
        let p=squadPlanet(war),ship=null,travel=0;
        // Sem 5 Rubis na frente, uma Nave Rubi em órbita de uma colônia em paz leva o esquadrão.
        if(!p){const src=rubyShipSource(war);if(src){p=src.p;ship=src.ship;travel=src.secs;}}
        if(!p){notify('Missões solo de Rubis exigem um esquadrão de '+SQUAD+' Rubis na frente, ou uma Nave Rubi em órbita de uma colônia em paz com 5 Rubis.',true);return;}
        if(ship){ship.status='war_transit';ship.warTarget=war.planets[0];}
        addGems(p,'ruby',-SQUAD);war.squad={kind,planetId:p.id,shipId:ship?ship.id:null,until:now()+(SQUAD_SECS+travel*2)*1000};
        if(ship)wlog(war,'A Nave Rubi decolou de '+p.shortName+' com o esquadrão ('+dur(travel)+' de viagem).');
        wlog(war,'Um esquadrão de 5 Rubis partiu '+(kind==='rescue'?'para resgatar a gema de '+war.fallen.name:'para se infiltrar e desfazer os planos inimigos')+'.');refresh();
    }
    function finishSquad(war){
        const sq=war.squad;if(!sq||sq.until>now())return;war.squad=null;const p=PLANETS[sq.planetId];
        if(sq.shipId){const sh=(state.shipFleet||[]).find(x=>x.id===sq.shipId);if(sh){sh.status='orbital';sh.planetId=sq.planetId;sh.warTarget=null;}}
        if(!p)return;
        // Resgate é furtivo: depende menos da frente que a infiltração (ainda assim, frente ruim pesa).
        const chance=sq.kind==='rescue'?clamp(.45+war.ratio*.4+(war.front-50)/300,.2,.92):clamp(.3+war.ratio*.55+(war.front-50)/200,.1,.92),ok=Math.random()<chance;
        const lost=ok?(Math.random()<.3?1:0):1+Math.floor(Math.random()*3),dead=ok?0:Math.round(lost*(war.front<35?.6:.25));
        addGems(p,'ruby',SQUAD-dead);
        const poofed=window.GempireGemFate&&lost-dead>0?GempireGemFate.poof(p,'ruby',lost-dead,{reason:'Missão do esquadrão Rubi',enemyField:!ok}):0;
        war.losses.poofed+=poofed;war.losses.shattered+=dead;if(dead&&window.GempireGemFate)GempireGemFate.stats().shattered+=dead;
        const toll=(poofed?poofed+' Rubi(s) poofada(s)':'')+(dead?(poofed?', ':'')+dead+' estilhaçada(s)':'');
        if(sq.kind==='rescue'&&!war.fallen){wlog(war,'O esquadrão Rubi voltou: a gema já tinha sido recuperada'+(toll?' ('+toll+')':'')+'.');}
        else if(sq.kind==='rescue'&&war.fallen&&war.fallen.hess){const f=war.fallen;
            if(ok){war.fallen=null;returnHess(war,f,'resgatada');wlog(war,'As Rubis resgataram a gema da general '+f.name+(toll?' ('+toll+')':'')+'.');notify('A general '+f.name+' foi resgatada pelas Rubis!');}
            else{wlog(war,'O resgate da general falhou'+(toll?' ('+toll+')':'')+'.');notify('O esquadrão Rubi não conseguiu resgatar a general.',true);if(war.front<30&&Math.random()<.25)killHess(war,f);}
        }else if(sq.kind==='rescue'){const fm=war.fallen&&byId(war.fallen.id);
            if(ok&&fm){war.fallen=null;wlog(war,'As Rubis resgataram a gema de '+fm.name+(toll?' ('+toll+')':'')+'.');notify('A gema de '+fm.name+' foi resgatada pelas Rubis!');}
            else{wlog(war,'O resgate falhou'+(toll?' ('+toll+')':'')+'.');notify('O esquadrão Rubi não conseguiu resgatar a gema.',true);if(fm&&war.front<30&&Math.random()<.25)kill(war,fm);}
        }else{
            if(ok){war.plan=0;war.intelUntil=now()+120000;wlog(war,'As Rubis desfizeram os planos inimigos: emboscadas desarmadas e +10% de força por 2 min'+(toll?' ('+toll+')':'')+'.');notify('Infiltração Rubi bem-sucedida.');}
            else{wlog(war,'A infiltração foi descoberta'+(toll?' ('+toll+')':'')+'.');notify('A infiltração Rubi foi descoberta.',true);}
        }
    }
    // Fusões imperiais: o comando é das Hessonitas. Rubis, mais fracas que um Quartzo, sempre se
    // fundem em combate (Ágatas e Hessonitas as coordenam); Topázios só se fundem por ordem de uma
    // Hessonita e em caso de necessidade. Ágatas não comandam Topázios.
    const empireHas=k=>Number((typeof getEmpireCensus==='function'?getEmpireCensus():state.census||{})[k])>0;
    function command(){return {hess:empireHas('hessonite')||W().active.some(w=>!!w.hcmd),agate:empireHas('agate')};}
    function autoFusions(war){
        const t=now(),cmd=command();
        if(!war.fusion&&!((Number(war.fusionCd)||0)>t)){
            const p=war.planets.map(x=>PLANETS[x]).filter(Boolean).sort((a,b)=>rubiesAt(b)-rubiesAt(a))[0];
            if(p&&rubiesAt(p)>=2){war.fusion={planetId:p.id,n:rubiesAt(p),coord:cmd.hess||cmd.agate};wlog(war,rubiesAt(p)+' Rubis se fundiram para lutar'+(war.fusion.coord?' sob o comando '+(cmd.hess?'da Hessonita':'das Ágatas'):' por instinto, sem comando')+'.');}
        }
        if(war.fusion){const fp=PLANETS[war.fusion.planetId];war.fusion.n=fp?rubiesAt(fp):0;war.fusion.coord=cmd.hess||cmd.agate;if(war.fusion.n<2)war.fusion=null;}
        if(cmd.hess&&topazNeed(war)&&!(war.tfusion&&war.tfusion.until>t)&&!((Number(war.tfusionCd)||0)>t)){
            const p=war.planets.map(x=>PLANETS[x]).filter(Boolean).sort((a,b)=>topazAt(b)-topazAt(a))[0];
            if(p&&topazAt(p)>=2){const n=topazAt(p);war.tfusion={planetId:p.id,n,until:t+TFUSION_SECS*1000};war.tfusionCd=t+(TFUSION_SECS+TFUSION_CD)*1000;
                wlog(war,'A Hessonita ordenou: '+n+' Topázios se fundiram por necessidade em '+p.shortName+'.');notify('Fusão Topázio por ordem da Hessonita!');}
        }
    }
    function fusionPower(){return 0;} // a força das Rubis fundidas já entra na guarnição
    function rubyPower(n){if(n<2)return n*.6;const c=command();return n*.6*(c.hess||c.agate?2.2:1.6);}
    // Escolta. Rubis: 3 por aristocrata da elite (5 em mundos com rebeldes, vida nativa ou guerra).
    // Topázios, o soldado mais forte da raça Gem: duplas para Diamantes, Morganitas, Hessonitas e Piropos.
    const RUBY_WARDS=['sapphire','jade','aquamarine','emerald','zircon','demantoid'],TOPAZ_WARDS=['morganite','hessonite','pyrope'];
    const NOBLE_CASTES=RUBY_WARDS.concat(TOPAZ_WARDS),TOPAZ_PAIR=2;
    function hostileWorld(p){if(!p)return false;const r=p.resistance,reb=!!r&&((Number(r.strength)||0)>=10||(Number(r.phase)||0)>=1);const bio=!!p.organicLifePresent&&(Number(p.organicLifePopulation)||0)>0&&!p.organicLifeExtinct;return reb||bio||!!warOn(p.id);}
    function topazAt(p){return Math.max(0,Math.floor(Number(censusOf(p).topaz)||0));}
    // Onde cada Diamante está: a Suprema no Homeworld; as da Corte na colônia que governam,
    // na frente que comandam ou no Homeworld. Poofadas, embolhadas, rebeldes e em missão não contam.
    function diamondsAt(p){
        const out=[];if(!p)return out;
        if(p.id==='homeworld'&&state.firstDiamond)out.push({id:'first',name:state.firstDiamond.name});
        matriarchs().forEach(m=>{if(m.courtStatus!=='court'||(state.court?.missions||[]).some(x=>x.ownerId===m.id))return;
            const front=W().active.find(w=>w.commanderId===m.id),gov=Object.values(PLANETS).find(q=>q.colonized&&q.governor==='matriarch_'+m.id);
            if((front?front.planets[0]:gov?gov.id:'homeworld')===p.id)out.push({id:m.id,name:m.name});});
        return out;
    }
    function escort(p){
        const c=censusOf(p),cnt=list=>list.reduce((a,k)=>a+Math.max(0,Math.floor(Number(c[k])||0)),0);
        const n=cnt(RUBY_WARDS),hostile=hostileWorld(p),per=hostile?5:3,need=n*per,standby=Math.min(rubiesAt(p),need);
        const diamonds=diamondsAt(p),wards=cnt(TOPAZ_WARDS),tNeed=(diamonds.length+wards)*TOPAZ_PAIR,topaz=topazAt(p),tStandby=Math.min(topaz,tNeed);
        const diamondPairs=Math.min(diamonds.length,Math.floor(topaz/TOPAZ_PAIR));
        const r=p.resistance,why=!hostile?'':warOn(p.id)?'guerra':r&&((Number(r.strength)||0)>=10||(Number(r.phase)||0)>=1)?'rebeldes':'vida nativa';
        return {nobles:n,per,need,standby,rCoverage:need?standby/need:1,diamonds,wards,tNeed,tStandby,tCoverage:tNeed?tStandby/tNeed:1,diamondPairs,
            coverage:(need+tNeed)?(standby+tStandby)/(need+tNeed):1,hostile,why};
    }
    // As Topázios servem primeiro às Diamantes, na ordem em que estão no planeta.
    function diamondGuarded(p,id){const e=escort(p),i=e.diamonds.findIndex(d=>d.id===id);return i>=0&&i<e.diamondPairs;}
    function escortCard(){
        const rows=Object.values(PLANETS).filter(p=>p.colonized).map(p=>({p,e:escort(p)})).filter(x=>x.e.nobles>0||x.e.tNeed>0);
        if(!rows.length)return '';
        const col=v=>v>=1?'#6ee7b7':v>=.5?'#f2cf86':'#fb7185';
        return '<section class="card"><div class="card-header"><span class="card-title title-font">🛡️ Escoltas</span><span class="badge">Rubis e Topázios</span></div>'+
            rows.map(({p,e})=>'<div class="war-escort-p"><b>'+esc(p.shortName)+'</b>'+(e.why?' <small>('+e.why+')</small>':'')+
                (e.tNeed?'<div class="war-escort"><span>🟧 Topázios em dupla · '+(e.diamonds.length?e.diamonds.length+' Diamante(s)'+(e.wards?' e ':''):'')+(e.wards?e.wards+' Morganita/Hessonita/Piropo':'')+'</span><b style="color:'+col(e.tCoverage)+'">'+e.tStandby+'/'+e.tNeed+'</b></div>':'')+
                (e.need?'<div class="war-escort"><span>🟥 Rubis · '+e.nobles+' aristocrata(s) × '+e.per+'</span><b style="color:'+col(e.rCoverage)+'">'+e.standby+'/'+e.need+'</b></div>':'')+'</div>').join('')+
            '<small class="war-sub">Topázios, o soldado mais forte da raça Gem, andam em duplas guardando Diamantes, Morganitas, Hessonitas e Piropos, e podem se fundir em caso de necessidade. As demais aristocratas andam com 3 Rubis; em mundos com rebeldes, vida nativa ou guerra, com 5. Sem escolta completa, emboscadas e batalhas as atingem. As Peridotos produzem as guardas que faltam.</small></section>';
    }
    // Fusão Topázio: permitida só em caso de necessidade (frente perdendo, Diamante em risco ou caída).
    const TFUSION_SECS=45,TFUSION_CD=240;
    function topazNeed(war){const cmd=byId(war.commanderId);return war.front<40||!!war.fallen||((!!cmd||!!war.hcmd)&&war.front<45);}
    function tfusionPower(war){const f=war.tfusion;if(!f||f.until<=now())return 0;const n=Math.min(f.n,topazAt(PLANETS[f.planetId]||{}));return n*2+Math.min(120,n*n*.6);}
    const KINESIS_COST=100,KINESIS_CD=300;
    function kinesis(id){
        const war=find(id),w=W();if(!war)return;
        if(w.kinesisAt>now()){notify('A Suprema precisa recuperar a cinese: '+dur((w.kinesisAt-now())/1000)+'.',true);return;}
        const f=state.founding||{},pool=Number(f.diamondEssence)||0;
        if((Number(state.tech)||0)<KINESIS_COST){notify('A intervenção consome '+KINESIS_COST+' de tecnologia.',true);return;}
        state.tech-=KINESIS_COST;
        const bonus=3*Math.min(5,typeof diamondWeaponsOf==='function'&&state.firstDiamond?diamondWeaponsOf(state.firstDiamond.name):0);w.kinesisAt=now()+KINESIS_CD*1000;war.front=clamp(war.front+15+bonus);
        const kin=typeof ensureDiamondKinesis==='function'&&state.firstDiamond?ensureDiamondKinesis(state.firstDiamond).name:'cinese';
        if(war.kind==='bio'){const N=natives(PLANETS[war.planets[0]]);if(N)N.hostility=clamp(N.hostility-10);}else war.planets.forEach(id=>window.GempireResistance&&GempireResistance.reduce(PLANETS[id],6/war.planets.length));
        wlog(war,(state.firstDiamond?.name||'A Suprema')+' interveio com '+kin+': frente +'+(15+bonus)+'.');notify('A Suprema varreu a frente com '+kin+'.');
        if(war.front>=99.5)end(war,'victory');refresh();
    }
    function peace(id){
        const war=find(id);if(!war)return;
        if(war.front<30){notify('O inimigo só aceita negociar com a frente em 30% ou mais.',true);return;}
        const cost=war.kind==='bio'?{minerals:400,tech:80}:{minerals:250,tech:40};
        if((Number(state.minerals)||0)<cost.minerals||(Number(state.tech)||0)<cost.tech){notify('A paz custa '+cost.minerals+' minerais e '+cost.tech+' de tecnologia.',true);return;}
        state.minerals-=cost.minerals;state.tech-=cost.tech;
        if(war.kind==='bio'){const N=natives(PLANETS[war.planets[0]]);if(N){N.truceUntil=now()+45*60000;N.hostility=Math.max(0,N.hostility-70);}}
        else war.planets.forEach(id=>{const p=PLANETS[id],r=resistanceOf(p);if(r){r.truceUntil=now()+20*60000;}if(window.GempireResistance)GempireResistance.reduce(p,20,'Armistício');});
        matriarchs().forEach(m=>{if(m.courtStatus!=='court')return;const t=toneOf(m),d=t==='gentle'?5:t==='harsh'?-5:0;if(d&&!(d<0&&window.diamondBallGrace&&diamondBallGrace(m)))m.loyalty=clamp((Number(m.loyalty)||0)+d);});
        end(war,'peace');
    }

    // ------------------------------------------------------------ efeitos contínuos
    function yieldFactor(p){
        if(!p)return 1;let f=1;
        if(Number(p.warOccupiedUntil)>now())f*=.3;
        const war=warOn(p.id);if(war)f*=war.front>=50?.85:Math.max(.35,.85-(50-war.front)/100);
        return f;
    }
    function dissentPressure(p){
        const w=W();if(!w.active.length)return 0;
        const war=warOn(p.id);if(war)return 8+Math.max(0,(50-war.front)/5);
        return 3;
    }
    let ui=0;
    function update(dt){
        if(!state||!dt||!state.prologue||state.prologue.active)return;
        const w=W();w.check+=dt;w.acc+=dt;ui+=dt;
        if(w.check>=5){const s=w.check;w.check=0;checkOutbreak(s);arriveReinforcements();repairShips(s);
            // Rebeliões novas entram na guerra civil em curso.
            w.active.filter(x=>x.kind==='rebel').forEach(war=>Object.values(PLANETS).forEach(p=>{if(p.colonized&&phase(p)>=3&&!war.planets.includes(p.id)){war.planets.push(p.id);wlog(war,'A revolta de '+p.shortName+' se juntou à guerra.');}}));
            // Diamante rebelde voltou à Corte ou caiu: a guerra continua sem ela.
            w.active.forEach(war=>{const m=byId(war.commanderId);if(war.commanderId&&(!m||m.courtStatus!=='court'))war.commanderId=null;});
        }
        w.active.forEach(finishSquad);
        while(w.acc>=TICK){w.acc-=TICK;w.active.slice().forEach(battle);}
        if(ui>=2&&!(window.gempireScrolling&&gempireScrolling())){ui=0;renderIfVisible();}
    }

    // ------------------------------------------------------------ interface
    function bar(v,color){return '<div class="war-front"><i style="width:'+clamp(v)+'%;background:'+color+'"></i><span>'+Math.round(v)+'%</span></div>';}
    function hessPick(war){
        const list=hessCandidates();if(!list.length)return '<small class="war-sub">⚔ Generais Hessonitas também podem comandar a frente; nenhuma disponível agora.</small>';
        return '<details class="ui-more war-hess"'+(list.length<=3?' open':'')+'><summary>⚔ Ou envie uma general Hessonita ('+list.length+')</summary>'+list.slice(0,8).map(({e,pw})=>{const g=e.g;
            return '<button class="btn war-hess-btn" onclick="GempireWar.assignHess(\''+war.id+'\','+g.id+')"><span class="gr-rank" style="--rk:'+({S:'#fde047',A:'#7dd3fc',B:'#c4b5fd',C:'#6ee7b7',D:'#f2cf86',E:'#94a3b8'}[g.r]||'#c4b5fd')+'">'+esc(g.r)+'</span><span class="gr-name"><span>'+(g.f?'★ ':'')+'<span class="gr-code">'+esc(g.nm)+'</span></span><small>'+esc(PLANETS[e.pid]?.shortName||'')+' · Com '+g.a[4]+' · Ast '+g.a[3]+' · reforço +'+fmt(pw)+'</small></span></button>';}).join('')+
            '<small class="war-sub">A general deixa a colônia dela enquanto comanda. Mais fraca que uma Diamante, mas suas formações poupam tropas e a perda dela não é a de uma Diamante. Volta com mais Combate.</small></details>';
    }
    function warCard(war){
        const st=stats(war),S=STANCES[war.stance],cmd=byId(war.commanderId),K=KIND[war.kind];
        const col=war.front>=60?'#6ee7b7':war.front>=35?'#f2cf86':'#fb7185';
        let h='<section class="card war-card"><div class="card-header"><span class="card-title title-font">'+K.icon+' '+esc(war.title)+'</span><span class="badge">'+war.battles+' combate(s)</span></div>';
        h+='<small class="war-sub">Frentes: '+war.planets.map(id=>esc(PLANETS[id]?.shortName||id)).join(', ')+' · contra '+esc(war.enemyName)+'</small>';
        h+='<div class="war-label">Controle da frente</div>'+bar(war.front,col);
        h+='<div class="war-forces"><span>Império <b>'+fmt(st.F)+'</b></span><span>'+(st.ratio>=.55?'▲ vantagem':st.ratio<=.45?'▼ desvantagem':'= equilíbrio')+'</span><span>Inimigo <b>'+fmt(st.E)+'</b></span></div>';
        h+='<small class="war-sub">Baixas: '+fmt(war.losses.poofed)+' poofada(s) · '+fmt(war.losses.shattered)+' estilhaçada(s)</small>';
        const sqP=squadPlanet(war);
        if(war.fallen)h+='<div class="war-alert">💔 A gema de <b>'+esc(war.fallen.name)+'</b> está no campo. Com a frente abaixo de 30% o inimigo pode estilhaçá-la; acima de 45% ela é resgatada.<button class="btn btn-pink btn-block" onclick="GempireWar.squad(\''+war.id+'\',\'rescue\')" '+(war.squad||!(sqP||rubyShipSource(war))?'disabled':'')+'>'+(war.squad?'Esquadrão Rubi em missão':sqP?'Esquadrão de 5 Rubis: resgatar a gema':rubyShipSource(war)?'Nave Rubi leva 5 Rubis: resgatar a gema':'Resgate exige 5 Rubis na frente ou uma Nave Rubi')+'</button></div>';
        const warpDown=war.planets.filter(id=>PLANETS[id]&&!PLANETS[id].galaxyWarpBuilt);
        if(warpDown.length||war.plan>5)h+='<div class="war-label">Inimigo</div>'+(warpDown.length?'<small class="war-sub">🌀 Sem Galaxy Warp em '+warpDown.map(id=>esc(PLANETS[id].shortName)).join(', ')+': reforços só por Nave de Guerra.</small>':'')+'<small class="war-sub">Planos e reorganização inimiga: <b>'+Math.round(war.plan||0)+'%</b>'+(war.plan>5?' · emboscada pronta para o próximo desembarque de nave':'')+'</small>';
        h+='<div class="war-label">Postura</div><div class="war-stances">'+Object.entries(STANCES).map(([k,s])=>'<button class="btn'+(war.stance===k?' active':'')+'" '+(k==='siege'&&!warShips(war)?'disabled title="Exige Nave de Guerra em órbita"':'')+' onclick="GempireWar.stance(\''+war.id+'\',\''+k+'\')">'+s.label+'</button>').join('')+'</div><small class="war-sub">'+esc(S.desc)+'</small>';
        const free=commanders();
        h+='<div class="war-label">Comando</div>';
        if(cmd)h+='<div class="war-cmd"><i class="diamond-icon" style="background:'+esc(cmd.colorHex||'#fff')+'"></i><span><b>'+esc(cmd.name)+'</b> comanda a frente · autoridade '+Math.round(Number.isFinite(cmd.authority)?cmd.authority:50)+'<small>Reforço +'+fmt(commanderPower(cmd).flat)+' e ×1,2. Pode cair em combate se a frente ficar abaixo de 45%.</small></span><button class="btn" onclick="GempireWar.assign(\''+war.id+'\',null)">Chamar de volta</button></div>'+(window.GempireMoveset?GempireMoveset.card(war,cmd):'');
        else if(war.hcmd){const g=war.hcmd.rec,pw=hessPower(g);h+='<div class="war-cmd"><i class="diamond-icon" style="background:'+esc((FOUNDING_GEM_DATA.hessonite||{}).color||'#f97316')+'"></i><span><b>'+esc(hessName(g))+'</b> comanda a frente · rank '+esc(g.r)+' · Combate '+g.a[4]+' · Astúcia '+g.a[3]+'<small>Reforço +'+fmt(pw.flat)+' e ×1,1; formações: −15% de baixas. Pode cair em combate abaixo de 45%; a perda dela não abre a Era do Luto.</small></span><button class="btn" onclick="GempireRoster.open('+g.id+')">Ficha</button><button class="btn" onclick="GempireWar.recallHess(\''+war.id+'\')">Chamar de volta</button></div>';}
        else h+=(free.length?'<div class="war-stances">'+free.map(m=>'<button class="btn" onclick="GempireWar.assign(\''+war.id+'\',\''+m.id+'\')"><i class="diamond-icon" style="background:'+esc(m.colorHex||'#fff')+'"></i> '+esc(m.name)+'</button>').join('')+'</div><small class="war-sub">Uma Diamante na frente reforça muito o ataque e luta com 4 golpes da própria cinese, mas arrisca a própria vida.</small>':'<small class="war-sub">Nenhuma Diamante da Corte está disponível para comandar.</small>')+hessPick(war);
        const w=W(),kcd=Math.max(0,(w.kinesisAt-now())/1000),rts=routes(war),btnR=via=>{const coming=w.reinforcements.find(r=>r.warId===war.id&&r.via===via),r=rts.find(x=>x.via===via);
            if(coming)return '<button class="btn" disabled>'+(via==='warp'?'Warp':'Nave')+': '+coming.n+' Quartzos chegam em '+dur((coming.eta-now())/1000)+'</button>';
            if(!r)return '<button class="btn" disabled>'+(via==='warp'?(warpDown.length?'Warp destruído':'Sem rota de Warp'):'Sem Nave de Guerra disponível')+'</button>';
            return '<button class="btn" onclick="GempireWar.reinforce(\''+war.id+'\',\''+via+'\')">'+(via==='warp'?'🌀 Warp':'🛸 Nave de Guerra')+': '+r.n+' Quartzos de '+esc(PLANETS[r.from].shortName)+' · '+dur(r.secs)+'</button>';};
        const tfz=war.tfusion&&war.tfusion.until>now(),tfcd=Math.max(0,((Number(war.tfusionCd)||0)-now())/1000),top=Math.max(...war.planets.map(id=>PLANETS[id]?topazAt(PLANETS[id]):0)),fcd=Math.max(0,((Number(war.fusionCd)||0)-now())/1000),rub=Math.max(...war.planets.map(id=>PLANETS[id]?rubiesAt(PLANETS[id]):0));
        if(window.GempireKinArms)h+=GempireKinArms.warLine(war);
        h+='<div class="war-label">Reforços</div><div class="war-orders">'+btnR('warp')+btnR('ship')+'</div><small class="war-sub">Os reforços custam as próprias Gems: chegando sob fogo ou numa emboscada, algumas morrem.</small>';
        h+=fleetSection(war);
        const wc=command(),rf=war.fusion,rubFront=Math.max(...war.planets.map(id=>PLANETS[id]?rubiesAt(PLANETS[id]):0));
        const rubyLine=rf?'💥 <b>'+rf.n+' Rubis fundidas</b> '+(rf.coord?'sob comando '+(wc.hess?'da Hessonita':'das Ágatas'):'por instinto (sem Ágata nem Hessonita: mais fracas e frágeis)'):fcd>0?'Rubis se recompondo da última fusão · '+dur(fcd):rubFront<2?'Menos de 2 Rubis na frente':'As Rubis vão se fundir no próximo combate';
        const topLine=tfz?'🟧 <b>'+war.tfusion.n+' Topázios fundidas</b> por ordem da Hessonita · '+dur((war.tfusion.until-now())/1000):!wc.hess?'Sem Hessonita: Ágatas não comandam Topázios, que não se fundirão':tfcd>0?'Topázios se recompondo · '+dur(tfcd):!topazNeed(war)?'A Hessonita só ordena a fusão das Topázios em necessidade':top<2?'Menos de 2 Topázios na frente':'A Hessonita ordenará a fusão no próximo combate';
        h+='<div class="war-label">Fusões · comando das Hessonitas</div><small class="war-sub">'+rubyLine+'</small><small class="war-sub">'+topLine+'</small>';
        h+='<div class="war-label">Esquadrão Rubi</div><div class="war-orders"><button class="btn" onclick="GempireWar.squad(\''+war.id+'\',\'recon\')" '+(war.squad||!(sqP||rubyShipSource(war))?'disabled':'')+'>'+(war.squad?'Esquadrão Rubi em missão · '+dur((war.squad.until-now())/1000):'🔻 Infiltração (5 Rubis)')+'</button></div>';
        h+='<div class="war-label">Ordens</div>'+(window.GempireMoveset&&state.firstDiamond?GempireMoveset.supremeCard(war):'')+'<div class="war-orders">'+
            (window.GempireMoveset&&state.firstDiamond?'':'<button class="btn btn-pink" onclick="GempireWar.kinesis(\''+war.id+'\')" '+(kcd>0?'disabled':'')+'>'+(kcd>0?'Cinese em '+dur(kcd):'Intervenção da Suprema · '+KINESIS_COST+' tecnologia')+'</button>')+
            '<button class="btn" onclick="GempireWar.peace(\''+war.id+'\')" '+(war.front<30?'disabled':'')+'>'+(war.kind==='bio'?'Tratado de paz · 400 min / 80 tec':'Armistício · 250 min / 40 tec')+'</button></div>';
        if(war.log.length)h+='<details class="ui-more"><summary>Relatos da frente</summary>'+war.log.map(l=>'<div class="war-log">'+esc(l.text)+'</div>').join('')+'</details>';
        return h+'</section>';
    }
    function render(container){
        if(!container)return;const w=W();
        let h='';
        if(!w.active.length)h+='<section class="card"><div class="card-header"><span class="card-title title-font">⚔️ Guerra</span><span class="badge">Em paz</span></div><p class="war-sub">O Império não está em guerra.</p></section>';
        w.active.forEach(war=>h+=warCard(war));
        h+='<details class="ui-more"><summary>Como funciona</summary><div class="war-help">'+
            '<p><b>Guerra contra nativos:</b> começa quando a hostilidade dos seres biológicos de uma colônia fica em 85 ou mais por 90 segundos.</p>'+
            '<p><b>Guerra civil:</b> começa quando duas colônias estão em insurreição e uma delas já é um mundo rebelde, quando três estão em insurreição, ou quando uma Diamante rebelde governa uma colônia em insurreição.</p>'+
            '<p><b>Frente:</b> a cada 10 segundos a força imperial (guarnição, batalhões, naves em órbita, torres, escudos e a Diamante no comando) enfrenta a inimiga. Vence quem levar a frente a 100%; a 0% o Império perde.</p>'+
            '<p><b>Diamante no comando:</b> reforça muito a frente, mas com a frente abaixo de 45% pode ser poofada. Caída com a frente abaixo de 30%, o inimigo pode estilhaçá-la: é a morte por terceiros, que abre a Era do Luto.</p>'+
            '<p><b>Golpes de cinese:</b> toda Diamante no comando luta com 4 golpes da cinese dela: golpes diretos, ataques em área, defesas (menos baixas e menos risco de cair), controle (o inimigo não recua a linha), enfraquecimento, inspiração e um golpe supremo. Cada um recarrega em alguns combates; a força vem da potência da cinese, das armas e da autoridade dela. As Diamantes da Corte lutam de forma independente: cada uma escolhe um golpe por combate conforme o próprio temperamento (agressiva, protetora, tática ou equilibrada). A Suprema, sua Diamante, não vai à frente, mas você pode ordenar os 4 golpes da cinese dela à distância, com o triplo da potência, pagando tecnologia; cada golpe recarrega em tempo real.</p>'+(window.GempireMoveset?'<details class="ui-more"><summary>Golpes de cada cinese</summary>'+GempireMoveset.codex()+'</details>':'')+'<p><b>Armas de cinese:</b> no Centro de Pesquisa, uma Diamante infunde parte da cinese dela em armas raras e caras (de 35% a 60% do poder dela, nunca o poder inteiro). Só Hessonitas, Ágatas de rank S ou A e as Naves da Elite (3 armas) e de Excursão (2) podem usá-las, e cada arma só funciona com a corte da própria Diamante. Na frente, cada portadora golpeia: algumas armas, como o Bastão de Choque da Eletrocinese, poofam a Gem inimiga na hora. Com a linha cedendo, armas podem cair no campo, e uma Diamante que se rebela apaga as armas dela.</p>'+
            '<p><b>Frota de guerra:</b> Naves de Guerra, da Elite e de Excursão podem ir à frente levando Quartzos, Rubis, Topázios e Ágatas (escolha quantas e, se quiser, quais pelo nome). Em órbita, os canhões disparam a cada combate: desgastam o inimigo, empurram a linha e, na guerra civil, poofam rebeldes e destroem as forjas de armas. Nave de Guerra: 4 canhões pesados; Elite: 2 leves; Excursão: 1 fraco. O inimigo atira nos cascos (mais quando a frente está perdida; as rebeldes armadas acertam mais). Casco a 0% derruba a nave; retirada para uma colônia em paz, ela se repara (mais rápido com Estaleiro).</p>'+
            '<p><b>Armas rebeldes:</b> nas colônias com células, insurreição ou mundo rebelde, as rebeldes forjam espadas, arcos, machados, martelos de guerra e escudos com minerais roubados. Cada arma soma atributos à Gem que a empunha, deixando as rebeldes mais fortes na guerra, nas contenções e nas emboscadas. Veja o arsenal no painel de Resistência de cada colônia.</p>'+
            '<p><b>Galaxy Warp e reforços:</b> com a frente abaixo de 55% o inimigo pode destruir o Warp do planeta. Sem ele, os reforços vão de Nave de Guerra, e enquanto viajam o inimigo se recupera e prepara uma emboscada para o desembarque. Uma infiltração Rubi desfaz esses planos.</p>'+
            '<p><b>Fusões:</b> quem comanda as fusões são as Hessonitas. Rubis, mais fracas que um Quartzo, sempre se fundem em combate; com Ágatas ou Hessonitas a fusão é coordenada (mais forte e menos frágil). Topázios só se fundem por ordem de uma Hessonita, em necessidade: Ágatas não comandam Topázios. Rebeldes fazem fusões ilegais de 2 a 4 Gems diferentes, que somam os atributos de todas.</p>'+
            '<p><b>Rubis e Topázios:</b> Topázios, o soldado mais forte, andam em duplas guardando Diamantes, Morganitas, Hessonitas e Piropos; uma dupla protege a Diamante no comando e pode se fundir para receber o golpe por ela. As demais aristocratas andam com 3 Rubis (5 em mundos com rebeldes, vida nativa ou guerra). Missões solo de Rubis exigem 5. Só Rubis, e Topázios em caso de necessidade, podem se fundir.</p>'+
            '<p><b>Paz:</b> com a frente em 30% ou mais, um tratado ou armistício encerra a guerra sem vencedor.</p></div></details>';
        if(w.history.length)h+='<section class="card"><div class="card-header"><span class="card-title title-font">Guerras passadas</span></div>'+w.history.map(x=>'<div class="war-hist"><b>'+({victory:'Vitória',defeat:'Derrota',peace:'Paz'})[x.result]+'</b> · '+esc(x.title)+(x.eon?' · éon '+x.eon:'')+'<small>'+x.battles+' combates · '+fmt(x.losses.poofed)+' poofadas · '+fmt(x.losses.shattered)+' estilhaçadas'+(x.commander?' · comando de '+esc(x.commander):'')+(x.summary?'<br>'+esc(x.summary):'')+'</small></div>').join('')+'</section>';
        container.innerHTML=h;
    }
    function renderIfVisible(){if(state.currentScreen!=='governance'||state.governanceSection!=='war')return;const el=document.getElementById('governance-content');const a=document.activeElement;if(el&&!(a&&el.contains(a)&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)))render(el);}
    function rerender(){const a=document.activeElement;if(a&&a.blur)a.blur();renderIfVisible();}
    function refresh(){try{updateHUD();}catch(e){}renderIfVisible();const b=document.getElementById('governance-section-war');if(b)b.classList.toggle('hidden',!visible());}
    function summary(){return W().active.map(x=>({id:x.id,title:x.title,front:x.front,fallen:!!x.fallen}));}
    function visible(){const w=W();return w.active.length>0||w.history.length>0;}

    window.GempireWar={_api:{wlog,find,byId,natives,refresh,end:(war,r)=>end(war,r)},sendToFront,setForm,withdraw,volleyOf,frontCandidates,CANNONS,refresh,rerender,_fo:(id,o)=>{const w=find(id);if(w)form(w).open=o;},assignHess,recallHess,hessCandidates,hessPower,atWar:id=>!!warOn(id),update,render,stance:setStance,assign,reinforce,squad,rubyPower,command,diamondGuarded,diamondsAt,escort,escortCard,routes,kinesis,peace,declare,yieldFactor,dissentPressure,summary,visible,stats,end,_w:W,STANCES};
    window.renderWarTab=render;
})();
