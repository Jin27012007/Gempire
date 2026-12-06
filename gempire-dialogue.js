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
        if(fx.essence){state.essence=Math.max(0,(typeof essenceValue==='function'?essenceValue(state.essence):Number(state.essence)||0)-fx.essence);m.essence=(Number(m.essence)||0)+fx.essence;chips.push('−'+fx.essence+' essência (para a reserva dela criar Gems)');}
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
                {label:'Essas ideias são perigosas.',fx:{obedience:6,loyalty:-6,tension:6,grievances:1,autonomy:-3},next:'dangerWhy'}]};}},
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
                {label:'Ainda não é a hora.',fx:{loyalty:-1,respect:1},next:'whyNot',nextData:{wants}},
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
                {label:'Ameaça: lembre-se do que acontece às rebeldes.',fx:{obedience:10,loyalty:-10,grievances:1,tension:8,respect:toneOf(m)==='harsh'?2:-2},next:'threatAfter'}]};}},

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
    // ------------------------------------------------------------ respostas sem beco sem saída
    // Quando ela pergunta "por quê?", você responde. Ela confere o que você diz com a realidade.
    const WANT_TEXT={govern:'uma colônia',autonomy:'mais autonomia',honor:'ser honrada num baile'};
    function grantWant(m,wants){
        if(wants==='autonomy')return {fx:{autonomy:10,loyalty:4,trust:3}};
        if(wants==='govern')return {fx:{loyalty:4,trust:3},promise:{kind:'govern',minutes:15,text:'dar-lhe uma colônia'}};
        return {fx:{loyalty:4,trust:3},promise:{kind:'ball',minutes:25,text:'honrá-la num baile'}};
    }
    function reasonChoices(m,wants){
        const p=governed(m),x=ctx(m),dis=p?Math.round(Number(p.dissent)||0):0,colonyBad=!!(p&&(x.trouble||dis>35)),loyLow=m.loyalty<60;
        const ch=[];
        if(p)ch.push({label:'Primeiro estabilize '+p.shortName+'.',...(colonyBad?
            {fx:{respect:3,obedience:2},promise:{kind:'grant',minutes:15,text:'conceder '+WANT_TEXT[wants]+' quando '+p.shortName+' estiver estável',wants},reply:T(m,{harsh:'Justo. '+p.shortName+' vai estar em ordem, e eu vou cobrar.',gentle:'Tem razão... '+dis+'% de dissidência ainda é muito. Vou cuidar disso.',cerebral:'Condição razoável. Dissidência em '+dis+'%: aceito o desafio.',grand:'Então '+p.shortName+' será um exemplo. E depois, o que é meu.'})}:
            {fx:{trust:-4,tension:4},reply:T(m,{harsh:p.shortName+' está calma: '+dis+'% de dissidência. Arranje uma desculpa melhor.',gentle:'Mas... '+p.shortName+' está tranquila, só '+dis+'% de dissidência. Por que você diria isso?',cerebral:'Os dados não sustentam: '+p.shortName+' está em '+dis+'%. O motivo real é outro.',grand:p.shortName+' brilha em paz ('+dis+'%). Não me tome por tola.'})})});
        ch.push({label:'Sua lealdade ainda não basta.',...(loyLow?
            {fx:{obedience:4,respect:2,tension:2},reply:T(m,{harsh:'...Entendido. Vou provar.',gentle:'Eu sei que vacilei. Vou mudar isso.',cerebral:'Lealdade em '+Math.round(m.loyalty)+'%. Critério justo, embora duro.',grand:'Então verá minha devoção brilhar.'})}:
            {fx:{trust:-5,tension:6,loyalty:-3},reply:T(m,{harsh:'Minha lealdade está em '+Math.round(m.loyalty)+'%. O que mais você quer de mim?',gentle:'Eu... sempre fui leal a você. Isso dói.',cerebral:'Lealdade em '+Math.round(m.loyalty)+'%. Seu critério parece arbitrário.',grand:'Duvidar de mim? Depois de tudo?'})})});
        ch.push({label:'Preciso de você perto de mim, na Corte.',fx:{friendship:toneOf(m)==='harsh'?0:4,trust:2,loyalty:toneOf(m)==='harsh'?-1:2},reply:T(m,{harsh:'Perto de você. Hm. Não é a resposta que eu queria, mas é honesta.',gentle:'Ah... eu não tinha pensado assim. Fico, então.',cerebral:'Motivo afetivo. Inesperado, mas aceito.',grand:'Ser indispensável também é uma forma de brilho.'})});
        ch.push({label:'Prometo: daqui a pouco você terá.',fx:{trust:2,loyalty:2},promise:{kind:'grant',minutes:12,text:'conceder '+WANT_TEXT[wants],wants},reply:T(m,{harsh:'Doze minutos. Estou contando.',gentle:'Vou esperar, então. Obrigada.',cerebral:'Prazo registrado.',grand:'Esperarei, mas não para sempre.'})});
        const g=grantWant(m,wants);
        ch.push({label:'Mudei de ideia: você terá.',fx:Object.assign({},g.fx),promise:g.promise||null,reply:T(m,{harsh:'Bom. Não vai se arrepender.',gentle:'Sério? Obrigada!',cerebral:'Revisão sensata.',grand:'Eu sabia que você cederia ao óbvio.'})});
        ch.push({label:'Não te devo explicações.',fx:{obedience:5,loyalty:-5,tension:6,friendship:-3},reply:T(m,{harsh:'Não deve. Mas vou lembrar disso.',gentle:'...Entendi.',cerebral:'Autoridade sem justificativa. Registrado.',grand:'Que régio. E que frio.'})});
        return ch;
    }
    // Interpreta uma razão escrita à mão.
    function freeReason(m,wants,text){
        const s=norm(text),ch=reasonChoices(m,wants);
        const find=re=>ch.find(c=>re.test(norm(c.label)));
        if(/estab|instav|rebel|dissid|colonia|caos|crise|guerra/.test(s))return find(/estabilize/)||null;
        if(/leal|confi|provar|merec/.test(s))return find(/lealdade/);
        if(/perto|corte|preciso de voce|ao meu lado|sinto falta|quero voce aqui/.test(s))return find(/perto/);
        if(/prometo|depois|em breve|logo|mais tarde|espere|aguarde/.test(s))return find(/prometo/);
        if(/mudei|tudo bem|pode ter|voce tera|concedo|ok,? pode|esta bem/.test(s))return find(/mudei/);
        if(/nao devo|porque eu quero|porque sim|eu decido|sou a suprema|obedeca|nao discuta/.test(s))return find(/nao te devo/);
        return null;
    }
    TOPICS.whyNot={hidden:true,start(m,data){
        const wants=data.wants||'autonomy';
        return {text:T(m,{harsh:'Por quê? Quero um motivo, não um "não".',gentle:'Posso saber por quê? Eu só queria entender.',cerebral:'Qual é o critério? Preciso saber o que falta.',grand:'Por quê? Explique-se.'}),choices:reasonChoices(m,wants),freeText:t=>freeReason(m,wants,t)};}};
    TOPICS.dangerWhy={hidden:true,start(m){
        return {text:T(m,{harsh:'Perigosas para quem? Diga.',gentle:'Perigosas... como? Eu só quero o bem das Gems.',cerebral:'Defina "perigosas". Com exemplos.',grand:'Perigosas para quem, exatamente?'}),choices:[
            {label:'Para a ordem do Império: dividem a Corte.',fx:{obedience:3,respect:2,tension:2},reply:T(m,{harsh:'A ordem não se quebra com ideias. Mas entendo.',gentle:'Eu nunca quis dividir ninguém.',cerebral:'Argumento sistêmico. Vou considerar.',grand:'A Corte sempre se divide diante do brilho.'})},
            {label:'Para você: podem virar rebelião.',fx:{trust:2,respect:2,tension:-2},reply:T(m,{harsh:'Está me protegendo? ...Anotado.',gentle:'Você se preocupa comigo? Obrigada.',cerebral:'Risco pessoal. Não tinha pesado isso.',grand:'Rebelião? Eu? Que drama. Mas tocante.'})},
            {label:'Retiro o que disse.',fx:{loyalty:4,tension:-4,obedience:-2,grievances:-1},reply:T(m,{harsh:'Bom.',gentle:'Obrigada por isso.',cerebral:'Correção registrada.',grand:'Sábia retratação.'})}],
            freeText:t=>{const s=norm(t);if(/ordem|corte|imperio|divid/.test(s))return 0;if(/voce|rebel|trai|perig/.test(s))return 1;if(/retiro|desculp|errei|esquece/.test(s))return 2;return null;}};}};
    TOPICS.threatAfter={hidden:true,start(m){
        return {text:T(m,{harsh:'Isso foi uma ameaça? Responda.',gentle:'Você... me ameaçou? De verdade?',cerebral:'Devo interpretar isso como ameaça formal?',grand:'Uma ameaça? Contra mim?'}),choices:[
            {label:'Foi. E vale para todas.',fx:{obedience:4,loyalty:-4,tension:5,respect:toneOf(m)==='harsh'?2:-2},reply:T(m,{harsh:'Então estamos entendidas.',gentle:'...Vou lembrar disso.',cerebral:'Política registrada.',grand:'Que tirania tão pouco elegante.'})},
            {label:'Foi um aviso, não uma ameaça.',fx:{tension:-2,obedience:2},reply:T(m,{harsh:'Avisos eu respeito.',gentle:'Tudo bem... entendi o recado.',cerebral:'Diferença sutil, mas aceita.',grand:'Aviso recebido, com reservas.'})},
            {label:'Me desculpe. Exagerei.',fx:{loyalty:5,tension:-6,obedience:-3,grievances:-1,friendship:2},reply:T(m,{harsh:'Hm. Aceito.',gentle:'Obrigada... isso importa.',cerebral:'Desculpa registrada. Seguimos.',grand:'Perdoada. Desta vez.'})}],
            freeText:t=>{const s=norm(t);if(/desculp|perd|exager|errei/.test(s))return 2;if(/aviso|cuidado|conselho/.test(s))return 1;if(/foi|sim|vale|ameac/.test(s))return 0;return null;}};}};
    // Resposta automática a qualquer pergunta que ela fizer.
    function answerNode(m,q){
        return {text:null,choices:[
            {label:'(explicar com calma)',fx:{trust:2,tension:-3},reply:T(m,{harsh:'Hm. Faz algum sentido.',gentle:'Obrigada por explicar.',cerebral:'Explicação aceita.',grand:'Muito bem, entendi.'})},
            {label:'(reafirmar: é a minha decisão)',fx:{obedience:3,tension:3,friendship:-1},reply:T(m,{harsh:'Como quiser.',gentle:'Tá bom...',cerebral:'Decisão registrada.',grand:'Que seja.'})},
            {label:'(deixar a pergunta no ar)',fx:{tension:2},reply:T(m,{harsh:'Silêncio também é resposta.',gentle:'...',cerebral:'Sem dados. Ok.',grand:'Mistério. Que charme.'})}],
            freeText:t=>{const s=norm(t);if(/desculp|calma|explic|porque|pois|ja que|entend/.test(s))return 0;if(/decid|ordem|eu quero|sou a|nao discut/.test(s))return 1;return null;}};
    }

    // ------------------------------------------------------------ perguntas (o que você quiser saber)
    const word=v=>v>=80?'muito alta':v>=60?'alta':v>=40?'média':v>=20?'baixa':'muito baixa';
    function relWord(v){return v>=50?'aliada':v>=20?'próxima':v>=-20?'neutra':v>=-50?'rival':'inimiga';}
    function planetFacts(p){
        const bits=[],dis=Math.round(Number(p.dissent)||0);bits.push('dissidência em '+dis+'%');
        const r=window.GempireResistance&&p.resistance?GempireResistance._res(p):null;if(r&&r.members>0)bits.push(r.members+' rebeldes ('+Math.round(r.strength)+'% de força)');
        if(window.GempireWar&&GempireWar.atWar(p.id))bits.push('em guerra');
        const nat=p.organicLifePresent&&window.GempireDisasters?GempireDisasters._hz(p).natives:null;if(nat&&nat.hostility>20)bits.push('nativos com hostilidade de '+Math.round(nat.hostility)+'%');
        if(Number(p.resourceTotal)>0)bits.push(Math.round((Number(p.resourcesRemaining)||0)/Number(p.resourceTotal)*100)+'% das reservas');
        if(p.hazards&&p.hazards.lava&&p.hazards.lava.endsAt>now())bits.push('lava ativa');
        const g=String(p.governor||'');const gov=g.startsWith('matriarch_')?byId(g.slice(10)):null;bits.push(gov?'governada por '+gov.name:'sem governante');
        return bits.join(', ');
    }
    function opinionOfPlanet(m,p){const dis=Number(p.dissent)||0,mine=governed(m)===p;
        if(mine)return T(m,{harsh:'É minha. ',gentle:'É a minha casa. ',cerebral:'Minha jurisdição. ',grand:'Meu domínio. '});
        return dis>50?T(m,{harsh:'Está um caos. Precisa de mão firme. ',gentle:'As Gems de lá sofrem. ',cerebral:'Números ruins. ',grand:'Um lugar sem brilho, hoje. '}):T(m,{harsh:'Funciona. ',gentle:'Parece tranquilo. ',cerebral:'Estável. ',grand:'Aceitável. '});}
    function ASK(m){
        const b=bond(m),x=ctx(m),list=[];const add=(group,id,label,fn)=>list.push({group,id,label,fn});
        add('Sobre ela','me','O que você pensa de mim?',()=>({text:b.tension>=55?T(m,{harsh:'Que você me pressiona demais.',gentle:'Que você anda dura comigo, e isso me magoa.',cerebral:'Que nossa relação está em atrito.',grand:'Que você esquece quem eu sou.'}):b.friendship>=70?T(m,{harsh:'Que você é a única a quem eu dobraria o joelho de boa vontade.',gentle:'Que você é importante para mim. De verdade.',cerebral:'Que confio no seu julgamento. Raro em mim.',grand:'Que você é a única luz à altura da minha.'}):b.respect>=65?T(m,{harsh:'Que você é forte. Isso eu respeito.',gentle:'Que você é justa, mesmo quando é dura.',cerebral:'Que você decide bem, na maioria das vezes.',grand:'Que sua autoridade é inegável.'}):T(m,{harsh:'Que ainda estou decidindo.',gentle:'Que queria te conhecer melhor.',cerebral:'Dados insuficientes.',grand:'Que você ainda pode me surpreender.'}),fx:{friendship:1}}));
        add('Sobre ela','loyal','Você é leal a mim?',()=>{const honest=b.trust>=40;const L=Math.round(m.loyalty);
            return {text:honest?(L>=70?T(m,{harsh:'Sou. Até o fim.',gentle:'Sempre fui. Você sabe disso.',cerebral:'Lealdade em '+L+'%. Alta, objetivamente.',grand:'Minha lealdade é tão sólida quanto meu brilho.'}):L>=45?T(m,{harsh:'Sou, mas não cega.',gentle:'Sou... mas tenho minhas dúvidas às vezes.',cerebral:'Em '+L+'%. Há espaço para melhorar, dos dois lados.',grand:'Leal, sim. Encantada, nem tanto.'}):T(m,{harsh:'Hoje? Não sei. E não vou mentir.',gentle:'Estou perdida. Não sei mais o que sinto pelo Império.',cerebral:'Em '+L+'%. Não é um bom número.',grand:'Minha lealdade anda opaca, admito.'})):
                T(m,{harsh:'Por que pergunta? Desconfia de mim?',gentle:'Claro que sou... por que a pergunta?',cerebral:'Essa pergunta tem uma resposta segura e uma verdadeira.',grand:'Que pergunta indelicada.'}),fx:honest?{trust:1}:{tension:2}};});
        add('Sobre ela','want','O que você mais quer agora?',()=>{const free=Object.values(PLANETS).some(p=>p.colonized&&p.id!=='homeworld'&&(!p.governor||p.governor==='none'));const wants=!governed(m)&&free?'govern':m.autonomy<45?'autonomy':'honor';
            return {text:T(m,{harsh:'Quero '+WANT_TEXT[wants]+'. Simples.',gentle:'Sinceramente? '+WANT_TEXT[wants][0].toUpperCase()+WANT_TEXT[wants].slice(1)+'.',cerebral:'Objetivo atual: '+WANT_TEXT[wants]+'.',grand:'Mereço '+WANT_TEXT[wants]+'. Naturalmente.'}),
                node:{choices:[Object.assign({label:'Você terá isso.',reply:T(m,{harsh:'Vou cobrar.',gentle:'Obrigada!',cerebral:'Compromisso registrado.',grand:'Era o mínimo.'})},grantWant(m,wants)),{label:'Ainda não é a hora.',fx:{respect:1},next:'whyNot',nextData:{wants}},{label:'Vou pensar.',fx:{tension:1},reply:T(m,{harsh:'Pense rápido.',gentle:'Tudo bem.',cerebral:'Aguardo.',grand:'Pense com carinho.'})}]}};});
        add('Sobre ela','fear','Do que você tem medo?',()=>({text:x.trouble?T(m,{harsh:'De perder '+(x.p?x.p.shortName:'o que é meu')+'. '+x.trouble.text[0].toUpperCase()+x.trouble.text.slice(1)+' não sai da minha cabeça.',gentle:'De falhar com as Gems de '+(x.p?x.p.shortName:'lá')+'.',cerebral:'Do cenário de '+x.trouble.text+' sair do controle.',grand:'De que '+x.trouble.text+' manche meu nome.'}):x.rival?T(m,{harsh:'Medo? De '+x.rival.name+', não. Mas não confio nela.',gentle:'De '+x.rival.name+'. Ela me olha como se eu fosse um erro.',cerebral:'Do que '+x.rival.name+' pode fazer com o tempo.',grand:'De que '+x.rival.name+' roube meu lugar.'}):T(m,{harsh:'De ficar parada enquanto o Império precisa de força.',gentle:'De ser esquecida.',cerebral:'De errar sem perceber.',grand:'Do dia em que meu brilho não bastar.'}),fx:{trust:2,friendship:1}}));
        add('Sobre ela','escort','Sua escolta está à altura?',()=>{const p=governed(m)||PLANETS.homeworld,c=getPlanetCensus(p.id)||{};const tz=Number(c.topaz)||0,rb=Number(c.ruby)||0,ok=window.GempireWar?GempireWar.diamondGuarded(p,m.id):tz>=2;
            return {text:ok?T(m,{harsh:'Tenho minhas Topázios. Basta.',gentle:'Sim, me sinto segura com elas.',cerebral:'Escolta adequada: '+tz+' Topázio(s), '+rb+' Rubi(s) no planeta.',grand:'Uma guarda digna, enfim.'}):T(m,{harsh:'Não. Me falta uma dupla de Topázios.',gentle:'Não muito... às vezes tenho medo.',cerebral:'Insuficiente: '+tz+' Topázio(s) no planeta. O padrão é uma dupla.',grand:'Uma Diamante sem dupla de Topázios? Que vergonha.'})};});
        add('Sobre ela','treasury','No que você está gastando tecnologia?',()=>{const pr=window.GempireTreasury?GempireTreasury.projectOf(m.id):null;
            return {text:pr?T(m,{harsh:'Em '+pr.label.toLowerCase()+'. Custa '+pr.cost+', vale cada unidade.',gentle:'Em '+pr.label.toLowerCase()+'. Espero que não se importe.',cerebral:'Projeto atual: '+pr.label+', '+pr.cost+' de tecnologia, faltam '+dur(pr.left)+'.',grand:'Em '+pr.label.toLowerCase()+'. Grandioso, como deve ser.'}):T(m,{harsh:'Em nada agora.',gentle:'Em nada no momento.',cerebral:'Nenhum projeto ativo.',grand:'Por ora, em nada. Estou guardando para algo à minha altura.'})};});
        add('Sobre ela','discipline','Como você trata suas subordinadas?',()=>{const mine=(window.GempireDiscipline?GempireDiscipline.log():[]).filter(e=>e.byId===m.id).slice(0,3);
            return {text:mine.length?T(m,{harsh:'Com mão firme. ',gentle:'Tento ser justa. ',cerebral:'Na medida da falta. ',grand:'Como merecem. '})+'No registro da Corte: “'+mine[0].text+'”'+(mine.length>1?' Antes disso, mais '+(mine.length-1)+'.':'')+(mine.some(e=>e.status==='overruled')?T(m,{harsh:' E você me desautorizou.',gentle:' Você anulou uma delas... eu entendi.',cerebral:' Uma foi anulada por você.',grand:' E você desfez uma sentença minha.'}):''):T(m,{harsh:'Ninguém me deu motivo, ainda.',gentle:'Não precisei punir ninguém. Prefiro assim.',cerebral:'Sem ocorrências.',grand:'Minhas subordinadas sabem se comportar.'})};});
        add('Sobre ela','lastTalk','Lembra da nossa última conversa?',()=>{const mem=memories(m).find(x=>x.choice!=='(ignorado)');
            return {text:mem?T(m,{harsh:'Lembro. "'+mem.title+'". Você disse: "'+mem.choice+'".',gentle:'Lembro sim. Foi sobre "'+mem.title+'". Você me disse: "'+mem.choice+'".',cerebral:'Registro: "'+mem.title+'". Sua resposta: "'+mem.choice+'".',grand:'Como esquecer? "'+mem.title+'". E você: "'+mem.choice+'".'}):T(m,{harsh:'Não conversamos de verdade ainda.',gentle:'Ainda não tivemos uma conversa de verdade...',cerebral:'Sem registros.',grand:'Nada memorável, ainda.'}),fx:{friendship:1}};});
        add('Sobre ela','promises','Tenho cumprido minhas promessas?',()=>{const mem=memories(m),ok=mem.filter(x=>x.title==='Promessa cumprida').length,bad=mem.filter(x=>x.title==='Promessa quebrada').length,open=D().promises.filter(x=>x.mid===m.id).length;
            return {text:bad>ok?T(m,{harsh:'Não. Quebrou '+bad+'. Lembro de cada uma.',gentle:'Nem sempre... '+bad+' ficaram pelo caminho.',cerebral:'Cumpridas: '+ok+'. Quebradas: '+bad+'. Saldo negativo.',grand:'Suas promessas andam opacas.'}):ok?T(m,{harsh:'Tem. '+ok+' cumpridas.',gentle:'Tem sim, e isso significa muito.',cerebral:'Cumpridas: '+ok+'. Quebradas: '+bad+'. Pendentes: '+open+'.',grand:'Tem. Uma Suprema de palavra.'}):T(m,{harsh:'Ainda não prometeu nada que eu possa cobrar.',gentle:'Ainda não houve promessas entre nós.',cerebral:'Sem histórico de promessas.',grand:'Promessas? Ainda nenhuma.'})};});
        // Segunda Autoridade.
        const SA=window.GempireSecond,sec=SA&&SA.current();
        if(sec&&sec===m){
            add('Segunda Autoridade','sa:report','Relatório do que você tem feito',()=>{const r=SA.reportData(false);return r?{lines:r.lines}:{text:'Ainda não há nada a relatar.'};});
            add('Segunda Autoridade','sa:full','Relatório completo, sem omissões',()=>{const r=SA.reportData(true);return r?{lines:r.lines}:{text:'Nada a relatar.'};});
            add('Segunda Autoridade','sa:worst','Quem está te dando mais trabalho?',()=>{const o=matriarchs().filter(x=>x!==m&&['court','mission'].includes(x.courtStatus)).sort((a,b)=>a.obedience-b.obedience)[0];
                return {text:o?T(m,{harsh:o.name+'. Obediência em '+Math.round(o.obedience)+'%. Estou de olho.',gentle:'Talvez '+o.name+'... ela parece infeliz.',cerebral:o.name+': '+Math.round(o.obedience)+'% de obediência, relação '+relWord(rel(m.id,o.id))+'.',grand:o.name+', naturalmente.'}):T(m,{harsh:'Ninguém, por enquanto.',gentle:'Ninguém, felizmente.',cerebral:'Nenhum caso relevante.',grand:'Todas se comportam diante de mim.'})};});
            add('Segunda Autoridade','sa:style','Como você decide as coisas no meu lugar?',()=>({text:T(m,{harsh:'Rápido e com firmeza. Quem hesita perde o Império.',gentle:'Penso primeiro nas Gems. Depois no resto.',cerebral:'Pesando custo e benefício em cada caso.',grand:'Como você decidiria, só que com mais estilo.'})+' '+(window.GempireDiscipline?'Nas punições, eu '+GempireDiscipline.styleOf(m).label+'.':'')+' Postura atual: '+SA.STANCES[SA.stance()].label.toLowerCase()+'.'}));
        }else if(sec){
            add('Sobre a Corte','sa:opinion','O que acha da Segunda Autoridade, '+sec.name+'?',()=>{const r=rel(m.id,sec.id),hits=(window.GempireDiscipline?GempireDiscipline.log():[]).filter(e=>e.byId===sec.id&&e.targetId===m.id).length;
                return {text:(hits?T(m,{harsh:'Ela já me puniu '+hits+' vez(es). Não esqueço.',gentle:'Ela me puniu '+hits+' vez(es)... dói.',cerebral:'Punições dela contra mim: '+hits+'.',grand:'Ela ousou me punir '+hits+' vez(es).'})+' ':'')+(r>=30?T(m,{harsh:'Mas ela é competente.',gentle:'Mesmo assim, gosto dela.',cerebral:'Ainda assim, a escolha foi boa.',grand:'Tem lá seu brilho.'}):r<=-30?T(m,{harsh:'Ela não merece o cargo.',gentle:'Não me sinto segura com ela no comando.',cerebral:'Escolha questionável.',grand:'Aquele posto deveria ser meu.'}):T(m,{harsh:'Serve.',gentle:'Ainda estou me acostumando.',cerebral:'Desempenho aceitável.',grand:'Aceitável.'}))};});
        }
        // Colônias.
        Object.values(PLANETS).filter(p=>p.colonized).forEach(p=>add('Sobre os mundos','planet:'+p.id,'O que você sabe de '+p.shortName+'?',()=>({text:opinionOfPlanet(m,p)+T(m,{harsh:'Situação: ',gentle:'Pelo que sei: ',cerebral:'Dados: ',grand:'Em resumo: '})+planetFacts(p)+'.'})));
        // Outras Diamantes.
        matriarchs().filter(o=>o!==m).forEach(o=>add('Sobre a Corte','dia:'+o.id,'O que você acha de '+o.name+'?',()=>{const r=rel(m.id,o.id),w=relWord(r);
            return {text:r>=50?T(m,{harsh:o.name+' é das poucas em quem confio a minha retaguarda.',gentle:'Adoro '+o.name+'. Ela é uma amiga de verdade.',cerebral:o.name+' é competente e confiável.',grand:o.name+' tem um brilho que complementa o meu.'}):r>=20?T(m,{harsh:o.name+'? Serve bem.',gentle:'Gosto de '+o.name+'.',cerebral:'Colaboração produtiva com '+o.name+'.',grand:o.name+' é agradável.'}):r>-20?T(m,{harsh:o.name+'? Não penso muito nela.',gentle:'Não conheço '+o.name+' tão bem.',cerebral:'Relação neutra com '+o.name+'.',grand:o.name+'? Indiferente.'}):T(m,{harsh:o.name+' passou dos limites mais de uma vez.',gentle:'Não me dou bem com '+o.name+'... dói admitir.',cerebral:o.name+' atrapalha. Relação '+w+'.',grand:o.name+' cobiça o que é meu.'})+' ('+w+')'};}));
        add('Sobre a Corte','court','O que a Corte diz de mim?',()=>{const ms=matriarchs().filter(o=>o!==m);const avg=ms.length?ms.reduce((a,o)=>a+o.loyalty,0)/ms.length:m.loyalty;
            return {text:avg>=65?T(m,{harsh:'Que você manda bem. Ninguém ousa discordar em voz alta.',gentle:'Que você é amada, a maioria das vezes.',cerebral:'Lealdade média da Corte: '+Math.round(avg)+'%. Boa.',grand:'Que sua luz ainda ofusca as nossas.'}):avg>=45?T(m,{harsh:'Que você hesita às vezes.',gentle:'Há quem esteja insatisfeita.',cerebral:'Média de '+Math.round(avg)+'%. Há sussurros.',grand:'Há murmúrios nos salões.'}):T(m,{harsh:'Que você está perdendo o controle.',gentle:'Algumas estão com raiva... tome cuidado.',cerebral:'Média de '+Math.round(avg)+'%. Risco de cisão.',grand:'Que o trono anda vacilante. Eu não diria isso. Mas dizem.'})};});
        // Guerra, rebeldes e leis.
        const wars=window.GempireWar?GempireWar._w().active:[];wars.forEach(w=>add('Guerra e ordem','war:'+w.id,'Como você vê a '+w.title.toLowerCase()+'?',()=>({text:(w.front>=60?T(m,{harsh:'Estamos ganhando. Frente em '+Math.round(w.front)+'%. Mais um empurrão.',gentle:'Estamos vencendo, mas a que custo?',cerebral:'Frente em '+Math.round(w.front)+'%. Tendência favorável.',grand:'A vitória já tem o meu brilho.'}):w.front>=40?T(m,{harsh:'Empate. Precisamos de mais força.',gentle:'Ninguém está vencendo. Só perdendo Gems.',cerebral:'Equilíbrio instável em '+Math.round(w.front)+'%.',grand:'Um impasse indigno de nós.'}):T(m,{harsh:'Estamos perdendo. Me dê o comando.',gentle:'Está indo mal... tenho medo.',cerebral:'Frente em '+Math.round(w.front)+'%. Cenário desfavorável.',grand:'Uma humilhação em curso.'}))+' Baixas: '+w.losses.poofed+' poofadas, '+w.losses.shattered+' estilhaçadas.'})));
        add('Guerra e ordem','rebels','O que você pensa das rebeldes?',()=>{const tot=Object.values(PLANETS).filter(p=>p.colonized&&p.resistance).reduce((a,p)=>a+(Number(p.resistance.members)||0),0);
            return {text:tot?T(m,{harsh:'Traidoras. '+tot+' delas no Império. Esmagaria todas.',gentle:'São Gems que sofreram demais. '+tot+' delas... queria ouvir o que querem.',cerebral:tot+' rebeldes. Um sintoma, não a doença.',grand:tot+' Gems que preferiram a sombra ao brilho. Que desperdício.'}):T(m,{harsh:'Não há rebeldes agora. Que continue assim.',gentle:'Hoje não há rebeldes. Espero que ninguém precise chegar a esse ponto.',cerebral:'Zero rebeldes ativas. Situação ideal, e frágil.',grand:'Nenhuma rebelde. O brilho do Império basta.'})};});
        add('Guerra e ordem','fusionLaw','O que pensa da lei de fusão?',()=>({text:T(m,{harsh:'Só Rubis e Topázios. Correto. Fusão é para guerra, não para capricho.',gentle:'Às vezes acho dura demais. Algumas fusões são por amor...',cerebral:'Funciona para a disciplina. Gera custo emocional mensurável.',grand:'Fusões entre castas são deselegantes. A lei está certa.'})}));
        add('Guerra e ordem','offcolors','E das off-colors?',()=>({text:T(m,{harsh:'Defeitos. Devem ser recicladas.',gentle:'Elas não escolheram nascer assim.',cerebral:'Algumas são úteis. A política atual deveria considerar isso.',grand:'Imperfeitas. Mas até a imperfeição pode ter seu charme.'})}));
        if(window.GempireTalk)try{GempireTalk.asks(m,add);}catch(e){console.warn(e);}
        return list;
    }

    // ------------------------------------------------------------ ordens diretas
    function obeys(m,weight){const t=toneOf(m),base=(Number(m.obedience)||0)*.6+(Number(m.loyalty)||0)*.4+(t==='harsh'?5:0)-(weight||0);return Math.random()*100<base;}
    function ORDERS(m){
        const list=[],p=governed(m);const add=(id,label,weight,fx,ok,run)=>list.push({id,label,weight,fx,ok,run});
        add('grant','Concedo a você mais autonomia.',-100,{autonomy:10,loyalty:3,trust:2},T(m,{harsh:'Bom. Vou usá-la bem.',gentle:'Obrigada pela confiança!',cerebral:'Autonomia ampliada. Eficiência também.',grand:'Era hora.'}));
        add('limit','Suas decisões passam por mim a partir de agora.',25,{autonomy:-10,obedience:4,loyalty:-3,tension:3},T(m,{harsh:'Como ordenar.',gentle:'Tudo bem... vou consultar você.',cerebral:'Fluxo de aprovação ajustado.',grand:'Que seja. Com relutância.'}));
        matriarchs().filter(o=>o!==m&&rel(m.id,o.id)<0).forEach(o=>add('peace:'+o.id,'Faça as pazes com '+o.name+'.',15,{relation:{id:o.id,d:12},tension:2},T(m,{harsh:'Farei. Contra a vontade.',gentle:'Vou tentar com '+o.name+'.',cerebral:'Trégua com '+o.name+' iniciada.',grand:'Farei as pazes. Com cerimônia.'})));
        if(p){add('calm','Pacifique '+p.shortName+' sem violência.',10,{planet:{p,relief:10,rebels:-2,label:'Ordem de pacificar'}},T(m,{harsh:'Sem violência. Difícil, mas farei.',gentle:'Era o que eu queria fazer!',cerebral:'Abordagem branda em execução.',grand:'Com graça, então.'}));
            add('crush','Esmague a dissidência em '+p.shortName+'.',toneOf(m)==='gentle'?35:5,{planet:{p,relief:14,rebels:4,label:'Ordem de esmagar'},friendship:toneOf(m)==='gentle'?-3:0},T(m,{harsh:'Com prazer.',gentle:'Eu... farei. Não me peça para gostar.',cerebral:'Repressão em curso. Efeito colateral previsto.',grand:'Rigor elegante, prometo.'}));}
        if(window.GempireTreasury&&GempireTreasury.projectOf(m.id))add('stopSpend','Pare de gastar o tesouro.',20,{tension:2},T(m,{harsh:'Projeto encerrado.',gentle:'Tudo bem, eu paro.',cerebral:'Projeto cancelado.',grand:'Que pena. Era magnífico.'}),()=>GempireTreasury.cancel(m.id));
        REWARDS.forEach(r=>{if(!r.ok(m))list.push({id:'rw:'+r.id,label:r.label+'.',reward:r});});
        SANCTIONS.forEach(x=>list.push({id:'pn:'+x.id,label:'Punir: '+x.label.toLowerCase()+'.',sanction:x,blocked:x.ok(m)}));
        const SA=window.GempireSecond,sec=SA&&SA.current();
        if(sec===m){
            [['lenient','Seja mais branda nas punições.'],['strict','Seja mais firme nas punições.'],['consult','Consulte-me antes de punir alguém.'],['own','Use o seu julgamento.']].filter(([k])=>SA.stance()!==k).forEach(([k,l])=>list.push({id:'sa:'+k,label:l,weight:k==='lenient'&&toneOf(m)==='harsh'?20:k==='strict'&&toneOf(m)==='gentle'?20:5,fx:{},ok:'',run:()=>SA.stance(k),silent:true}));
            list.push({id:'sa:revoke',label:'Revogo seu cargo de Segunda Autoridade.',weight:-100,fx:{},ok:T(m,{harsh:'Como queira.',gentle:'Entendo...',cerebral:'Registrado.',grand:'Que pena para a Corte.'}),run:()=>SA.dismiss()});
        }else if(SA&&m.courtStatus==='court')list.push({id:'sa:appoint',label:'Nomeio você minha Segunda Autoridade.',weight:-100,fx:{},ok:T(m,{harsh:'Aceito. Ninguém vai sair da linha.',gentle:'Eu? Vou dar o meu melhor.',cerebral:'Cargo aceito.',grand:'Finalmente.'}),run:()=>SA.appoint(m.id)});
        add('gift','Aceite este presente (40 de essência).',-100,{essence:40,friendship:4,loyalty:3},T(m,{harsh:'Hm. Obrigada.',gentle:'Para mim? Obrigada!',cerebral:'Recurso recebido com gratidão.',grand:'Um presente digno.'}));
        return list;
    }
    function orderNode(m,o){
        // Ela pode recusar: obediência e lealdade decidem.
        if(o.weight<=-100||obeys(m,o.weight))return {done:true};
        return {text:T(m,{harsh:'Não. Não concordo com isso.',gentle:'Eu... prefiro não fazer isso. Por favor, entenda.',cerebral:'Discordo da ordem. Os custos superam os ganhos.',grand:'Recuso. Não é digno de mim.'}),choices:[
            {label:'É uma ordem. Cumpra.',run:true,fx:{obedience:4,loyalty:-4,tension:6},reply:T(m,{harsh:'...Cumprirei.',gentle:'Está bem. Vou cumprir.',cerebral:'Executando sob protesto.',grand:'Como queira. Fica registrado meu desagrado.'})},
            {label:'Me convença do contrário.',fx:{respect:2,trust:2},reply:T(m,{harsh:'Força não se pede, se impõe. Fazer isso agora nos enfraquece.',gentle:'As Gems sentiriam. Eu sentiria.',cerebral:'Os números indicam um custo maior que o benefício.',grand:'Não combina com a imagem que construímos.'}),sub:true},
            {label:'Tudo bem, esqueça.',fx:{friendship:1,respect:-1,tension:-2},reply:T(m,{harsh:'Bom.',gentle:'Obrigada.',cerebral:'Ordem retirada.',grand:'Sábio.'})}],
            freeText:t=>{const s=norm(t);if(/ordem|cumpra|obedec|agora|faca/.test(s))return 0;if(/por que|porque|convenca|explique/.test(s))return 1;if(/esquec|tudo bem|deixa/.test(s))return 2;return null;}};
    }

    // ------------------------------------------------------------ punições e recompensas de verdade (as mesmas da Corte)
    function pearlsAssigned(m){const t='matriarch_'+m.id,list=[state.founding];Object.values(PLANETS).forEach(p=>{if(p.colonized&&p.economy&&p.economy.founding&&p.economy.founding!==state.founding)list.push(p.economy.founding);});return list.filter(Boolean).reduce((a,f)=>a+(f.assignedPearls||[]).filter(x=>x&&x.targetId===t).length,0);}
    const SANCTIONS=[
        {id:'pearl',label:'Retirar a Pérola dela',re:/perola/,ok:m=>pearlsAssigned(m)>0?'':'Ela não tem Pérola designada',run:id=>GempireCourt.pearl(id),snap:m=>m.pearlRevoked,
            fear:m=>T(m,{harsh:'Minha Pérola? Faça. Eu não dependo dela.',gentle:'A minha Pérola...? Por favor, não.',cerebral:'Sem a Pérola, minha rotina perde eficiência. Você sabe disso.',grand:'Tirar minha Pérola?! Diante de toda a Corte? Você não ousaria.'})},
        {id:'isolate',label:'Isolá-la da Corte por 10 minutos',re:/(isol|afast\w* da corte|bani\w* da corte|fora da corte|sozinha)/,ok:m=>m.courtStatus==='court'&&!(Number(m.isolatedUntil)>now())?'':'Ela já está isolada ou fora da Corte',run:id=>GempireCourt.isolate(id),snap:m=>Number(m.isolatedUntil)||0,
            fear:m=>T(m,{harsh:'Isolada? Fico em silêncio, mas não esqueço.',gentle:'Sozinha... de novo? Não, por favor.',cerebral:'Isolamento corta minha influência nos votos. Entendido o recado.',grand:'Esconder-me da Corte? Seria um crime contra o salão.'})},
        {id:'demote',label:'Rebaixá-la na hierarquia',re:/(rebaix|hierarquia|ultima da fila|demot|posto|abaixo de)/,ok:m=>matriarchs().indexOf(m)===matriarchs().length-1?'Ela já está na posição mais baixa':'',run:id=>GempireCourt.demote(id),snap:m=>matriarchs().indexOf(m),
            fear:m=>T(m,{harsh:'Do fundo também se luta.',gentle:'Eu fiz algo tão errado assim?',cerebral:'Rebaixamento reduz minha autoridade formal. Estou ciente.',grand:'Eu, abaixo delas? Inaceitável.'})},
        {id:'colony',label:'Tomar a colônia que ela governa',re:/((tir|retir|tom|perd|confisc)\w*.*(colonia|planeta|governo|mundo))|((colonia|governo|planeta).*(tir|retir|tom|confisc))/,ok:m=>governed(m)?'':'Ela não governa nenhuma colônia',run:id=>GempireCourt.takeColony(id),snap:m=>governed(m)?governed(m).id:null,
            fear:m=>{const p=governed(m);return T(m,{harsh:(p?p.shortName:'Minha colônia')+' é minha por mérito. Tente.',gentle:'Não... as Gems de '+(p?p.shortName:'lá')+' confiam em mim.',cerebral:'Perder '+(p?p.shortName:'a colônia')+' desfaz meses de trabalho.',grand:'Arrancar meu mundo de mim? Que escândalo.'});}},
        {id:'kinesis',label:'Ataque de cinese',re:/(cinese|kinesis|te poofar|vou te poofar)/,ok:m=>m.courtStatus==='court'?'':'Ela não está na Corte',run:id=>GempireCourt.kinesis(id),snap:m=>m.courtStatus+'|'+Math.round(m.loyalty),
            fear:m=>T(m,{harsh:'Use sua cinese. Eu me reformo.',gentle:'Você... me atacaria? A mim?',cerebral:'Cinese contra uma Diamante. Um precedente perigoso.',grand:'Erguer a mão contra mim? Toda a Corte verá.'})},
        {id:'bubble',label:'Embolhá-la',re:/(embolh|bolha)/,ok:m=>m.courtStatus==='court'?'':'Ela não está na Corte',run:id=>GempireCourt.punish(id),snap:m=>m.courtStatus+'|'+Math.round(m.loyalty),
            fear:m=>T(m,{harsh:'Tente me embolhar. Vai precisar de mais que uma bolha.',gentle:'Uma bolha...? Por favor, não.',cerebral:'Embolhamento é irreversível sem sua vontade. Estou ouvindo.',grand:'Uma Diamante numa bolha? Que fim indigno.'})}
    ];
    const REWARDS=[
        {id:'returnPearl',label:'Devolver a Pérola dela',re:/(devolv\w*.*perola|perola.*(de volta|devolv))/,ok:m=>m.pearlRevoked?'':'A Pérola dela não foi retirada',run:id=>GempireCourt.returnPearl(id),snap:m=>m.pearlRevoked,
            happy:m=>T(m,{harsh:'Bom. Ela fazia falta.',gentle:'Obrigada! Senti tanta falta dela.',cerebral:'Rotina restabelecida. Obrigada.',grand:'Assim é que deve ser.'})}
    ];
    // Executa de fato e conta o que aconteceu.
    function enforce(m,s){
        const block=s.ok(m);if(block)return {text:null,chips:['Não foi possível: '+block.toLowerCase()],failed:true};
        const before=s.snap(m),speech=m.currentSpeech,tick=(typeof state!=='undefined'?state.statusTicker:'');
        try{s.run(m.id);}catch(e){console.warn(e);}
        const mm=byId(m.id)||m,changed=s.snap(mm)!==before;
        if(!changed)return {text:null,failed:true,chips:['Não foi possível aplicar agora: '+(document.getElementById('status-ticker')?.textContent||'veja o aviso da Corte').trim().slice(0,90)]};
        const line=mm.currentSpeech!==speech?mm.currentSpeech:null;
        return {text:line,chips:['Aplicado de verdade: '+s.label],gone:!['court','mission'].includes(mm.courtStatus)};
    }
    function sanctionNode(m,s,mode){
        if(mode==='do'){const r=enforce(m,s);return {text:r.failed?null:(r.text||T(m,{harsh:'...Feito.',gentle:'...',cerebral:'Registrado.',grand:'Que seja.'})),chips:r.chips,gone:r.gone};}
        const block=s.ok(m);if(block){const self={pearl:'eu nem tenho uma Pérola',isolate:'eu já estou longe da Corte',demote:'eu já estou no fim da hierarquia',colony:'eu nem governo uma colônia',kinesis:'eu nem estou na Corte agora',bubble:'eu nem estou na Corte agora'}[s.id]||block.toLowerCase();return {text:T(m,{harsh:'Ameaça vazia: ',gentle:'Mas... ',cerebral:'Ameaça inaplicável: ',grand:'Que ameaça curiosa: '})+self+'.',fx:{tension:1}};}
        return {text:s.fear(m),fx0:saidOnce(m,'threat:'+s.id)?{obedience:3,tension:4,loyalty:-2}:null,choices:[
            {label:'Cumprir agora: '+s.label.toLowerCase()+'.',enforce:s},
            {label:'Fica como aviso. Na próxima, eu cumpro.',fx:{obedience:2,tension:2},reply:T(m,{harsh:'Aviso recebido.',gentle:'Entendi. Não vai precisar.',cerebral:'Aviso registrado.',grand:'Anotado. Com desagrado.'})},
            {label:'Retiro o que disse.',fx:{tension:-3,loyalty:1,obedience:-1},reply:T(m,{harsh:'Melhor assim.',gentle:'Obrigada...',cerebral:'Ameaça retirada.',grand:'Sábia decisão.'})}],
            freeText:t=>{const x=norm(t);if(/(cumpr|agora|faco|vou fazer|esta feito|feito)/.test(x))return 0;if(/(aviso|proxima|cuidado)/.test(x))return 1;if(/(retiro|desculp|esquec|nao vou)/.test(x))return 2;return null;}};
    }
    function sanctionFromText(m,s){
        const S=SANCTIONS.find(x=>x.re.test(s)),R=REWARDS.find(x=>x.re.test(s));
        if(R&&/(devolv|de volta|restituo|pode ter)/.test(s)){const r=enforce(m,R);return {text:r.failed?null:R.happy(m),chips0:r.chips};}
        if(!S)return null;
        if(!/(retir|\btir|\btom|confisc|isol|afast|bani|rebaix|demot|\bperd|\bvou\b|\bvai\b|\bsera\b|merec|poderia|posso|cuidado|castig|puni|embolh|poof|cinese|considere|decidi|\bfique\b|\bficara\b)/.test(s)||/^(por que|porque|como|o que|qual)\b/.test(s))return null;
        // "vou retirar", "se você...", "posso" = ameaça; "retiro", "está isolada", "perdeu" = decisão tomada.
        const threat=/(\bvou\b|\bse (voce|vc)\b|\bposso\b|\bcuidado\b|\bou eu\b|\bpensando em\b|\bmereceria\b|\bpoderia\b)/.test(s);
        const decided=/(\bretiro\b|\btiro\b|\bconfisco\b|\btomo\b|\bestou (retirando|tirando|tomando)|\besta (isolada|rebaixada|embolhada)|\bperdeu\b|\bconsidere\b|\bdecidi\b|\bvoce sera\b|\bembolho\b|\bisolo\b|\brebaixo\b)/.test(s);
        return sanctionNode(m,S,decided&&!threat?'do':'threat');
    }
    // ------------------------------------------------------------ fala livre
    function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();}
    const SAID_CD=3*MIN;
    function saidOnce(m,kind){const d=D(),k=m.id+'|say|'+kind,ok=(Number(d.cd[k])||0)<=now();if(ok)d.cd[k]=now()+SAID_CD;return ok;}
    function freeSpeech(m,raw){
        const s=norm(raw);if(!s)return null;
        const sc=sanctionFromText(m,s);if(sc)return sc;
        if(window.GempireTalk){const tk=GempireTalk.free(m,s,raw);if(tk)return tk;}
        // Nomes e planetas citados viram perguntas.
        const asks=ASK(m);
        const o=matriarchs().find(x=>x!==m&&s.includes(norm(x.name)));if(o){const q=asks.find(a=>a.id==='dia:'+o.id);if(q)return q.fn();}
        const pl=Object.values(PLANETS).filter(p=>p.colonized).find(p=>s.includes(norm(p.shortName))||s.includes(norm(p.name)));if(pl){const q=asks.find(a=>a.id==='planet:'+pl.id);if(q)return q.fn();}
        const R=(re,id)=>re.test(s)?asks.find(a=>a.id===id):null;
        const q=R(/(leal|me trair|trairia|confia em mim)/,'loyal')||R(/(o que (voce )?(acha|pensa) de mim|gosta de mim)/,'me')||R(/(medo|teme|receio|preocupa)/,'fear')||R(/(o que (voce )?quer|deseja|ambic|sonho)/,'want')||R(/(escolta|topazio|guarda|segura)/,'escort')||R(/(tesouro|tecnologia|gastando|projeto)/,'treasury')||R(/(ultima conversa|lembra)/,'lastTalk')||R(/(promess)/,'promises')||R(/(corte diz|falam de mim|dizem de mim)/,'court')||R(/(rebeld|revolt|insurg)/,'rebels')||R(/(fusao|fundir)/,'fusionLaw')||R(/(off.?color|defeituos)/,'offcolors');
        if(q)return q.fn();
        if(/relatorio|o que (voce )?(tem|andou) feito|prest\w* contas/.test(s)){const qq=asks.find(a=>a.id===(/complet|tudo|sem omiss/.test(s)?'sa:full':'sa:report'));if(qq)return qq.fn();}
        if(/guerra|batalha|frente/.test(s)){const w=asks.find(a=>a.id.startsWith('war:'));if(w)return w.fn();return {text:T(m,{harsh:'Não há guerra agora. Infelizmente.',gentle:'Não estamos em guerra, graças às estrelas.',cerebral:'Nenhum conflito ativo.',grand:'Paz. Entediante, mas elegante.'})};}
        if(/autonom|liberdade|independ/.test(s))return {text:T(m,{harsh:'Autonomia em '+Math.round(m.autonomy)+'%. Quero mais.',gentle:'Tenho '+Math.round(m.autonomy)+'% de autonomia. Às vezes queria um pouco mais.',cerebral:'Autonomia atual: '+Math.round(m.autonomy)+'%.',grand:'Minha liberdade? '+Math.round(m.autonomy)+'%. Pouco para quem brilha como eu.'}),node:{choices:[{label:'Concedo mais autonomia.',fx:{autonomy:10,loyalty:3,trust:2},reply:T(m,{harsh:'Bom.',gentle:'Obrigada!',cerebral:'Ampliada.',grand:'Era hora.'})},{label:'Por ora, não.',fx:{respect:1},next:'whyNot',nextData:{wants:'autonomy'}}]}};
        if(/^(oi|ola|bom dia|boa tarde|boa noite|saudacoes|salve|hey)\b/.test(s))return {text:T(m,{harsh:'Diga.',gentle:'Oi! Que bom ver você.',cerebral:'Saudações. Em que posso ajudar?',grand:'Você me procurou. Encantador.'}),fx:saidOnce(m,'greet')?{friendship:1}:null};
        if(/(como (voce )?(esta|vai|anda|se sente)|tudo bem)/.test(s))return TOPICS.mood.start(m);
        if(/(desculp|perdao|perdoe|sinto muito|me perdoa)/.test(s))return {text:(Number(m.grievances)||0)>0||bond(m).tension>30||(Number(D().cd[m.id+'|say|insult'])||0)>now()||(Number(D().cd[m.id+'|say|threat'])||0)>now()?T(m,{harsh:'Desculpas aceitas. Não repita.',gentle:'Obrigada por dizer isso. Eu precisava ouvir.',cerebral:'Pedido registrado e aceito.',grand:'Perdoada. Com generosidade.'}):T(m,{harsh:'Pelo quê?',gentle:'Não precisa se desculpar comigo.',cerebral:'Não identifiquei a falha.',grand:'Desculpas sem motivo? Curioso.'}),fx:saidOnce(m,'sorry')?{tension:-6,grievances:(Number(m.grievances)||0)>0?-1:0,loyalty:2,obedience:-1}:null};
        if(/(amo voce|te amo|adoro voce|gosto (muito )?de voce|minha querida|sinto sua falta|voce e especial)/.test(s))return {text:T(m,{harsh:'...Não diga essas coisas em voz alta. Mas obrigada.',gentle:'Eu também gosto muito de você.',cerebral:'Afeto recebido. Retribuído, inclusive.',grand:'Claro que sim. Mas é bom ouvir.'}),fx:saidOnce(m,'affection')?{friendship:5,trust:2,tension:-3}:null};
        if(/(orgulh|parabens|bom trabalho|excelente|brilhante|incrivel|admiro|obrigad|muito bem)/.test(s))return {text:T(m,{harsh:'Fiz o que precisava. Mas aceito.',gentle:'Você acha mesmo? Obrigada!',cerebral:'Reconhecimento registrado com satisfação.',grand:'Eu sei. Mas continue.'}),fx:saidOnce(m,'praise')?{friendship:3,loyalty:2,respect:1}:null};
        if(/(estilhac|embolh|destruir voce|vai pagar|te punir|castig|exilar|te mato|vou acabar com voce)/.test(s)){D().cd[m.id+'|say|threat']=now()+SAID_CD;return Object.assign(TOPICS.threatAfter.start(m),{fx0:{obedience:6,loyalty:-8,tension:10,grievances:1}});}
        if(/(inutil|idiota|fraca|patetica|decepcao|vergonha|burra|incompetente|lixo|estupida|ridicula)/.test(s)){const again=!saidOnce(m,'insult');D().cd[m.id+'|say|insult']=now()+SAID_CD;return {text:again?T(m,{harsh:'De novo? Agora é pessoal.',gentle:'Por que você continua me machucando?',cerebral:'Insulto repetido. Registrado como padrão.',grand:'Duas vezes? Não esquecerei.'}):T(m,{harsh:'Repita isso e veremos quem é fraca.',gentle:'...Isso foi cruel.',cerebral:'Insulto registrado. Desnecessário.',grand:'Como ousa?'}),fx:{friendship:-5,loyalty:-5,tension:8,grievances:again?1:0,respect:toneOf(m)==='harsh'?-2:0}};}
        if(/^(ordeno|obedeca|exijo|voce vai|quero que voce|faca )/.test(s))return {text:T(m,{harsh:'Diga exatamente o quê. Na aba Ordens.',gentle:'O que você quer que eu faça? Escolha em Ordens, por favor.',cerebral:'Especifique a ordem (aba Ordens).',grand:'Uma ordem? Seja específica (aba Ordens).'}),tab:'orders'};
        if(/^(sim|claro|com certeza|isso|exato)\b/.test(s))return {text:T(m,{harsh:'Bom.',gentle:'Que bom!',cerebral:'Confirmado.',grand:'Naturalmente.'})};
        if(/^(nao|nunca|jamais)\b/.test(s))return {text:T(m,{harsh:'Hm. Anotado.',gentle:'Ah... tudo bem.',cerebral:'Negativa registrada.',grand:'Que pena.'})};
        if(window.GempireTalk2){const lt=GempireTalk2.late(m,s,raw);if(lt)return lt;}
        if(/\?$/.test(String(raw).trim()))return {text:T(m,{harsh:'Não sei responder isso. Pergunte algo que eu saiba.',gentle:'Hm... não sei bem. Pode perguntar de outro jeito?',cerebral:'Pergunta fora do meu conhecimento. Reformule.',grand:'Que pergunta curiosa. Não tenho resposta.'}),hint:true};
        return {text:T(m,{harsh:'Hm.',gentle:'Entendo... continue.',cerebral:'Interessante. Elabore.',grand:'Ah, é?'}),fx:saidOnce(m,'chat')?{friendship:1}:null,hint:true};
    }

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
            else if(pr.kind==='grant'){const p=governed(m),stable=!p||(!colonyTrouble(p)&&(Number(p.dissent)||0)<=35);done=pr.wants==='autonomy'?(Number(m.autonomy)||0)>=(Number(pr.aut)||0)+10:pr.wants==='govern'?!!governed(m):(state.aristocracy?.balls||[]).some(b=>Number(b.at)>pr.at&&(b.attendees||[]).includes(m.id));if(done&&!stable&&/estável/.test(pr.text))done=false;}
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
        session={mid,log:[],node:null,topic:null,pendingId:pendingId||null,tab:'talk'};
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
        session.log.push({who:'me',text:c.label});runChoice(m,c);
    }
    function runChoice(m,c){
        if(c.enforce){const r=enforce(m,c.enforce);if(!r.failed&&r.text)session.log.push({who:'her',text:r.text});session.log.push({who:'chips',chips:r.chips});remember(m,'Punição',c.enforce.label,r.text||'');session.node=null;render();refreshHUD();return;}
        const chips=apply(m,c.fx);if(c.after)c.after();
        if(c.run&&session.pendingOrder){const o=session.pendingOrder;chips.push(...apply(m,o.fx));if(o.run)try{o.run();}catch(e){}session.pendingOrder=null;}
        if(c.drop)session.pendingOrder=null;
        if(c.promise){promise(m,c.promise.kind,{rid:c.promise.rid,base:Number(governed(m)?.dissent)||100,wants:c.promise.wants,aut:Number(m.autonomy)||0},c.promise.minutes,c.promise.text);chips.push('Promessa: '+c.promise.text+' ('+c.promise.minutes+' min)');}
        if(c.next){session.log.push({who:'chips',chips});const nt=TOPICS[c.next];session.node=nt.start.call(nt,m,c.nextData||{});session.log.push({who:'her',text:session.node.text});render();return;}
        if(c.reply){session.log.push({who:'her',text:c.reply});if(C())C().say(m,c.reply);}
        session.log.push({who:'chips',chips});
        remember(m,session.title||'Conversa',c.label,c.reply||'');
        if(session.pendingId){const d=D();d.pending=d.pending.filter(x=>x.id!==session.pendingId);session.pendingId=null;}
        if(C())C().log('Conversa com '+m.name+': '+(session.title||'')+'.',chips.join(' · '),m.colorHex);
        // Ela argumentou contra uma ordem: você decide.
        if(c.sub&&session.pendingOrder){session.node={choices:[
            {label:'Mesmo assim, cumpra.',run:true,fx:{obedience:3,loyalty:-3,tension:4},reply:T(m,{harsh:'...Cumprirei.',gentle:'Tá. Vou fazer.',cerebral:'Executando, sob protesto.',grand:'Como queira.'})},
            {label:'Você tem razão. Esqueça.',drop:true,fx:{friendship:2,trust:2,respect:1},reply:T(m,{harsh:'Bom senso. Raro.',gentle:'Obrigada por me ouvir.',cerebral:'Decisão racional.',grand:'Sábio.'})}],
            freeText:t=>{const x=norm(t);if(/cumpra|mesmo assim|ordem|faca/.test(x))return 0;if(/razao|esquec|tudo bem|deixa/.test(x))return 1;return null;}};render();refreshHUD();return;}
        // Sem beco sem saída: se ela fez uma pergunta, você pode responder.
        if(c.reply&&/\?\s*$/.test(c.reply)){session.node=answerNode(m,c.reply);render();refreshHUD();return;}
        session.node=null;session.topic=null;render();refreshHUD();
    }
    function handleResult(m,res,title){
        if(!res)return;
        if(res.fx0)session.log.push({who:'chips',chips:apply(m,res.fx0)});
        if(res.chips0&&res.chips0.length)session.log.push({who:'chips',chips:res.chips0});
        if(res.text){session.log.push({who:'her',text:res.text});if(C())C().say(m,res.text);}
        if(Array.isArray(res.lines))res.lines.forEach(t=>session.log.push({who:'her',text:t}));
        const chips=apply(m,res.fx).concat(res.chips||[]);if(chips.length)session.log.push({who:'chips',chips});
        if(res.gone){session.log.push({who:'chips',chips:[m.name+' não pode mais conversar agora.']});session.node=null;render();refreshHUD();return;}
        if(res.tab)session.tab=res.tab;
        if(res.choices){session.node=res;session.title=title||session.title;}
        else if(res.node){session.node={text:null,choices:res.node.choices,freeText:res.node.freeText};session.title=title||session.title;}
        else session.node=null;
        if(res.hint)session.log.push({who:'chips',chips:['Dica: pergunte sobre ela, outra Diamante ou um planeta pelo nome; elogie, peça desculpas, dê ordens…']});
        // Só guarda na memória dela o que teve efeito (conversa à toa não empurra as lembranças importantes).
        if(title&&(chips.length||res.choices||res.node||res.fx0||res.chips0))remember(m,title,res.said||'—',res.text||'');
        render();refreshHUD();
    }
    function ask(id){
        if(!session)return;const m=byId(session.mid);if(!m)return;const q=ASK(m).find(a=>a.id===id);if(!q)return;
        session.log.push({who:'me',text:q.label});session.title='Pergunta: '+q.label;handleResult(m,q.fn(),null);
    }
    function order(id){
        if(!session)return;const m=byId(session.mid);if(!m)return;const o=ORDERS(m).find(x=>x.id===id);if(!o)return;
        if(o.sanction||o.reward){session.log.push({who:'me',text:o.label});session.title=o.label;const r=enforce(m,o.sanction||o.reward);
            const txt=r.failed?null:(o.reward?o.reward.happy(m):r.text);if(txt)session.log.push({who:'her',text:txt});session.log.push({who:'chips',chips:r.chips});remember(m,o.sanction?'Punição':'Recompensa',o.label,txt||'');
            if(r.gone)session.log.push({who:'chips',chips:[m.name+' não pode mais conversar agora.']});session.node=null;render();refreshHUD();return;}
        const block=can(o.fx);if(block){notify(block+'.',true);return;}
        session.log.push({who:'me',text:o.label});session.title='Ordem: '+o.label;
        const r=orderNode(m,o);
        if(r.done){const chips=apply(m,o.fx);const sp0=m.currentSpeech;if(o.run)try{o.run();}catch(e){}const okText=o.silent?(m.currentSpeech!==sp0?m.currentSpeech:'Entendido.'):o.ok;session.log.push({who:'her',text:okText});if(C())C().say(m,o.ok);session.log.push({who:'chips',chips});remember(m,'Ordem',o.label,o.ok);if(C())C().log('Ordem a '+m.name+': '+o.label,chips.join(' · '),m.colorHex);session.node=null;render();refreshHUD();return;}
        session.pendingOrder=o;session.node=r;session.log.push({who:'her',text:r.text});render();
    }
    function say(text){
        if(!session)return;const m=byId(session.mid);if(!m)return;const t=String(text||'').trim().slice(0,240);if(!t)return;
        session.focusInput=true;session.log.push({who:'me',text:t});
        if(session.node&&session.node.freeText){
            const r=session.node.freeText(t);
            if(typeof r==='number'&&session.node.choices[r]){const c=session.node.choices[r];const block=can(c.fx);if(block){session.log.push({who:'her',text:block+'.'});render();return;}runChoice(m,c);return;}
            if(r&&typeof r==='object'){runChoice(m,r);return;}
            // Não é uma resposta ao que ela perguntou: vira uma fala nova.
        }
        session.node=null;const fr=freeSpeech(m,t);if(fr)fr.said='“'+t.slice(0,60)+'”';handleResult(m,fr,'Conversa livre');
    }
    function tab(id){if(!session)return;session.tab=id;render();}
    function present(mid,lines,title){open(mid);if(!session)return;const m=byId(mid);(lines||[]).forEach(t=>session.log.push({who:'her',text:t}));if(m)remember(m,title||'Relatório','—',(lines||[]).join(' '));render();}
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
        session.log.forEach(l=>{if(l.who==='chips'){if(l.chips&&l.chips.length)h+='<div class="dlg-chips">'+l.chips.map(c=>{const bad=/tensão|queixa/.test(c);const up=/^\+/.test(c),down=/^−|^-/.test(c);const cls=(up&&!bad)||(down&&bad)||/cumpri|Promessa/.test(c)?'up':(down&&!bad)||(up&&bad)?'down':'';return '<span class="'+cls+'">'+esc(c)+'</span>';}).join('')+'</div>';}
            else h+='<div class="dlg-line '+l.who+'"><span>'+esc(l.text)+'</span></div>';});
        h+='</div><div class="dlg-choices">';
        if(session.node){session.node.choices.forEach((c,i)=>{const block=can(c.fx);h+='<button class="dlg-choice" '+(block?'disabled title="'+esc(block)+'"':'')+' onclick="GempireDialogue.choose('+i+')">'+esc(c.label)+(block?' <small>('+esc(block)+')</small>':'')+'</button>';});}
        else{
            const pend=d.pending.find(x=>x.mid===m.id);
            if(pend)h+='<button class="dlg-choice dlg-pend" onclick="GempireDialogue.topic(\''+pend.kind+'\')">'+TOPICS[pend.kind].icon+' Ela quer falar: '+esc(TOPICS[pend.kind].title)+'</button>';
            const tb=session.tab||'talk';
            h+='<div class="dlg-tabs">'+[['talk','Conversas'],['ask','Perguntar'],['orders','Ordens']].map(([k,l])=>'<button class="dlg-tab'+(tb===k?' on':'')+'" onclick="GempireDialogue.tab(\''+k+'\')">'+l+'</button>').join('')+'</div>';
            if(tb==='talk'){
                const list=PLAYER_TOPICS.filter(id=>TOPICS[id].when(m));
                h+='<div class="dlg-topics">'+list.map(id=>{const cd=topicCd(m,id);return '<button class="dlg-topic" '+(cd>0?'disabled':'')+' onclick="GempireDialogue.topic(\''+id+'\')"><b>'+TOPICS[id].icon+'</b> '+esc(TOPICS[id].title)+(cd>0?'<small>em '+dur(cd)+'</small>':'')+'</button>';}).join('')+'</div>';
                const prs=d.promises.filter(x=>x.mid===m.id);if(prs.length)h+='<small class="dlg-note">Promessas: '+prs.map(x=>esc(x.text)+' ('+dur((x.deadline-now())/1000)+')').join(' · ')+'</small>';
                const mem=memories(m).slice(0,3);if(mem.length)h+='<details class="dlg-mem"><summary>Lembranças</summary>'+mem.map(x=>'<small>'+esc(x.title)+' — '+esc(x.choice)+'</small>').join('')+'</details>';
            }else if(tb==='ask'){
                const qs=ASK(m),groups=[...new Set(qs.map(q=>q.group))];
                session.askOpen=session.askOpen||{};h+='<div class="dlg-asks">'+groups.map((g,gi)=>{const op=session.askOpen[g]??gi<2;return '<details class="dlg-askgroup"'+(op?' open':'')+' ontoggle="GempireDialogue._askToggle(this,\''+esc(g)+'\')"><summary class="dlg-group">'+esc(g)+' <small>('+qs.filter(q=>q.group===g).length+')</small></summary><div class="dlg-qs">'+qs.filter(q=>q.group===g).map(q=>'<button class="dlg-q" onclick="GempireDialogue.ask(\''+esc(q.id)+'\')">'+esc(q.label)+'</button>').join('')+'</div></details>';}).join('')+'</div>';
            }else{
                h+='<div class="dlg-qs">'+ORDERS(m).map(o=>{const block=o.blocked||can(o.fx);return '<button class="dlg-q dlg-order" '+(block?'disabled title="'+esc(block)+'"':'')+' onclick="GempireDialogue.order(\''+esc(o.id)+'\')">'+esc(o.label)+(block?' <small>('+esc(block)+')</small>':'')+'</button>';}).join('')+'</div><small class="dlg-note" style="color:#bfaee0">Ela obedece conforme a obediência e a lealdade. Pode recusar.</small>';
            }
        }
        h+='</div><form class="dlg-say" onsubmit="GempireDialogue.say(this.t.value);return false"><input name="t" type="text" maxlength="240" autocomplete="off" placeholder="'+esc(session.node?'Ou responda com suas palavras…':'Diga o que quiser a '+m.name+'…')+'"><button type="submit" class="btn btn-cyan">Dizer</button></form>';
        h+='</div>';
        el.innerHTML=h;const lg=el.querySelector('#dlg-log');if(lg)lg.scrollTop=lg.scrollHeight;
        if(session.focusInput){session.focusInput=false;const inp=el.querySelector('.dlg-say input');if(inp)inp.focus({preventScroll:true});}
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
    window.GempireDialogue={_askToggle:(el,g)=>{if(session){session.askOpen=session.askOpen||{};session.askOpen[g]=el.open;}},open,close,choose,back,ask,order,say,tab,present,topic:id=>startTopic(id),update,alerts,pendingFor,courtBanner,trustBonus,request:(mid,kind,data)=>request(byId(mid),kind,data,true),_d:D,TOPICS};
})();
