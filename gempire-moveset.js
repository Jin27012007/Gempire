/* =========================================================================
 * GEMPIRE · Golpes das Diamantes (moveset de cinese)
 *
 * Toda Diamante no comando de uma frente de guerra luta com 4 golpes tirados
 * da própria cinese. Cada golpe tem uma recarga contada em combates (um
 * combate a cada 10 segundos):
 *   Golpe     empurra a frente e desgasta o inimigo           (recarga 2)
 *   Área      grande desgaste do inimigo                      (recarga 4)
 *   Defesa    menos baixas e menos risco de a Diamante cair   (3 combates, recarga 6)
 *   Controle  o inimigo não consegue recuar a linha           (2 combates, recarga 6)
 *   Enfraquecer  poder inimigo reduzido                       (3 combates, recarga 6)
 *   Inspirar  poder imperial aumentado                        (3 combates, recarga 6)
 *   Supremo   golpe decisivo da cinese                        (recarga 14)
 * A força dos golpes vem da potência da cinese (0,75–1,25), das armas da
 * Diamante e da autoridade dela. Em modo automático ela escolhe um golpe
 * por combate (defesa quando a frente vai mal, supremo assim que pronto…);
 * o jogador também pode ordenar qualquer golpe pronto.
 * Estado em war.mv = {cd:{índice: combate em que fica pronto}, fx:[…], auto}.
 * ========================================================================= */
