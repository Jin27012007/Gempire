/* =========================================================================
 * GEMPIRE · Armas de cinese das tropas
 *
 * Uma Diamante pode infundir uma fração do próprio poder em armas para as
 * tropas: um Bastão de Choque carregado com a Eletrocinese dela poofa uma
 * Gem inimiga num só toque. Cada cinese gera uma arma diferente, com uma
 * chance própria de poofar na hora, um desgaste e um efeito de apoio
 * (segurar a linha, proteger as tropas, enfraquecer ou inspirar).
 *
 * O poder da arma é sempre inferior ao da Diamante dona da cinese: a arma
 * carrega de 35% a 60% da potência dela (mais com as armas exclusivas que a
 * Diamante já desenvolveu, até 4). Nenhuma soldada empunha o poder inteiro.
 *
 * Forja: Centro de Pesquisa, lotes de 10 armas pagos em tecnologia e
 * minerais. A Diamante precisa estar na Corte e aceitar (lealdade ≥ 30).
 * Uso: cada guerra recebe a sua parte do arsenal, até o número de soldadas
 * na frente. Soldadas armadas poofadas perdem parte das armas.
 * Se a Diamante se rebela, ela corta o poder: as armas dela se apagam.
 * Guardado em state.kinArms.
 * ========================================================================= */
