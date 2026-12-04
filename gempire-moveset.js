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
    function mv(war){const s=war.mv=war.mv&&typeof war.mv==='object'?war.mv:{};s.cd=s.cd&&typeof s.cd==='object'?s.cd:{};s.fx=Array.isArray(s.fx)?s.fx:[];if(s.auto===undefined)s.auto=true;s.owner=s.owner||null;return s;}
    const api=()=>window.GempireWar&&GempireWar._api;
    function ready(war,i){return (Number(mv(war).cd[i])||0)<=war.battles;}
    function left(war,i){return Math.max(0,(Number(mv(war).cd[i])||0)-war.battles);}

    // Aplica um golpe. Retorna o texto do relato.
    function apply(war,m,move){
        const A=api();if(!A)return '';
        const s=mv(war),P=potency(m);let parts=[];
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
        s.cd[move.i]=war.battles+move.cd;
        // Animação: se o planeta da frente estiver na tela, a cinese aparece no globo.
        try{if(window.GempireDisasterFX){const hx=String(m.colorHex||'#e9d5ff').replace('#',''),n=parseInt(hx.length===3?hx.split('').map(c=>c+c).join(''):hx,16)||0xe9d5ff;
            GempireDisasterFX.spawn(war.planets[0],'kinesis',{rgb:((n>>16)&255)+','+((n>>8)&255)+','+(n&255),label:move.name,big:move.type==='ultimate'||move.type==='area'});}}catch(e){}
        return m.name+' usou '+move.name+(parts.length?': '+parts.join(' · '):'')+'.';
    }
    function fxText(fx){const t=[];if(fx.cas)t.push('baixas −'+Math.round((1-fx.cas)*100)+'%');if(fx.risk)t.push('risco dela −'+Math.round((1-fx.risk)*100)+'%');if(fx.hold)t.push('recuo da frente −'+Math.round((1-fx.hold)*100)+'%');if(fx.enemy)t.push('inimigo −'+Math.round((1-fx.enemy)*100)+'%');if(fx.empire)t.push('Império +'+Math.round((fx.empire-1)*100)+'%');return t.join(', ');}
    // Multiplicadores ativos nesta guerra.
    function mods(war){
        const out={enemy:1,empire:1,cas:1,risk:1,hold:1};if(!war||!war.mv)return out;
        mv(war).fx.forEach(f=>{if(f.until<=war.battles)return;Object.entries(f.fx).forEach(([k,v])=>{if(k in out)out[k]*=v;});});
        return out;
    }
    // Escolha automática: um golpe por combate.
    function pick(war,list){
        const r=i=>ready(war,list[i].i),by=t=>list.findIndex((x,i)=>x.type===t&&r(i));
        const active=t=>mv(war).fx.some(f=>f.until>war.battles&&list.some(x=>x.name===f.name&&x.type===t));
        let k=-1;
        if(war.front<45&&!active('guard'))k=by('guard');
        if(k<0)k=by('ultimate');
        if(k<0&&war.front<60&&!active('stun'))k=by('stun');
        if(k<0&&!active('weaken'))k=by('weaken');
        if(k<0&&!active('rally'))k=by('rally');
        if(k<0)k=by('area');
        if(k<0)k=by('strike');
        if(k<0&&war.front>=45&&!active('guard'))k=by('guard');
        return k<0?null:list[k];
    }
    // Chamado no início de cada combate da frente com a Diamante no comando.
    function onBattle(war,m){
        const s=mv(war);if(!m){s.fx=s.fx.filter(f=>f.until>war.battles);return;}
        if(s.owner!==m.id){s.owner=m.id;s.cd={};s.fx=[];}
        s.fx=s.fx.filter(f=>f.until>war.battles);
        if(!s.auto)return;
        const move=pick(war,moves(m));if(!move)return;
        const A=api(),text=apply(war,m,move);if(A&&text)A.wlog(war,'⚔ '+text);
    }
    function use(warId,i){
        const A=api();if(!A)return;const war=A.find(warId);if(!war)return;const m=A.byId(war.commanderId);
        if(!m){notify('Só uma Diamante no comando usa golpes de cinese.',true);return;}
        const s=mv(war);if(s.owner!==m.id){s.owner=m.id;s.cd={};s.fx=[];}
        const move=moves(m)[i];if(!move)return;
        if(!ready(war,i)){notify(move.name+' recarrega em '+left(war,i)+' combate(s).',true);return;}
        const text=apply(war,m,move);A.wlog(war,'⚔ '+text);notify(text);
        if(war.front>=99.5)A.end(war,'victory');A.refresh();
    }
    function toggleAuto(warId){const A=api();if(!A)return;const war=A.find(warId);if(!war)return;const s=mv(war);s.auto=!s.auto;A.refresh();}

    // Painel na guerra.
    function card(war,m){
        if(!m)return '';
        const {kin,set}=setOf(m),list=moves(m),s=mv(war),P=potency(m),own=s.owner===m.id;
        let h='<div class="mv-panel"><div class="mv-head"><b>'+set.icon+' '+esc(kin?kin.name:'Cinese')+'</b><small>potência '+P.toFixed(2).replace('.',',')+' · '+(kin&&kin.kind==='mental'?'cinese mental':'cinese física')+'</small>'+
            '<label class="mv-auto"><input type="checkbox" '+(s.auto?'checked':'')+' onchange="GempireMoveset.toggleAuto(\''+war.id+'\')"> automático</label></div><div class="mv-grid">';
        list.forEach(x=>{const cdLeft=own?left(war,x.i):0,act=own&&s.fx.find(f=>f.name===x.name&&f.until>war.battles);
            const eff=[x.push?'frente +'+(Math.round(x.push*P*10)/10).toLocaleString('pt-BR'):'',x.attr?'desgaste '+Math.round(x.attr*P):'',x.dur?fxText(Object.fromEntries(Object.entries(x.fx).map(([k,v])=>[k,v<1?Math.max(.1,1-(1-v)*P):1+(v-1)*P])))+' · '+x.dur+' comb.':''].filter(Boolean).join(' · ');
            h+='<button class="mv-move mv-'+x.type+(cdLeft?' mv-cd':'')+(act?' mv-on':'')+'" onclick="GempireMoveset.use(\''+war.id+'\','+x.i+')" '+(cdLeft?'disabled':'')+' title="'+esc(x.desc)+'">'+
                '<span class="mv-type">'+esc(x.label)+'</span><b>'+esc(x.name)+'</b><small>'+esc(eff)+'</small><em>'+(act?'ativo · '+(act.until-war.battles)+' comb.':cdLeft?'recarga: '+cdLeft+' comb.':'pronto · recarga '+x.cd)+'</em></button>';});
        return h+'</div><small class="war-sub">Em modo automático, '+esc(m.name)+' usa um golpe por combate. Você também pode ordenar qualquer golpe pronto.</small></div>';
    }
    function codex(){return Object.entries(MOVESETS).map(([k,v])=>'<p><b>'+v.icon+' '+esc(k)+':</b> '+v.moves.map(x=>esc(x.name)+' ('+TYPES[x.type].label.toLowerCase()+')').join(', ')+'.</p>').join('');}

    window.GempireMoveset={MOVESETS,TYPES,moves,potency,mods,onBattle,use,toggleAuto,card,codex};
})();
