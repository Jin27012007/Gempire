/* =========================================================================
 * GEMPIRE · Salão de Audiências
 *
 * Audiências montadas pela jogadora, em vez de botões fixos:
 *  1. Audiência particular — escolha o LOCAL, a POSTURA e a PAUTA. Cada Diamante
 *     reage conforme o temperamento e a personalidade, e o resultado vai de
 *     "brilhante" a "desastre". Ela se lembra do que funcionou (♥) e do que não (✕),
 *     e repetir a mesma pauta seguidamente rende menos.
 *  2. Títulos da Corte — cinco honrarias únicas, cada uma com efeito contínuo
 *     enquanto a portadora estiver leal. Dar um título desperta ciúme nas rivais.
 *  3. Juramento de lealdade — pode ser aceito ou recusado; aceito, segura a lealdade.
 *  4. Audiência conjunta — duas ou três Diamantes ao mesmo tempo: reconciliar,
 *     selar aliança, arbitrar, planejar juntas ou jogar uma contra a outra.
 *  5. Dia de Petições — todas trazem um pedido; você atende até três.
 *
 * Carregado depois de gempire-court.js. Estado em state.audiences (vai no save).
 * ========================================================================= */
(function(){
    'use strict';
    const MIN=60000;
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const fmt=n=>Math.round(Number(n)||0).toLocaleString('pt-BR');
    const dur=s=>typeof formatDuration==='function'?formatDuration(s):Math.ceil(s)+'s';
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const C=()=>window.GempireCourt&&GempireCourt.api;
    const matriarchs=()=>Array.isArray(state.matriarchs)?state.matriarchs:[];
    const byId=id=>matriarchs().find(m=>m.id===id)||null;
    const toneOf=m=>(window.DIAMOND_TONES||{})[m&&m.personalityId]||'grand';
    const graced=m=>!!(window.diamondBallGrace&&window.diamondBallGrace(m));
    const essence=()=>typeof essenceValue==='function'?essenceValue(state.essence):Number(state.essence)||0;
    const short=n=>String(n||'').replace(/^Diamante\s+/i,'');
    const T=(m,o)=>{const v=o[toneOf(m)]??o.any;return Array.isArray(v)?pick(v):v;};
    const supreme=()=>state.firstDiamond?.name||'Suprema';
    function governed(m){return Object.values(PLANETS).find(p=>p.colonized&&p.governor==='matriarch_'+m.id)||null;}
    function present(m){return m&&m.courtStatus==='court'&&!(Number(m.isolatedUntil)>now());}

    function A(){
        const a=state.audiences=state.audiences&&typeof state.audiences==='object'?state.audiences:{};
        a.hist=a.hist&&typeof a.hist==='object'?a.hist:{};
        a.taste=a.taste&&typeof a.taste==='object'?a.taste:{};
        a.titles=a.titles&&typeof a.titles==='object'?a.titles:{};
        a.oaths=a.oaths&&typeof a.oaths==='object'?a.oaths:{};
        a.cd=a.cd&&typeof a.cd==='object'?a.cd:{};
        a.secrets=Number(a.secrets)||0;a.acc=Number(a.acc)||0;
        a.petitions=a.petitions&&typeof a.petitions==='object'?a.petitions:null;
        return a;
    }
    function bond(m){
        if(typeof window.ensureDiamondSocialData==='function')window.ensureDiamondSocialData();
        return state.diamondSocial?.relations?.[m.id]||null;
    }
    function cdLeft(key){return Math.max(0,((Number(A().cd[key])||0)-now())/1000);}
    function setCd(key,sec){A().cd[key]=now()+sec*1000;}

    // ------------------------------------------------------------ catálogo
    // pref: quanto cada temperamento aprecia (−1 a +1). like/dislike: personalidades específicas.
    const SETTINGS={
        throne:{icon:'👑',label:'Sala do Trono',desc:'Formal e solene. Reforça a hierarquia.',pref:{harsh:.7,cerebral:.3,grand:.3,gentle:-.4},like:['traditionalist','militarist','guardian'],fx:{obedience:3,respect:2}},
        garden:{icon:'🌿',label:'Jardim privado',desc:'Íntimo, longe dos olhares. Aproxima.',pref:{gentle:.9,grand:.2,cerebral:.1,harsh:-.3},like:['naturalist','empathic','melancholic'],fx:{friendship:3,trust:3}},
        hall:{icon:'🏛',label:'Salão diante da Corte',desc:'Público: tudo vale mais, para o bem e para o mal. As outras assistem.',pref:{grand:.9,harsh:.2,cerebral:-.2,gentle:-.4},like:['hedonist','artist','visionary'],dislike:['isolationist','melancholic'],public:true,fx:{respect:2}},
        observatory:{icon:'🔭',label:'Observatório imperial',desc:'Entre mapas estelares e cálculos.',pref:{cerebral:.9,grand:.2,gentle:0,harsh:-.2},like:['scholar','technocrat','visionary'],fx:{respect:3}},
        yard:{icon:'⚔',label:'Pátio de treino',desc:'Entre armas e formações. Diamantes duras se sentem em casa.',pref:{harsh:.9,grand:-.1,cerebral:-.2,gentle:-.6},like:['militarist','guardian','zealot'],fx:{respect:2,obedience:1}},
        colony:{icon:'◎',label:'Visita à colônia dela',desc:'Você vai até o mundo que ela governa. Acalma as Gems de lá.',pref:{gentle:.6,grand:.5,harsh:.3,cerebral:.3},need:m=>governed(m)?'':'Ela não governa nenhuma colônia',fx:{trust:2},colony:true}
    };
    const STANCES={
        warm:{icon:'☀',label:'Calorosa',pref:{gentle:.8,grand:.4,cerebral:0,harsh:-.3},fx:{friendship:2,tension:-2}},
        formal:{icon:'⚖',label:'Formal',pref:{cerebral:.6,harsh:.5,grand:-.1,gentle:-.1},fx:{respect:1}},
        stern:{icon:'⚑',label:'Severa',pref:{harsh:.4,cerebral:-.1,grand:-.5,gentle:-.8},fx:{obedience:3,tension:2}},
        flattering:{icon:'✦',label:'Lisonjeira',pref:{grand:.9,gentle:.2,harsh:-.5,cerebral:-.4},like:['hedonist','artist'],dislike:['ascetic','scholar'],fx:{friendship:1}},
        candid:{icon:'◇',label:'Franca',pref:{cerebral:.7,harsh:.5,gentle:.3,grand:-.2},like:['reformer','scholar'],fx:{trust:2}}
    };
    // Cada pauta: tone = afinidade por temperamento, base = efeito numa audiência "boa".
    const AGENDA={
        praise:{icon:'✨',label:'Elogiar o trabalho dela',pref:{grand:.6,gentle:.5,harsh:.1,cerebral:.1},base:{loyalty:6,friendship:2}},
        gift:{icon:'🎁',label:'Oferecer um presente',pref:{grand:.4,gentle:.2,harsh:0,cerebral:0},base:{loyalty:5,friendship:3},sub:'gift'},
        honor:{icon:'🏅',label:'Conceder um título',pref:{grand:.6,harsh:.4,cerebral:.3,gentle:.2},base:{loyalty:10,respect:4},sub:'title'},
        counsel:{icon:'🜂',label:'Pedir o conselho dela',pref:{cerebral:.8,gentle:.4,harsh:.3,grand:.3},like:['scholar','technocrat','reformer'],base:{loyalty:3,respect:4,trust:2}},
        confide:{icon:'☾',label:'Confiar um segredo',pref:{gentle:.7,grand:.3,cerebral:.2,harsh:0},base:{trust:7,friendship:5,loyalty:3}},
        oath:{icon:'🜃',label:'Pedir um juramento de lealdade',pref:{harsh:.4,cerebral:0,gentle:-.1,grand:-.4},dislike:['reformer','isolationist','visionary'],base:{obedience:8}},
        favor:{icon:'🤝',label:'Pedir um favor (essência dela)',pref:{gentle:.3,harsh:.1,cerebral:0,grand:-.2},base:{respect:1}},
        tribute:{icon:'⚖',label:'Exigir tributo',pref:{harsh:0,cerebral:-.2,gentle:-.4,grand:-.6},base:{obedience:4,loyalty:-4},sub:'tribute'},
        performance:{icon:'♪',label:'Pedir uma apresentação',pref:{grand:.9,cerebral:.3,gentle:.2,harsh:-.2},like:['artist','hedonist','visionary'],base:{loyalty:5,friendship:3}},
        duel:{icon:'⚔',label:'Duelo de entretenimento',pref:{harsh:.8,grand:.8,cerebral:.2,gentle:.1},like:['militarist','guardian','zealot','hedonist','artist'],base:{loyalty:4,friendship:4,tension:-2}},
        reprimand:{icon:'⚠',label:'Repreender a conduta',pref:{harsh:-.2,cerebral:-.3,gentle:-.6,grand:-.8},base:{obedience:7,loyalty:-5,tension:3}},
        freedom:{icon:'🕊',label:'Conceder liberdade de governo',pref:{grand:.5,gentle:.4,cerebral:.4,harsh:.2},like:['reformer','visionary','isolationist'],need:m=>governed(m)?'':'Ela não governa nenhuma colônia',base:{autonomy:12,loyalty:6}}
    };
    // Combinações que fazem sentido juntas rendem mais.
    const COMBOS=[
        {s:'yard',a:'duel',v:.45},{s:'hall',a:'duel',v:.35},{s:'observatory',a:'counsel',v:.4},{s:'garden',a:'confide',v:.45},{s:'hall',a:'performance',v:.45},
        {s:'hall',a:'honor',v:.4},{s:'throne',a:'oath',v:.45},{s:'colony',a:'freedom',v:.35},{s:'colony',a:'praise',v:.3},
        {st:'warm',a:'confide',v:.25},{st:'stern',a:'reprimand',v:.2},{st:'flattering',a:'performance',v:.25},{st:'candid',a:'counsel',v:.25},
        {st:'warm',a:'tribute',v:-.35},{st:'flattering',a:'reprimand',v:-.4},{st:'stern',a:'confide',v:-.45},{s:'garden',a:'duel',v:-.25},{s:'hall',a:'confide',v:-.6}
    ];
    const GIFTS={
        essence:{label:'Essência',sizes:[150,600,2000],unit:'essência',pref:{grand:.6,gentle:.2,cerebral:0,harsh:0}},
        minerals:{label:'Minerais para a colônia dela',sizes:[300,1200,4000],unit:'minerais',pref:{harsh:.5,gentle:.5,cerebral:.2,grand:-.2},need:m=>governed(m)?'':'Ela não governa nenhuma colônia'},
        tech:{label:'Tecnologia para os projetos dela',sizes:[200,800,2500],unit:'tecnologia',pref:{cerebral:.8,harsh:.1,grand:.1,gentle:0}},
        relic:{label:'Uma relíquia pessoal sua',sizes:[0],unit:'',pref:{gentle:.6,grand:.6,harsh:.2,cerebral:.2},once:true}
    };
    const TRIBUTES=[{p:.15,label:'15% da essência dela'},{p:.35,label:'35%'},{p:.6,label:'60%'}];
    const TITLES={
        hand:{icon:'✋',label:'Mão da Suprema',desc:'+0,25 obediência/min em toda a Corte.',pref:{harsh:.6,cerebral:.4,grand:.5,gentle:.2}},
        frontier:{icon:'🛡',label:'Guardiã das Fronteiras',desc:'−0,4 dissidência/min em todas as colônias.',pref:{harsh:.9,gentle:.1,cerebral:.1,grand:0}},
        council:{icon:'📜',label:'Sábia do Conselho',desc:'+3 tecnologia/min por ponto de poder dela.',pref:{cerebral:.9,gentle:.2,grand:.1,harsh:-.1}},
        heart:{icon:'♥',label:'Coração da Corte',desc:'Diamantes abaixo de 70 de lealdade recuperam +0,3/min.',pref:{gentle:.9,grand:.3,cerebral:0,harsh:-.2}},
        star:{icon:'★',label:'Estrela do Império',desc:'+4 essência/min no mundo aberto.',pref:{grand:.9,gentle:.2,cerebral:0,harsh:0}}
    };
    const TIER={brilliant:{label:'Brilhante',mul:1.6,color:'#6ee7b7'},good:{label:'Boa',mul:1,color:'#a7f3d0'},lukewarm:{label:'Morna',mul:.45,color:'#fcd34d'},disaster:{label:'Desastre',mul:-.6,color:'#fb7185'}};
    const REPLIES={
        brilliant:{harsh:['Isto, sim, é falar com uma Diamante.','Raramente saio de uma audiência satisfeita. Hoje saio.'],gentle:['Eu não esperava tanto cuidado. Obrigada, de coração.','Vou lembrar deste momento por muito tempo.'],cerebral:['Escolhas impecáveis. Resultado acima do previsto.','Você me surpreendeu. Positivamente.'],grand:['Magnífico! A Corte inteira vai comentar.','Isto foi digno de nós duas.']},
        good:{harsh:['Bem conduzido.','Aceitável. Seguimos.'],gentle:['Foi bom estar com você.','Obrigada por me receber.'],cerebral:['Audiência produtiva.','Bom uso do nosso tempo.'],grand:['Muito agradável.','Gostei. Com algumas ressalvas de estilo.']},
        lukewarm:{harsh:['Podia ter sido uma mensagem.','Hm. Esperava mais.'],gentle:['Foi... tudo bem, eu acho.','Senti você distante.'],cerebral:['Rendimento baixo para o tempo investido.','Pouco a registrar.'],grand:['Que sem graça.','Já tive audiências mais memoráveis.']},
        disaster:{harsh:['Isso foi um insulto. Não esquecerei.','Não me trate assim outra vez.'],gentle:['Por que você fez isso comigo?','Eu saí de lá me sentindo pequena.'],cerebral:['Escolhas inadequadas em todos os níveis.','Isso só gerou atrito. Registrado.'],grand:['Que humilhação! E diante de quem?','Inaceitável. Simplesmente inaceitável.']}
    };
    const LABEL={loyalty:'lealdade',obedience:'obediência',autonomy:'autonomia',grievances:'queixa(s)',authority:'autoridade',friendship:'amizade',trust:'confiança',respect:'respeito',tension:'tensão'};

    // ------------------------------------------------------------ preferência e memória
    function prefOf(def,m){
        if(!def)return 0;let v=Number(def.pref?.[toneOf(m)])||0;
        if(def.like&&def.like.includes(m.personalityId))v+=.35;
        if(def.dislike&&def.dislike.includes(m.personalityId))v-=.45;
        return v;
    }
    function taste(m){const a=A();return a.taste[m.id]=a.taste[m.id]&&typeof a.taste[m.id]==='object'?a.taste[m.id]:{};}
    function history(m){const a=A();return a.hist[m.id]=Array.isArray(a.hist[m.id])?a.hist[m.id]:[];}
    function noveltyPenalty(m,agenda,setting){
        const h=history(m).filter(x=>now()-x.at<20*MIN);
        const same=h.filter(x=>x.agenda===agenda).length,place=h.filter(x=>x.setting===setting).length;
        return Math.min(.9,same*.3)+Math.max(0,place-1)*.15;
    }
    function moodBias(m){
        const b=bond(m),L=Number(m.loyalty)||0;
        return (L-55)/120+(b?((Number(b.friendship)||40)-45)/200-(Number(b.tension)||0)/150:0)-(Number(m.grievances)||0)*.08;
    }
    function scoreOf(m,o){
        const setting=SETTINGS[o.setting],stance=STANCES[o.stance],ag=AGENDA[o.agenda];
        let s=prefOf(setting,m)*.8+prefOf(stance,m)*.8+prefOf(ag,m)+moodBias(m);
        COMBOS.forEach(c=>{if((c.s?c.s===o.setting:true)&&(c.st?c.st===o.stance:true)&&c.a===o.agenda)s+=c.v;});
        if(o.agenda==='gift'&&o.gift){const g=GIFTS[o.gift.kind];s+=prefOf(g,m)*.6+(g.sizes.indexOf(o.gift.size)>=0?g.sizes.indexOf(o.gift.size)*.25:0);if(o.gift.kind==='relic')s+=.3;}
        if(o.agenda==='honor'&&o.title)s+=prefOf(TITLES[o.title],m)*.7;
        if(o.agenda==='tribute')s-=(o.tribute||0)*.8;
        if(!o.noNovelty)s-=noveltyPenalty(m,o.agenda,o.setting);
        return s;
    }
    function tierOf(score){return score>=1.25?'brilliant':score>=.35?'good':score>=-.5?'lukewarm':'disaster';}
    // O que a jogadora já descobriu sobre ela: ♥ funcionou bem, ✕ foi mal.
    function learn(m,key,tier){const t=taste(m);t[key]=tier==='brilliant'||tier==='good'?1:tier==='disaster'?-1:0;}
    function mark(m,key){const v=taste(m)[key];return v===1?' <i class="aud-like">♥</i>':v===-1?' <i class="aud-dislike">✕</i>':'';}
    // Previsão aproximada (sem o acaso), pelos sinais que ela dá: temperamento à vista.
    function forecast(m,o){
        if(!o.setting||!o.stance||!o.agenda)return null;const s=scoreOf(m,o);
        return s>=1?'Ela parece muito receptiva.':s>=.3?'Tudo indica uma boa audiência.':s>=-.3?'Difícil prever. Pode ser morna.':'Os sinais não são bons.';
    }

    // ------------------------------------------------------------ efeitos
    function apply(m,fx,mul,chips){
        const b=bond(m);
        Object.entries(fx).forEach(([k,v])=>{
            v=Math.round(v*(mul??1));if(!v)return;
            if(k==='loyalty'){if(v<0&&graced(m)){chips.push('Graça do baile protegeu a lealdade');return;}if(C())C().changeLoyalty(m,v);else m.loyalty=clamp(m.loyalty+v);}
            else if(k==='obedience'){if(v<0&&graced(m))return;m.obedience=clamp((Number(m.obedience)||0)+v);}
            else if(k==='autonomy')m.autonomy=clamp((Number(m.autonomy)||0)+v);
            else if(k==='grievances')m.grievances=Math.max(0,(Number(m.grievances)||0)+v);
            else if(k==='authority')m.authority=clamp((Number.isFinite(m.authority)?m.authority:50)+v);
            else if(b&&k in b)b[k]=clamp((Number(b[k])||0)+v);
            else return;
            chips.push((v>0?'+':'')+v+' '+LABEL[k]);
        });
    }
    // Lado bom e lado ruim de uma pauta: o ruim não é multiplicado pelo sucesso.
    function scaled(base,mul){const out={};Object.entries(base).forEach(([k,v])=>{const bad=(k==='tension'||k==='grievances')?v>0:v<0;out[k]=bad?(mul<0?v*1.3:v):v*mul;});return out;}
    function spendEssence(n){if(essence()<n)return false;state.essence=essence()-n;return true;}
    function giftCost(g){const def=GIFTS[g.kind];if(g.kind==='essence')return essence()>=g.size?'':'Faltam '+fmt(g.size-essence())+' de essência';if(g.kind==='minerals')return (Number(state.minerals)||0)>=g.size?'':'Faltam '+fmt(g.size-(Number(state.minerals)||0))+' minerais';if(g.kind==='tech')return (Number(state.tech)||0)>=g.size?'':'Faltam '+fmt(g.size-(Number(state.tech)||0))+' de tecnologia';return '';}
    function blockOf(m,o){
        if(!m)return 'Escolha uma Diamante';if(!present(m))return m.name+' não está disponível na Corte';
        const left=cdLeft('p:'+m.id);if(left>0)return 'Ela acabou de sair de uma audiência · '+dur(left);
        if(!o.setting||!o.stance||!o.agenda)return 'Escolha local, postura e pauta';
        const s=SETTINGS[o.setting],a=AGENDA[o.agenda];if(s.need&&s.need(m))return s.need(m);if(a.need&&a.need(m))return a.need(m);
        if(o.agenda==='gift'){if(!o.gift)return 'Escolha o presente';const g=GIFTS[o.gift.kind];if(g.need&&g.need(m))return g.need(m);if(g.once&&taste(m)['relic:given'])return 'Ela já recebeu uma relíquia sua';const c=giftCost(o.gift);if(c)return c;}
        if(o.agenda==='honor'){if(!o.title)return 'Escolha o título';const h=A().titles[o.title];if(h===m.id)return 'Ela já tem este título';}
        if(o.agenda==='tribute'&&!o.tribute)return 'Escolha quanto exigir';
        if(o.agenda==='oath'&&A().oaths[m.id]>now())return 'Ela ainda está sob juramento';
        return '';
    }
    function titleOf(m){const t=A().titles;return Object.keys(t).find(k=>t[k]===m.id)||null;}

    function hold(m,o){
        const block=blockOf(m,o);if(block){notify(block,true);return null;}
        const a=A(),setting=SETTINGS[o.setting],ag=AGENDA[o.agenda],noise=(Math.random()-.5)*.6,score=scoreOf(m,o)+noise;let tier=tierOf(score);
        // Repetir a mesma coisa entedia (audiência morna), mas não transforma em ofensa o que ela aprovaria.
        const bored=noveltyPenalty(m,o.agenda,o.setting)>=.3&&tierOf(scoreOf(m,Object.assign({},o,{noNovelty:true}))+noise)!=='disaster'&&tier==='disaster';
        if(bored)tier='lukewarm';
        const mul=TIER[tier].mul*(setting.public?1.4:1);
        const chips=[],lines=[];let extra='',duel=null;
        // A pauta em si.
        if(o.agenda==='gift'){
            const g=o.gift,def=GIFTS[g.kind],p=governed(m);
            if(g.kind==='essence'){spendEssence(g.size);m.essence=(Number(m.essence)||0)+g.size;chips.push('−'+fmt(g.size)+' essência (vai para ela)');}
            else if(g.kind==='minerals'){state.minerals=(Number(state.minerals)||0)-g.size;if(p&&typeof addPlanetEconomyValue==='function')addPlanetEconomyValue(p.id,'minerals',g.size);chips.push('−'+fmt(g.size)+' minerais → '+p.shortName);}
            else if(g.kind==='tech'){state.tech=(Number(state.tech)||0)-g.size;m.authority=clamp((Number.isFinite(m.authority)?m.authority:50)+3);chips.push('−'+fmt(g.size)+' tecnologia');}
            else{taste(m)['relic:given']=1;chips.push('Relíquia entregue (só uma por Diamante)');}
            const sizeMul=g.kind==='relic'?2.2:[1,1.8,3][def.sizes.indexOf(g.size)]||1;
            apply(m,scaled(ag.base,mul*sizeMul),1,chips);extra=def.label.toLowerCase()+(g.size?' · '+fmt(g.size):'');
        }else if(o.agenda==='honor'){
            const prev=a.titles[o.title]&&byId(a.titles[o.title]),cur=titleOf(m),t=TITLES[o.title];
            if(cur)delete a.titles[cur];
            if(prev&&prev!==m){if(C())C().changeLoyalty(prev,-12);prev.grievances=(Number(prev.grievances)||0)+1;chips.push(short(prev.name)+' perdeu o título: −12 lealdade, +1 queixa');if(C())C().changeRelation(m.id,prev.id,-15);}
            a.titles[o.title]=m.id;m.authority=clamp((Number.isFinite(m.authority)?m.authority:50)+6);
            apply(m,scaled(ag.base,Math.max(.4,mul)),1,chips);chips.push('Título: '+t.label);extra=t.label;
            // Ciúme de quem queria brilhar.
            matriarchs().forEach(x=>{if(x===m||x===prev||!present(x))return;const r=C()?C().relation(m.id,x.id):0;if(r<0||toneOf(x)==='grand'){if(C())C().changeLoyalty(x,-2,false);if(C())C().changeRelation(m.id,x.id,-4);}});
        }else if(o.agenda==='tribute'){
            const refuse=m.loyalty<35||(tier==='disaster'&&Math.random()<.6)||Math.random()<((Number(m.autonomy)||0)-45)/150;
            if(refuse){apply(m,{loyalty:-6,tension:5,autonomy:4},1,chips);lines.push(T(m,{harsh:'Tributo? Venha buscar.',gentle:'Não posso tirar mais das minhas Gems.',cerebral:'Recuso. Não há justificativa.',grand:'Pagar a você? Depois disto? Jamais.'}));extra='recusado';}
            else{const take=Math.floor((Number(m.essence)||0)*o.tribute)+Math.round(30*(Number(m.diamondPower)||1.5)*(1+o.tribute*2));m.essence=Math.max(0,(Number(m.essence)||0)-Math.floor((Number(m.essence)||0)*o.tribute));state.essence=essence()+take;chips.push('+'+fmt(take)+' essência');apply(m,{obedience:4,loyalty:-Math.round(4+o.tribute*18),tension:Math.round(o.tribute*8)},setting.public?1.3:1,chips);extra=Math.round(o.tribute*100)+'%';}
        }else if(o.agenda==='favor'){
            const b=bond(m),willing=(Number(m.loyalty)||0)*.6+(b?(Number(b.friendship)||0)*.4:20)+(tier==='brilliant'?20:tier==='good'?8:tier==='disaster'?-30:0);
            const own=Number(m.essence)||0,p=governed(m),pMin=p&&typeof planetEconomyValue==='function'?Number(planetEconomyValue(p.id,'minerals'))||0:0;
            if(willing<55){apply(m,{tension:3,loyalty:-2},1,chips);lines.push(T(m,{harsh:'Favores se conquistam.',gentle:'Desculpe... agora não consigo.',cerebral:'Nosso saldo de confiança não comporta isso.',grand:'Favores? Primeiro me trate à altura.'}));extra='negado';}
            else if(own>=40){const give=Math.max(40,Math.floor(own*(willing>=75?.3:.18)));m.essence-=give;state.essence=essence()+give;chips.push('+'+fmt(give)+' essência dela');apply(m,{respect:1,friendship:1},1,chips);lines.push(T(m,{harsh:'Tome. Lembre-se de quem ajudou.',gentle:'Claro que ajudo. É para isso que estamos juntas.',cerebral:'Transferência feita. Considere um empréstimo.',grand:'Um gesto generoso, como todos os meus.'}));extra='essência';}
            else if(p&&pMin>=300){const give=Math.min(Math.floor(pMin*.25),willing>=75?1500:800);addPlanetEconomyValue(p.id,'minerals',-give);state.minerals=(Number(state.minerals)||0)+give;chips.push('+'+fmt(give)+' minerais de '+p.shortName);apply(m,{respect:1,friendship:1},1,chips);lines.push(T(m,{harsh:'Essência não tenho. Minerais de '+p.shortName+', sim.',gentle:'Não tenho essência, mas '+p.shortName+' pode ajudar com minerais.',cerebral:'Sem essência disponível. Redirecionei minerais de '+p.shortName+'.',grand:'Essência? Gastei tudo, claro. Leve minerais.'}));extra='minerais';}
            else{const n=Math.round(60*(Number(m.diamondPower)||1.5));state.tech=(Number(state.tech)||0)+n;chips.push('+'+fmt(n)+' tecnologia (ela cedeu o tempo das Gems dela)');apply(m,{friendship:2},1,chips);lines.push(T(m,{harsh:'Não tenho recursos. Mas tenho Gems: mando-as trabalhar para você.',gentle:'Não tenho nada guardado... mas posso ajudar com minhas Gems.',cerebral:'Recursos esgotados. Cedo horas de trabalho da minha corte.',grand:'Meus cofres estão vazios, mas minhas Gems são suas por hoje.'}));extra='trabalho';}
        }else if(o.agenda==='oath'){
            const chance=clamp(((Number(m.obedience)||0)*.5+(Number(m.loyalty)||0)*.5+(tier==='brilliant'?20:tier==='good'?8:tier==='disaster'?-25:-5)+(setting.public?10:0))/100,.05,.95);
            if(Math.random()<chance){a.oaths[m.id]=now()+30*MIN;apply(m,{obedience:8,autonomy:-5,loyalty:tier==='disaster'?-4:2},1,chips);chips.push('Juramento: lealdade não cai abaixo de 45 por 30 min');lines.push(T(m,{harsh:'Juro. Pela minha gema e pelas minhas tropas.',gentle:'Eu juro. Pode contar comigo.',cerebral:'Compromisso formal assumido.',grand:'Juro, e que todos ouçam.'}));extra='aceito';}
            else{apply(m,{loyalty:setting.public?-10:-5,tension:6,autonomy:3,grievances:setting.public?1:0},1,chips);lines.push(T(m,{harsh:'Lealdade não se exige com palavras.',gentle:'Por que precisa que eu jure? Não confia em mim?',cerebral:'Juramentos não mudam comportamento. Recuso.',grand:'Ajoelhar-me? Não hoje.'}));extra='recusado';}
        }else if(o.agenda==='counsel'){
            apply(m,scaled(ag.base,Math.max(.3,mul)),1,chips);extra=counsel(m,tier,chips,lines);
        }else if(o.agenda==='confide'){
            apply(m,scaled(ag.base,mul),1,chips);
            const leaks=(m.personalityId==='manipulator'?.35:0)+(m.loyalty<40?.35:0)+(tier==='disaster'?.3:0)+(setting.public?.5:0);
            if(Math.random()<leaks){a.secrets++;matriarchs().forEach(x=>{if(x!==m&&present(x)){x.obedience=clamp((Number(x.obedience)||0)-3);}});chips.push('O segredo vazou: −3 obediência na Corte');lines.push(T(m,{harsh:'...Talvez eu tenha comentado com alguém.',gentle:'Eu juro que não queria contar!',cerebral:'Informação, uma vez dita, circula.',grand:'Um segredo bom demais para guardar.'}));extra='vazou';}
            else extra='guardado';
        }else if(o.agenda==='duel'){
            // Puro entretenimento: ninguém perde nada além do orgulho.
            const d=runDuel(['first',m.id]);duel=d;apply(m,scaled(ag.base,Math.max(.3,mul)),1,chips);
            const herWin=d.winner===m.id;
            if(herWin){apply(m,{authority:2,loyalty:2},1,chips);lines.push(T(m,{harsh:'Minha soldado venceu. Treinei-a eu mesma.',gentle:'Ela venceu! Ah, espero que a sua esteja bem!',cerebral:'Vitória prevista em 58% dos meus cálculos.',grand:'Viu só? Até minhas soldados brilham.'}));extra=d.champ[m.id].name+' venceu';}
            else{apply(m,{respect:2},1,chips);lines.push(T(m,{harsh:'Bela luta. Na próxima, a vitória é minha.',gentle:'Ela lutou tão bem... foi divertido!',cerebral:'Derrota interessante. Vou reajustar o treino.',grand:'Uma derrota com estilo ainda é estilo.'}));extra=d.champ.first.name+' venceu';}
            if(setting.public||o.setting==='yard'){matriarchs().forEach(x=>{if(x!==m&&present(x)&&C())C().changeLoyalty(x,toneOf(x)==='gentle'?1:2,false);});chips.push('A Corte vibrou com a luta: +1 a +2 lealdade das outras');}
        }else if(o.agenda==='performance'){
            apply(m,scaled(ag.base,mul),1,chips);
            if(setting.public&&tier!=='disaster'){matriarchs().forEach(x=>{if(x!==m&&present(x)&&C())C().changeLoyalty(x,toneOf(x)==='grand'?2:1,false);});chips.push('A Corte se divertiu: +1 a +2 lealdade das outras');}
            extra=T(m,{harsh:'um desfile militar',gentle:'um canto antigo',cerebral:'uma palestra sobre as estrelas',grand:'um espetáculo de luzes'});
        }else if(o.agenda==='reprimand'){
            apply(m,scaled(ag.base,1),setting.public?1.5:(o.setting==='garden'?.6:1),chips);
            if(setting.public)matriarchs().forEach(x=>{if(x!==m&&present(x))x.obedience=clamp((Number(x.obedience)||0)+2);});
            if(tier==='disaster')apply(m,{grievances:1},1,chips);
        }else if(o.agenda==='freedom'){
            apply(m,scaled(ag.base,Math.max(.5,mul)),1,chips);
        }else apply(m,scaled(ag.base,mul),1,chips);
        // O local e a postura também deixam marca.
        if(tier!=='disaster'){apply(m,setting.fx,1,chips);apply(m,STANCES[o.stance].fx,1,chips);}
        else apply(m,{tension:4,friendship:-2},1,chips);
        if(setting.colony){const p=governed(m);if(p&&window.addDissentRelief){addDissentRelief(p,tier==='disaster'?2:8,15,'Visita da Suprema');chips.push('−'+(tier==='disaster'?2:8)+' dissidência em '+p.shortName);}}
        if(setting.public&&tier==='brilliant')apply(m,{authority:3},1,chips);
        if(setting.public&&tier==='disaster')apply(m,{authority:-3},1,chips);
        // Memória: preferências reveladas e histórico.
        learn(m,'s:'+o.setting,tier);learn(m,'st:'+o.stance,tier);learn(m,'a:'+o.agenda,tier);
        const h=history(m);h.unshift({agenda:o.agenda,setting:o.setting,stance:o.stance,tier,at:now(),extra});h.length=Math.min(h.length,12);
        setCd('p:'+m.id,90);
        if(bored){chips.push('Ela já ouviu isso há pouco');lines.unshift(T(m,{harsh:'De novo isto? Mude a tática.',gentle:'Você já me disse isso... mas obrigada.',cerebral:'Repetição detectada. Efeito marginal decrescente.',grand:'Mesmo salão, mesmo discurso. Que tédio.'}));}
        const reply=lines.length?lines[0]:pick(REPLIES[tier][toneOf(m)]);
        chips.splice(0,chips.length,...mergeChips(chips));
        if(C())C().say(m,reply);
        const title=SETTINGS[o.setting].icon+' '+AGENDA[o.agenda].label+(extra?' ('+extra+')':'')+' · '+SETTINGS[o.setting].label+' · postura '+STANCES[o.stance].label.toLowerCase();
        if(C())C().log('Audiência com '+m.name+': '+title+'. Resultado: '+TIER[tier].label+'.',chips.slice(0,4).join(' · '),m.colorHex);
        const s=state.diamondSocial;if(s&&Array.isArray(s.history)){s.history.unshift({cycle:Number(state.cycleCount)||1,diamondId:m.id,diamondName:m.name,actionId:'audience',actionLabel:'Audiência: '+AGENDA[o.agenda].label,response:reply,detail:TIER[tier].label,relationship:''});s.history.length=Math.min(s.history.length,40);}
        if(C())C().refresh();
        return {tier,reply,chips,title,lines,duel};
    }
    // Soma efeitos repetidos: "+3 amizade" e "+2 amizade" viram "+5 amizade".
    function mergeChips(list){
        const order=[],sum={},other=[];
        list.forEach(c=>{const mm=/^([+\-−]?\d+) (lealdade|obediência|autonomia|queixa\(s\)|autoridade|amizade|confiança|respeito|tensão)$/.exec(c);
            if(!mm){other.push(c);return;}const v=Number(mm[1].replace('−','-'));if(!(mm[2] in sum)){sum[mm[2]]=0;order.push(mm[2]);}sum[mm[2]]+=v;});
        return other.concat(order.filter(k=>sum[k]).map(k=>(sum[k]>0?'+':'')+sum[k]+' '+k));
    }
    function counsel(m,tier,chips,lines){
        const t=toneOf(m),pw=Number(m.diamondPower)||1.5,good=tier!=='disaster';
        const cols=Object.values(PLANETS).filter(p=>p.colonized).sort((a,b)=>(Number(b.dissent)||0)-(Number(a.dissent)||0));
        if(!good){lines.push(T(m,{harsh:'Meu conselho? Ouça menos e aja mais.',gentle:'Não sei se você quer mesmo me ouvir.',cerebral:'Sem dados suficientes, não aconselho.',grand:'Aconselhar quem não sabe receber? Não.'}));return 'sem conselho';}
        if(t==='harsh'&&cols[0]&&window.addDissentRelief){addDissentRelief(cols[0],8,20,'Conselho de '+short(m.name));chips.push('−8 dissidência em '+cols[0].shortName);lines.push('Mão firme em '+cols[0].shortName+'. Já mandei reforçar as patrulhas.');return 'segurança';}
        if(t==='cerebral'){const n=Math.round(120*pw*(tier==='brilliant'?1.6:1));state.tech=(Number(state.tech)||0)+n;chips.push('+'+fmt(n)+' tecnologia');lines.push('Reorganize as filas dos Injetores. Calculei um ganho; já apliquei: '+fmt(n)+' de tecnologia.');return 'eficiência';}
        if(t==='gentle'&&cols[0]&&window.addDissentRelief){addDissentRelief(cols[0],12,15,'Conselho de '+short(m.name));chips.push('−12 dissidência em '+cols[0].shortName);lines.push('As Gems de '+cols[0].shortName+' precisam ser ouvidas. Mandei uma Lápis conversar com elas.');return 'cuidado';}
        const others=matriarchs().filter(x=>x!==m&&present(x));others.forEach(x=>{if(C())C().changeLoyalty(x,2,false);});chips.push('+2 lealdade das outras Diamantes');lines.push('Dê à Corte um motivo para brilhar. Já espalhei que você está de bom humor.');return 'charme';
    }

    // ------------------------------------------------------------ duelo de campeãs Quartzo
    // Cada Diamante (e a Suprema) tem uma campeã fixa, com nome, arma, estilo e histórico.
    const QUARTZ=[{gem:'Ametista',c:'#a78bfa'},{gem:'Jaspe',c:'#f97316'},{gem:'Ágata',c:'#60a5fa'},{gem:'Carneliana',c:'#ef4444'},{gem:'Citrino',c:'#facc15'},{gem:'Quartzo Rosa',c:'#f9a8d4'},{gem:'Quartzo Fumê',c:'#94a3b8'},{gem:'Olho de Tigre',c:'#d97706'}];
    const WEAPONS=[{w:'chicote',hit:['{a} estala o chicote no ombro de {b}.','{a} enrola o chicote no braço de {b} e a puxa ao chão.']},{w:'machado',hit:['{a} desce o machado contra a guarda de {b}.','{a} gira o machado e acerta {b} de raspão.']},{w:'manoplas',hit:['{a} acerta um soco em cheio em {b}.','{a} encaixa um gancho e {b} cambaleia.']},{w:'maça',hit:['{a} esmaga a guarda de {b} com a maça.','{a} acerta a maça nas costas de {b}.']},{w:'lança',hit:['{a} estoca a lança contra {b}.','{a} varre as pernas de {b} com o cabo da lança.']},{w:'escudo',hit:['{a} avança com o escudo sobre {b}.','{a} arremessa o escudo, que ricocheteia em {b}.']}];
    const STYLES={harsh:'disciplinada',gentle:'cautelosa',cerebral:'calculista',grand:'exibida'};
    const FACETS='ABCDEFGHJKLMNPRSTXYZ';
    function champion(id){
        const a=A();a.champions=a.champions&&typeof a.champions==='object'?a.champions:{};
        let c=a.champions[id];
        if(!c){const q=pick(QUARTZ),w=pick(WEAPONS);c=a.champions[id]={gem:q.gem,color:q.c,weapon:w.w,code:Math.floor(1+Math.random()*9)+FACETS[Math.floor(Math.random()*FACETS.length)]+FACETS[Math.floor(Math.random()*FACETS.length)],wins:0,losses:0,poofedUntil:0};}
        c.name=c.gem+' '+c.code;return c;
    }
    function ownerName(id){return id==='first'?supreme():(byId(id)?.name||'?');}
    function ownerPower(id){return id==='first'?(Number(state.firstDiamond?.diamondPower)||2.5):(Number(byId(id)?.diamondPower)||1.8);}
    function ownerTone(id){return id==='first'?'harsh':toneOf(byId(id));}
    function bout(aId,bId,log){
        const A1=champion(aId),B1=champion(bId);
        const f=[{id:aId,c:A1,hp:100,atk:40+ownerPower(aId)*3+A1.wins*.6+Math.random()*10,st:ownerTone(aId)},{id:bId,c:B1,hp:100,atk:40+ownerPower(bId)*3+B1.wins*.6+Math.random()*10,st:ownerTone(bId)}];
        log.push({t:'intro',text:A1.name+' ('+A1.weapon+', '+STYLES[f[0].st]+', '+A1.wins+'V/'+A1.losses+'D) de '+short(ownerName(aId))+' × '+B1.name+' ('+B1.weapon+', '+STYLES[f[1].st]+', '+B1.wins+'V/'+B1.losses+'D) de '+short(ownerName(bId))+'.'});
        for(let r=0;r<40&&f[0].hp>0&&f[1].hp>0;r++){
            const i=Math.random()<f[0].atk/(f[0].atk+f[1].atk)?0:1,x=f[i],y=f[1-i];
            const roll=Math.random();let dmg,txt;const wpn=WEAPONS.find(w=>w.w===x.c.weapon)||WEAPONS[0];
            if(roll<.14){dmg=0;txt=y.c.name+' desvia por um fio'+(y.st==='grand'?' e ainda acena para a plateia':'')+'.';}
            else if(roll>.88){dmg=Math.round(x.atk*.75);txt=x.c.name+' avança girando como um projétil e atinge '+y.c.name+' em cheio!';}
            else{dmg=Math.round(x.atk*(.28+Math.random()*.3));txt=pick(wpn.hit).replace('{a}',x.c.name).replace('{b}',y.c.name);}
            y.hp=Math.max(0,y.hp-dmg);
            log.push({t:dmg>=x.atk*.7?'crit':'hit',side:x.id,text:txt+(dmg&&y.hp>0&&y.hp<35&&!y.shaky&&(y.shaky=true)?' A forma de '+y.c.name+' começa a tremular.':'')});
        }
        const w=f[0].hp>=f[1].hp?f[0]:f[1],l=w===f[0]?f[1]:f[0];
        if(l.hp>0)l.hp=0;
        log.push({t:'poof',side:w.id,text:'POOF! '+l.c.name+' se desfaz numa nuvem de luz e a gema cai na arena. '+w.c.name+' vence por '+short(ownerName(w.id))+'!'});
        w.c.wins++;l.c.losses++;
        return w.id;
    }
    function runDuel(ids){
        const log=[];let alive=ids.slice(),champ={};ids.forEach(id=>champ[id]=champion(id));
        let winner=alive[0];const bouts=[],B=(a,b)=>{const w=bout(a,b,log);bouts.push({a,b,w});return w;};
        if(alive.length===2)winner=B(alive[0],alive[1]);
        else{const order=alive.slice().sort(()=>Math.random()-.5);const w1=B(order[0],order[1]);log.push({t:'intro',text:'Final: a campeã de '+short(ownerName(w1))+' enfrenta a de '+short(ownerName(order[2]))+'.'});winner=B(w1,order[2]);}
        return {log,winner,champ,bouts};
    }

    // ------------------------------------------------------------ audiência conjunta
    const JOINT={
        reconcile:{icon:'🕊',label:'Reconciliar',desc:'Pôr as rivalidades na mesa. Funciona melhor com quem está leal.'},
        alliance:{icon:'🤝',label:'Selar uma aliança',desc:'Exige que já estejam próximas (relação ≥ 20). As outras sentem ciúme.'},
        judge:{icon:'⚖',label:'Arbitrar a favor de uma',desc:'A favorecida sobe, a outra se ressente.'},
        plan:{icon:'🗺',label:'Planejar juntas',desc:'Somam forças sobre as colônias mais agitadas.'},
        duel:{icon:'⚔',label:'Torneio de campeãs',desc:'Cada uma manda sua melhor soldado Quartzo. Puro entretenimento: todas se divertem, a vencedora se gaba.'},
        divide:{icon:'🜏',label:'Jogar uma contra a outra',desc:'Dividir para reinar: mais obediência, menos união.'}
    };
    function relOf(a,b){return C()?C().relation(a.id,b.id):0;}
    function pairs(list){const out=[];for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)out.push([list[i],list[j]]);return out;}
    function holdJoint(ids,kind,favId){
        const list=ids.map(byId).filter(present);
        if(list.length<2){notify('Escolha ao menos duas Diamantes presentes na Corte.',true);return null;}
        const left=cdLeft('joint');if(left>0){notify('A Corte ainda comenta a última audiência conjunta · '+dur(left),true);return null;}
        const chips=[],lines=[];let duel=null;const name=list.map(x=>short(x.name)).join(', ');
        const avgL=list.reduce((s,x)=>s+(Number(x.loyalty)||0),0)/list.length;
        if(kind==='reconcile'){
            pairs(list).forEach(([a,b])=>{const r=relOf(a,b),d=Math.round((avgL>=55?16:avgL>=35?9:3)+(r<0?4:0)+(Math.random()*6-3));if(C())C().changeRelation(a.id,b.id,d);chips.push(short(a.name)+' × '+short(b.name)+' +'+d);});
            list.forEach(x=>{const b=bond(x);if(b)b.tension=clamp(b.tension-4);});
            lines.push(avgL>=55?'Elas se olham com outros olhos depois de hoje.':avgL>=35?'Um começo. Ainda há desconfiança.':'Palavras frias. Nenhuma cedeu de verdade.');
        }else if(kind==='alliance'){
            const ok=pairs(list).every(([a,b])=>relOf(a,b)>=20);
            if(!ok){pairs(list).forEach(([a,b])=>{if(C())C().changeRelation(a.id,b.id,-4);});list.forEach(x=>{if(C())C().changeLoyalty(x,-2,false);});chips.push('Elas não estavam prontas: −4 relação, −2 lealdade');lines.push('Uma aliança forçada constrange mais do que une.');}
            else{pairs(list).forEach(([a,b])=>{if(C())C().changeRelation(a.id,b.id,22);});list.forEach(x=>{if(C())C().changeLoyalty(x,5,false);x.authority=clamp((Number.isFinite(x.authority)?x.authority:50)+3);});chips.push('+22 relação entre elas · +5 lealdade · +3 autoridade');
                matriarchs().filter(x=>present(x)&&!list.includes(x)).forEach(x=>{list.forEach(y=>{if(C())C().changeRelation(x.id,y.id,-3);});});if(matriarchs().some(x=>present(x)&&!list.includes(x)))chips.push('As outras olham o bloco com desconfiança');
                lines.push('Um bloco se forma na Corte, abençoado por '+supreme()+'.');}
        }else if(kind==='judge'){
            const fav=list.find(x=>x.id===favId)||list[0];
            list.forEach(x=>{if(x===fav){if(C())C().changeLoyalty(x,10);x.authority=clamp((Number.isFinite(x.authority)?x.authority:50)+4);}else{if(C())C().changeLoyalty(x,-8);x.grievances=(Number(x.grievances)||0)+(Math.random()<.4?1:0);if(C())C().changeRelation(x.id,fav.id,-8);}});
            chips.push(short(fav.name)+' +10 lealdade, +4 autoridade');chips.push('as outras −8 lealdade e −8 relação com ela');
            lines.push('A decisão foi a favor de '+fav.name+'. Nem todas saíram satisfeitas.');
        }else if(kind==='plan'){
            const power=list.reduce((s,x)=>s+(Number(x.diamondPower)||1.5),0),harmony=pairs(list).reduce((s,[a,b])=>s+relOf(a,b),0)/pairs(list).length;
            const eff=Math.max(.3,1+harmony/100);
            const cols=Object.values(PLANETS).filter(p=>p.colonized).sort((a,b)=>(Number(b.dissent)||0)-(Number(a.dissent)||0)).slice(0,list.length);
            cols.forEach(p=>{const r=Math.min(14,Math.round(4*power*eff/list.length+3));if(window.addDissentRelief){addDissentRelief(p,r,20,'Plano conjunto da Corte');chips.push('−'+r+' dissidência em '+p.shortName);}});
            pairs(list).forEach(([a,b])=>{if(C())C().changeRelation(a.id,b.id,harmony>=0?5:-3);});
            lines.push(harmony>=0?'Trabalharam bem juntas. Os mundos agitados sentiram.':'Discutiram o tempo todo, mas o plano saiu.');
        }else if(kind==='duel'){
            duel=runDuel(list.map(x=>x.id));const w=byId(duel.winner);
            list.forEach(x=>{if(C())C().changeLoyalty(x,x===w?5:3,false);const b=bond(x);if(b){b.friendship=clamp(b.friendship+3);b.tension=clamp(b.tension-3);}});
            pairs(list).forEach(([a,b])=>{if(C())C().changeRelation(a.id,b.id,4);});
            if(w)w.authority=clamp((Number.isFinite(w.authority)?w.authority:50)+2);
            matriarchs().forEach(x=>{if(present(x)&&!list.includes(x)&&C())C().changeLoyalty(x,1,false);});
            chips.push('+3 lealdade e +3 amizade de todas · +4 relação entre elas');if(w)chips.push(short(w.name)+' +2 lealdade extra e +2 autoridade');
            lines.push(w?w.name+' ergue a taça em nome da '+duel.champ[w.id].name+'.':'');
        }else if(kind==='divide'){
            pairs(list).forEach(([a,b])=>{if(C())C().changeRelation(a.id,b.id,-15);});
            list.forEach(x=>{x.obedience=clamp((Number(x.obedience)||0)+7);if(C())C().changeLoyalty(x,toneOf(x)==='gentle'?-4:-1,false);const b=bond(x);if(b)b.trust=clamp(b.trust-3);});
            chips.push('−15 relação entre elas · +7 obediência de cada');
            lines.push('Cada uma saiu achando que a outra é a ameaça. E que só você pode protegê-la.');
        }
        setCd('joint',300);
        if(C()){C().log('Audiência conjunta ('+JOINT[kind].label+'): '+name+'.',chips.slice(0,3).join(' · '),'#c9a6ff');C().refresh();}
        return {chips,lines:lines.filter(Boolean),duel,title:JOINT[kind].icon+' '+JOINT[kind].label+' · '+name};
    }

    // ------------------------------------------------------------ dia de petições
    function makePetition(m){
        const t=toneOf(m),p=governed(m),opts=[];
        opts.push({kind:'essence',text:'Peço '+fmt(200+Math.round(Math.random()*4)*50)+' de essência para a minha corte.',amt:0});
        if(p)opts.push({kind:'minerals',text:'Preciso de minerais para '+p.shortName+'.',amt:500+Math.round(Math.random()*6)*100});
        if(p)opts.push({kind:'autonomy',text:'Quero decidir mais sobre '+p.shortName+' sem consultar a Corte.'});
        if(!p)opts.push({kind:'post',text:'Quero uma colônia para governar. Lembre-se de mim na próxima.'});
        if(m.pearlRevoked)opts.push({kind:'pearl',text:'Devolva a minha Pérola. Por favor.'});
        if(!titleOf(m))opts.push({kind:'title',text:'Peço reconhecimento: um título na Corte.'});
        if(t==='cerebral')opts.push({kind:'tech',text:'Uma verba de tecnologia para os meus estudos.',amt:400+Math.round(Math.random()*4)*100});
        if(t==='harsh')opts.push({kind:'drill',text:'Permissão para treinar minhas tropas no pátio imperial.'});
        if(t==='gentle')opts.push({kind:'mercy',text:'Clemência para as Gems que erraram na minha colônia.'});
        if(t==='grand')opts.push({kind:'feast',text:'Uma noite de festa em minha honra.',amt:300});
        const r=pick(opts);if(r.kind==='essence')r.amt=Number(r.text.match(/\d[\d.]*/)[0].replace(/\./g,''));
        return Object.assign({mid:m.id,granted:false},r);
    }
    function petitionCost(pt){return pt.kind==='essence'?{essence:pt.amt}:pt.kind==='feast'?{minerals:pt.amt}:pt.kind==='minerals'?{minerals:pt.amt}:pt.kind==='tech'?{tech:pt.amt}:{};}
    function costLabel(c){return Object.entries(c).map(([k,v])=>fmt(v)+' '+(k==='minerals'?'minerais':k==='tech'?'tecnologia':'essência')).join(' + ');}
    function canPayCost(c){return Object.entries(c).every(([k,v])=>(k==='essence'?essence():Number(state[k])||0)>=v);}
    function payCost(c){Object.entries(c).forEach(([k,v])=>{if(k==='essence')state.essence=Math.max(0,essence()-v);else state[k]=Math.max(0,(Number(state[k])||0)-v);});}
    function openPetitions(){
        const a=A();if(a.petitions&&a.petitions.open){render();return;}
        const left=cdLeft('petitions');if(left>0){notify('O próximo Dia de Petições pode ser convocado em '+dur(left)+'.',true);return;}
        const list=matriarchs().filter(present);if(!list.length){notify('Nenhuma Diamante está na Corte.',true);return;}
        a.petitions={open:true,items:list.map(makePetition),granted:0};
        view={mode:'petitions'};render();
    }
    function grantPetition(i){
        const a=A(),pd=a.petitions;if(!pd||!pd.open)return;const pt=pd.items[i];if(!pt||pt.granted)return;
        if(pd.granted>=3){notify('Você já atendeu três petições hoje.',true);return;}
        const m=byId(pt.mid);if(!m)return;const cost=petitionCost(pt);if(!canPayCost(cost)){notify('Faltam recursos: '+costLabel(cost)+'.',true);return;}
        payCost(cost);const chips=[];const p=governed(m);
        if(pt.kind==='essence')m.essence=(Number(m.essence)||0)+pt.amt;
        if(pt.kind==='minerals'&&p&&typeof addPlanetEconomyValue==='function')addPlanetEconomyValue(p.id,'minerals',pt.amt);
        if(pt.kind==='autonomy')m.autonomy=clamp((Number(m.autonomy)||0)+10);
        if(pt.kind==='pearl'&&window.GempireCourt)GempireCourt.returnPearl(m.id);
        if(pt.kind==='mercy'&&p&&window.addDissentRelief)addDissentRelief(p,6,15,'Clemência');
        if(pt.kind==='drill')m.obedience=clamp((Number(m.obedience)||0)+3);
        if(pt.kind==='title'){const free=Object.keys(TITLES).find(k=>!a.titles[k]);if(free){a.titles[free]=m.id;chips.push('Título: '+TITLES[free].label);}else{m.authority=clamp((Number.isFinite(m.authority)?m.authority:50)+5);chips.push('Sem título livre: +5 autoridade');}}
        if(pt.kind==='post')m.grievances=Math.max(0,(Number(m.grievances)||0)-1);
        apply(m,{loyalty:pt.kind==='feast'?10:8,friendship:3},1,chips);
        pt.granted=true;pd.granted++;
        if(C())C().say(m,T(m,{harsh:'Bom. Assim se governa.',gentle:'Obrigada por me ouvir!',cerebral:'Petição atendida. Obrigada.',grand:'Eu sabia que você entenderia.'}));
        render();
    }
    function closePetitions(){
        const a=A(),pd=a.petitions;if(!pd||!pd.open){view=null;close();return;}
        const ignored=pd.items.filter(x=>!x.granted);
        ignored.forEach(pt=>{const m=byId(pt.mid);if(m&&C())C().changeLoyalty(m,-2,false);});
        if(C())C().log('Dia de Petições: '+pd.granted+' atendida(s), '+ignored.length+' sem resposta.',ignored.length?'−2 lealdade de quem não foi atendida':'Todas atendidas','#f2cf86');
        pd.open=false;setCd('petitions',20*60);a.petitions=null;view=null;close();if(C())C().refresh();
    }

    // ------------------------------------------------------------ ciclo: títulos e juramentos
    function update(dt){
        if(!state||!state.firstGameStarted||!matriarchs().length)return;
        const a=A();
        // Juramento: a lealdade de quem jurou não cai abaixo de 45.
        Object.entries(a.oaths).forEach(([id,until])=>{const m=byId(id);if(!m||until<=now()){delete a.oaths[id];return;}if(m.courtStatus==='court'&&m.loyalty<45)m.loyalty=45;});
        a.acc+=Math.max(0,Math.min(5,Number(dt)||0));if(a.acc<10)return;const mins=a.acc/60;a.acc=0;
        Object.entries(a.titles).forEach(([k,id])=>{
            const m=byId(id);if(!m||m.courtStatus==='rebel'){delete a.titles[k];return;}
            if(m.courtStatus!=='court'||m.loyalty<50)return; // título dormente
            if(k==='hand')matriarchs().forEach(x=>{if(x.courtStatus==='court')x.obedience=clamp((Number(x.obedience)||0)+.25*mins);});
            else if(k==='frontier')Object.values(PLANETS).forEach(p=>{if(p.colonized&&Number(p.dissent)>0)p.dissent=Math.max(0,p.dissent-.4*mins);});
            else if(k==='council')state.tech=(Number(state.tech)||0)+3*(Number(m.diamondPower)||1.5)*mins;
            else if(k==='heart')matriarchs().forEach(x=>{if(x!==m&&x.courtStatus==='court'&&x.loyalty<70)x.loyalty=Math.min(70,x.loyalty+.3*mins);});
            else if(k==='star')state.essence=essence()+4*mins;
        });
    }

    // ------------------------------------------------------------ interface
    let view=null; // {mode:'single'|'joint'|'petitions', mid, setting, stance, agenda, gift, title, tribute, ids, kind, fav, result}
    function open(mid){view={mode:'single',mid,setting:null,stance:null,agenda:null};render();}
    function openJoint(){view={mode:'joint',ids:[],kind:'reconcile',fav:null};render();}
    function close(){view=null;const el=document.getElementById('aud-overlay');if(el)el.remove();try{if(state.currentScreen==='governance'&&state.governanceSection==='court'&&window.renderDiamondCourtTab)renderDiamondCourtTab(document.getElementById('governance-content'));}catch(e){}}
    function set(key,val){if(!view)return;if(key==='gift'){const [k,s]=String(val).split(':');view.gift={kind:k,size:Number(s)||0};}else if(key==='tribute')view.tribute=Number(val);else view[key]=view[key]===val&&['setting','stance','agenda'].includes(key)?null:val;if(key==='agenda'){view.gift=null;view.title=null;view.tribute=null;}view.result=null;render();}
    function toggle(id){if(!view)return;const i=view.ids.indexOf(id);if(i>=0)view.ids.splice(i,1);else if(view.ids.length<3)view.ids.push(id);if(!view.ids.includes(view.fav))view.fav=view.ids[0]||null;view.result=null;render();}
    function go(){
        if(!view)return;const prevRes=view.result;
        if(view.mode==='single'){const m=byId(view.mid);const r=hold(m,view);if(r){view.result=r;view.setting=view.stance=view.agenda=null;view.gift=view.title=view.tribute=null;}render();}
        else if(view.mode==='joint'){const r=holdJoint(view.ids,view.kind,view.fav);if(r)view.result=r;render();}
        if(view&&view.result&&view.result!==prevRes&&view.result.duel){lastDuel=view.result.duel;setTimeout(()=>arena(lastDuel),400);}
    }
    // O torneio acontece na arena flutuante (se alguma colônia tiver uma): as lutas 3D seguem o resultado já decidido.
    let lastDuel=null;
    function arenaTour(d){if(!d||!d.bouts)return null;const cs=c=>({gem:c.gem,color:c.color,weapon:c.weapon,name:c.name});return {bouts:d.bouts.map(b=>({a:Object.assign(cs(champion(b.a)),{owner:short(ownerName(b.a))}),b:Object.assign(cs(champion(b.b)),{owner:short(ownerName(b.b))}),win:b.w===b.a?0:1})),winner:Object.assign(cs(champion(d.winner)),{owner:short(ownerName(d.winner))})};}
    function arena(d){try{if(window.GempireVenues&&GempireVenues.arenaPlanet())GempireVenues.tournament(arenaTour(d||lastDuel));}catch(e){console.error(e);}}
    const chip=(on,html,onclick,dis,title)=>'<button class="aud-chip'+(on?' on':'')+'" '+(dis?'disabled ':'')+(title?'title="'+esc(title)+'" ':'')+'onclick="'+onclick+'">'+html+'</button>';
    function resultBox(r){
        if(!r)return '';const t=r.tier?TIER[r.tier]:null;
        return '<div class="aud-result" style="border-color:'+(t?t.color:'#c9a6ff')+'">'+(t?'<b style="color:'+t.color+'">Audiência '+t.label.toLowerCase()+'</b> · ':'')+'<small>'+esc(r.title)+'</small>'+(r.duel?(window.GempireVenues&&GempireVenues.arenaPlanet()?'<button class="dlg-choice" onclick="GempireAudiences.arena()">🏟️ Rever o torneio na arena flutuante</button>':'<small class="aud-hint">Nenhuma colônia tem arena flutuante: o torneio foi no pátio.</small>')+'<div class="aud-duel">'+r.duel.log.map((l,i)=>'<div class="aud-duel-line '+l.t+'" style="animation-delay:'+(i*.45).toFixed(2)+'s'+(l.side?';border-color:'+esc((r.duel.champ[l.side]||{}).color||'#c9a6ff'):'')+'">'+esc(l.text)+'</div>').join('')+'</div>':'')+(r.reply?'<div class="aud-reply">“'+esc(r.reply)+'”</div>':'')+(r.lines||[]).filter(x=>x!==r.reply).map(x=>'<div class="aud-reply">'+esc(x)+'</div>').join('')+'<div class="dlg-chips">'+r.chips.map(c=>{const bad=/tensão|queixa|vazou|perdeu/.test(c),up=/^\+/.test(c),down=/^−|^-/.test(c);return '<span class="'+((up&&!bad)||(down&&bad)?'up':(down&&!bad)||(up&&bad)?'down':'')+'">'+esc(c)+'</span>';}).join('')+'</div></div>';
    }
    function shell(title,sub,color,body){
        let el=document.getElementById('aud-overlay');
        if(!el){el=document.createElement('div');el.id='aud-overlay';el.className='dlg-overlay';el.addEventListener('click',e=>{if(e.target===el){if(view&&view.mode==='petitions')return;close();}});document.body.appendChild(el);}
        el.innerHTML='<div class="dlg-box aud-box" role="dialog" aria-label="'+esc(title)+'"><div class="dlg-head"><i class="dlg-gem" style="--c:'+esc(color||'#c4b5fd')+'"></i><div class="dlg-who"><b>'+esc(title)+'</b><small>'+sub+'</small></div><button class="dlg-x" onclick="'+(view&&view.mode==='petitions'?'GempireAudiences.closePetitions()':'GempireAudiences.close()')+'" aria-label="Fechar">×</button></div><div class="aud-body">'+body+'</div></div>';
    }
    function render(){
        if(!view)return;
        if(view.mode==='single')return renderSingle();
        if(view.mode==='joint')return renderJoint();
        if(view.mode==='petitions')return renderPetitions();
    }
    function renderSingle(){
        const m=byId(view.mid);if(!m){close();return;}const o=view,t=titleOf(m),oath=A().oaths[m.id]>now();
        let h=resultBox(o.result);
        h+='<div class="aud-step">1 · Onde</div><div class="aud-chips">'+Object.entries(SETTINGS).map(([k,s])=>{const need=s.need&&s.need(m);return chip(o.setting===k,s.icon+' '+s.label+mark(m,'s:'+k),'GempireAudiences.set(\'setting\',\''+k+'\')',!!need,need||s.desc);}).join('')+'</div>';
        if(o.setting)h+='<small class="aud-hint">'+esc(SETTINGS[o.setting].desc)+'</small>';
        h+='<div class="aud-step">2 · Como</div><div class="aud-chips">'+Object.entries(STANCES).map(([k,s])=>chip(o.stance===k,s.icon+' '+s.label+mark(m,'st:'+k),'GempireAudiences.set(\'stance\',\''+k+'\')')).join('')+'</div>';
        h+='<div class="aud-step">3 · O quê</div><div class="aud-chips">'+Object.entries(AGENDA).map(([k,a])=>{const need=a.need&&a.need(m);return chip(o.agenda===k,a.icon+' '+a.label+mark(m,'a:'+k),'GempireAudiences.set(\'agenda\',\''+k+'\')',!!need,need||'');}).join('')+'</div>';
        if(o.agenda==='gift'){
            h+='<div class="aud-sub">'+Object.entries(GIFTS).map(([k,g])=>{const need=g.need&&g.need(m);const used=g.once&&taste(m)['relic:given'];return '<div class="aud-subrow"><span>'+esc(g.label)+'</span>'+g.sizes.map(s=>chip(o.gift&&o.gift.kind===k&&o.gift.size===s,s?fmt(s):'Entregar','GempireAudiences.set(\'gift\',\''+k+':'+s+'\')',!!need||used,need||(used?'Ela já recebeu uma relíquia':''))).join('')+'</div>';}).join('')+'</div>';
        }
        if(o.agenda==='honor')h+='<div class="aud-sub">'+Object.entries(TITLES).map(([k,tt])=>{const holder=byId(A().titles[k]);return '<div class="aud-subrow">'+chip(o.title===k,tt.icon+' '+tt.label,'GempireAudiences.set(\'title\',\''+k+'\')',holder===m)+'<small>'+esc(tt.desc)+(holder?' · com <b>'+esc(short(holder.name))+'</b>'+(holder!==m?' (vai perder)':''):'')+'</small></div>';}).join('')+'</div>';
        if(o.agenda==='tribute')h+='<div class="aud-sub"><div class="aud-subrow"><span>Quanto</span>'+TRIBUTES.map(x=>chip(o.tribute===x.p,x.label,'GempireAudiences.set(\'tribute\','+x.p+')')).join('')+'</div><small class="aud-hint">Ela tem '+fmt(m.essence)+' de essência própria. Quanto mais você exige, mais ela se ressente e maior a chance de recusa.</small></div>';
        if(o.agenda==='duel'){const me=champion('first'),her=champion(m.id);h+='<div class="aud-sub"><small class="aud-hint">⚔ Sua campeã: <b style="color:'+esc(me.color)+'">'+esc(me.name)+'</b> ('+esc(me.weapon)+', '+me.wins+'V/'+me.losses+'D) × campeã de '+esc(short(m.name))+': <b style="color:'+esc(her.color)+'">'+esc(her.name)+'</b> ('+esc(her.weapon)+', '+her.wins+'V/'+her.losses+'D). Luta amistosa até uma poofar a outra; ninguém perde nada além do orgulho. No Pátio ou no Salão, a Corte inteira assiste.</small></div>';}
        const block=blockOf(m,o),fc=!block?forecast(m,o):null;
        if(fc)h+='<div class="aud-forecast">🔮 '+esc(fc)+(noveltyPenalty(m,o.agenda,o.setting)>.2?' Ela já viu isso há pouco.':'')+'</div>';
        h+='<button class="btn btn-emerald btn-block aud-go" '+(block?'disabled':'')+' onclick="GempireAudiences.go()">'+(block?esc(block):'Conduzir a audiência')+'</button>';
        const hist=history(m).slice(0,4);
        if(hist.length)h+='<details class="dlg-mem"><summary>Audiências recentes</summary>'+hist.map(x=>'<small><b style="color:'+TIER[x.tier].color+'">'+TIER[x.tier].label+'</b> — '+esc((SETTINGS[x.setting]||{}).label||'')+' · '+esc((AGENDA[x.agenda]||{}).label||'')+(x.extra?' ('+esc(x.extra)+')':'')+'</small>').join('')+'</details>';
        h+='<small class="aud-hint">♥ ela gostou antes · ✕ ela detestou. O temperamento dela é '+esc(({harsh:'duro',gentle:'gentil',cerebral:'racional',grand:'grandioso'})[toneOf(m)])+'. O salão público multiplica tudo, inclusive os erros.</small>';
        shell('Audiência com '+m.name,esc(m.personalityName||'')+' · lealdade '+Math.round(m.loyalty)+'%'+(t?' · '+esc(TITLES[t].label):'')+(oath?' · sob juramento':''),m.colorHex,h);
    }
    function renderJoint(){
        const o=view,list=matriarchs();let h=resultBox(o.result);
        h+='<div class="aud-step">Convidadas (2 a 3)</div><div class="aud-chips">'+list.map(m=>chip(o.ids.includes(m.id),'<i class="diamond-icon" style="background:'+esc(m.colorHex)+'"></i> '+esc(short(m.name)),'GempireAudiences.toggle(\''+m.id+'\')',!present(m),present(m)?'':'Fora da Corte')).join('')+'</div>';
        const sel=o.ids.map(byId).filter(Boolean);
        if(sel.length>=2)h+='<div class="aud-rels">'+pairs(sel).map(([a,b])=>{const r=relOf(a,b);return '<span class="badge" style="border-color:'+(r>=20?'#6ee7b7':r<=-10?'#fb7185':'rgba(201,166,255,.4)')+'">'+esc(short(a.name))+' × '+esc(short(b.name))+': '+Math.round(r)+'</span>';}).join(' ')+'</div>';
        h+='<div class="aud-step">Pauta</div><div class="aud-chips">'+Object.entries(JOINT).map(([k,j])=>chip(o.kind===k,j.icon+' '+j.label,'GempireAudiences.set(\'kind\',\''+k+'\')',false,j.desc)).join('')+'</div><small class="aud-hint">'+esc(JOINT[o.kind].desc)+'</small>';
        if(o.kind==='judge'&&sel.length)h+='<div class="aud-sub"><div class="aud-subrow"><span>A favor de</span>'+sel.map(m=>chip(o.fav===m.id,esc(short(m.name)),'GempireAudiences.set(\'fav\',\''+m.id+'\')')).join('')+'</div></div>';
        const left=cdLeft('joint');const block=sel.length<2?'Escolha ao menos duas':left>0?'Próxima em '+dur(left):'';
        h+='<button class="btn btn-emerald btn-block aud-go" '+(block?'disabled':'')+' onclick="GempireAudiences.go()">'+(block?esc(block):'Reunir as Diamantes')+'</button>';
        shell('Audiência conjunta','Várias Diamantes diante de '+esc(supreme()),'#c9a6ff',h);
    }
    function renderPetitions(){
        const pd=A().petitions;if(!pd){close();return;}
        let h='<small class="aud-hint">Cada Diamante trouxe um pedido. Atenda até <b>três</b>; quem ficar sem resposta perde 2 de lealdade ao encerrar. Atendidas: '+pd.granted+'/3.</small>';
        h+=pd.items.map((pt,i)=>{const m=byId(pt.mid);if(!m)return '';const cost=petitionCost(pt),cl=costLabel(cost),ok=canPayCost(cost);
            return '<div class="aud-pet" style="border-left:3px solid '+esc(m.colorHex)+'"><b>'+esc(m.name)+'</b><div class="aud-reply">“'+esc(pt.text)+'”</div>'+(pt.granted?'<span class="badge" style="border-color:#6ee7b7">Atendida</span>':'<button class="btn btn-emerald" '+(!ok||pd.granted>=3?'disabled':'')+' onclick="GempireAudiences.grant('+i+')">Atender'+(cl?' · '+cl:'')+'</button>')+'</div>';}).join('');
        h+='<button class="btn btn-block aud-go" onclick="GempireAudiences.closePetitions()">Encerrar o Dia de Petições</button>';
        shell('Dia de Petições','A Corte inteira diante do trono','#f2cf86',h);
    }
    // Botões que a Corte inclui.
    function courtCard(){
        if(!matriarchs().length)return '';const a=A(),tl=Object.entries(a.titles).map(([k,id])=>{const m=byId(id);return m?'<span class="badge" title="'+esc(TITLES[k].desc)+'">'+TITLES[k].icon+' '+esc(TITLES[k].label)+': '+esc(short(m.name))+(m.loyalty<50||m.courtStatus!=='court'?' (dormente)':'')+'</span>':'';}).join(' ');
        const jl=cdLeft('joint'),pl=cdLeft('petitions');
        return '<section class="card aud-card"><div class="card-header"><span class="card-title title-font">🏛 Salão de Audiências</span></div><small class="governance-muted" style="display:block">Monte cada audiência: o local, a sua postura e a pauta. Cada Diamante reage de um jeito, e você descobre aos poucos do que ela gosta.</small>'+
            '<div class="court-actions"><button class="btn" '+(jl>0?'disabled':'')+' onclick="GempireAudiences.openJoint()">Audiência conjunta'+(jl>0?' · '+dur(jl):'')+'</button><button class="btn" '+(pl>0?'disabled':'')+' onclick="GempireAudiences.openPetitions()">Dia de Petições'+(pl>0?' · '+dur(pl):'')+'</button></div>'+
            (tl?'<div class="court-rels">'+tl+'</div>':'<small class="governance-muted" style="display:block">Nenhum título concedido. Títulos dão efeitos contínuos enquanto a portadora estiver leal (≥ 50).</small>')+'</section>';
    }
    function cardButton(m){
        const left=cdLeft('p:'+m.id),t=titleOf(m),oath=A().oaths[m.id]>now();
        return (t||oath?'<small class="aud-badges">'+(t?TITLES[t].icon+' '+esc(TITLES[t].label):'')+(t&&oath?' · ':'')+(oath?'🜃 sob juramento ('+dur((A().oaths[m.id]-now())/1000)+')':'')+'</small>':'')+
            '<button class="btn btn-cyan" '+(present(m)?'':'disabled')+' onclick="GempireAudiences.open(\''+m.id+'\')">🏛 Audiência no salão'+(left>0?' · '+dur(left):'')+'</button>';
    }
    window.GempireAudiences={arena,open,openJoint,openPetitions,close,set,toggle,go,grant:grantPetition,closePetitions,update,courtCard,cardButton,titleOf,_hold:hold,_holdJoint:holdJoint,_score:scoreOf,_block:blockOf,_forecast:forecast,_A:A,SETTINGS,STANCES,AGENDA,TITLES};
})();
