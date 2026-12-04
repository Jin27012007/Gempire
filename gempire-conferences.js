/* =========================================================================
 * GEMPIRE · Conferências ligadas a acontecimentos reais
 *
 * Cada assunto nasce de algo que de fato aconteceu (state.recentEvents, que o
 * jogo grava em guerras, Warp destruído, memória de rejuvenescidas, fusões por
 * amor, mortes na Corte, erupções, asteroides, vitórias e derrotas rebeldes,
 * colonizações) ou de um estado real do império (nativos hostis, reservas no
 * fim, gasto do tesouro). Quem relata é uma Gem que existe naquele planeta.
 * Cada acontecimento vira no máximo uma Conferência.
 * ========================================================================= */
(function(){
    'use strict';
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const MIN=60000,WINDOW=12*MIN;
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const ess=()=>typeof essenceValue==='function'?essenceValue(state.essence):Number(state.essence)||0;
    const chron=(t,d,i)=>{if(typeof addChronicle==='function')addChronicle(t,d,i);};
    const censusOf=p=>{try{return getPlanetCensus(p.id)||{};}catch(e){return {};}};
    const has=(p,c)=>(Number(censusOf(p)[c])||0)>0;
    const sup=()=>state.firstDiamond?.name||'Suprema';
    // Quem relata: a autoridade presente no planeta, conforme o assunto.
    function reporter(p,kind){
        const order=kind==='military'?[['hessonite','Hessonita'],['agate','Ágata da guarnição'],['pyrope','Piropo'],['topaz','Topázio de guarda']]:
            kind==='science'?[['peridot','Peridot engenheira'],['zircon','Zircônia'],['sapphire','Safira Conselheira'],['lapis','Lápis-Lazúli']]:
            [['sapphire','Safira Conselheira'],['morganite','Morganita'],['peridot','Peridot supervisora'],['agate','Ágata']];
        const f=order.find(([c])=>has(p,c));return (f?f[1]:'Mensageira imperial')+' • '+(p?p.name:'Corte');
    }
    function governorName(p){const g=String(p&&p.governor||'');if(g.startsWith('matriarch_')){const m=(state.matriarchs||[]).find(x=>'matriarch_'+x.id===g);if(m)return m.name;}return null;}
    function econ(p){return p.id===(state.activeColonyPlanetId||'homeworld')?state:ensurePlanetEconomy(p,false);}
    function mineralsAt(p,d){const e=econ(p);e.minerals=Math.max(0,(Number(e.minerals)||0)+d);}

    // ------------------------------------------------------------ assuntos por acontecimento
    const BY_EVENT={
        war(ev,p){const w=window.GempireWar&&GempireWar._w().active.find(x=>x.id===ev.warId);if(!w)return null;
            return {arcTag:'⚔ Conselho de Guerra • '+p.shortName,speaker:reporter(p,'military'),
                text:'A guerra contra '+ev.enemy+' começou em '+p.name+'. A frente está em '+Math.round(w.front)+'%. As tropas aguardam a primeira ordem da '+sup()+'.',
                consequenceHint:'Define a postura inicial da guerra (pode ser mudada depois na aba Guerra).',
                choices:[
                    {label:'🛡️ Segurar a linha e proteger as Gems (postura defensiva, −5% dissidência local)',action:()=>{GempireWar.stance(w.id,'defend');p.dissent=clamp((Number(p.dissent)||0)-5);chron('Primeira ordem: defender '+p.shortName,'A '+sup()+' mandou segurar a linha e poupar as Gems.','Postura defensiva');}},
                    {label:'⚔️ Esmagar o inimigo agora (postura ofensiva, +4% ordem, +4 dissidência local)',action:()=>{GempireWar.stance(w.id,'offensive');state.order=clamp((Number(state.order)||0)+4);p.dissent=clamp((Number(p.dissent)||0)+4);chron('Primeira ordem: ofensiva em '+p.shortName,'A '+sup()+' mandou esmagar '+ev.enemy+'.','Postura ofensiva');}},
                    {label:'🕊️ Mandar emissárias antes do primeiro golpe (−8 dissidência local, frente −5%)',action:()=>{p.dissent=clamp((Number(p.dissent)||0)-8);w.front=clamp(w.front-5);chron('Emissárias em '+p.shortName,'A '+sup()+' tentou conversar antes de lutar. O inimigo ganhou tempo.','Diplomacia');}}]};},
        warpLost(ev,p){
            return {arcTag:'🌀 Warp perdido • '+p.shortName,speaker:reporter(p,'military'),
                text:ev.by[0].toUpperCase()+ev.by.slice(1)+' derrubaram o Galaxy Warp de '+p.name+'. Sem teleporte, reforços só chegam por Nave de Guerra, e o inimigo usa esse tempo para se reorganizar.',
                consequenceHint:'Decide como a guarnição isolada se comporta até o reforço chegar.',
                choices:[
                    {label:'🏰 Fortificar e esperar as naves (+6% ordem, rebeldes ganham tempo)',action:()=>{state.order=clamp((Number(state.order)||0)+6);const w=GempireWar._w().active.find(x=>x.id===ev.warId);if(w)w.plan=clamp((Number(w.plan)||0)+5);chron('Guarnição fortificada em '+p.shortName,'Sem Warp, as tropas se entrincheiraram à espera das Naves de Guerra.','Defesa');}},
                    {label:'⚔️ Contra-atacar antes que se organizem (frente +6%, risco às tropas)',action:()=>{const w=GempireWar._w().active.find(x=>x.id===ev.warId);if(w)w.front=clamp(w.front+6);if(window.GempireDisasters)GempireDisasters.hitGems(p,2,.2,['quartz','ruby']);chron('Contra-ataque em '+p.shortName,'A guarnição isolada saiu ao ataque para não dar tempo ao inimigo.','Frente +6%');}},
                    {label:'🔧 Peridots: reconstruir o Warp sob fogo (−250 minerais, +4 dissidência)',action:()=>{mineralsAt(p,-250);p.dissent=clamp((Number(p.dissent)||0)+4);p._warpRebuildOrdered=true;chron('Reconstrução do Warp em '+p.shortName,'Peridots começaram a reerguer o Warp sob ataque.','−250 minerais');}}]};},
        memory(ev,p){
            const love=ev.why==='love';
            return {arcTag:'🧠 Memória despertada • '+p.shortName,speaker:reporter(p,'military'),
                text:love?'Um casal rejuvenescido em '+p.name+' passou tempo demais junto. Elas se lembraram uma da outra, sabem que foram rejuvenescidas e se fundiram de novo, fora da lei.':
                    ev.n+' Gem(s) rejuvenescida(s) reconheceram '+p.name+', onde tinham se rebelado. Lembraram de tudo e voltaram à resistência, mais atentas do que antes.',
                consequenceHint:'O rejuvenescimento falhou. Como o Império trata quem se lembrou?',
                choices:[
                    {label:'🎯 Caçá-las de novo (rebeldes −8 força, +5 dissidência local)',action:()=>{if(window.GempireResistance)GempireResistance.reduce(p,8,'Caçada às que lembraram');p.dissent=clamp((Number(p.dissent)||0)+5);chron('Caçada em '+p.shortName,'As Gems que recuperaram a memória foram perseguidas.','Rebeldes −8');}},
                    {label:'📜 Proibir enviar rejuvenescidas de volta ao planeta de origem (+5% ordem)',action:()=>{state.order=clamp((Number(state.order)||0)+5);p.noRejuvenatedReturn=true;chron('Nova norma de rejuvenescimento','Rejuvenescidas não voltam mais ao planeta onde se rebelaram.','Prevenção');}},
                    {label:'🕊️ Deixar ir: a lembrança é delas (−8 dissidência local, −4% ordem)',action:()=>{p.dissent=clamp((Number(p.dissent)||0)-8);state.order=clamp((Number(state.order)||0)-4);chron('Clemência em '+p.shortName,'A '+sup()+' não perseguiu as que se lembraram.','Clemência');}}]};},
        loveFusion(ev,p){
            return {arcTag:'💞 Fusão por amor • '+p.shortName,speaker:reporter(p,'military'),
                text:'Uma '+ev.a+' e uma '+ev.b+' de '+p.name+' se apaixonaram, se fundiram em '+ev.name+' e fugiram para os rebeldes. As outras Gems estão comentando.',
                consequenceHint:'Fusões entre castas diferentes são ilegais. A reação define o clima da colônia.',
                choices:[
                    {label:'🎯 Caçar a fusão e separá-las (rebeldes −6, +6 dissidência local)',action:()=>{if(window.GempireResistance)GempireResistance.reduce(p,6,'Caçada à fusão '+ev.name);p.dissent=clamp((Number(p.dissent)||0)+6);chron('Caçada a '+ev.name,'A fusão desertora foi perseguida em '+p.shortName+'.','Rebeldes −6');}},
                    {label:'📢 Lembrar a lei a todas (+5% ordem, +2 dissidência local)',action:()=>{state.order=clamp((Number(state.order)||0)+5);p.dissent=clamp((Number(p.dissent)||0)+2);chron('Lei de Fusão lembrada','Só Rubis, e Topázios em necessidade, podem se fundir.','Lei: Rubis e Topázios');}},
                    {label:'🤐 Abafar o caso (−4 dissidência local, −3% ordem)',action:()=>{p.dissent=clamp((Number(p.dissent)||0)-4);state.order=clamp((Number(state.order)||0)-3);chron('Caso abafado em '+p.shortName,'A deserção de '+ev.name+' não foi comentada oficialmente.','Silêncio');}}]};},
        death(ev){
            const ms=(state.matriarchs||[]).filter(m=>m.courtStatus==='court');
            return {arcTag:'🕯 Luto na Corte • '+ev.name,speaker:'Pérolas da Corte • Salão do Trono',
                text:ev.name+' '+(ev.killer?'foi morta '+ev.killer:'foi estilhaçada')+'. A Corte espera um gesto da '+sup()+'.',
                consequenceHint:'Afeta a lealdade das Diamantes que restam.',
                choices:[
                    {label:'🕯️ Funeral de Estado (−40 minerais, Diamantes +4 lealdade)',action:()=>{state.minerals=Math.max(0,(Number(state.minerals)||0)-40);ms.forEach(m=>m.loyalty=clamp(m.loyalty+4));chron('Funeral de '+ev.name,'A Corte se reuniu em silêncio diante da gema da Diamante.','Lealdade +4');}},
                    {label:'⚖️ Retomar os trabalhos sem cerimônia (+5% ordem, Diamantes −3 lealdade)',action:()=>{state.order=clamp((Number(state.order)||0)+5);ms.forEach(m=>m.loyalty=clamp(m.loyalty-3));chron('Sem luto oficial','O Império seguiu adiante como se nada tivesse acontecido.','Ordem +5%');}},
                    ...(ev.killer?[{label:'🔥 Jurar vingança diante de todas (Diamantes duras +5 lealdade, gentis −3)',action:()=>{ms.forEach(m=>{const t=(window.DIAMOND_TONES||{})[m.personalityId];m.loyalty=clamp(m.loyalty+(t==='harsh'?5:t==='gentle'?-3:1));});chron('Juramento de vingança','A '+sup()+' jurou que a morte de '+ev.name+' será cobrada.','Vingança');}}]:[])]};},
        lava(ev,p){
            return {arcTag:'🌋 Lava no jardim de infância • '+p.shortName,speaker:reporter(p,'science'),
                text:'A erupção em '+p.name+' segue avançando sobre os lotes do jardim de infância. Ainda há Gems trabalhando perto da frente de lava.',
                consequenceHint:'Produção contra segurança das Gems.',
                choices:[
                    {label:'🏃 Evacuar a área (−150 minerais de produção, −4 dissidência local)',action:()=>{mineralsAt(p,-150);p.dissent=clamp((Number(p.dissent)||0)-4);chron('Evacuação em '+p.shortName,'As Gems foram retiradas da frente de lava.','Gems a salvo');}},
                    {label:'⛏️ Manter o turno (+120 minerais, Gems podem ser atingidas, +6 dissidência)',action:()=>{mineralsAt(p,120);p.dissent=clamp((Number(p.dissent)||0)+6);if(window.GempireDisasters)GempireDisasters.hitGems(p,3,.3);chron('Turno mantido sob lava em '+p.shortName,'A produção não parou. Algumas Gems não voltaram.','+120 minerais');}}]};},
        asteroid(ev,p){
            if(!(ev.minerals>0))return null;
            return {arcTag:'☄️ Cratera de impacto • '+p.shortName,speaker:reporter(p,'science'),
                text:'O asteroide '+ev.size+' que caiu em '+p.name+' trouxe cerca de '+Math.round(ev.minerals).toLocaleString('pt-BR')+' unidades de minério novo. A cratera ainda está instável.',
                consequenceHint:'Como aproveitar o material trazido pelo impacto.',
                choices:[
                    {label:'⛏️ Lavrar a cratera já (+150 minerais, +10% calor sísmico)',action:()=>{mineralsAt(p,150);p.seismicHeat=clamp((Number(p.seismicHeat)||0)+10);chron('Lavra da cratera em '+p.shortName,'As brocas desceram na cratera ainda quente.','+150 minerais');}},
                    {label:'🔬 Estudar o material primeiro (+60 tecnologia)',action:()=>{state.tech=(Number(state.tech)||0)+60;chron('Estudo do asteroide','Zircônias e Peridots catalogaram o material do impacto.','+60 tecnologia');}}]};},
        rebelWin(ev,p){
            const r=window.GempireResistance&&GempireResistance._res(p);if(!r||!(r.members>0))return null;
            const lead=r.leader&&r.leader.identified?r.leader.name:null;
            return {arcTag:'🔥 Revés contra os rebeldes • '+p.shortName,speaker:reporter(p,'military'),
                text:'Os rebeldes de '+p.name+' venceram um confronto. São cerca de '+r.members+' Gems'+(lead?', lideradas por '+lead:'')+', e parte das obedientes começou a mudar de lado.',
                consequenceHint:'Resposta ao avanço rebelde.',
                choices:[
                    {label:'⚔️ Retaliação imediata (rebeldes −10, +8 dissidência local)',action:()=>{GempireResistance.reduce(p,10,'Retaliação');p.dissent=clamp((Number(p.dissent)||0)+8);chron('Retaliação em '+p.shortName,'A resposta imperial veio rápida e dura.','Rebeldes −10');}},
                    {label:'🗣️ Ouvir as queixas das obedientes (−10 dissidência local, rebeldes +3)',action:()=>{p.dissent=clamp((Number(p.dissent)||0)-10);const rr=GempireResistance._res(p);rr.strength=clamp(rr.strength+3);chron('Escuta em '+p.shortName,'A governança ouviu as obedientes antes que mais Gems mudassem de lado.','Dissidência −10');}}]};},
        rebelLoss(ev,p){
            return {arcTag:'⛓ Rebeldes capturadas • '+p.shortName,speaker:reporter(p,'military'),
                text:'As tropas de '+p.name+' derrotaram os rebeldes: cerca de '+ev.n+' Gems caíram. Algumas foram capturadas vivas e aguardam a decisão da '+sup()+'.',
                consequenceHint:'O destino das prisioneiras pesa na colônia.',
                choices:[
                    {label:'🫧 Embolhar as prisioneiras (+6% ordem, +3 dissidência local)',action:()=>{state.order=clamp((Number(state.order)||0)+6);p.dissent=clamp((Number(p.dissent)||0)+3);chron('Prisioneiras embolhadas em '+p.shortName,'As rebeldes capturadas foram embolhadas.','Ordem +6%');}},
                    {label:'🕊️ Perdoar quem jurar lealdade (−8 dissidência local, −3% ordem)',action:()=>{p.dissent=clamp((Number(p.dissent)||0)-8);state.order=clamp((Number(state.order)||0)-3);chron('Perdão em '+p.shortName,'As prisioneiras que juraram lealdade voltaram ao trabalho.','Clemência');}}]};},
        colonized(ev,p){
            const gov=governorName(p);
            return {arcTag:'🪐 Primeiro relatório • '+p.shortName,speaker:reporter(p,'civil'),
                text:'O núcleo administrativo de '+p.name+' está de pé'+(gov?', sob '+gov:', ainda sem governante')+'. As primeiras Gems perguntam qual será a vocação do novo mundo.',
                consequenceHint:'Define o tom inicial da colônia.',
                choices:[
                    {label:'⛏️ Mundo de extração (+120 minerais, +5 dissidência)',action:()=>{mineralsAt(p,120);p.dissent=clamp((Number(p.dissent)||0)+5);chron('Vocação de '+p.shortName,'O novo mundo nasceu para extrair.','Extração');}},
                    {label:'🏛️ Mundo estável e bem cuidado (−8 dissidência)',action:()=>{p.dissent=clamp((Number(p.dissent)||0)-8);chron('Vocação de '+p.shortName,'O novo mundo começou com cuidado e calma.','Estabilidade');}},
                    {label:'🔬 Mundo de estudo (+50 tecnologia)',action:()=>{state.tech=(Number(state.tech)||0)+50;chron('Vocação de '+p.shortName,'O novo mundo recebeu as primeiras Zircônias e Peridots pesquisadoras.','+50 tecnologia');}}]};}
    };
    // ------------------------------------------------------------ assuntos por estado real
    const BY_STATE=[
        // Nativos hostis.
        ()=>{const p=Object.values(PLANETS).find(p=>p.colonized&&p.organicLifePresent&&window.GempireDisasters&&GempireDisasters._hz(p).natives.hostility>=55&&!(GempireDisasters._hz(p).natives.truceUntil>now()));if(!p)return null;
            const h=Math.round(GempireDisasters._hz(p).natives.hostility);
            return {key:'natives:'+p.id,arcTag:'🌿 Nativos inquietos • '+p.shortName,speaker:reporter(p,'military'),
                text:'Os seres biológicos de '+p.name+' estão cada vez mais agressivos (hostilidade '+h+'%). Atacaram patrulhas perto das brocas. Se nada mudar, isso vira guerra.',
                consequenceHint:'Repelir custa soldados; o tratado custa 200 minerais e 50 de tecnologia.',
                choices:[{label:'⚔️ Repelir com as tropas',action:()=>GempireDisasters.repelNatives(p.id)},{label:'🤝 Propor tratado (200 minerais, 50 tecnologia)',action:()=>GempireDisasters.treatyNatives(p.id)},{label:'⏳ Observar por enquanto',action:()=>chron('Nativos observados em '+p.shortName,'A '+sup()+' preferiu esperar.','Hostilidade '+h+'%')}]};},
        // Reservas no fim.
        ()=>{const p=Object.values(PLANETS).find(p=>p.colonized&&Number(p.resourceTotal)>0&&(Number(p.resourcesRemaining)||0)/Number(p.resourceTotal)<.15&&(Number(p.resourcesRemaining)||0)>0);if(!p)return null;
            const left=Math.round((Number(p.resourcesRemaining)||0)/Number(p.resourceTotal)*100);
            return {key:'depleted:'+p.id,arcTag:'🪨 Reservas no fim • '+p.shortName,speaker:reporter(p,'science'),
                text:'Restam só '+left+'% das reservas de '+p.name+'. As Peridots precisam saber se continuam até o fim ou se poupam o que sobra.',
                consequenceHint:'Um planeta esgotado não sustenta a colônia nem a forja de uma Diamante.',
                choices:[{label:'⛏️ Extrair até a última rocha (+100 minerais, +6 dissidência)',action:()=>{mineralsAt(p,100);p.dissent=clamp((Number(p.dissent)||0)+6);chron('Extração final em '+p.shortName,'As brocas seguem até o fim das reservas.','+100 minerais');}},
                    {label:'🛑 Reduzir o ritmo (−6 dissidência local)',action:()=>{p.dissent=clamp((Number(p.dissent)||0)-6);p.miningSlowed=true;chron('Ritmo reduzido em '+p.shortName,'As Peridots pouparam o que restava do planeta.','Dissidência −6');}}]};},
        // Tesouro sangrando.
        ()=>{if(!window.GempireTreasury)return null;const t=GempireTreasury._t(),recent=(t.history||[]).filter(h=>now()-(Number(h.at)||0)<15*MIN);const spent=recent.reduce((a,h)=>a+(Number(h.cost)||0),0);
            if(spent<Math.max(300,(Number(state.tech)||0)*.4)||t.policy==='closed')return null;
            return {key:'treasury',arcTag:'💠 Tesouro de tecnologia • Corte',speaker:'Peridot tesoureira • Salão do Trono',
                text:'Nos últimos 15 minutos, as Diamantes gastaram '+Math.round(spent).toLocaleString('pt-BR')+' de tecnologia do tesouro comum em projetos próprios. Restam '+Math.round(Number(state.tech)||0).toLocaleString('pt-BR')+'.',
                consequenceHint:'Muda a política do tesouro compartilhado.',
                choices:[{label:'🔒 Fechar o tesouro (Diamantes −2 lealdade)',action:()=>{GempireTreasury.setPolicy('closed');(state.matriarchs||[]).forEach(m=>m.loyalty=clamp(m.loyalty-2));}},
                    {label:'⚖️ Uso moderado',action:()=>GempireTreasury.setPolicy('moderate')},
                    {label:'✦ Deixar livre (Diamantes +2 lealdade)',action:()=>{GempireTreasury.setPolicy('free');(state.matriarchs||[]).forEach(m=>m.loyalty=clamp(m.loyalty+2));}}]};}
    ];

    function choose(){
        const evs=(Array.isArray(state.recentEvents)?state.recentEvents:[]).filter(e=>!e.told&&now()-(Number(e.at)||0)<WINDOW&&BY_EVENT[e.kind]);
        const out=[];
        evs.forEach(ev=>{const p=ev.planetId?PLANETS[ev.planetId]:null;if(ev.planetId&&(!p||!p.colonized))return;try{const c=BY_EVENT[ev.kind](ev,p);if(c){c.onPick=()=>{ev.told=true;evs.forEach(o=>{if(o.kind===ev.kind&&o.planetId===ev.planetId)o.told=true;});};c.real=true;c.key=c.arcTag+'|'+ev.at;out.push(c);}}catch(e){console.warn('Conferência',ev.kind,e);}});
        // Prefere um assunto diferente do último.
        const base=c=>String(c.arcTag||'').replace(/•.*$/,'').trim();
        const recent=Array.isArray(state.recentPetitionBases)?state.recentPetitionBases.slice(0,3):[state.lastPetitionBase];
        const fresh=out.filter(c=>!recent.includes(base(c)));
        if(fresh.length)return fresh[Math.floor(Math.random()*fresh.length)];
        if(out.length&&Math.random()<.5)return out[Math.floor(Math.random()*out.length)];
        const st=BY_STATE.map(f=>{try{return f();}catch(e){return null;}}).filter(Boolean);
        if(!st.length)return null;const c=st[Math.floor(Math.random()*st.length)];return c;
    }
    window.GempireConferences={pick:choose};
})();
