/* =========================================================================
 * GEMPIRE · Guia (tutorial)
 *
 * 1. Boas-vindas: na primeira partida, logo depois da abertura, um tour curto
 *    mostra só o que está na tela do Trono (Perfeição, tempo, recursos, painel
 *    com os primeiros objetivos, o planeta e a barra de telas).
 * 2. Guias de cada tela: a primeira vez que o jogador abre uma tela, seção do
 *    Governo, aba do painel ou janela, um guia curto destaca as partes DAQUELA
 *    tela. Ele só aparece se o jogador ainda estiver nela; se saiu antes, o
 *    guia espera a próxima visita.
 * Durante um guia o tempo fica pausado. "Pular" encerra o guia atual;
 * "Desligar guias" desativa todos. Em Menu · Configurações dá para religar
 * os guias e rever as boas-vindas.
 * Saves antigos já avançados começam com tudo visto e os guias desligados.
 * Guardado em state.tutorial.
 * ========================================================================= */
(function(){
    'use strict';
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const mobile=()=>window.innerWidth<700;

    function T(){
        if(typeof state==='undefined'||!state)return null;
        if(!state.tutorial||typeof state.tutorial!=='object'){
            // Partida nova (Despertar no início) recebe o guia; saves avançados não.
            const pr=state.prologue,fresh=!!(pr&&pr.active&&!Object.keys(pr.done||{}).length)&&!(state.matriarchs||[]).length;
            state.tutorial={tour:fresh?'pending':'done',off:!fresh,seen:{}};
        }
        const t=state.tutorial;t.seen=t.seen&&typeof t.seen==='object'?t.seen:{};return t;
    }

    // ------------------------------------------------------------ boas-vindas (só o Trono)
    // drawer: 'open' abre o painel, 'close' fecha no celular (onde ele cobre o planeta).
    const TOUR=[
        {title:'Bem-vinda ao Gempire',text:'Você é a Primeira Diamante. A partir do planeta natal você forma Gems, ergue estruturas, cria outras Diamantes e expande o império pela galáxia.<br><br>Não há linha de chegada: o Gempire é um sandbox. Governe do seu jeito e busque a perfeição do império.'},
        {sel:'#gameCanvas',drawer:'close',title:'O planeta natal',text:'Esta é a tela do <b>Trono</b>: o seu planeta visto do espaço. Arraste para girar. Gems trabalham na superfície, desastres aparecem no globo e, com o tempo, a marca do império se espalha.'},
        {selAll:['#hud-perfection','#hud-perfection-m'],title:'Perfeição Imperial',text:'O termômetro do império, de 0 a 100%. Sobe quando você governa bem e cai com crises. Toque nele para ver os seis pilares e o que mais afasta o império da perfeição.'},
        {sel:'#time-ctrl',title:'O tempo',text:'O tempo corre sozinho. Toque em ❚❚ (ou aperte Espaço) para pausar e pensar com calma. A barra mostra o Éon atual.'},
        {sel:'#top-bar .res-group',desktop:true,title:'Recursos do império',text:'<b>MAT</b> são os minerais (construir, naves). <b>TEC</b> é a tecnologia (pesquisas). <b>ORD</b> é a Ordem: abaixo de 50% surgem dissidência e rebeldes. <b>ADM</b> mostra colônias em uso / capacidade.'},
        {sel:'#drawer-body',drawer:'open',tab:'context',title:'Seus primeiros objetivos',text:'Este é o <b>painel</b>. Na Visão geral fica o <b>Despertar</b>: objetivos curtos para pôr o planeta natal de pé (Câmara de Essência, Injetor, primeiras Gems, Extrator). Cada um rende minerais e essência.'+'<br>As outras abas do painel ganham um guia na primeira vez que você abri-las.',mobileText:'<br><i>No celular os recursos (minerais, tecnologia, ordem) também aparecem aqui, no cartão do planeta.</i>'},
        {sel:'#top-bar .nav-group',drawer:'close',title:'As telas do império',text:'Daqui você troca de tela. Cada tela, aba e janela tem o próprio guia, que aparece <b>na primeira vez que você a abre</b>, explicando só o que está nela.'},
        {title:'Pronto para governar',text:'Comece pelos objetivos do Despertar. Os guias podem ser desligados e religados em Menu · Configurações.',last:true}
    ];

    // ------------------------------------------------------------ guias de cada tela
    // Cada guia: passos {sel, title, text}. Sem sel, o cartão fica no centro.
    const G={
        'screen:governance':[{sel:'.governance-screen-tabs',title:'🏛 Governo Imperial',text:'Cada aba é um ramo do governo. Algumas abas só aparecem quando você tem as Gems certas (Pérola, Hessonita, Demantoide, Morganita, Água-marinha) ou quando há guerra. Cada aba tem um guia próprio ao ser aberta.'}],
        'gov:court':[{sel:'#governance-section-court',title:'👑 Corte',text:'As Diamantes que você forjou: personalidade, lealdade e autonomia. Atenda pedidos, dê audiências, delegue missões e medie disputas. Diamantes insatisfeitas agem sozinhas e, no limite, se rebelam.<br>Mais abaixo fica o <b>Conselho</b>: a diretriz central do império e os cargos das Matriarcas.'}],
        'gov:tech':[{sel:'#governance-section-tech',title:'🔬 Tecnologia',text:'Pesquisas pagas com TEC que desbloqueiam estruturas e melhorias permanentes, e a transferência de Gems entre colônias.'}],
        'gov:order':[{sel:'#governance-section-order',title:'⚖ Ordem Pública',text:'Dissidência e resistência rebelde, e como contê-las: contenção, negociação, anistia ou força. Se a resistência cresce demais, vira guerra civil.'}],
        'gov:aristocracy':[{sel:'#governance-section-aristocracy',title:'🎭 Aristocracia',text:'As Gems nobres, cada uma com nome, temperamento e uma Diamante patrona. Honre, repreenda, dê cargos, organize bailes ou leve a julgamento no Tribunal.'}],
        'gov:xeno':[{sel:'#governance-section-xeno',title:'🧬 Xenobiologia',text:'As espécies orgânicas dos planetas. A extração destrói habitats; reservas protegem espécies ao custo de parte da produção. Algumas espécies ajudam, outras atacam Gems.'}],
        'gov:disasters':[{sel:'#governance-section-disasters',title:'🌋 Desastres',text:'O risco de meteoros, terremotos, erupções, tsunamis e tempestades solares em cada colônia, e o que protege: Torres de Defesa, Gerador de Escudo e Obsidianas.'}],
        'gov:war':[{sel:'#governance-section-war',title:'⚔ Guerra',text:'A frente de batalha: postura, quem comanda, reforços, frota e golpes de cinese. A guerra termina quando a frente chega a 100% ou a 0%.'}],
        'gov:pearl':[{sel:'#governance-section-pearl',title:'🦪 Pérola',text:'A Pérola transmite ordens às Gems de comando, faz relatórios do império e discursos às colônias.'}],
        'gov:hessonite':[{sel:'#governance-section-hessonite',title:'🎖 Hessonita',text:'O comando militar: exércitos, batalhões e patrulhas de Quartzos.'}],
        'gov:demantoid':[{sel:'#governance-section-demantoid',title:'🧪 Demantoide',text:'A gestão dos Injetores: o que cada um forma e em que ordem.'}],
        'gov:morganite':[{sel:'#governance-section-morganite',title:'🏛 Morganita',text:'O escritório de arquitetura: projetos e palácios.'}],
        'gov:aquamarine':[{sel:'#governance-section-aquamarine',title:'🌊 Água-marinha',text:'A preparação e a terraformação de planetas para a colonização.'}],
        'screen:starmap':[
            {sel:'#gameCanvas',title:'🌌 Mapa Estelar',text:'A galáxia inteira. Arraste para mover e toque num sistema para ver os planetas dele.'},
            {sel:'#galaxy-zoom',title:'Zoom',text:'Aproxime e afaste aqui, com a roda do mouse ou com a pinça. Para colonizar um planeta: reconhecimento do Olho Vermelho, preparação da Água-marinha e uma vaga de ADM.'}],
        'screen:colony':[{sel:'#gameCanvas',title:'⛏ Crosta',text:'A superfície do planeta ativo: veios minerais, extração e a saúde da crosta e do núcleo. Extrair demais esgota o planeta e pode trazer terremotos.'}],
        'tab:structures':[{sel:'#drawer-body',tabBtn:'#tab-structures',title:'🏗 Estruturas',text:'Construa e opere as estruturas do planeta ativo. Cada uma precisa das Gems certas para funcionar: toque numa estrutura para ver vagas, custos e efeitos.'}],
        'tab:gems':[{sel:'#drawer-body',tabBtn:'#tab-gems',title:'💎 Gems',text:'O censo do planeta, a função de cada casta e a ficha de cada Gem (rank, atributos, temperamento, corte). Gems livres podem ser distribuídas sozinhas (veja Configurações).'}],
        'tab:dynasty':[{sel:'#drawer-body',tabBtn:'#tab-dynasty',title:'👑 Dinastia',text:'A Primeira Diamante e as outras Diamantes: essência, Câmaras de banho e a forja de novas Diamantes, que consome parte do núcleo de um planeta.'}],
        'tab:map':[{sel:'#drawer-body',tabBtn:'#tab-map',title:'🗺 Mapa',text:'Os planetas do sistema, com recursos, vida e o que está colonizado. Toque num planeta para ver o relatório.'}],
        'tab:chronicle':[{sel:'#drawer-body',tabBtn:'#tab-chronicle',title:'📜 Crônicas',text:'O calendário imperial e a história do seu império, contada evento por evento.'}],
        'modal:codex-modal':[{title:'📖 Códice',text:'O manual do Gempire: todas as Gems, estruturas e regras. Consulte sempre que algo não estiver claro.'}],
        'perfection':[{sel:'#perf-panel',title:'💎 Perfeição Imperial',text:'Cada pilar mostra uma parte do império. A dica em destaque aponta o que mais afasta da perfeição. É só prestígio: não há linha de chegada.'}]
    };

    // O guia só vale se o jogador ainda está na tela a que ele se refere.
    function visible(el){if(!el)return false;const r=el.getBoundingClientRect();if(r.width<=0||r.height<=0)return false;const cs=getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden';}
    function drawerOpen(){const d=document.getElementById('right-drawer');return !!(d&&!d.classList.contains('closed')&&visible(d));}
    function relevant(key){
        try{
            const [kind,id]=key.split(':');
            if(kind==='screen')return state.currentScreen===id;
            if(kind==='gov')return state.currentScreen==='governance'&&(state.governanceSection||'court')===id;
            if(kind==='tab'){const b=document.getElementById('tab-'+id);return drawerOpen()&&!!(b&&b.classList.contains('active'));}
            if(kind==='modal'){const el=document.getElementById(id);return !!(el&&!el.classList.contains('hidden'));}
            if(key==='perfection')return visible(document.getElementById('perf-panel'));
        }catch(e){}
        return false;
    }

    // ------------------------------------------------------------ motor (destaque + cartão)
    let run=null; // {steps,i,speed,key}
    function els(){
        let ov=document.getElementById('guide-layer');
        if(!ov){ov=document.createElement('div');ov.id='guide-layer';ov.innerHTML='<div class="guide-block"></div><div class="guide-spot"></div><div class="guide-card" role="dialog" aria-live="polite"></div>';document.body.appendChild(ov);
            ov.querySelector('.guide-block').addEventListener('click',e=>{e.stopPropagation();});}
        return {ov,spot:ov.querySelector('.guide-spot'),card:ov.querySelector('.guide-card')};
    }
    function rectOf(step){
        const list=(step.selAll||[step.sel]).map(s=>s&&document.querySelector(s)).filter(visible);
        if(step.tabBtn){const b=document.querySelector(step.tabBtn);if(visible(b))list.push(b);}
        if(!list.length)return null;
        let r=null;list.forEach(e=>{const b=e.getBoundingClientRect();r=r?{left:Math.min(r.left,b.left),top:Math.min(r.top,b.top),right:Math.max(r.right,b.right),bottom:Math.max(r.bottom,b.bottom)}:{left:b.left,top:b.top,right:b.right,bottom:b.bottom};});
        const W=window.innerWidth,H=window.innerHeight;r={left:Math.max(6,r.left),top:Math.max(6,r.top),right:Math.min(W-6,r.right),bottom:Math.min(H-6,r.bottom)};
        if(r.right-r.left<4||r.bottom-r.top<4)return null;
        return r;
    }
    function centerCard(spot,card){
        const W=window.innerWidth,H=window.innerHeight;spot.style.cssText='display:block;left:50%;top:50%;width:0;height:0;';
        const cw=Math.min(440,W-24);card.style.width=cw+'px';card.style.left=(W-cw)/2+'px';card.style.top=Math.max(12,(H-(card.offsetHeight||260))/2)+'px';
    }
    function place(){
        if(!run)return;const step=run.steps[run.i],{spot,card}=els(),W=window.innerWidth,H=window.innerHeight,pad=6;
        let R=rectOf(step);
        if(!R){centerCard(spot,card);return;}
        const cw=Math.min(380,W-24);card.style.width=cw+'px';card.style.transform='none';
        const ch=card.offsetHeight||220;
        // O canvas ocupa a tela toda: destaca só o centro (o planeta ou a galáxia).
        const canvas=step.sel==='#gameCanvas';
        if(canvas){const cx=(R.left+R.right)/2,cy=(R.top+R.bottom)/2,s=Math.max(60,Math.min(R.right-R.left,R.bottom-R.top-ch-40)*.4);R={left:cx-s,right:cx+s,top:Math.max(60,cy-s-ch/2),bottom:0};R.bottom=R.top+s*2;}
        // Alvo grande (painel inteiro): limita o destaque ao que cabe e põe o cartão por cima, embaixo.
        const big=(R.bottom-R.top)>H*.55;
        spot.style.cssText='display:block;left:'+(R.left-pad)+'px;top:'+(R.top-pad)+'px;width:'+(R.right-R.left+pad*2)+'px;height:'+(R.bottom-R.top+pad*2)+'px;'+(canvas?'border-radius:50%;':'');
        let top,left;
        if(big){top=Math.max(8,H-ch-14);left=Math.min(W-cw-12,Math.max(12,(R.left+R.right)/2-cw/2));
            // No painel lateral do desktop, o cartão vai ao lado, fora do painel.
            if(!mobile()&&R.left>cw+30){left=R.left-cw-18;top=Math.max(8,Math.min(H-ch-8,R.top+40));}}
        else{const below=R.bottom+pad+14;top=below+ch<H-8?below:R.top-pad-14-ch;if(top<8)top=Math.max(8,H-ch-8);
            left=Math.min(W-cw-12,Math.max(12,(R.left+R.right)/2-cw/2));}
        card.style.left=left+'px';card.style.top=top+'px';
    }
    function prepareStep(step){
        try{
            if(step.drawer==='open'&&typeof toggleDrawer==='function'&&!drawerOpen())toggleDrawer(true);
            if(step.drawer==='close'&&mobile()&&typeof toggleDrawer==='function'&&drawerOpen())toggleDrawer(false);
            if(step.tab&&typeof switchDrawerTab==='function'&&state.drawerTab!==step.tab)switchDrawerTab(step.tab);
        }catch(e){}
    }
    function showStep(){
        const step=run.steps[run.i],{card}=els(),n=run.steps.length,tourMode=!run.key;
        prepareStep(step);
        const last=run.i>=n-1;
        card.innerHTML=(n>1?'<div class="guide-step">'+(run.i+1)+' / '+n+'</div>':'')+'<h3>'+esc(step.title)+'</h3><p>'+step.text+(mobile()&&step.mobileText?step.mobileText:'')+'</p>'+
            '<div class="guide-actions">'+(tourMode?(step.last?'':'<button class="btn guide-skip" onclick="GempireGuide.skip()">Pular tutorial</button>'):'<button class="btn guide-skip" onclick="GempireGuide.tipsOff()">Desligar guias</button>')+'<span></span>'+
            (run.i>0?'<button class="btn" onclick="GempireGuide.prev()">Voltar</button>':'')+'<button class="btn btn-emerald" onclick="GempireGuide.next()">'+(last?(tourMode?'Começar':'Entendi'):'Próximo')+'</button></div>';
        card.style.visibility='hidden';
        // Espera o painel abrir/fechar (transição) antes de medir.
        place();requestAnimationFrame(()=>{place();card.style.visibility='';});setTimeout(place,180);setTimeout(place,420);
    }
    function begin(steps,key){
        if(run||!steps||!steps.length)return false;
        const ok=steps.filter(s=>!(s.desktop&&mobile()));
        run={steps:ok,i:0,key:key||null,speed:typeof getTimeSpeed==='function'?getTimeSpeed():1};
        try{if(typeof setTimeSpeed==='function')setTimeSpeed(0);}catch(e){}
        els().ov.classList.add('on');document.body.classList.add('guide-on');showStep();return true;
    }
    function end(skipped){
        const t=T(),r=run;if(!r)return;run=null;
        if(t&&!r.key){t.tour='done';if(skipped)t.off=true;}
        const ov=document.getElementById('guide-layer');if(ov)ov.classList.remove('on');document.body.classList.remove('guide-on');
        try{if(r.speed>0&&typeof setTimeSpeed==='function'&&getTimeSpeed()===0)setTimeSpeed(r.speed);}catch(e){}
        if(skipped&&!r.key&&typeof setStatusTicker==='function')setStatusTicker('Tutorial pulado. Os guias podem ser religados em Menu · Configurações.');
        setTimeout(pump,350);
    }
    function startTour(){
        const t=T();if(!t||run)return;
        try{if(typeof switchScreen==='function'&&state.currentScreen!=='throne')switchScreen('throne');}catch(e){}
        queue=[];begin(TOUR,null);
    }
    function next(){if(!run)return;if(run.i>=run.steps.length-1){end(false);return;}run.i++;showStep();}
    function prev(){if(!run||run.i===0)return;run.i--;showStep();}
    function skip(){end(true);}
    window.addEventListener('resize',()=>{if(run)place();});
    document.addEventListener('keydown',e=>{if(!run)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();skip();}else if(e.key==='ArrowRight'||e.key==='Enter'){e.preventDefault();e.stopPropagation();next();}else if(e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();prev();}else if(e.key===' '){e.preventDefault();e.stopPropagation();}},true);

    // ------------------------------------------------------------ fila de guias
    let queue=[],pumpTimer=null;
    function tip(key){
        const t=T();if(!t||t.off||t.seen[key]||!G[key]||t.tour==='pending')return;
        if(!queue.includes(key))queue.push(key);
        clearTimeout(pumpTimer);pumpTimer=setTimeout(pump,450); // deixa a tela terminar de desenhar
    }
    function pump(){
        if(run||!ready())return;const t=T();if(!t||t.off){queue=[];return;}
        // Descarta guias de telas que o jogador já deixou (voltam na próxima visita).
        queue=queue.filter(k=>!t.seen[k]&&relevant(k));
        queue.sort((a,b)=>(b.startsWith('screen:')?1:0)-(a.startsWith('screen:')?1:0)); // a tela antes da aba
        const key=queue.shift();if(!key)return;
        t.seen[key]=true;begin(G[key],key);
    }
    function closeTip(){if(run&&run.key)end(false);}
    function tipsOff(){const t=T();if(t)t.off=true;queue=[];if(run)end(false);if(typeof setStatusTicker==='function')setStatusTicker('Guias desligados. Para religar: Menu · Configurações.');}

    function wrap(name,fn){try{const orig=window[name];if(typeof orig!=='function'||orig.__guide)return;const w=function(){const r=orig.apply(this,arguments);try{fn.apply(this,arguments);}catch(e){}return r;};w.__guide=true;Object.keys(orig).forEach(k=>{try{w[k]=orig[k];}catch(e){}});window[name]=w;}catch(e){}}
    function hook(){
        wrap('switchScreen',()=>{const sc=state.currentScreen;if(sc&&sc!=='throne')tip('screen:'+sc);if(sc==='governance')tip('gov:'+(state.governanceSection||'court'));});
        wrap('switchGovernanceSection',()=>{if(state.currentScreen==='governance')tip('gov:'+(state.governanceSection||'court'));});
        wrap('switchDrawerTab',id=>{if(id&&id!=='context')tip('tab:'+id);});
        wrap('toggleModal',id=>{const el=document.getElementById(id);if(el&&!el.classList.contains('hidden'))tip('modal:'+id);});
        if(window.GempirePerfection&&!GempirePerfection.open.__guide){const o=GempirePerfection.open;GempirePerfection.open=function(){const r=o.apply(this,arguments);tip('perfection');return r;};GempirePerfection.open.__guide=true;}
    }

    // ------------------------------------------------------------ início
    function ready(){
        if(typeof state==='undefined'||!state||!state.firstGameStarted||window.GEMPIRE_LOADING)return false;
        if(document.getElementById('intro-cutscene')||document.getElementById('forge-cutscene'))return false;
        const menu=document.getElementById('game-menu');if(menu&&!menu.classList.contains('hidden'))return false;
        return !!document.getElementById('top-bar');
    }
    setInterval(()=>{try{hook();if(!ready())return;const t=T();if(t&&t.tour==='pending'&&!run)startTour();else if(!run&&queue.length)pump();}catch(e){}},1000);

    // ------------------------------------------------------------ configurações
    function settingsHTML(){
        const t=typeof state!=='undefined'&&state?state.tutorial:null;
        return '<div class="menu-option"><div><strong>Guias de cada tela</strong><small>Um guia curto explica cada tela, aba e janela na primeira vez que você a abre.</small></div><input type="checkbox" aria-label="Guias de cada tela" '+(t&&!t.off?'checked':'')+' onchange="GempireGuide.setTips(this.checked)"></div>'+
            '<div class="menu-option"><div><strong>Tutorial</strong><small>Revê as boas-vindas e reativa todos os guias.</small></div><button type="button" class="btn" onclick="GempireGuide.replay()">Rever tutorial</button></div>';
    }
    function setTips(on){const t=T();if(!t)return;t.off=!on;if(on)t.seen={};}
    function replay(){const t=T();if(!t)return;t.tour='pending';t.off=false;t.seen={};try{if(typeof startGame==='function')startGame();}catch(e){}}

    window.GempireGuide={startTour,next,prev,skip,tip,closeTip,tipsOff,settingsHTML,setTips,replay,GUIDES:G,TIPS:G,TOUR,_T:T,active:()=>!!run,current:()=>run&&(run.key||'tour')};
})();
