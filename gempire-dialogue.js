/* =========================================================================
 * GEMPIRE · Diálogos com as Diamantes
 *
 * Conversas com escolhas, numa janela própria. Cada Diamante fala conforme o
 * temperamento (duro, gentil, racional, grandioso), a ideologia e o momento do
 * jogo: a colônia que governa, guerras, mortes na Corte, rivais, bailes, queixas.
 * As escolhas mexem de verdade em lealdade, obediência, autonomia, queixas,
 * autoridade, relações entre Diamantes e no vínculo pessoal do Convívio
 * (amizade, confiança, respeito e tensão), que agora também tem efeito:
 *  - amizade sustenta a lealdade; respeito sustenta a obediência;
 *  - confiança melhora as missões; tensão alta gera queixas.
 * Promessas feitas numa conversa são cobradas depois.
 * As Diamantes também pedem para falar em momentos marcantes (vitória, queda em
 * combate, luto, baile, colônia em crise, queixas, rivalidade, confidências).
 * Ignorar um pedido tem custo. Estado em state.dialogue.
 * ========================================================================= */
(function(){
    'use strict';
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const dur=s=>typeof formatDuration==='function'?formatDuration(s):Math.ceil(s)+'s';
    const pick=a=>Array.isArray(a)?a[Math.floor(Math.random()*a.length)]:a;
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const C=()=>window.GempireCourt&&GempireCourt.api;
    const matriarchs=()=>state.matriarchs||[];
    const byId=id=>matriarchs().find(m=>m.id===id)||null;
    const toneOf=m=>(window.DIAMOND_TONES||{})[m&&m.personalityId]||'grand';
    const P=m=>(window.DIAMOND_PERSONALITY||{})[m&&m.personalityId]||{};
    const graced=m=>!!(window.diamondBallGrace&&window.diamondBallGrace(m));
    const MIN=60000;

    function D(){
        const d=state.dialogue=state.dialogue&&typeof state.dialogue==='object'?state.dialogue:{};
        d.pending=Array.isArray(d.pending)?d.pending:[];d.promises=Array.isArray(d.promises)?d.promises:[];
        d.memories=d.memories&&typeof d.memories==='object'?d.memories:{};d.cd=d.cd&&typeof d.cd==='object'?d.cd:{};
        d.known=Array.isArray(d.known)?d.known:null;d.seenWar=Number(d.seenWar)||0;d.seenBall=Number(d.seenBall)||0;
        d.acc=Number(d.acc)||0;d.bondAcc=Number(d.bondAcc)||0;d.nextAt=Number(d.nextAt)||0;d.nextId=Math.max(1,Number(d.nextId)||1);
        return d;
    }
    function bond(m){
        if(typeof window.ensureDiamondSocialData==='function')window.ensureDiamondSocialData();
        const r=state.diamondSocial&&state.diamondSocial.relations&&state.diamondSocial.relations[m.id];
        return r||{friendship:40,trust:38,respect:55,tension:0,interactions:0};
    }
    function bondLabel(b){return b.tension>=55?'Relação tensa':b.friendship>=82&&b.trust>=75?'Confidente':b.friendship>=65&&b.trust>=55?'Aliada próxima':b.friendship>=45?'Boa convivência':b.friendship>=28?'Conhecidas':'Distantes';}
    const T=(m,o)=>{const v=o[toneOf(m)]??o.any??o.grand;return typeof v==='function'?v(m):pick(v);};
    const sup=()=>state.firstDiamond?.name||'Suprema';

    // ------------------------------------------------------------ contexto
    function governed(m){return Object.values(PLANETS).find(p=>p.colonized&&p.governor==='matriarch_'+m.id)||null;}
    function rel(a,b){return C()?C().relation(a,b):0;}
    function rivalOf(m){let best=null,v=-20;matriarchs().forEach(o=>{if(o===m||!['court','mission'].includes(o.courtStatus))return;const r=rel(m.id,o.id);if(r<v){v=r;best=o;}});return best;}
    function allyOf(m){let best=null,v=40;matriarchs().forEach(o=>{if(o===m)return;const r=rel(m.id,o.id);if(r>v){v=r;best=o;}});return best;}
    function colonyTrouble(p){
        if(!p)return null;const ph=Number(p.resistance?.phase)||0,war=window.GempireWar&&GempireWar.atWar(p.id);
        if(war)return {kind:'war',text:'a guerra em '+p.shortName};
        if(ph>=2)return {kind:'rebels',text:'as células rebeldes em '+p.shortName};
        if((Number(p.dissent)||0)>45)return {kind:'dissent',text:'a dissidência em '+p.shortName+' ('+Math.round(p.dissent)+'%)'};
        if(p.hazards&&p.hazards.lava)return {kind:'disaster',text:'a erupção em '+p.shortName};
        return null;
    }
    function memories(m){const d=D();return d.memories[m.id]=Array.isArray(d.memories[m.id])?d.memories[m.id]:[];}
    function remember(m,title,choice,reply){
        const list=memories(m);list.unshift({title,choice,at:now(),eon:typeof imperialCalendar==='function'?imperialCalendar().eon:null});list.length=Math.min(list.length,10);
        const s=state.diamondSocial;if(s&&Array.isArray(s.history)){const b=bond(m);b.interactions=(Number(b.interactions)||0)+1;s.history.unshift({cycle:Number(state.cycleCount)||1,diamondId:m.id,diamondName:m.name,actionId:'dialogue',actionLabel:title,response:reply,detail:'Você: '+choice,relationship:bondLabel(b)});s.history.length=Math.min(s.history.length,40);}
    }

    // ------------------------------------------------------------ efeitos
    const LABEL={loyalty:'lealdade',obedience:'obediência',autonomy:'autonomia',grievances:'queixa(s)',authority:'autoridade',friendship:'amizade',trust:'confiança',respect:'respeito',tension:'tensão'};
    function apply(m,fx){
        if(!fx)return [];const chips=[],b=bond(m);
        Object.entries(fx).forEach(([k,v])=>{
            if(!v||k==='relation'||k==='essence'||k==='minerals'||k==='planet')return;
            if(k==='loyalty'){if(v<0&&graced(m)){chips.push('Graça do baile: lealdade protegida');return;}if(C())C().changeLoyalty(m,v);else m.loyalty=clamp(m.loyalty+v);}
            else if(k==='obedience'){if(v<0&&graced(m))return;m.obedience=clamp((Number(m.obedience)||0)+v);}
            else if(k==='autonomy')m.autonomy=clamp((Number(m.autonomy)||0)+v);
            else if(k==='grievances')m.grievances=Math.max(0,(Number(m.grievances)||0)+v);
            else if(k==='authority')m.authority=clamp((Number.isFinite(m.authority)?m.authority:50)+v);
            else if(k in b)b[k]=clamp((Number(b[k])||0)+v);
            else return;
            chips.push((v>0?'+':'')+v+' '+LABEL[k]);
        });
        if(fx.relation&&fx.relation.id&&C()){const o=byId(fx.relation.id);if(o){C().changeRelation(m.id,o.id,fx.relation.d);chips.push('Relação com '+o.name+' '+(fx.relation.d>0?'+':'')+fx.relation.d);}}
        if(fx.essence){state.essence=Math.max(0,(typeof essenceValue==='function'?essenceValue(state.essence):Number(state.essence)||0)-fx.essence);chips.push('−'+fx.essence+' essência');}
        if(fx.minerals){state.minerals=Math.max(0,(Number(state.minerals)||0)-fx.minerals);chips.push('−'+fx.minerals+' minerais');}
        if(fx.planet&&fx.planet.p){const p=fx.planet.p;if(fx.planet.relief&&window.addDissentRelief){addDissentRelief(p,fx.planet.relief,15,fx.planet.label||'Conversa com a governante');chips.push('−'+fx.planet.relief+' dissidência em '+p.shortName);}
            if(fx.planet.rebels&&window.GempireResistance&&p.resistance){if(fx.planet.rebels<0){GempireResistance.reduce(p,-fx.planet.rebels);chips.push('Rebeldes −'+(-fx.planet.rebels));}else{const r=GempireResistance._res(p);r.strength=Math.min(p.id==='homeworld'?79:100,clamp(r.strength+fx.planet.rebels));chips.push('Rebeldes +'+fx.planet.rebels);}}}
        return chips;
    }
    const can=(fx)=>{if(fx&&fx.essence&&(typeof essenceValue==='function'?essenceValue(state.essence):0)<fx.essence)return 'Exige '+fx.essence+' de essência';if(fx&&fx.minerals&&(Number(state.minerals)||0)<fx.minerals)return 'Exige '+fx.minerals+' minerais';return '';};
    function promise(m,kind,data,minutes,text){const d=D();d.promises=d.promises.filter(x=>!(x.mid===m.id&&x.kind===kind));d.promises.push(Object.assign({mid:m.id,kind,deadline:now()+minutes*MIN,text,at:now()},data||{}));}

    // ------------------------------------------------------------ conversas
    // Cada conversa: title, when(m,x), start(m,x) -> nó {text, choices:[{label, fx, reply, next, promise}]}
    const TOPICS={
        mood:{title:'Como você está?',icon:'💬',cd:3,when:()=>true,start(m){
            const b=bond(m),x=ctx(m),low=m.loyalty<45||m.grievances>=2,tense=b.tension>=50;
            const text=low?T(m,{harsh:'Estou como fica quem serve sem ser ouvida. Mas sirvo.',gentle:'Sinceramente? Cansada. Sinto que minhas palavras se perdem na Corte.',cerebral:'Meu desempenho está estável. Minha satisfação, nem tanto.',grand:'Já estive mais radiante. A Corte anda me tratando como mobília.'}):
                tense?T(m,{harsh:'Tensa. Há coisas entre nós que ainda não foram resolvidas.',gentle:'Eu... ainda estou chateada, mas quero conversar.',cerebral:'Há um ruído entre nós que eu preferiria eliminar.',grand:'Digamos que o clima entre nós já esteve melhor.'}):
                x.trouble?T(m,{harsh:'Preocupada com '+x.trouble.text+'. Mas sob controle.',gentle:'Não paro de pensar em '+x.trouble.text+'.',cerebral:'Ocupada com '+x.trouble.text+'. As variáveis não fecham.',grand:'Incomodada com '+x.trouble.text+'. Que deselegante.'}):
                T(m,{harsh:'Pronta para o que vier, como sempre.',gentle:'Bem, de verdade. Fico feliz que tenha perguntado.',cerebral:'Funcionando dentro do esperado. Obrigada por perguntar.',grand:'Esplêndida, como deveria ser.'});
            const lastMem=memories(m)[0];
            const opener=lastMem&&now()-lastMem.at<30*MIN?T(m,{harsh:'Ainda lembro da nossa última conversa. ',gentle:'Pensei muito na nossa última conversa. ',cerebral:'Registrei nossa última conversa. ',grand:'Nossa última conversa ainda ecoa. '}):'';
            return {text:opener+text,choices:[
                {label:'Estou aqui para ouvir você.',fx:{friendship:4,trust:3,tension:-6,loyalty:1},reply:T(m,{harsh:'...Não esperava isso. Obrigada.',gentle:'Isso significa muito para mim.',cerebral:'Anotado. E apreciado.',grand:'Finalmente alguém com bom gosto para conversas.'})},
                {label:'Seja breve. O Império não espera.',fx:{obedience:4,respect:1,friendship:-3,tension:3},reply:T(m,{harsh:'Entendido. Sem rodeios.',gentle:'Ah... claro. Desculpe tomar seu tempo.',cerebral:'Eficiente. Compreendo.',grand:'Que pressa tão pouco nobre.'})},
                {label:'Conte-me o que a preocupa de verdade.',fx:{trust:2},next:'worryDeep'}
            ]};}},
        worryDeep:{hidden:true,start(m){
            const x=ctx(m);
            if(x.trouble)return {text:T(m,{harsh:x.trouble.text[0].toUpperCase()+x.trouble.text.slice(1)+'. Preciso de garantias, não de palavras.',gentle:'É '+x.trouble.text+'. Tenho medo de falhar com as Gems de lá.',cerebral:'O problema é '+x.trouble.text+'. Sem apoio, o cenário piora.',grand:'É '+x.trouble.text+'. Uma mancha na minha reputação.'}),choices:[
                {label:'Vou cuidar disso pessoalmente.',fx:{trust:5,loyalty:3},promise:{kind:'colony',minutes:12,text:'resolver '+x.trouble.text},reply:T(m,{harsh:'Vou cobrar.',gentle:'Obrigada... de verdade.',cerebral:'Promessa registrada.',grand:'Espero que esteja à altura disso.'})},
                {label:'Isso é responsabilidade sua.',fx:{obedience:3,autonomy:3,trust:-2},reply:T(m,{harsh:'Então resolverei do meu jeito.',gentle:'Entendo. Vou tentar.',cerebral:'Justo. Assumo a variável.',grand:'Muito bem. Brilharei sozinha.'})},
                {label:'Você está exagerando.',fx:{tension:5,friendship:-2,respect:toneOf(m)==='harsh'?2:0,loyalty:toneOf(m)==='gentle'?-3:0},reply:T(m,{harsh:'Talvez. Veremos quem tinha razão.',gentle:'...Está bem.',cerebral:'Os dados dirão.',grand:'Exagero é minha especialidade, não neste caso.'})}]};
            const r=x.rival;
            if(r)return {text:T(m,{harsh:r.name+'. Ela mina minha autoridade sempre que pode.',gentle:'É '+r.name+'. Não consigo conviver com ela.',cerebral:r.name+' sabota cada proposta minha.',grand:r.name+' quer o brilho que é meu.'}),choices:TOPICS.rival.choicesFor(m,r)};
            return {text:T(m,{harsh:'Quero um posto à minha altura. Servir parada me corrói.',gentle:'Tenho medo de ser esquecida no meio de tantas decisões.',cerebral:'Sinto falta de um problema difícil para resolver.',grand:'Quero ser lembrada. Só isso. Tudo isso.'}),choices:[
                {label:'Você terá seu espaço.',fx:{trust:4,loyalty:4},promise:governed(m)?null:{kind:'govern',minutes:15,text:'dar-lhe uma colônia'},reply:T(m,{harsh:'Contarei com isso.',gentle:'Obrigada por me ver.',cerebral:'Ótimo. Aguardo o próximo passo.',grand:'Assim é que se fala.'})},
                {label:'Paciência faz parte do dever.',fx:{obedience:2,respect:1,loyalty:-1},reply:T(m,{harsh:'Paciência não é minha virtude.',gentle:'Vou tentar.',cerebral:'Racional, embora frustrante.',grand:'Esperarei. Com estilo.'})}]};
        }},
        colony:{title:'Sobre sua colônia',icon:'◎',cd:5,when:m=>!!governed(m),start(m){
            const p=governed(m),x=ctx(m),ph=Number(p.resistance?.phase)||0;
            const state_=x.trouble?x.trouble.text:'a calma em '+p.shortName+' ('+Math.round(Number(p.dissent)||0)+'% de dissidência)';
            const text=T(m,{harsh:'Relatório de '+p.shortName+': '+state_+'. Minha mão está firme.',gentle:'As Gems de '+p.shortName+' me preocupam. Agora é '+state_+'.',cerebral:p.shortName+': '+state_+'. Tenho três hipóteses e nenhuma certeza.',grand:p.shortName+' merece mais esplendor. Por ora: '+state_+'.'});
            const ch=[
                {label:'Aperte o controle sobre a colônia.',fx:{loyalty:toneOf(m)==='harsh'?3:toneOf(m)==='gentle'?-4:0,obedience:2,planet:{p,relief:10,rebels:3,label:'Rigor de '+m.name}},reply:T(m,{harsh:'Com prazer. Ninguém vai sair da linha.',gentle:'Farei... mas não me peça para gostar.',cerebral:'Mais ordem agora, mais ressentimento depois. Executando.',grand:'Rigor também pode ser elegante.'})},
                {label:'Ouça as Gems de lá antes de agir.',fx:{loyalty:toneOf(m)==='gentle'?4:toneOf(m)==='harsh'?-2:1,friendship:2,planet:{p,relief:8,rebels:-4,label:'Escuta de '+m.name}},reply:T(m,{harsh:'Ouvir não é governar. Mas ouvirei.',gentle:'Era exatamente o que eu queria fazer!',cerebral:'Coletar dados primeiro. Sensato.',grand:'Uma audiência pública. Que gesto magnânimo.'})},
                {label:'Confio no seu julgamento.',fx:{autonomy:6,loyalty:4,trust:3,obedience:-2},reply:T(m,{harsh:'Não vou desperdiçar essa confiança.',gentle:'Você confia em mim? Obrigada.',cerebral:'Autonomia aumenta minha eficiência. Obrigada.',grand:'Finalmente, rédeas à minha altura.'})}];
            if(ph>=1||(window.GempireWar&&GempireWar.atWar(p.id)))ch.push({label:'Eu mesma cuidarei da revolta.',fx:{respect:3,obedience:3,autonomy:-3},promise:{kind:'colony',minutes:15,text:'controlar '+p.shortName},reply:T(m,{harsh:'Então lutaremos lado a lado.',gentle:'Que alívio ouvir isso.',cerebral:'Sua intervenção altera o cenário. Aguardo.',grand:'A presença da Suprema sempre impressiona.'})});
            return {text,choices:ch};}},
        rival:{title:'Sobre sua rival',icon:'⚔',cd:6,when:m=>!!rivalOf(m),start(m){
            const r=rivalOf(m);return {text:T(m,{harsh:r.name+' passou dos limites de novo. Ou ela recua, ou eu avanço.',gentle:'Eu tentei me dar bem com '+r.name+'. Não consigo.',cerebral:r.name+' é um erro de cálculo ambulante.',grand:r.name+' não sabe o lugar dela.'}),choices:this.choicesFor(m,r)};},
            choicesFor(m,r){return [
                {label:'Vocês duas vão fazer as pazes.',fx:{relation:{id:r.id,d:12},obedience:2,loyalty:-2},promise:{kind:'rival',minutes:15,rid:r.id,text:'reconciliá-la com '+r.name},reply:T(m,{harsh:'Se é uma ordem, cumpro. A contragosto.',gentle:'Vou tentar, por você.',cerebral:'Uma trégua. Aceitável.',grand:'Farei as pazes, com a devida cerimônia.'})},
                {label:'Você tem razão sobre ela.',fx:{loyalty:6,friendship:3,relation:{id:r.id,d:-8}},after:()=>{if(Math.random()<.5){const rr=byId(r.id);if(rr&&C()){C().changeLoyalty(rr,-4);notify(r.name+' soube que você tomou o lado da rival.',true);}}},reply:T(m,{harsh:'Sabia que você enxergaria.',gentle:'Obrigada por ficar do meu lado.',cerebral:'Validação recebida.',grand:'Naturalmente.'})},
                {label:'Não me envolva nas suas brigas.',fx:{tension:3,obedience:2},reply:T(m,{harsh:'Então resolvo sozinha.',gentle:'Desculpe... não queria incomodar.',cerebral:'Compreendido. Problema meu.',grand:'Que indiferença tão régia.'})}];}},
        ideology:{title:'Suas convicções',icon:'💠',cd:6,when:()=>true,start(m){
            const p=P(m),q=pick(p.quotes||['Acredito no que acredito.']);
            return {text:'“'+q+'” '+T(m,{harsh:'É assim que vejo: '+(p.ideology||'força e ordem')+'.',gentle:'Acredito em '+(p.ideology||'cuidado')+'. Isso me guia.',cerebral:'Minha tese: '+(p.ideology||'razão')+'.',grand:'Minha visão: '+(p.ideology||'grandeza')+'.'}),choices:[
                {label:'Concordo com você.',fx:{loyalty:4,friendship:2,respect:-1},reply:T(m,{harsh:'Então estamos alinhadas.',gentle:'Que bom que pensamos parecido!',cerebral:'Consenso. Raro e valioso.',grand:'Você tem bom gosto.'})},
                {label:'Discordo. Convença-me.',fx:{respect:2},next:'debate'},
                {label:'Essas ideias são perigosas.',fx:{obedience:6,loyalty:-6,tension:6,grievances:1,autonomy:-3},reply:T(m,{harsh:'Perigosas são as ideias sem coragem.',gentle:'Isso doeu.',cerebral:'Perigosas para quem?',grand:'O perigo é o tempero da grandeza.'})}]};}},
        debate:{hidden:true,start(m){
            return {text:T(m,{harsh:'Sem força, o Império se desfaz no primeiro golpe. Quer prova? Olhe para as colônias rebeldes.',gentle:'Um Império que esmaga as próprias Gems apodrece por dentro. Quantas desertoras já perdemos?',cerebral:'Considere os números: cada decisão emocional custou recursos. A razão é mais barata.',grand:'Ninguém segue um Império sem brilho. A grandeza inspira mais que o medo.'}),choices:[
                {label:'Você me convenceu.',fx:{respect:3,loyalty:5,authority:2},reply:T(m,{harsh:'Sabia que você respeita argumentos fortes.',gentle:'Obrigada por ouvir de verdade.',cerebral:'Argumento validado. Fico satisfeita.',grand:'Eu sabia que você reconheceria.'})},
                {label:'Não me convenceu.',fx:{tension:4,obedience:toneOf(m)==='harsh'?3:1,loyalty:toneOf(m)==='gentle'?-3:-1,respect:1},reply:T(m,{harsh:'Respeito sua firmeza. Ainda discordo.',gentle:'Tudo bem... mas não mudei de ideia.',cerebral:'Ficamos num impasse produtivo.',grand:'Uma pena. Você perde a melhor parte.'})}]};}},
        ambition:{title:'Suas ambições',icon:'✦',cd:8,when:()=>true,start(m){
            const free=Object.values(PLANETS).some(p=>p.colonized&&p.id!=='homeworld'&&(!p.governor||p.governor==='none'));
            const wants=!governed(m)&&free?'govern':m.autonomy<45?'autonomy':'honor';
            const text=wants==='govern'?T(m,{harsh:'Quero uma colônia. Uma Diamante sem mundo é uma espada sem bainha.',gentle:'Gostaria de cuidar de um mundo só meu.',cerebral:'Quero governar uma colônia: é o melhor teste para minhas ideias.',grand:'Mereço um mundo para chamar de meu.'}):
                wants==='autonomy'?T(m,{harsh:'Quero comandar sem pedir permissão a cada passo.',gentle:'Queria poder decidir algumas coisas sozinha.',cerebral:'Mais autonomia, menos burocracia, mais resultado.',grand:'Quero liberdade para brilhar do meu jeito.'}):
                T(m,{harsh:'Quero ser honrada diante da Corte pelo que fiz.',gentle:'Queria um baile... em que eu me sentisse parte.',cerebral:'Quero reconhecimento formal. Os registros importam.',grand:'Quero um baile em minha honra. Grandioso.'});
            return {text,choices:[
                {label:'Você terá isso.',fx:{trust:4,loyalty:5,autonomy:wants==='autonomy'?10:0},promise:wants==='govern'?{kind:'govern',minutes:15,text:'dar-lhe uma colônia'}:wants==='honor'?{kind:'ball',minutes:25,text:'honrá-la num baile'}:null,reply:T(m,{harsh:'Vou lembrar dessa promessa.',gentle:'Você está falando sério? Obrigada!',cerebral:'Compromisso anotado.',grand:'Era o mínimo. Mas aceito, encantada.'})},
                {label:'Ainda não é a hora.',fx:{loyalty:-1,respect:1},reply:T(m,{harsh:'Então quando?',gentle:'Entendo... vou esperar.',cerebral:'Adiamento registrado.',grand:'A espera me torna ainda mais preciosa.'})},
                {label:'Ambição demais cega.',fx:{obedience:4,loyalty:-4,tension:4},reply:T(m,{harsh:'Ambição é o que move este Império.',gentle:'Eu só queria... deixa pra lá.',cerebral:'Discordo da premissa, mas registro.',grand:'Cega? Eu ofusco.'})}]};}},
        casual:{title:'Conversa à toa',icon:'☼',cd:3,when:()=>true,start(m){
            const p=P(m);
            const text=pick([T(m,{harsh:'As estrelas daqui parecem alvos alinhados. Velho hábito.',gentle:'Você já reparou como as Pérolas cantarolam quando acham que ninguém ouve?',cerebral:'Calculei quantas Gems caberiam enfileiradas daqui até a lua. Inútil, mas divertido.',grand:'Pensei num novo penteado de luz. Vou estreá-lo no próximo baile.'}),
                T(m,{harsh:'Hoje treinei com as Topázios. Duas delas quase me acertaram.',gentle:'Plantei uma flor de cristal no meu quarto. Ela ainda não brilhou.',cerebral:'Li os registros da primeira era. Muitos erros de grafia.',grand:'A cor do salão do trono precisa de mais drama.'}),
                '“'+pick(p.quotes||['...'])+'” '+T(m,{harsh:'Repito isso para mim todas as manhãs.',gentle:'É algo em que acredito de coração.',cerebral:'Uma máxima que resiste aos testes.',grand:'Fica ótimo bordado num estandarte.'})]);
            return {text,choices:[
                {label:'Conte mais.',fx:{friendship:4,trust:1,loyalty:1},reply:T(m,{harsh:'Não há muito mais. Mas obrigada pelo interesse.',gentle:'Você quer mesmo saber? Que bom!',cerebral:'Posso detalhar os números depois.',grand:'Com prazer. Você sabe apreciar.'})},
                {label:'(rir junto)',fx:{friendship:5,tension:-3},reply:T(m,{harsh:'Hm. Não conte a ninguém que eu ri.',gentle:'Seu riso é contagiante!',cerebral:'Riso registrado como resposta positiva.',grand:'Eu sabia que você ia adorar.'})},
                {label:'Voltemos aos assuntos do Império.',fx:{respect:1,friendship:-1},reply:T(m,{harsh:'Melhor assim.',gentle:'Claro, claro.',cerebral:'De volta ao trabalho.',grand:'Sempre tão séria.'})}]};}},
        reprimand:{title:'Sua conduta',icon:'⚑',cd:6,when:m=>{const p=governed(m);return (p&&(Number(p.dissent)||0)>40)||m.loyalty<55||(Number(m.autonomy)||0)>65;},start(m){
            const p=governed(m),why=p&&(Number(p.dissent)||0)>40?'a dissidência em '+p.shortName:(Number(m.autonomy)||0)>65?'sua independência excessiva':'sua lealdade vacilante';
            return {text:T(m,{harsh:'Fale. Sobre o quê, exatamente?',gentle:'Você parece séria... é sobre '+why+'?',cerebral:'Imagino que seja sobre '+why+'.',grand:'Se é sobre '+why+', tenho minhas razões.'}),choices:[
                {label:'Firmeza: isso precisa mudar já.',fx:{obedience:8,loyalty:-5,tension:5,autonomy:-4},reply:T(m,{harsh:'Entendido. Vai mudar.',gentle:'Sim... vou corrigir.',cerebral:'Ajuste de conduta aceito.',grand:'Como desejar. Com ressalvas.'})},
                {label:'Correção gentil: confio que você ajusta.',fx:{obedience:4,trust:2,loyalty:1},reply:T(m,{harsh:'Hm. Ajustarei.',gentle:'Obrigada por falar assim comigo.',cerebral:'Feedback útil. Obrigada.',grand:'Elegante de sua parte.'})},
                {label:'Ameaça: lembre-se do que acontece às rebeldes.',fx:{obedience:10,loyalty:-10,grievances:1,tension:8,respect:toneOf(m)==='harsh'?2:-2},reply:T(m,{harsh:'Eu lembro. E você lembre de quem a defende.',gentle:'Você... me ameaçou?',cerebral:'Ameaça registrada. Comportamento ajustado.',grand:'Que deselegante, vindo de você.'})}]};}},

        // ---------- conversas que as Diamantes pedem
        triumph:{title:'Relato da vitória',icon:'🏆',initiated:true,start(m,data){
            return {text:T(m,{harsh:'Vencemos '+(data.where||'')+'. Quero que saiba: minhas tropas não recuaram nem uma vez.',gentle:'Vencemos... mas perdemos Gems no caminho. Precisava contar a você.',cerebral:'Vitória '+(data.where||'')+'. A estratégia funcionou como previsto.',grand:'Vitória! Diga que a Corte inteira está falando de mim.'}),choices:[
                {label:'Honra pública diante da Corte.',fx:{authority:5,loyalty:5,respect:2},after:()=>{const r=rivalOf(m);if(r&&C())C().changeRelation(m.id,r.id,-5);},reply:T(m,{harsh:'Uma honra que vou carregar com orgulho.',gentle:'Diante de todas? Que vergonha... e que alegria.',cerebral:'Reconhecimento público eleva minha autoridade. Obrigada.',grand:'Exatamente o que eu merecia.'})},
                {label:'Um agradecimento só entre nós.',fx:{friendship:5,trust:4,loyalty:3},reply:T(m,{harsh:'Prefiro assim. Menos teatro.',gentle:'Isso vale mais que qualquer cerimônia.',cerebral:'Discreto e sincero. Ótimo.',grand:'Íntimo, mas aceito.'})},
                {label:'Era sua obrigação.',fx:{obedience:3,loyalty:-4,tension:3},reply:T(m,{harsh:'E eu a cumpri.',gentle:'...Claro.',cerebral:'Tecnicamente correto.',grand:'Que frieza.'})}]};}},
        trauma:{title:'Depois da queda',icon:'💔',initiated:true,start(m){
            return {text:T(m,{harsh:'Caí em combate. Isso não pode se repetir. Não vai.',gentle:'Eu fui poofada... Fiquei no chão, sem forma, ouvindo a batalha. Ainda tremo.',cerebral:'Perdi a forma em campo. Estou revisando cada decisão que me levou lá.',grand:'Fui poofada diante de todas. A humilhação dói mais que o golpe.'}),choices:[
                {label:'Você está segura agora. Fique o tempo que precisar.',fx:{trust:6,friendship:4,tension:-8,loyalty:3},reply:T(m,{harsh:'Não preciso de tempo. Mas obrigada.',gentle:'Obrigada... de verdade.',cerebral:'Pausa aceita. Vou me recompor.',grand:'Sua gentileza me devolve o brilho.'})},
                {label:'Volte à frente. O Império precisa de você.',fx:{obedience:5,tension:6,loyalty:toneOf(m)==='harsh'?2:-3},reply:T(m,{harsh:'É o que eu queria ouvir.',gentle:'Eu... vou tentar.',cerebral:'Retorno operacional, então.',grand:'Voltarei, e ofuscarei a lembrança da queda.'})},
                {label:'Vou garantir uma dupla de Topázios para você.',fx:{trust:5,loyalty:4},reply:T(m,{harsh:'Topázios. Bom. Agradeço.',gentle:'Isso me deixa muito mais tranquila.',cerebral:'Mitigação de risco adequada.',grand:'Uma escolta digna de mim, enfim.'})}]};}},
        grief:{title:'Luto na Corte',icon:'🕯',initiated:true,start(m,data){
            const relief=data.relief;
            if(relief)return {text:T(m,{harsh:data.name+' se foi. Não vou fingir que sinto muito.',gentle:'Eu e '+data.name+' nunca nos entendemos... mas não queria isso.',cerebral:data.name+' não está mais aqui. Isso simplifica a Corte. É horrível pensar assim?',grand:'Sem '+data.name+', os salões ficam menos disputados.'}),choices:[
                {label:'Respeite a memória dela.',fx:{obedience:4,loyalty:-2,respect:2},reply:T(m,{harsh:'Como quiser.',gentle:'Você tem razão.',cerebral:'Ajustarei o discurso.',grand:'Farei uma reverência. Pequena.'})},
                {label:'Entendo o que você sente.',fx:{loyalty:3,friendship:2},reply:T(m,{harsh:'Sabia que você entenderia.',gentle:'Obrigada por não me julgar.',cerebral:'Honestidade mútua. Bom.',grand:'Você me compreende como ninguém.'})}]};
            return {text:T(m,{harsh:data.name+' caiu. Quero saber quem foi, e quero vingança.',gentle:'Não consigo acreditar que '+data.name+' se foi...',cerebral:'A morte de '+data.name+' deixou um vazio que não sei calcular.',grand:'A Corte perdeu uma luz: '+data.name+'.'}),choices:[
                {label:'Chore comigo. Ela merece.',fx:{friendship:6,trust:3,tension:-8,loyalty:4},reply:T(m,{harsh:'...Só desta vez.',gentle:'Obrigada por não me deixar sozinha nisso.',cerebral:'Luto compartilhado. Faz sentido.',grand:'Faremos uma homenagem à altura.'})},
                {label:'Ela caiu servindo ao Império.',fx:{respect:3,loyalty:toneOf(m)==='harsh'?3:-2},reply:T(m,{harsh:'E não será esquecida.',gentle:'Isso não me consola.',cerebral:'Um fato. Não um consolo.',grand:'Uma morte gloriosa, ao menos.'})},
                {label:'Não temos tempo para luto.',fx:{obedience:5,loyalty:-6,grievances:1,tension:5},reply:T(m,{harsh:'Frio. Mas eficiente.',gentle:'Como você pode dizer isso?',cerebral:'Eficiência acima do afeto. Anotado.',grand:'Que coração de pedra.'})}]};}},
        worry:{title:'Pedido de ajuda',icon:'🆘',initiated:true,start(m){
            const p=governed(m),x=ctx(m),t=x.trouble?x.trouble.text:'a situação em '+(p?p.shortName:'minha colônia');
            return {text:T(m,{harsh:'Preciso de reforço para '+t+'. Não é fraqueza, é estratégia.',gentle:'Por favor, me ajude com '+t+'. Não sei o que fazer.',cerebral:'Solicito recursos para '+t+'. A projeção é ruim.',grand:t[0].toUpperCase()+t.slice(1)+' ameaça meu nome. Preciso de você.'}),choices:[
                {label:'Envie recursos: 100 minerais e apoio imperial.',fx:{minerals:100,loyalty:4,trust:3,planet:p?{p,relief:12,rebels:-5,label:'Apoio imperial a '+m.name}:null},reply:T(m,{harsh:'Bom. Vou usar bem.',gentle:'Muito obrigada!',cerebral:'Recursos recebidos. Recalculando.',grand:'Assim se trata uma governante.'})},
                {label:'Resolva você. Confio em você.',fx:{autonomy:5,trust:2,obedience:-2},reply:T(m,{harsh:'Então farei do meu jeito.',gentle:'Vou tentar não decepcionar.',cerebral:'Responsabilidade aceita.',grand:'Hei de resolver com estilo.'})},
                {label:'Se a colônia cair, a culpa é sua.',fx:{obedience:5,tension:5,loyalty:-4},reply:T(m,{harsh:'Não vai cair.',gentle:'Que peso...',cerebral:'Incentivo negativo registrado.',grand:'Que pressão tão pouco elegante.'})}]};}},
        complaint:{title:'Queixa formal',icon:'⚠',initiated:true,start(m){
            return {text:T(m,{harsh:'Vou ser direta: estou farta de ser tratada como peça descartável.',gentle:'Preciso dizer... tenho me sentido desprezada na Corte.',cerebral:'Acumulei '+Math.max(1,m.grievances)+' queixa(s). Precisamos renegociar os termos.',grand:'Fui ofendida, ignorada e mal servida. Exijo reparação.'}),choices:[
                {label:'Você tem razão. Peço desculpas.',fx:{grievances:-2,loyalty:6,obedience:-3,friendship:3},reply:T(m,{harsh:'Desculpas aceitas. Não esqueça.',gentle:'Obrigada... isso significa muito.',cerebral:'Reconhecimento registrado. Seguimos.',grand:'Um gesto à altura. Perdoada.'})},
                {label:'Aceite esta compensação (60 essência).',fx:{essence:60,grievances:-2,loyalty:8},reply:T(m,{harsh:'Compensação justa.',gentle:'Não era por isso... mas obrigada.',cerebral:'Termos aceitáveis.',grand:'Agora sim conversamos.'})},
                {label:'Suas queixas não mudam nada.',fx:{obedience:6,loyalty:-7,tension:6},reply:T(m,{harsh:'Veremos.',gentle:'Então não adianta falar com você.',cerebral:'Resposta registrada. Consequências também.',grand:'Você vai se arrepender da frieza.'})}]};}},
        rivalry:{title:'Rixa na Corte',icon:'⚔',initiated:true,start(m,data){
            const r=byId(data.rid)||rivalOf(m);if(!r)return TOPICS.casual.start(m);
            return {text:T(m,{harsh:'Ou você controla '+r.name+', ou eu controlo.',gentle:r.name+' me humilhou de novo. Não aguento mais.',cerebral:r.name+' está atrapalhando o funcionamento da Corte. Exijo arbitragem.',grand:r.name+' tentou ofuscar meu brilho. Inaceitável.'}),choices:TOPICS.rival.choicesFor(m,r)};}},
        confide:{title:'Uma confidência',icon:'☾',initiated:true,start(m){
            const secret=T(m,{harsh:['Às vezes tenho medo de que a força não baste.','Guardo a gema de uma soldado que me salvou há eras.'],gentle:['Converso com as flores de cristal quando ninguém vê.','Tenho medo de um dia ter que estilhaçar alguém.'],cerebral:['Escrevo poemas. Ruins. Muito ruins.','Duvido de algumas das minhas próprias conclusões.'],grand:['Ensaio minhas entradas no salão no espelho.','Tenho medo de ser esquecida quando o brilho passar.']});
            return {text:'Posso te contar uma coisa? '+secret,choices:[
                {label:'Seu segredo está seguro comigo.',fx:{trust:8,friendship:4,loyalty:2},reply:T(m,{harsh:'Confio em você. Não me faça me arrepender.',gentle:'Obrigada por guardar isso.',cerebral:'Confidencialidade confirmada.',grand:'Então partilhamos algo precioso.'})},
                {label:'A Suprema precisa saber de tudo.',fx:{respect:2,trust:-5,friendship:-2},reply:T(m,{harsh:'Claro. Esqueça que falei.',gentle:'Ah... entendi.',cerebral:'Registro de transparência total. Hm.',grand:'Que falta de romance.'})}]};}},
        ballTalk:{title:'Depois do baile',icon:'♪',initiated:true,start(m,data){
            const good=(Number(data.score)||0)>=60;
            return {text:good?T(m,{harsh:'O baile foi... tolerável. Talvez até bom.',gentle:'Que noite! Dancei como não dançava há eras.',cerebral:'O baile cumpriu seus objetivos. E eu me diverti, estatisticamente.',grand:'Um triunfo! Todas olhavam para mim.'}):T(m,{harsh:'Bailes. Perda de tempo, como eu disse.',gentle:'Foi tenso... queria que tivesse sido mais leve.',cerebral:'O baile teve falhas de organização.',grand:'Aquilo foi um baile? Eu esperava mais.'}),choices:[
                {label:'Você foi a mais brilhante do salão.',fx:{friendship:4,loyalty:toneOf(m)==='grand'?5:2},reply:T(m,{harsh:'Bobagem. Mas obrigada.',gentle:'Você acha mesmo?',cerebral:'Elogio processado com satisfação.',grand:'Eu sei. Mas é bom ouvir.'})},
                {label:'O próximo será melhor.',fx:{trust:2,friendship:2},reply:T(m,{harsh:'Se tiver que haver próximo.',gentle:'Mal posso esperar!',cerebral:'Vou sugerir melhorias.',grand:'Com minha curadoria, será.'})}]};}}
    };
    const PLAYER_TOPICS=['mood','colony','rival','ideology','ambition','casual','reprimand'];
    function ctx(m){return {p:governed(m),trouble:colonyTrouble(governed(m)),rival:rivalOf(m),ally:allyOf(m)};}

    // ------------------------------------------------------------ pedidos das Diamantes
    const KIND_CD={triumph:5,trauma:10,grief:10,worry:15,complaint:20,rivalry:20,confide:15,ballTalk:10};
    const IGNORE={complaint:{loyalty:-8,grievances:1},worry:{loyalty:-4,trust:-3},grief:{friendship:-4,loyalty:-3},triumph:{loyalty:-3},trauma:{trust:-4,tension:3},rivalry:{tension:4,loyalty:-2},confide:{friendship:-3},ballTalk:{}};
    function canAsk(m){return m&&m.courtStatus==='court'&&!(Number(m.isolatedUntil)>now());}
    function request(m,kind,data,force){
        const d=D(),t=now();if(!canAsk(m))return false;
        if(d.pending.some(x=>x.mid===m.id))return false;
        const key=m.id+'|'+kind;if((Number(d.cd[key])||0)>t)return false;
        if(!force&&d.nextAt>t)return false;
        d.cd[key]=t+(KIND_CD[kind]||10)*MIN;d.nextAt=t+1.5*MIN;
        d.pending.push({id:'dp'+(d.nextId++),mid:m.id,kind,data:data||{},at:t,expires:t+6*MIN});
        notify('💬 '+m.name+' pede para falar com você: '+TOPICS[kind].title+'.');
        refreshHUD();return true;
    }
    function scan(){
        const d=D(),t=now(),ms=matriarchs();
        // Mortes na Corte.
        const ids=ms.map(m=>m.id);
        if(d.known){d.known.filter(k=>!ids.includes(k.id)).forEach(dead=>{ms.forEach(m=>{const kind=window.diamondRelationKind?diamondRelationKind(m.personalityId,dead.pid):'neutral';const relief=(Number(dead.rel?.[m.id])||0)<=-30||kind==='rival';request(m,'grief',{name:dead.name,relief},true);});});}
        d.known=ms.map(m=>({id:m.id,name:m.name,pid:m.personalityId,rel:Object.fromEntries(ms.filter(o=>o!==m).map(o=>[o.id,rel(m.id,o.id)]))}));
        // Vitórias comandadas.
        const wh=state.war&&state.war.history||[];wh.filter(h=>h.endedAt>d.seenWar).forEach(h=>{if(h.result==='victory'&&h.commander){const m=ms.find(x=>x.name===h.commander);if(m)request(m,'triumph',{where:h.title?('na '+h.title.toLowerCase().replace(/^guerra/,'guerra')):''},true);}});
        if(wh.length)d.seenWar=Math.max(d.seenWar,...wh.map(h=>Number(h.endedAt)||0));
        // Quedas em combate: quando a Diamante caída se reforma.
        ms.forEach(m=>{if(m.courtStatus==='poofed'&&/combate/.test(m.poofCause||''))m._dlgFell=true;else if(m._dlgFell&&m.courtStatus==='court'){m._dlgFell=false;request(m,'trauma',{},true);}});
        // Bailes.
        const balls=state.aristocracy&&state.aristocracy.balls||[];balls.filter(b=>Number(b.at)>d.seenBall).forEach(b=>{(b.attendees||[]).forEach(id=>{const m=byId(id);if(m&&Math.random()<.5)request(m,'ballTalk',{score:b.score});});});
        if(balls.length)d.seenBall=Math.max(d.seenBall,...balls.map(b=>Number(b.at)||0));
        // Estados contínuos.
        ms.forEach(m=>{if(!canAsk(m))return;
            if((Number(m.grievances)||0)>=3||m.loyalty<40)request(m,'complaint');
            const p=governed(m),tr=colonyTrouble(p);if(tr&&(tr.kind==='war'||tr.kind==='rebels'||(Number(p.dissent)||0)>50))request(m,'worry');
            const r=rivalOf(m);if(r&&rel(m.id,r.id)<=-50)request(m,'rivalry',{rid:r.id});
            if(bond(m).friendship>=65&&Math.random()<.03)request(m,'confide');
        });
        // Pedidos ignorados.
        d.pending=d.pending.filter(x=>{if(x.expires>t)return true;const m=byId(x.mid);if(m){const chips=apply(m,IGNORE[x.kind]);if(chips.length)notify(m.name+' se sentiu ignorada ('+chips.join(', ')+').',true);remember(m,TOPICS[x.kind].title,'(ignorado)','');}return false;});
        d.pending=d.pending.filter(x=>byId(x.mid));
    }
    // Promessas.
    function checkPromises(){
        const d=D(),t=now();
        d.promises=d.promises.filter(pr=>{const m=byId(pr.mid);if(!m)return false;
            let done=false;
            if(pr.kind==='colony'){const p=governed(m);done=!!p&&!colonyTrouble(p)&&(Number(p.dissent)||0)<=Math.max(30,(Number(pr.base)||100)-10);}
            else if(pr.kind==='rival')done=rel(m.id,pr.rid)>=-10||!byId(pr.rid);
            else if(pr.kind==='govern')done=!!governed(m);
            else if(pr.kind==='ball')done=(state.aristocracy?.balls||[]).some(b=>Number(b.at)>pr.at&&(b.attendees||[]).includes(m.id));
            if(done){const chips=apply(m,{trust:6,loyalty:4});notify('✓ Você cumpriu a promessa a '+m.name+': '+pr.text+' ('+chips.join(', ')+').');remember(m,'Promessa cumprida',pr.text,'');return false;}
            if(pr.deadline<=t){const chips=apply(m,{trust:-10,loyalty:-6,grievances:1});notify('✗ Promessa quebrada com '+m.name+': '+pr.text+' ('+chips.join(', ')+').',true);remember(m,'Promessa quebrada',pr.text,'');return false;}
            return true;});
    }
    // Vínculo com efeito: amizade sustenta lealdade, respeito sustenta obediência, tensão gera queixas.
    function bondTick(minutes){
        matriarchs().forEach(m=>{if(!['court','mission'].includes(m.courtStatus))return;const b=bond(m);
            const dl=(b.friendship-50)/100*.4*minutes;if(dl>0&&m.loyalty<85)m.loyalty=clamp(m.loyalty+dl);else if(dl<0&&!graced(m))m.loyalty=clamp(m.loyalty+dl);
            const dob=(b.respect-50)/100*.3*minutes;if(dob>0||!graced(m))m.obedience=clamp((Number(m.obedience)||0)+dob);
            if(b.tension>=60){m._tensionAcc=(Number(m._tensionAcc)||0)+minutes;if(m._tensionAcc>=5){m._tensionAcc=0;m.grievances=(Number(m.grievances)||0)+1;}}
            b.tension=clamp(b.tension-.5*minutes);
        });
    }
    function trustBonus(m){if(!m)return 0;const b=state.diamondSocial?.relations?.[m.id];return b?(clamp(b.trust)-50)/400:0;}

    // ------------------------------------------------------------ janela de conversa
    let session=null;
    function topicCd(m,id){const d=D();return Math.max(0,((Number(d.cd[m.id+'|t|'+id])||0)-now())/1000);}
    function open(mid,pendingId){
        const m=byId(mid);if(!m){notify('Diamante indisponível.',true);return;}
        if(m.courtStatus==='rebel'){notify(m.name+' rompeu com você: só a reconciliação abre o diálogo.',true);return;}
        if(['poofed','bubbled'].includes(m.courtStatus)){notify(m.name+' não pode conversar agora.',true);return;}
        session={mid,log:[],node:null,topic:null,pendingId:pendingId||null};
        const d=D(),pend=pendingId?d.pending.find(x=>x.id===pendingId):d.pending.find(x=>x.mid===mid);
        if(pend){session.pendingId=pend.id;startTopic(pend.kind,pend.data);}
        else render();
    }
    function startTopic(id,data){
        const m=byId(session.mid),t=TOPICS[id];if(!m||!t)return;
        if(!t.initiated&&!t.hidden){const cd=topicCd(m,id);if(cd>0){notify('Vocês acabaram de falar sobre isso. Tente em '+dur(cd)+'.',true);return;}D().cd[m.id+'|t|'+id]=now()+(t.cd||3)*MIN;}
        session.topic=id;session.title=t.title;session.node=t.start.call(t,m,data||{});
        session.log.push({who:'her',text:session.node.text});if(C())C().say(m,session.node.text);
        render();
    }
    function choose(i){
        if(!session||!session.node)return;const m=byId(session.mid),c=session.node.choices[i];if(!m||!c)return;
        const block=can(c.fx);if(block){notify(block+'.',true);return;}
        session.log.push({who:'me',text:c.label});
        const chips=apply(m,c.fx);if(c.after)c.after();
        if(c.promise){promise(m,c.promise.kind,{rid:c.promise.rid,base:Number(governed(m)?.dissent)||100},c.promise.minutes,c.promise.text);chips.push('Promessa: '+c.promise.text+' ('+c.promise.minutes+' min)');}
        if(c.next){session.log.push({who:'chips',chips});const nt=TOPICS[c.next];session.node=nt.start.call(nt,m,{});session.log.push({who:'her',text:session.node.text});render();return;}
        if(c.reply){session.log.push({who:'her',text:c.reply});if(C())C().say(m,c.reply);}
        session.log.push({who:'chips',chips});
        remember(m,session.title||'Conversa',c.label,c.reply||'');
        if(session.pendingId){const d=D();d.pending=d.pending.filter(x=>x.id!==session.pendingId);session.pendingId=null;}
        if(C())C().log('Conversa com '+m.name+': '+(session.title||'')+'.',chips.join(' · '),m.colorHex);
        session.node=null;session.topic=null;render();refreshHUD();
    }
    function close(){session=null;const el=document.getElementById('dlg-overlay');if(el)el.remove();refreshHUD();try{if(state.currentScreen==='governance'&&state.governanceSection==='court'&&window.renderDiamondCourtTab)renderDiamondCourtTab(document.getElementById('governance-content'));}catch(e){}}
    function back(){if(!session)return;session.node=null;session.topic=null;render();}
    function bar(label,v,color){return '<div class="dlg-bar"><span>'+label+'</span><i><b style="width:'+clamp(v)+'%;background:'+color+'"></b></i><em>'+Math.round(v)+'</em></div>';}
    function render(){
        if(!session)return;const m=byId(session.mid);if(!m){close();return;}
        let el=document.getElementById('dlg-overlay');
        if(!el){el=document.createElement('div');el.id='dlg-overlay';el.className='dlg-overlay';el.addEventListener('click',e=>{if(e.target===el)close();});document.body.appendChild(el);}
        const b=bond(m),p=P(m),d=D();
        let h='<div class="dlg-box" role="dialog" aria-label="Conversa com '+esc(m.name)+'"><div class="dlg-head"><i class="dlg-gem" style="--c:'+esc(m.colorHex||'#c4b5fd')+'"></i><div class="dlg-who"><b>'+esc(m.name)+'</b><small>'+esc(m.personalityName||p.name||'')+' · '+esc(bondLabel(b))+'</small></div><button class="dlg-x" onclick="GempireDialogue.close()" aria-label="Fechar">×</button></div>';
        h+='<div class="dlg-bars">'+bar('Lealdade',m.loyalty,'#6ee7b7')+bar('Obediência',m.obedience,'#c9a6ff')+bar('Amizade',b.friendship,'#f0abfc')+bar('Confiança',b.trust,'#7dd3fc')+bar('Respeito',b.respect,'#fcd34d')+bar('Tensão',b.tension,'#fb7185')+'</div>';
        h+='<div class="dlg-log" id="dlg-log">';
        if(!session.log.length)h+='<div class="dlg-line her"><span>'+esc(m.currentSpeech||T(m,{harsh:'Diga.',gentle:'Oi! Quer conversar?',cerebral:'Estou ouvindo.',grand:'Você tem minha atenção.'}))+'</span></div>';
        session.log.forEach(l=>{if(l.who==='chips'){if(l.chips&&l.chips.length)h+='<div class="dlg-chips">'+l.chips.map(c=>'<span class="'+(/^\+|cumpri|Promessa/.test(c)?'up':/^−|^-/.test(c)?'down':'')+'">'+esc(c)+'</span>').join('')+'</div>';}
            else h+='<div class="dlg-line '+l.who+'"><span>'+esc(l.text)+'</span></div>';});
        h+='</div><div class="dlg-choices">';
        if(session.node){session.node.choices.forEach((c,i)=>{const block=can(c.fx);h+='<button class="dlg-choice" '+(block?'disabled title="'+esc(block)+'"':'')+' onclick="GempireDialogue.choose('+i+')">'+esc(c.label)+(block?' <small>('+esc(block)+')</small>':'')+'</button>';});}
        else{
            const pend=d.pending.find(x=>x.mid===m.id);
            if(pend)h+='<button class="dlg-choice dlg-pend" onclick="GempireDialogue.topic(\''+pend.kind+'\')">'+TOPICS[pend.kind].icon+' Ela quer falar: '+esc(TOPICS[pend.kind].title)+'</button>';
            const list=PLAYER_TOPICS.filter(id=>TOPICS[id].when(m));
            h+='<div class="dlg-topics">'+list.map(id=>{const cd=topicCd(m,id);return '<button class="dlg-topic" '+(cd>0?'disabled':'')+' onclick="GempireDialogue.topic(\''+id+'\')"><b>'+TOPICS[id].icon+'</b> '+esc(TOPICS[id].title)+(cd>0?'<small>em '+dur(cd)+'</small>':'')+'</button>';}).join('')+'</div>';
            const prs=d.promises.filter(x=>x.mid===m.id);if(prs.length)h+='<small class="dlg-note">Promessas: '+prs.map(x=>esc(x.text)+' ('+dur((x.deadline-now())/1000)+')').join(' · ')+'</small>';
            const mem=memories(m).slice(0,3);if(mem.length)h+='<details class="dlg-mem"><summary>Lembranças</summary>'+mem.map(x=>'<small>'+esc(x.title)+' — '+esc(x.choice)+'</small>').join('')+'</details>';
        }
        h+='</div></div>';
        el.innerHTML=h;const lg=el.querySelector('#dlg-log');if(lg)lg.scrollTop=lg.scrollHeight;
    }
    function refreshHUD(){try{updateHUD();}catch(e){}}

    // ------------------------------------------------------------ ciclo e interface externa
    function update(dt){
        if(!state||!dt||!state.prologue||state.prologue.active)return;const d=D();
        d.acc+=dt;d.bondAcc+=dt;
        if(d.acc>=5){d.acc=0;scan();checkPromises();}
        if(d.bondAcc>=60){bondTick(d.bondAcc/60);d.bondAcc=0;}
    }
    function pendingFor(mid){return D().pending.find(x=>x.mid===mid)||null;}
    function alerts(){return D().pending.map(x=>{const m=byId(x.mid);return m?{id:x.id,mid:x.mid,text:m.name+' quer falar: '+TOPICS[x.kind].title,left:Math.max(0,(x.expires-now())/1000)}:null;}).filter(Boolean);}
    function courtBanner(m){const p=pendingFor(m.id);return p?'<button class="dlg-banner" onclick="GempireDialogue.open(\''+m.id+'\',\''+p.id+'\')">💬 '+esc(m.name)+' quer falar: <b>'+esc(TOPICS[p.kind].title)+'</b> <small>· '+dur(Math.max(0,(p.expires-now())/1000))+'</small></button>':'';}
    window.GempireDialogue={open,close,choose,back,topic:id=>startTopic(id),update,alerts,pendingFor,courtBanner,trustBonus,request:(mid,kind,data)=>request(byId(mid),kind,data,true),_d:D,TOPICS};
})();