(function(){
    'use strict';
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
    const fmt=n=>Math.round(n).toLocaleString('pt-BR');
    const pct=x=>Math.round(x*100)+'%';
    const censusOf=p=>(p.id===(state.activeColonyPlanetId||'homeworld')?state.census:ensurePlanetEconomy(p,false).census)||{};
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const LOT=10,COST={tech:80,minerals:120},MIN_FRAC=.35,MAX_FRAC=.6;
    const SOLDIER=['quartz','ruby','topaz','jade','obsidian','snowflake_obsidian','agate','hessonite','pyrope','bismuth','nephrite'];

    // poof: chance de um golpe poofar na hora · dmg: desgaste · fx: efeito de apoio na frente.
    const ARMS={
        'Pirocinese':{name:'Lança Ígnea',plural:'Lanças Ígneas',icon:'🔥',poof:.55,dmg:1.4,desc:'Ponta incandescente que derrete a forma física do alvo.'},
        'Eletrocinese':{name:'Bastão de Choque',plural:'Bastões de Choque',icon:'⚡',poof:.9,dmg:.8,fx:{hold:.9},desc:'Um toque descarrega a eletricidade da Diamante e poofa a Gem na hora.'},
        'Manipulação de Energia':{name:'Fuzil Prismático',plural:'Fuzis Prismáticos',icon:'✨',poof:.6,dmg:1.2,desc:'Dispara rajadas de energia pura.'},
        'Criocinese':{name:'Lança Glacial',plural:'Lanças Glaciais',icon:'❄️',poof:.4,dmg:.9,fx:{hold:.85},desc:'Congela o alvo e prende a linha inimiga no lugar.'},
        'Cinese Gravitacional':{name:'Malho Gravitacional',plural:'Malhos Gravitacionais',icon:'🌀',poof:.65,dmg:1.1,desc:'Cada golpe pesa como um planeta.'},
        'Possessão':{name:'Cetro de Domínio',plural:'Cetros de Domínio',icon:'👁',poof:.3,dmg:.6,fx:{enemy:.9},desc:'O alvo perde o controle e atrapalha as próprias aliadas.'},
        'Apatia':{name:'Bastão Entrópico',plural:'Bastões Entrópicos',icon:'😶',poof:.35,dmg:.5,fx:{enemy:.88},desc:'Um toque apaga a vontade de lutar.'},
        'Telecinese':{name:'Lançador Cinético',plural:'Lançadores Cinéticos',icon:'🪨',poof:.5,dmg:1.1,desc:'Arremessa projéteis acelerados pela mente da Diamante.'},
        'Ilusão':{name:'Lâmina Espectral',plural:'Lâminas Espectrais',icon:'🎭',poof:.4,dmg:.8,fx:{cas:.9},desc:'Quem a empunha parece estar em três lugares ao mesmo tempo.'},
        'Ressonância':{name:'Diapasão de Fratura',plural:'Diapasões de Fratura',icon:'🎵',poof:.75,dmg:.9,desc:'Vibra na frequência da forma física do alvo até ela se desfazer.'},
        'Hidrocinese':{name:'Arpão de Maré',plural:'Arpões de Maré',icon:'🌊',poof:.45,dmg:1,fx:{hold:.9},desc:'Um jato pressurizado arrasta o alvo.'},
        'Aerocinese':{name:'Leque de Vendaval',plural:'Leques de Vendaval',icon:'🌪',poof:.4,dmg:1,fx:{empire:1.06},desc:'Lâminas de vento que empurram as tropas para a frente.'},
        'Geocinese':{name:'Manopla Tectônica',plural:'Manoplas Tectônicas',icon:'⛰',poof:.55,dmg:1.1,fx:{cas:.9},desc:'Ergue escudos de rocha e esmaga com o punho.'},
        'Cristalocinese':{name:'Gládio Facetado',plural:'Gládios Facetados',icon:'💎',poof:.6,dmg:1,fx:{cas:.92},desc:'Lâmina de cristal que se refaz a cada golpe.'},
        'Magnetocinese':{name:'Luva Magnética',plural:'Luvas Magnéticas',icon:'🧲',poof:.45,dmg:.9,fx:{enemy:.9},desc:'Arranca as armas de metal das mãos do inimigo.'},
        'Fotocinese':{name:'Lança Solar',plural:'Lanças Solares',icon:'☀️',poof:.55,dmg:1,fx:{hold:.9},desc:'Um clarão cegante antes de cada golpe.'},
        'Umbracinese':{name:'Adaga Umbral',plural:'Adagas Umbrais',icon:'🌑',poof:.7,dmg:.8,fx:{cas:.92},desc:'Ataca pela sombra do alvo, sem ser vista.'},
        'Cronocinese':{name:'Bastão de Fase',plural:'Bastões de Fase',icon:'⏳',poof:.5,dmg:.9,fx:{hold:.85},desc:'Retarda o tempo do alvo por um instante.'},
        'Fitocinese':{name:'Chicote Vivo',plural:'Chicotes Vivos',icon:'🌿',poof:.35,dmg:1,fx:{hold:.9},desc:'Vinhas que prendem e apertam.'},
        'Empatia':{name:'Bastão Sereno',plural:'Bastões Serenos',icon:'💗',poof:.3,dmg:.6,fx:{empire:1.08},desc:'Espalha coragem entre quem luta ao lado.'},
        'Precognição':{name:'Lâmina Presciente',plural:'Lâminas Prescientes',icon:'🔮',poof:.5,dmg:.9,fx:{cas:.88},desc:'Quem a empunha desvia antes do golpe vir.'}
    };
    const FALLBACK=ARMS['Telecinese'];
    const FX_LABEL={hold:'segura a linha',cas:'protege as tropas',enemy:'enfraquece o inimigo',empire:'inspira as tropas'};

    function S(){const k=state.kinArms=state.kinArms&&typeof state.kinArms==='object'?state.kinArms:{};k.stacks=Array.isArray(k.stacks)?k.stacks.filter(s=>s&&s.n>0):[];k.poofs=Number(k.poofs)||0;k.made=Number(k.made)||0;k.lost=Number(k.lost)||0;return k;}
    const diamonds=()=>[state.firstDiamond?Object.assign({},state.firstDiamond,{_key:'first',_obj:state.firstDiamond}):null].concat((state.matriarchs||[]).map(m=>Object.assign({},m,{_key:m.id,_obj:m}))).filter(Boolean);
    const findOwner=key=>key==='first'?state.firstDiamond:(state.matriarchs||[]).find(m=>m.id===key)||null;
    function kinOf(m){try{return typeof ensureDiamondKinesis==='function'&&m?ensureDiamondKinesis(m):null;}catch(e){return null;}}
    const armOf=kinName=>ARMS[kinName]||FALLBACK;
    // Fração do poder da Diamante que a arma carrega: sempre abaixo de 1.
    function fracFor(m){const w=typeof diamondWeaponsOf==='function'?Math.min(4,diamondWeaponsOf(m.name)):0;return Math.min(MAX_FRAC,MIN_FRAC+.0625*w);}
    // Potência da Diamante na cinese (a mesma dos golpes dela na guerra).
    function diamondPotency(m){return window.GempireMoveset?GempireMoveset.potency(m):(Number(kinOf(m)?.potency)||1);}
    function dark(st){const m=findOwner(st.owner);return !!(m&&m.courtStatus==='rebel');}
    // Potência efetiva da pilha (fração × potência da cinese da dona, guardada na forja).
    const potOf=st=>(Number(st.pot)||1)*(Number(st.frac)||MIN_FRAC);

    // ------------------------------------------------------------ forja
    function canForge(m){
        if(!m)return 'Escolha uma Diamante.';
        if(m.courtStatus&&m.courtStatus!=='court'&&m!==state.firstDiamond)return m.name+' não está na Corte.';
        if(m!==state.firstDiamond&&(Number(m.loyalty)||0)<30)return m.name+' se recusa a ceder o próprio poder (lealdade abaixo de 30).';
        if(typeof structureIsOperational==='function'&&!structureIsOperational('research_center'))return 'A forja de cinese precisa de um Centro de Pesquisa operando.';
        if((Number(state.tech)||0)<COST.tech||(Number(state.minerals)||0)<COST.minerals)return 'Um lote custa '+COST.tech+' de tecnologia e '+COST.minerals+' minerais.';
        return '';
    }
    function forge(key){
        const m=findOwner(key),why=canForge(m);if(why){notify(why,true);return;}
        const k=kinOf(m),a=armOf(k&&k.name),s=S(),frac=fracFor(m),pot=Number(k&&k.potency)||1;
        state.tech-=COST.tech;state.minerals-=COST.minerals;
        let st=s.stacks.find(x=>x.owner===key&&x.kinesis===(k&&k.name));
        if(!st){st={owner:key,ownerName:m.name,kinesis:k?k.name:'Telecinese',color:m.colorHex||'#e9d5ff',n:0,frac,pot};s.stacks.push(st);}
        // Lotes novos com fração maior elevam a média da pilha.
        st.frac=(st.frac*st.n+frac*LOT)/(st.n+LOT);st.pot=pot;st.n+=LOT;st.ownerName=m.name;s.made+=LOT;
        notify(a.icon+' '+LOT+' '+a.plural+' forjadas com '+pct(frac)+' do poder de '+m.name+'.');
        if(typeof addChronicle==='function'&&st.n===LOT)addChronicle('Armas de cinese: '+a.plural,m.name+' infundiu parte da '+st.kinesis+' em armas para as tropas.','Arsenal da Diamante');
        if(typeof updateHUD==='function')updateHUD();if(typeof renderDrawerContent==='function')renderDrawerContent();
        if(window.GempireWar&&GempireWar._api)GempireWar._api.refresh();
    }

    // ------------------------------------------------------------ guerra
    const wars=()=>((state.war&&state.war.active)||[]).filter(Boolean);
    function troops(war){
        let n=0;(war.planets||[]).forEach(id=>{const p=PLANETS[id];if(!p)return;const c=censusOf(p);
            SOLDIER.forEach(k=>n+=Math.max(0,Number(c[k])||0));if(window.GempireResistance)n+=GempireResistance.deployedSoldiers(p);});
        return n;
    }
    // Quantas armas de cada pilha estão nesta frente (o arsenal é dividido entre as guerras abertas).
    function alloc(war){
        const s=S(),open=Math.max(1,wars().length),cap=troops(war);let left=cap;
        return s.stacks.filter(st=>!dark(st)).sort((a,b)=>potOf(b)-potOf(a)).map(st=>{const n=Math.min(left,Math.floor(st.n/open));left-=n;return {st,n};}).filter(x=>x.n>0);
    }
    const strength=(x)=>Math.min(1,x.n/40)*potOf(x.st)/.5;
    // Força extra no cálculo do Império.
    function power(war){return alloc(war).reduce((a,x)=>a+x.n*.6*armOf(x.st.kinesis).dmg*potOf(x.st)/.5,0);}
    // Efeitos de apoio, combinados com os golpes de cinese (GempireMoveset.mods).
    function mods(war){
        const out={enemy:1,empire:1,cas:1,risk:1,hold:1};if(!war)return out;
        alloc(war).forEach(x=>{const f=armOf(x.st.kinesis).fx;if(!f)return;const s=strength(x);Object.entries(f).forEach(([k,v])=>{out[k]*=1+(v-1)*s;});});
        out.hold=Math.max(.7,out.hold);out.cas=Math.max(.7,out.cas);out.enemy=Math.max(.75,out.enemy);out.empire=Math.min(1.2,out.empire);
        return out;
    }
    // Chamado em cada combate: golpes das soldadas armadas.
    function onBattle(war,wlog){
        const list=alloc(war);if(!list.length)return;
        const s=S();let poofs=0,hits=0,dmg=0;const names=[];
        list.forEach(x=>{const a=armOf(x.st.kinesis),P=potOf(x.st)/.5,h=Math.round(x.n*.05*(.6+Math.random()*.8));if(h<=0)return;
            let pf=0;for(let i=0;i<h;i++)if(Math.random()<Math.min(.95,a.poof*P))pf++;
            hits+=h;poofs+=pf;dmg+=h*a.dmg*P;x.pf=pf;if(pf)names.push(pf+' por '+a.plural);});
        if(!hits)return;
        poofs=Math.min(poofs,8);
        war.losses.enemy+=dmg*.5+poofs;
        if(war.kind==='bio'){
            const p=PLANETS[war.planets[0]],N=window.GempireWar&&GempireWar._api?GempireWar._api.natives(p):null;
            if(N)N.hostility=cl(N.hostility-dmg*.25,0,100);
            if(Math.random()<.35)wlog(war,'Armas de cinese: '+hits+' golpe(s) derrubaram nativos na linha de frente.');
        }else{
            let left=poofs;
            war.planets.forEach(id=>{const p=PLANETS[id];if(!p||!window.GempireResistance||left<=0)return;const r=GempireResistance._res(p);const take=Math.min(left,Math.max(0,Number(r.members)||0));
                if(take>0){GempireResistance.takeMembers(p,take);left-=take;}
                GempireResistance.reduce(p,dmg*.3/war.planets.length);});
            const done=poofs-left;s.poofs+=done;war.kinPoofs=(Number(war.kinPoofs)||0)+done;
            if(done)wlog(war,'⚡ Armas de cinese poofaram '+done+' rebelde(s) num só golpe ('+names.join(', ')+'). As gemas foram embolhadas.');
        }
        // Animação no globo, de vez em quando, na cor da Diamante dona da arma.
        try{if(window.GempireDisasterFX&&Math.random()<.35){const x=list[0],hx=String(x.st.color||'#e9d5ff').replace('#',''),n=parseInt(hx.length===3?hx.split('').map(c=>c+c).join(''):hx,16)||0xe9d5ff;
            GempireDisasterFX.spawn(war.planets[0],'kinesis',{rgb:((n>>16)&255)+','+((n>>8)&255)+','+(n&255),label:armOf(x.st.kinesis).name,big:false});}}catch(e){}
    }
    // Soldadas armadas poofadas deixam as armas no campo: parte se perde.
    function lose(war,cas){
        if(!(cas>0))return;const list=alloc(war),armed=list.reduce((a,x)=>a+x.n,0);if(!armed)return;
        const share=armed/Math.max(1,troops(war)),gone=Math.round(cas*share*.5);if(!gone)return;
        let left=gone;const s=S();list.forEach(x=>{if(left<=0)return;const t=Math.min(left,x.st.n);x.st.n-=t;left-=t;});s.lost+=gone-left;
        s.stacks=s.stacks.filter(st=>st.n>0);
    }

    // ------------------------------------------------------------ painéis
    function effText(st){
        const a=armOf(st.kinesis),P=potOf(st)/.5;
        return 'Poofa na hora '+pct(Math.min(.95,a.poof*P))+' dos golpes · desgaste '+(Math.round(a.dmg*P*10)/10).toLocaleString('pt-BR')+(a.fx?' · '+Object.keys(a.fx).map(k=>FX_LABEL[k]).join(', '):'');
    }
    function stackRow(st,extra){
        const a=armOf(st.kinesis),d=dark(st);
        return '<div class="ka-row'+(d?' ka-dark':'')+'"><i class="ka-dot" style="background:'+esc(st.color)+'"></i><span><b>'+a.icon+' '+fmt(st.n)+' '+esc(st.n===1?a.name:a.plural)+'</b>'+
            '<small>'+esc(st.kinesis)+' de '+esc(st.ownerName)+' · '+(d?esc(st.ownerName)+' se rebelou e cortou o poder: as armas dela estão apagadas.':pct(st.frac)+' do poder dela · '+esc(effText(st)))+(extra||'')+'</small></span></div>';
    }
    function warLine(war){
        const s=S(),list=alloc(war);
        if(!s.stacks.length)return '<div class="war-label">Armas de cinese</div><small class="war-sub">Nenhuma arma de cinese no arsenal. Forje no Centro de Pesquisa: uma Diamante infunde parte da cinese dela em armas para as tropas.</small>';
        const armed=list.reduce((a,x)=>a+x.n,0),tr=troops(war);
        let h='<div class="war-label">Armas de cinese</div><div class="ka-list">';
        list.forEach(x=>{h+=stackRow(Object.assign({},x.st,{n:x.n}));});
        h+='</div><small class="war-sub">'+fmt(armed)+' de '+fmt(tr)+' soldada(s) na frente armadas'+(war.kind!=='bio'?' · '+fmt(war.kinPoofs||0)+' rebelde(s) poofadas na hora':'')+'. O poder das armas é sempre menor que o da Diamante dona da cinese.</small>';
        return h;
    }
    function forgePanel(){
        const s=S(),list=diamonds();
        let h='<div class="founding-note ka-forge"><b>Armas de cinese para as tropas</b><br><small>Uma Diamante infunde parte do próprio poder em '+LOT+' armas por lote ('+COST.tech+' tecnologia + '+COST.minerals+' minerais). A arma carrega de '+pct(MIN_FRAC)+' a '+pct(MAX_FRAC)+' da potência dela (mais com as armas exclusivas dela), nunca o poder inteiro.</small></div>';
        list.forEach(d=>{const m=d._obj,k=kinOf(m),a=armOf(k&&k.name),why=canForge(m),frac=fracFor(m);
            if(m!==state.firstDiamond&&m.courtStatus!=='court')return;
            h+='<div class="stat-box ka-opt"><b>'+a.icon+' '+esc(a.name)+'</b> <small style="color:var(--text-muted)">· '+esc(k?k.name:'Cinese')+' de '+esc(m.name)+' · '+pct(frac)+' do poder dela</small><small style="display:block;color:var(--text-muted)">'+esc(a.desc)+' '+esc(effText({kinesis:k&&k.name,frac,pot:Number(k&&k.potency)||1}))+'</small>'+
                '<button class="btn btn-block" onclick="GempireKinArms.forge(\''+esc(d._key)+'\')" '+(why?'disabled title="'+esc(why)+'"':'')+'>⚒ Forjar '+LOT+' '+esc(a.plural)+'</button></div>';});
        if(s.stacks.length){h+='<div class="ka-list">';s.stacks.forEach(st=>h+=stackRow(st));h+='</div>';}
        h+='<small class="war-sub">Arsenal: '+fmt(s.stacks.reduce((a,x)=>a+x.n,0))+' arma(s) · forjadas '+fmt(s.made)+' · perdidas em combate '+fmt(s.lost)+' · rebeldes poofadas '+fmt(s.poofs)+'.</small>';
        return h;
    }
    function codex(){return Object.entries(ARMS).map(([k,a])=>'<p><b>'+a.icon+' '+esc(a.name)+'</b> ('+esc(k)+'): '+esc(a.desc)+'</p>').join('');}

    window.GempireKinArms={ARMS,forge,power,mods,onBattle,lose,warLine,forgePanel,codex,alloc,troops,fracFor,diamondPotency,_S:S};
})();