(function(){
    'use strict';
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const TYPES={
        strike:{label:'Golpe',cd:2,push:2.5,attr:2},
        area:{label:'Área',cd:4,push:1,attr:6},
        guard:{label:'Defesa',cd:6,dur:3,fx:{cas:.5,risk:.4}},
        stun:{label:'Controle',cd:6,dur:2,fx:{hold:.25,enemy:.88}},
        weaken:{label:'Enfraquecer',cd:6,dur:3,fx:{enemy:.75}},
        rally:{label:'Inspirar',cd:6,dur:3,fx:{empire:1.25}},
        ultimate:{label:'Supremo',cd:14,push:7,attr:10}
    };
    // Extras: fx somados a um golpe (ex.: supremo que também congela).
    const M=(name,type,desc,extra)=>Object.assign({name,type,desc},extra||{});
    const MOVESETS={
        'Pirocinese':{icon:'🔥',moves:[
            M('Bola de Fogo','strike','Uma esfera de fogo concentrado explode na linha inimiga.'),
            M('Muralha de Chamas','guard','Uma parede de fogo protege as tropas e a Diamante.'),
            M('Chuva Ígnea','area','Brasas caem sobre todo o campo inimigo.'),
            M('Supernova','ultimate','A Diamante libera todo o calor de uma vez: o campo inteiro arde.',{push:8,attr:12})]},
        'Eletrocinese':{icon:'⚡',moves:[
            M('Descarga','strike','Um raio certeiro atravessa a linha.'),
            M('Corrente em Cadeia','area','A descarga salta de alvo em alvo.'),
            M('Campo Estático','stun','O ar carregado paralisa o avanço inimigo.'),
            M('Tempestade Elétrica','ultimate','Uma tempestade de raios cai sobre a frente e deixa o inimigo atordoado.',{fx:{hold:.4},dur:1})]},
        'Manipulação de Energia':{icon:'✨',moves:[
            M('Projétil Prismático','strike','Um disparo de energia pura.'),
            M('Barreira de Luz','guard','Um escudo de luz cobre as tropas.'),
            M('Sobrecarga','rally','A Diamante energiza as próprias tropas.'),
            M('Raio Prismático','ultimate','Um feixe contínuo corta o campo de ponta a ponta.',{push:9,attr:9})]},
        'Criocinese':{icon:'❄️',moves:[
            M('Rajada Glacial','strike','Uma rajada congelante quebra a linha inimiga.'),
            M('Congelamento','stun','O inimigo fica preso no gelo e não avança.'),
            M('Armadura de Gelo','guard','Uma armadura de gelo endurece as tropas.'),
            M('Era do Gelo','ultimate','O campo inteiro congela: o inimigo enfraquece por um tempo.',{fx:{enemy:.8},dur:2})]},
        'Cinese Gravitacional':{icon:'🌀',moves:[
            M('Compressão','strike','A gravidade esmaga um ponto da linha.'),
            M('Poço Gravitacional','stun','O inimigo é puxado para o chão e não consegue avançar.'),
            M('Esmagamento','area','Uma onda de peso cai sobre todo o campo.'),
            M('Colapso Estelar','ultimate','Um colapso gravitacional engole a vanguarda inimiga.',{push:9,attr:11})]},
        'Possessão':{icon:'👁',moves:[
            M('Pulso Mental','strike','Um pulso derruba as mentes da linha de frente.'),
            M('Tomar o Controle','weaken','Inimigos possuídos baixam as armas.'),
            M('Marionetes','area','Inimigos possuídos atacam os próprios aliados.'),
            M('Domínio Total','ultimate','A Diamante toma a mente de um batalhão inteiro.',{fx:{enemy:.8},dur:2})]},
        'Apatia':{icon:'🌫',moves:[
            M('Onda de Entropia','weaken','Uma onda de desânimo tira a força do inimigo.'),
            M('Desalento','stun','O inimigo perde a vontade de avançar.'),
            M('Silêncio','guard','Ninguém tem vontade de atacar as tropas da Diamante.'),
            M('Vazio','ultimate','Um vazio absoluto apaga a fúria do campo inteiro.',{push:6,attr:12,fx:{enemy:.85},dur:2})]},
        'Telecinese':{icon:'💠',moves:[
            M('Projéteis Cinéticos','strike','Pedras e destroços disparados com a mente.'),
            M('Escudo Cinético','guard','Os golpes inimigos são desviados no ar.'),
            M('Arremesso de Destroços','area','Uma chuva de destroços varre o campo.'),
            M('Tempestade de Detritos','ultimate','Tudo o que há no campo vira projétil.',{push:8,attr:11})]},
        'Ilusão':{icon:'🎭',moves:[
            M('Miragem','guard','Cópias ilusórias atraem os golpes inimigos.'),
            M('Desorientar','stun','O inimigo se perde no próprio campo.'),
            M('Exército Espectral','rally','Um exército de ilusões avança junto das tropas.'),
            M('Pesadelo','ultimate','Um pesadelo coletivo quebra o moral inimigo.',{push:7,attr:8,fx:{enemy:.8},dur:2})]},
        'Ressonância':{icon:'🎵',moves:[
            M('Onda Harmônica','strike','Uma vibração concentrada atinge a linha.'),
            M('Estilhaçar','area','A frequência certa racha armas e armaduras.'),
            M('Contrarressonância','guard','Uma frequência oposta anula os ataques inimigos.'),
            M('Ressonância Total','ultimate','O campo inteiro vibra até ceder.',{push:8,attr:12})]}
    };
    Object.assign(MOVESETS,{
        'Hidrocinese':{icon:'🌊',moves:[
            M('Jato d\'Água','strike','Um jato pressurizado derruba a linha inimiga.'),
            M('Maré Protetora','guard','Uma muralha de água amortece os golpes.'),
            M('Onda Avassaladora','area','Uma onda varre o campo inimigo.'),
            M('Dilúvio','ultimate','Uma tromba d\'água inunda a frente e afoga o avanço inimigo.',{push:7,attr:11,fx:{hold:.6},dur:1})]},
        'Aerocinese':{icon:'🌪',moves:[
            M('Lâmina de Vento','strike','Uma lâmina de ar corta a linha.'),
            M('Vendaval','stun','Ventos contrários impedem o inimigo de avançar.'),
            M('Corrente Favorável','rally','O vento empurra as tropas para a frente.'),
            M('Furacão','ultimate','Um furacão arrasta a vanguarda inimiga.',{push:9,attr:9})]},
        'Geocinese':{icon:'⛰',moves:[
            M('Lança de Pedra','strike','Uma estaca de rocha brota sob o inimigo.'),
            M('Muralha de Rocha','guard','Paredões de pedra se erguem diante das tropas.'),
            M('Terremoto Dirigido','area','O chão do campo inimigo se parte.'),
            M('Cataclismo','ultimate','A crosta inteira se levanta contra o inimigo.',{push:8,attr:12})]},
        'Cristalocinese':{icon:'💎',moves:[
            M('Estilhaço Cristalino','strike','Cristais afiados disparados em leque.'),
            M('Prisão de Cristal','stun','O inimigo é encerrado em cristal.'),
            M('Armadura Facetada','guard','Placas de cristal cobrem as tropas.'),
            M('Floresta de Cristal','ultimate','Agulhas de cristal brotam em todo o campo.',{push:8,attr:10,fx:{enemy:.85},dur:2})]},
        'Magnetocinese':{icon:'🧲',moves:[
            M('Pulso Magnético','strike','Armas de metal voam das mãos do inimigo.'),
            M('Desarmar','weaken','O inimigo perde as armas de metal.'),
            M('Chuva de Metal','area','Destroços metálicos caem sobre o campo.'),
            M('Tempestade Magnética','ultimate','Tudo o que é metal se volta contra o inimigo.',{push:7,attr:11,fx:{enemy:.85},dur:2})]},
        'Fotocinese':{icon:'☀️',moves:[
            M('Raio de Luz','strike','Um feixe de luz concentrada.'),
            M('Clarão Cegante','stun','Um clarão cega o inimigo.'),
            M('Aura Radiante','rally','A luz da Diamante inspira as tropas.'),
            M('Alvorada','ultimate','Uma explosão de luz como um sol nascendo no campo.',{push:9,attr:10})]},
        'Umbracinese':{icon:'🌑',moves:[
            M('Garra de Sombra','strike','Sombras afiadas atacam pelas costas.'),
            M('Manto de Trevas','guard','As tropas somem nas sombras.'),
            M('Medo da Escuridão','weaken','A escuridão espalha terror no inimigo.'),
            M('Eclipse','ultimate','O campo mergulha em trevas totais.',{push:7,attr:10,fx:{enemy:.8},dur:2})]},
        'Cronocinese':{icon:'⏳',moves:[
            M('Instante Roubado','strike','A Diamante ataca num instante que o inimigo não vê.'),
            M('Tempo Lento','stun','O tempo do inimigo se arrasta.'),
            M('Rebobinar','guard','Ferimentos e quedas são desfeitos por um instante.'),
            M('Parada Temporal','ultimate','O tempo para no campo inimigo, e só as tropas dela se movem.',{push:10,attr:8,fx:{hold:.5},dur:1})]},
        'Fitocinese':{icon:'🌿',moves:[
            M('Chicote de Vinhas','strike','Vinhas açoitam a linha inimiga.'),
            M('Raízes Prendedoras','stun','Raízes prendem os pés do inimigo.'),
            M('Selva Viva','area','A vegetação inteira ataca o inimigo.'),
            M('Florescer Primordial','ultimate','Uma floresta nasce em segundos e engole a frente.',{push:7,attr:12})]},
        'Empatia':{icon:'💗',moves:[
            M('Choque Emocional','strike','Uma onda de emoção derruba a linha.'),
            M('Laço de Coragem','rally','As tropas sentem a coragem da Diamante.'),
            M('Compaixão Forçada','weaken','O inimigo hesita em ferir.'),
            M('Coração Partido','ultimate','A dor de todo o campo cai sobre o inimigo.',{push:6,attr:9,fx:{enemy:.8},dur:2})]},
        'Precognição':{icon:'🔮',moves:[
            M('Golpe Previsto','strike','Um ataque exatamente onde o inimigo estará.'),
            M('Esquiva Coletiva','guard','As tropas desviam de golpes que ainda nem vieram.'),
            M('Emboscada Antevista','area','A Diamante prevê o avanço e prepara uma armadilha.'),
            M('Destino Selado','ultimate','Ela vê o fim da batalha e o faz acontecer.',{push:10,attr:9})]}
    });
    const FALLBACK=MOVESETS['Telecinese'];

    function kinesisOf(m){try{return typeof ensureDiamondKinesis==='function'&&m?ensureDiamondKinesis(m):null;}catch(e){return null;}}
    function setOf(m){const k=kinesisOf(m);return {kin:k,set:(k&&MOVESETS[k.name])||FALLBACK};}
    function potency(m){
        const k=kinesisOf(m),w=typeof diamondWeaponsOf==='function'?Math.min(4,diamondWeaponsOf(m.name)):0,au=Number.isFinite(m.authority)?m.authority:50;
        return (Number(k&&k.potency)||1)*(1+.08*w)*(1+(au-50)/250);
    }
    // Calibragem geral (simulações de guerra): a Diamante vira a guerra, mas não a decide sozinha.
    const K={push:.3,attr:.45,fx:.45};
    const tame=fx=>Object.fromEntries(Object.entries(fx).map(([k,v])=>[k,1+(v-1)*K.fx]));
    function moves(m){const {set}=setOf(m);return set.moves.map((mv,i)=>{const T=TYPES[mv.type];return Object.assign({},mv,{i,label:T.label,cd:T.cd,dur:mv.dur||T.dur||0,push:(mv.push??T.push??0)*K.push,attr:(mv.attr??T.attr??0)*K.attr,fx:tame(Object.assign({},T.fx||{},mv.fx||{}))});});}
    function mv(war){const s=war.mv=war.mv&&typeof war.mv==='object'?war.mv:{};s.cd=s.cd&&typeof s.cd==='object'?s.cd:{};s.fx=Array.isArray(s.fx)?s.fx:[];s.owner=s.owner||null;return s;}
    const api=()=>window.GempireWar&&GempireWar._api;
    function ready(war,i){return (Number(mv(war).cd[i])||0)<=war.battles;}
    function left(war,i){return Math.max(0,(Number(mv(war).cd[i])||0)-war.battles);}

    // Aplica um golpe. Retorna o texto do relato.
    function apply(war,m,move,opt){
        const A=api();if(!A)return '';opt=opt||{};
        const s=mv(war),P=potency(m)*(opt.scale||1);let parts=[];
        if(move.push){const d=move.push*P;war.front=clamp(war.front+d);parts.push('frente +'+(Math.round(d*10)/10).toLocaleString('pt-BR'));}
        if(move.attr){const d=move.attr*P;war.losses.enemy+=d;
            if(war.kind==='bio'){const N=A.natives(PLANETS[war.planets[0]]);if(N)N.hostility=clamp(N.hostility-d*.6);}
            else war.planets.forEach(id=>{const p=PLANETS[id];if(p&&window.GempireResistance)GempireResistance.reduce(p,d*.5/war.planets.length);});
            parts.push('desgaste '+Math.round(d));}
        if(move.dur&&Object.keys(move.fx).length){
            // Efeitos mais fortes com potência maior (multiplicadores puxados para longe de 1).
            const fx={};Object.entries(move.fx).forEach(([k,v])=>{fx[k]=v<1?Math.max(.1,1-(1-v)*P):1+(v-1)*P;});
            s.fx=s.fx.filter(f=>f.until>war.battles);s.fx.push({name:move.name,until:war.battles+move.dur,fx});
            parts.push(fxText(fx)+' por '+move.dur+' combate(s)');
        }
        if(!opt.supreme)s.cd[move.i]=war.battles+move.cd;
        // Animação: se o planeta da frente estiver na tela, a cinese aparece no globo.
        try{if(window.GempireDisasterFX){const hx=String(m.colorHex||'#e9d5ff').replace('#',''),n=parseInt(hx.length===3?hx.split('').map(c=>c+c).join(''):hx,16)||0xe9d5ff;
            GempireDisasterFX.spawn(war.planets[0],'kinesis',{rgb:((n>>16)&255)+','+((n>>8)&255)+','+(n&255),label:move.name,big:move.type==='ultimate'||move.type==='area'});}}catch(e){}
        return m.name+' usou '+move.name+(parts.length?': '+parts.join(' · '):'')+'.';
    }
    function fxText(fx){const t=[];if(fx.cas)t.push('baixas −'+Math.round((1-fx.cas)*100)+'%');if(fx.risk)t.push('risco dela −'+Math.round((1-fx.risk)*100)+'%');if(fx.hold)t.push('recuo da frente −'+Math.round((1-fx.hold)*100)+'%');if(fx.enemy)t.push('inimigo −'+Math.round((1-fx.enemy)*100)+'%');if(fx.empire)t.push('Império +'+Math.round((fx.empire-1)*100)+'%');return t.join(', ');}
    // Multiplicadores ativos nesta guerra.
    function mods(war){
        const out={enemy:1,empire:1,cas:1,risk:1,hold:1};if(!war)return out;
        if(war.mv)mv(war).fx.forEach(f=>{if(f.until<=war.battles)return;Object.entries(f.fx).forEach(([k,v])=>{if(k in out)out[k]*=v;});});
        // Armas de cinese das tropas somam os efeitos de apoio delas.
        if(window.GempireKinArms){const k=GempireKinArms.mods(war);Object.keys(out).forEach(x=>out[x]*=k[x]);}
        return out;
    }
    // Cada Diamante luta do seu jeito (independente do jogador), conforme o temperamento:
    //  dura: ataca primeiro (supremo, área, golpe) e só se defende quando a frente está muito mal;
    //  gentil: protege as tropas antes de tudo; cerebral: controla e enfraquece; grandiosa: equilibrada.
    const STYLE={
        harsh:{label:'agressiva',guardAt:30,order:['ultimate','area','strike','rally','weaken','stun','guard']},
        gentle:{label:'protetora',guardAt:60,order:['guard','rally','stun','weaken','ultimate','area','strike']},
        cerebral:{label:'tática',guardAt:45,order:['stun','weaken','ultimate','rally','area','strike','guard']},
        grand:{label:'equilibrada',guardAt:45,order:['ultimate','stun','weaken','rally','area','strike','guard']}
    };
    const toneOf=m=>(window.DIAMOND_TONES||{})[m&&m.personalityId]||'grand';
    function styleOf(m){return STYLE[toneOf(m)]||STYLE.grand;}
    function pick(war,list,m){
        const st=styleOf(m),r=x=>ready(war,x.i);
        const active=t=>mv(war).fx.some(f=>f.until>war.battles&&list.some(x=>x.name===f.name&&x.type===t));
        const ok=x=>r(x)&&!(x.dur&&active(x.type));
        if(war.front<st.guardAt){const g=list.find(x=>x.type==='guard'&&ok(x));if(g)return g;}
        for(const t of st.order){if(t==='guard'&&war.front>=st.guardAt+15)continue;const x=list.find(y=>y.type===t&&ok(y));if(x)return x;}
        return null;
    }
    // Chamado no início de cada combate da frente com a Diamante no comando: ela age sozinha.
    function onBattle(war,m){
        const s=mv(war);s.fx=s.fx.filter(f=>f.until>war.battles);if(!m)return;
        if(s.owner!==m.id){s.owner=m.id;s.cd={};}
        const move=pick(war,moves(m),m);if(!move)return;
        const A=api(),text=apply(war,m,move);if(A&&text)A.wlog(war,'⚔ '+text);
    }

    // ---------------------------------------------------- a Suprema (jogadora)
    // Ela não vai à frente, mas intervém à distância com os 4 golpes da própria cinese, quando o
    // jogador mandar. Cada golpe custa tecnologia e recarrega em tempo real; a Suprema bate mais forte.
    const SUP={strike:{cost:40,cd:60},area:{cost:70,cd:120},guard:{cost:60,cd:150},stun:{cost:60,cd:150},weaken:{cost:60,cd:150},rally:{cost:60,cd:150},ultimate:{cost:120,cd:300}};
    const SUP_SCALE=3;
    const gnow=()=>typeof gameNow==='function'?gameNow():Date.now();
    function supCd(){const w=state.war=state.war||{};w.supCd=w.supCd&&typeof w.supCd==='object'?w.supCd:{};return w.supCd;}
    function supLeft(i){return Math.max(0,((Number(supCd()[i])||0)-gnow())/1000);}
    function supreme(warId,i){
        const A=api();if(!A)return;const war=A.find(warId),me=state.firstDiamond;if(!war||!me)return;
        const move=moves(me)[i];if(!move)return;const c=SUP[move.type];
        if(supLeft(i)>0){notify(move.name+' recarrega em '+fmtDur(supLeft(i))+'.',true);return;}
        if((Number(state.tech)||0)<c.cost){notify(move.name+' custa '+c.cost+' de tecnologia.',true);return;}
        state.tech-=c.cost;supCd()[i]=gnow()+c.cd*1000;
        const text=apply(war,me,move,{scale:SUP_SCALE,supreme:true});A.wlog(war,'👑 '+text);notify(text);
        if(war.front>=99.5)A.end(war,'victory');A.refresh();
    }
    const fmtDur=s=>typeof formatDuration==='function'?formatDuration(s):Math.ceil(s)+'s';
    function moveCard(x,P,state2,onclick,extra){
        const eff=[x.push?'frente +'+(Math.round(x.push*P*10)/10).toLocaleString('pt-BR'):'',x.attr?'desgaste '+Math.round(x.attr*P):'',x.dur?fxText(Object.fromEntries(Object.entries(x.fx).map(([k,v])=>[k,v<1?Math.max(.1,1-(1-v)*P):1+(v-1)*P])))+' · '+x.dur+' comb.':''].filter(Boolean).join(' · ');
        const tag=onclick?'button':'div';
        return '<'+tag+' class="mv-move mv-'+x.type+(state2.cd?' mv-cd':'')+(state2.on?' mv-on':'')+(onclick?'':' mv-ro')+'"'+(onclick?' onclick="'+onclick+'"'+(state2.cd?' disabled':''):'')+' title="'+esc(x.desc)+'"><span class="mv-type">'+esc(x.label)+'</span><b>'+esc(x.name)+'</b><small>'+esc(eff)+'</small><em>'+state2.text+'</em>'+(extra||'')+'</'+tag+'>';
    }
    function supremeCard(war){
        const me=state.firstDiamond;if(!me)return '';
        const {kin,set}=setOf(me),list=moves(me),P=potency(me)*SUP_SCALE;
        let h='<div class="mv-panel mv-supreme"><div class="mv-head"><b>👑 '+esc(me.name||'A Suprema')+' · '+set.icon+' '+esc(kin?kin.name:'Cinese')+'</b><small>intervenção à distância · potência '+P.toFixed(2).replace('.',',')+' · você comanda</small></div><div class="mv-grid">';
        list.forEach(x=>{const c=SUP[x.type],l=supLeft(x.i),poor=(Number(state.tech)||0)<c.cost;
            h+=moveCard(x,P,{cd:l>0||poor,text:l>0?'recarga: '+fmtDur(l):poor?'falta tecnologia ('+c.cost+')':'pronto · '+c.cost+' tecnologia'},'GempireMoveset.supreme(\''+war.id+'\','+x.i+')');});
        return h+'</div></div>';
    }
    // Painel na guerra: a Diamante da Corte decide sozinha; o jogador só acompanha.
    function card(war,m){
        if(!m)return '';
        const {kin,set}=setOf(m),list=moves(m),s=mv(war),P=potency(m),own=s.owner===m.id,st=styleOf(m);
        let h='<div class="mv-panel"><div class="mv-head"><b>'+set.icon+' '+esc(kin?kin.name:'Cinese')+'</b><small>potência '+P.toFixed(2).replace('.',',')+' · '+(kin&&kin.kind==='mental'?'cinese mental':'cinese física')+' · estilo '+st.label+'</small></div><div class="mv-grid">';
        list.forEach(x=>{const cdLeft=own?left(war,x.i):0,act=own&&s.fx.find(f=>f.name===x.name&&f.until>war.battles);
            h+=moveCard(x,P,{cd:!!cdLeft,on:!!act,text:act?'ativo · '+(act.until-war.battles)+' comb.':cdLeft?'recarga: '+cdLeft+' comb.':'pronto · recarga '+x.cd},null);});
        return h+'</div><small class="war-sub">'+esc(m.name)+' luta de forma independente: escolhe um golpe por combate conforme o próprio estilo ('+st.label+').</small></div>';
    }
    function codex(){return Object.entries(MOVESETS).map(([k,v])=>'<p><b>'+v.icon+' '+esc(k)+':</b> '+v.moves.map(x=>esc(x.name)+' ('+TYPES[x.type].label.toLowerCase()+')').join(', ')+'.</p>').join('');}

    window.GempireMoveset={MOVESETS,TYPES,moves,potency,mods,onBattle,supreme,supremeCard,card,codex,styleOf};
})();
