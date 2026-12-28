/* =========================================================================
 * GEMPIRE · Criação da Pérola
 *
 * Quando a Suprema ganha uma Pérola, a gem dela repousa numa almofada ao lado
 * do trono. Ao tocá-la, a gem flutua e brilha (Salão do Trono), uma tela de
 * carregamento prepara o ateliê e abre esta tela: a Suprema escolhe como a
 * Pérola vai se formar — tons, cabelo e franja, roupas (cada peça com duas
 * cores; tronco e cintura com opacidade), a cor da gem, onde ela fica, a
 * personalidade e o nome. Uma prévia 3D (o mesmo modelo do jogo) acompanha
 * cada escolha. "Formar a Pérola" grava tudo em state.pearl.look.
 * A primeira Pérola de uma Diamante nasce com a gem no mesmo lugar que a dona.
 * Tudo que é regra de modelo vem de GempireModels.pearlCustom.
 * ========================================================================= */
(function(){
    'use strict';
    const M=()=>window.GempireModels;
    const PC=()=>M().pearlCustom;
    const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const rgbHex=a=>'#'+a.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
    const SLOT_ORDER=['torso','shoulder','waist','legs','shoes'];
    const TABS=[['tons','Tons'],['cabelo','Cabelo'],['roupas','Roupas'],['gem','Gem'],['jeito','Personalidade'],['nome','Nome']];
    const ANIMS=[['idle','Parada'],['walk','Andando'],['pearlBow','Reverência'],['pearlDance','Dança']];
    const SIDE_SPOTS=['eye','cheek','shoulder','arm','palm','handback','hip','thigh','knee','shin','foot'];
    const PERS_TXT={serena:'Calma e paciente; espera com as mãos juntas à frente.',formal:'Correta e protocolar; mãos para trás, postura impecável.',timida:'Delicada e reservada; leva a mão ao peito quando fala.',orgulhosa:'Confiante e altiva; mãos na cintura.',alegre:'Expansiva e animada; braços abertos.'};

    const st={open:false,L:null,base:null,seed:0,tab:'cabelo',sub:'torso',anim:'idle',view:'corpo',yaw:.45,tyaw:.45,cam:null,name:'',link:true,rig:null,bufs:null,dirty:true,lastBuild:0,opts:{},t0:0};
    let root=null,cv=null,gl=null,prog=null,raf=0,prevCut=false;

    // ------------------------------------------------------------ estado da Pérola em criação
    function owner(){try{return window.GempirePearl?GempirePearl.look():{first:true,ownerGemPos:'chest',color:'#f8fafc'};}catch(e){return {first:true,ownerGemPos:'chest'};}}
    function rigOf(L,seed){return M().rig(Object.assign({caste:'pearl',seed:String(seed)},L));}
    function fromRig(r,keep){const c=JSON.parse(JSON.stringify(r.custom||{}));return Object.assign({},keep||{},c);}
    function initState(){const b=owner();st.base={first:b.first!==false,ownerGemPos:b.ownerGemPos,color:b.color};
        st.seed=window.GempirePearl&&GempirePearl.seed?GempirePearl.seed():Math.floor(Math.random()*1e6);
        st.L=fromRig(rigOf(b,st.seed),st.base);if(b.gemAt)st.L.gemAt=b.gemAt;st.name=(window.GempirePearl?GempirePearl.name():'Pérola');st.link=true;st.dirty=true;}
    function set(k,v){st.L[k]=v;st.dirty=true;paint();}
    function setColor(slot,i,hex){const c=st.L.colors=st.L.colors||{};c[slot]=(c[slot]||['#ffffff','#ffffff']).slice();c[slot][i]=hex;
        if(slot==='hair'&&st.link){c.fringe=c.hair.slice();}st.dirty=true;paint(true);}
    function randomAll(){st.seed=Math.floor(Math.random()*1e6);const keep=Object.assign({},st.base);const first=st.base.first;const r=rigOf(keep,st.seed);const gemAt=st.L.gemAt;st.L=fromRig(r,st.base);if(first)st.L.gemAt=gemAt;st.link=true;st.dirty=true;paint();}
    function randomSlot(slot){const ks=Object.keys(PC().pieces[slot]);let k=st.L[slot];for(let i=0;i<6&&k===st.L[slot];i++)k=ks[Math.floor(Math.random()*ks.length)];set(slot,k);}
    function step(slot,d){const ks=Object.keys(PC().pieces[slot]),i=ks.indexOf(st.L[slot]);set(slot,ks[(i+d+ks.length)%ks.length]);}
    // tons prontos: a cor da dona ou uma das variantes clássicas (pele, cabelo, olhos e roupas)
    function applyTone(v){const keep={first:st.base.first,ownerGemPos:st.base.ownerGemPos};SLOTS().forEach(k=>keep[k]=st.L[k]);
        const o=v==='dona'?Object.assign({},keep,{color:st.base.color}):Object.assign({},keep,{variant:v});const r=rigOf(o,st.seed),c=r.custom;
        Object.assign(st.L,{color:v==='dona'?st.base.color:null,variant:c.variant,skinColor:c.skinColor,eyeColor:c.eyeColor,colors:JSON.parse(JSON.stringify(c.colors))});
        if(!st.L.gemPal)st.L.gemColor=c.gemColor;st.link=true;st.dirty=true;paint();}
    const SLOTS=()=>Object.keys(PC().pieces);

    // ------------------------------------------------------------ interface
    const CSS=`
#pcr{position:fixed;inset:0;z-index:10050;display:flex;flex-direction:column;color:#f3ecff;font-family:"Exo 2","Segoe UI",sans-serif;
  background:radial-gradient(ellipse at 30% 40%,rgba(255,240,250,.16),transparent 55%),radial-gradient(ellipse at 70% 90%,rgba(150,110,220,.25),transparent 60%),linear-gradient(160deg,#1d1433,#120c22 60%,#0c0818);animation:pcrIn .5s ease}
#pcr.pcr-out{opacity:0;transition:opacity .5s}
@keyframes pcrIn{from{opacity:0}to{opacity:1}}
#pcr .pcr-top{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid rgba(220,200,255,.15)}
#pcr .pcr-top h2{margin:0;font-size:18px;letter-spacing:.08em;text-transform:uppercase}
#pcr .pcr-top small{color:#c9b8ec;display:block;font-size:12px;letter-spacing:0;text-transform:none}
#pcr .pcr-top .sp{flex:1}
#pcr .pcr-main{flex:1;display:grid;grid-template-columns:minmax(300px,1.05fr) minmax(320px,1fr);min-height:0}
#pcr .pcr-stage{position:relative;min-height:0;display:flex;flex-direction:column}
#pcr .pcr-stage canvas{flex:1;width:100%;min-height:0;cursor:grab;touch-action:none}
#pcr .pcr-stage canvas:active{cursor:grabbing}
#pcr .pcr-halo{position:absolute;left:50%;bottom:64px;width:46%;height:34px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(ellipse,rgba(255,240,255,.35),rgba(190,150,255,.12) 55%,transparent 72%);pointer-events:none}
#pcr .pcr-ctl{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:8px 10px 12px}
#pcr .pcr-panel{display:flex;flex-direction:column;min-height:0;border-left:1px solid rgba(220,200,255,.12);background:rgba(20,12,38,.55)}
#pcr .pcr-tabs{display:flex;gap:4px;padding:10px 12px 0;flex-wrap:wrap}
#pcr .pcr-body{flex:1;overflow:auto;padding:12px 14px 18px}
#pcr .pcr-foot{display:flex;gap:8px;padding:10px 14px;border-top:1px solid rgba(220,200,255,.12)}
#pcr button{font:inherit;color:inherit;cursor:pointer}
#pcr .pb{background:rgba(160,130,230,.14);border:1px solid rgba(210,190,255,.25);border-radius:8px;padding:6px 10px;font-size:12px}
#pcr .pb:hover{background:rgba(180,150,250,.25)}
#pcr .pb.on{background:linear-gradient(135deg,rgba(255,236,250,.32),rgba(190,160,255,.3));border-color:#f4e4ff;box-shadow:0 0 12px rgba(240,220,255,.35)}
#pcr .pb.big{padding:10px 16px;font-size:14px;font-weight:700}
#pcr .pb.go{background:linear-gradient(135deg,#f7e9ff,#d9c3ff);color:#2a1847;border-color:#fff}
#pcr .pcr-tabs .pb{border-radius:8px 8px 0 0}
#pcr h4{margin:14px 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#d9c8ff;display:flex;align-items:center;gap:6px}
#pcr h4:first-child{margin-top:0}
#pcr h4 .sp{flex:1}
#pcr h4 .pb{padding:2px 8px;text-transform:none;letter-spacing:0}
#pcr .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:5px}
#pcr .grid .pb{text-align:left;min-height:34px;line-height:1.2}
#pcr .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0}
#pcr label.col{display:flex;align-items:center;gap:6px;font-size:12px;color:#e6dcff}
#pcr input[type=color]{width:38px;height:28px;border:1px solid rgba(255,255,255,.35);border-radius:6px;background:none;padding:0}
#pcr input[type=range]{width:160px}
#pcr input[type=text]{background:rgba(255,255,255,.08);border:1px solid rgba(220,200,255,.35);border-radius:8px;padding:9px 11px;color:#fff;font:inherit;width:100%;box-sizing:border-box}
#pcr .sw{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px}
#pcr .sw .pb{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px;font-size:11px}
#pcr .sw i{width:26px;height:26px;border-radius:50%;box-shadow:inset -4px -5px 8px rgba(0,0,0,.25),inset 3px 3px 6px rgba(255,255,255,.55),0 0 8px rgba(255,255,255,.2)}
#pcr .tone i{border-radius:6px;width:34px;height:22px}
#pcr .note{font-size:12px;color:#cbbbe8;line-height:1.5;margin:6px 0}
#pcr .pers{display:flex;flex-direction:column;gap:6px}
#pcr .pers .pb{text-align:left;padding:10px 12px}
#pcr .pers .pb small{display:block;color:#cdbdf0;margin-top:3px}
#pcr .pcr-flash{position:absolute;inset:0;background:radial-gradient(circle at 30% 45%,#fff,rgba(255,250,255,.85) 30%,rgba(255,255,255,0) 70%);opacity:0;pointer-events:none}
#pcr.pcr-forming .pcr-flash{animation:pcrFlash 1.6s ease forwards}
@keyframes pcrFlash{0%{opacity:0}35%{opacity:1}100%{opacity:0}}
@media (max-width:760px){#pcr .pcr-main{grid-template-columns:1fr;grid-template-rows:44vh 1fr}#pcr .pcr-panel{border-left:0;border-top:1px solid rgba(220,200,255,.12)}#pcr .pcr-top small{display:none}#pcr .grid{grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}}
`;
    function build(){
        if(!document.getElementById('pcr-css')){const s=document.createElement('style');s.id='pcr-css';s.textContent=CSS;document.head.appendChild(s);}
        root=document.createElement('div');root.id='pcr';root.setAttribute('role','dialog');root.setAttribute('aria-label','Criação da Pérola');
        root.innerHTML='<div class="pcr-top"><div><h2>Criação da Pérola</h2><small>A gem brilha nas mãos da '+esc(window.GempirePearl&&GempirePearl.sup?GempirePearl.sup():'Suprema')+'. Escolha como a sua Pérola vai se formar.</small></div><span class="sp"></span><button class="pb" data-act="rand">🎲 Sortear tudo</button></div>'+
            '<div class="pcr-main"><div class="pcr-stage"><div class="pcr-halo"></div><canvas></canvas><div class="pcr-ctl"></div><div class="pcr-flash"></div></div>'+
            '<div class="pcr-panel"><div class="pcr-tabs"></div><div class="pcr-body"></div><div class="pcr-foot"><button class="pb big" data-act="cancel">Deixar na almofada</button><span style="flex:1"></span><button class="pb big go" data-act="form">✦ Formar a Pérola</button></div></div></div>';
        document.body.appendChild(root);cv=root.querySelector('canvas');
        root.addEventListener('click',onClick);root.addEventListener('input',onInput);root.addEventListener('change',onInput);
        let drag=null;cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y0:st.tyaw};cv.setPointerCapture(e.pointerId);});
        cv.addEventListener('pointermove',e=>{if(drag)st.tyaw=drag.y0+(e.clientX-drag.x)*.012;});
        cv.addEventListener('pointerup',()=>{drag=null;});cv.addEventListener('pointercancel',()=>{drag=null;});
        cv.addEventListener('wheel',e=>{e.preventDefault();st.view=e.deltaY<0?'rosto':'corpo';paintCtl();},{passive:false});
        document.addEventListener('keydown',onKey);
        initGL();
    }
    function onKey(e){if(!st.open)return;if(e.key==='Escape'){e.preventDefault();close(true);}}
    function paintCtl(){root.querySelector('.pcr-ctl').innerHTML=ANIMS.map(([k,l])=>'<button class="pb'+(st.anim===k?' on':'')+'" data-act="anim" data-k="'+k+'">'+l+'</button>').join('')+
        '<span style="width:10px"></span>'+[['corpo','Corpo inteiro'],['rosto','Rosto']].map(([k,l])=>'<button class="pb'+(st.view===k?' on':'')+'" data-act="view" data-k="'+k+'">'+l+'</button>').join('')+
        '<button class="pb" data-act="turn" title="Girar">⟲</button>';}
    function chips(slot,cur){const T=PC().pieces[slot];return '<div class="grid">'+Object.entries(T).map(([k,n])=>'<button class="pb'+(cur===k?' on':'')+'" data-act="piece" data-slot="'+slot+'" data-k="'+k+'">'+esc(n)+'</button>').join('')+'</div>';}
    function head(title,slot){return '<h4>'+esc(title)+'<span class="sp"></span>'+(slot?'<button class="pb" data-act="step" data-slot="'+slot+'" data-d="-1" title="Anterior">◀</button><button class="pb" data-act="step" data-slot="'+slot+'" data-d="1" title="Próximo">▶</button><button class="pb" data-act="rslot" data-slot="'+slot+'" title="Sortear">🎲</button>':'')+'</h4>';}
    function colors(slot,labels){const c=(st.L.colors&&st.L.colors[slot])||['#ffffff','#ffffff'];return '<div class="row">'+[0,1].map(i=>'<label class="col">'+esc(labels[i])+' <input type="color" data-act="color" data-slot="'+slot+'" data-i="'+i+'" value="'+esc(c[i])+'"></label>').join('')+'</div>';}
    function opacity(key,label){const v=st.L[key]==null?1:+st.L[key];return '<div class="row"><label class="col">'+esc(label)+' <input type="range" min="15" max="100" step="1" data-act="alpha" data-k="'+key+'" value="'+Math.round(v*100)+'"> <b>'+Math.round(v*100)+'%</b></label></div>';}
    function bodyHTML(){const L=st.L,P=PC();let h='';
        if(st.tab==='tons'){
            const tones=[['dona','Cor da dona',st.base.color]].concat(Object.entries(P.variants).map(([k,n])=>[k,n,null]));
            h+='<h4>Tons prontos</h4><div class="sw tone">'+tones.map(([k,n,c])=>{let sk=c;if(!sk){try{const r=rigOf({variant:k},1);sk=r.custom.skinColor;}catch(e){sk='#ddd';}}return '<button class="pb'+((k==='dona'&&L.color)||(!L.color&&L.variant===k)?' on':'')+'" data-act="tone" data-k="'+k+'"><i style="background:'+esc(sk)+'"></i>'+esc(n)+'</button>';}).join('')+'</div>';
            h+='<p class="note">Um tom pronto ajusta a pele, os olhos, o cabelo e as roupas de uma vez. Depois você ainda pode mudar cada cor.</p>';
            h+='<h4>Pele e olhos</h4><div class="row"><label class="col">Pele <input type="color" data-act="skin" value="'+esc(L.skinColor)+'"></label><label class="col">Olhos <input type="color" data-act="eye" value="'+esc(L.eyeColor)+'"></label></div>';}
        else if(st.tab==='cabelo'){
            h+=head('Corte de cabelo','hair')+chips('hair',L.hair)+'<h4>Cores do cabelo</h4>'+colors('hair',['Principal','Detalhes (laços, presilhas)']);
            h+=head('Franja','fringe')+chips('fringe',L.fringe);
            h+='<div class="row"><label class="col"><input type="checkbox" data-act="link"'+(st.link?' checked':'')+'> Franja com a mesma cor do cabelo</label></div>'+(st.link?'':colors('fringe',['Franja','Detalhes']));}
        else if(st.tab==='roupas'){
            h+='<div class="row">'+SLOT_ORDER.map(k=>'<button class="pb'+(st.sub===k?' on':'')+'" data-act="sub" data-k="'+k+'">'+esc(cap(P.slots[k]))+'</button>').join('')+'</div>';
            const k=st.sub;h+=head(cap(P.slots[k]),k)+chips(k,L[k])+'<h4>Cores</h4>'+colors(k,['Principal','Detalhes']);
            if(k==='torso')h+='<h4>Transparência</h4>'+opacity('torsoAlpha','Opacidade do tecido');
            if(k==='waist')h+='<h4>Transparência</h4>'+opacity('waistAlpha','Opacidade do tecido');}
        else if(st.tab==='gem'){
            h+='<h4>Cor da gem</h4><div class="sw">'+Object.entries(P.gemPal).map(([k,g])=>'<button class="pb'+(L.gemPal===k?' on':'')+'" data-act="gpal" data-k="'+k+'"><i style="background:'+esc(g.c)+'"></i>'+esc(g.n)+'</button>').join('')+'</div>';
            h+='<div class="row"><label class="col">Cor livre <input type="color" data-act="gcol" value="'+esc(L.gemColor||'#f3eee6')+'"></label></div>';
            h+='<h4>Onde fica a gem</h4>';
            if(st.base.first){h+='<p class="note">Como primeira Pérola da '+esc(window.GempirePearl&&GempirePearl.sup?GempirePearl.sup():'Suprema')+', a gem nasce no mesmo lugar que a da dona: <b>'+esc(P.gemAt[L.gemAt]||L.gemAt)+'</b>.</p>';}
            else h+='<div class="grid">'+Object.entries(P.gemAt).map(([k,n])=>'<button class="pb'+(L.gemAt===k?' on':'')+'" data-act="gemat" data-k="'+k+'">'+esc(n)+'</button>').join('')+'</div>';
            if(SIDE_SPOTS.includes(L.gemAt))h+='<div class="row">'+[[1,'Lado esquerdo'],[-1,'Lado direito']].map(([v,n])=>'<button class="pb'+(L.gemSide===v?' on':'')+'" data-act="side" data-k="'+v+'">'+n+'</button>').join('')+'</div>';}
        else if(st.tab==='jeito'){
            h+='<h4>Personalidade</h4><p class="note">A personalidade muda a postura, o jeito de andar e como ela se dirige à Suprema.</p><div class="pers">'+Object.entries(P.personality).map(([k,n])=>'<button class="pb'+(L.personality===k?' on':'')+'" data-act="pers" data-k="'+k+'"><b>'+esc(cap(n.split(' (')[0]))+'</b><small>'+esc(PERS_TXT[k]||n)+'</small></button>').join('')+'</div>';}
        else if(st.tab==='nome'){
            const def='Pérola '+(window.GempirePearl&&GempirePearl.colorWord?GempirePearl.colorWord():'');
            h+='<h4>Nome</h4><input type="text" maxlength="32" data-act="name" value="'+esc(st.name)+'" placeholder="'+esc(def)+'"><p class="note">Por tradição, a Pérola leva a cor da sua Diamante ('+esc(def)+'). Você pode mudar quando quiser, no Governo.</p>';
            h+='<h4>Resumo</h4><p class="note">'+['hair','fringe'].concat(SLOT_ORDER).map(k=>'<b>'+esc(cap(P.slots[k]))+':</b> '+esc(P.pieces[k][L[k]]||L[k])).join(' · ')+'<br><b>Personalidade:</b> '+esc((P.personality[L.personality]||'').split(' (')[0])+' · <b>Gem:</b> '+esc(P.gemAt[L.gemAt]||L.gemAt)+'</p>';}
        return h;}
    const cap=s=>String(s||'').charAt(0).toUpperCase()+String(s||'').slice(1);
    function paint(keepBody){if(!root)return;
        root.querySelector('.pcr-tabs').innerHTML=TABS.map(([k,l])=>'<button class="pb'+(st.tab===k?' on':'')+'" data-act="tab" data-k="'+k+'">'+l+'</button>').join('');
        if(!keepBody){const b=root.querySelector('.pcr-body'),sc=b.scrollTop,same=b.dataset.tab===st.tab+'|'+st.sub;b.innerHTML=bodyHTML();b.dataset.tab=st.tab+'|'+st.sub;if(same)b.scrollTop=sc;}
        paintCtl();}
    function onClick(e){const b=e.target.closest('[data-act]');if(!b||!root.contains(b))return;const a=b.dataset.act,k=b.dataset.k;
        if(a==='tab'){st.tab=k;if(k==='jeito'&&st.anim==='walk')st.anim='idle';if(k==='cabelo')st.view='rosto';else if(k==='roupas')st.view='corpo';paint();}
        else if(a==='sub'){st.sub=k;paint();}
        else if(a==='piece'){set(b.dataset.slot,k);}
        else if(a==='step'){step(b.dataset.slot,+b.dataset.d);}
        else if(a==='rslot'){randomSlot(b.dataset.slot);}
        else if(a==='tone'){applyTone(k);}
        else if(a==='gpal'){st.L.gemPal=k;st.L.gemColor=PC().gemPal[k].c;st.dirty=true;paint();}
        else if(a==='gemat'){set('gemAt',k);}
        else if(a==='side'){set('gemSide',+k);}
        else if(a==='pers'){st.L.personality=k;st.dirty=true;st.anim='idle';paint();}
        else if(a==='anim'){st.anim=k;st.t0=performance.now()/1000;paintCtl();}
        else if(a==='view'){st.view=k;paintCtl();}
        else if(a==='turn'){st.tyaw+=Math.PI/2;}
        else if(a==='rand'){randomAll();}
        else if(a==='cancel'){close(true);}
        else if(a==='form'){confirm();}}
    function onInput(e){const t=e.target,a=t.dataset&&t.dataset.act;if(!a)return;
        if(a==='color')setColor(t.dataset.slot,+t.dataset.i,t.value);
        else if(a==='skin'){st.L.skinColor=t.value;st.dirty=true;}
        else if(a==='eye'){st.L.eyeColor=t.value;st.dirty=true;}
        else if(a==='gcol'){st.L.gemColor=t.value;st.L.gemPal=null;st.dirty=true;if(e.type==='change')paint();}
        else if(a==='alpha'){st.L[t.dataset.k]=Math.max(.15,Math.min(1,(+t.value)/100));st.dirty=true;const lb=t.parentNode.querySelector('b');if(lb)lb.textContent=t.value+'%';}
        else if(a==='link'&&e.type==='change'){st.link=t.checked;if(st.link&&st.L.colors&&st.L.colors.hair)st.L.colors.fringe=st.L.colors.hair.slice();st.dirty=true;paint();}
        else if(a==='name')st.name=t.value;}

    // ------------------------------------------------------------ prévia 3D (o mesmo modelo do jogo)
    const VS='attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute float aE;uniform mat4 uVP;uniform mat4 uM;varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vE;'+window.GempireModels.SKIN_VS+
        'void main(){mat4 Mx=gSkin(uM);vec4 w=Mx*vec4(aP,1.0);vW=w.xyz;vN=mat3(Mx)*aN;vC=aC;vE=aE;gl_Position=uVP*w;}';
    const FS='precision mediump float;varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vE;uniform vec3 uEye;uniform float uA;uniform float uGlow;'+window.GempireLook.GLSL+
        'void main(){vec3 n=normalize(vN);vec3 V=normalize(uEye-vW);if(dot(n,V)<0.0)n=-n;vec3 L1=normalize(vec3(-.55,.65,.6));vec3 L2=normalize(vec3(.7,.2,.4));'+
        'float hemi=.5+.5*n.y;vec3 amb=mix(vec3(.24,.2,.34),vec3(.52,.48,.62),hemi);float ndl=dot(n,L1);vec3 col=gLit(vC,amb*.9,vec3(.8,.76,.72),ndl,vec3(.58,.48,1.))+vC*max(dot(n,L2),0.)*vec3(.3,.32,.45);'+
        'vec3 H=normalize(L1+V);col+=smoothstep(.3,.75,pow(max(dot(n,H),0.),32.))*.26*gK(ndl);col+=gRim(n,V,vec3(.62,.54,.95),hemi)*.45;col=mix(col,gEmit(vC,n,V),vE);col=gGrade(col)+uGlow;gl_FragColor=vec4(min(col,vec3(1.)),uA);}';
    function initGL(){gl=cv.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:false});if(!gl)return;
        const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
        const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);
        const u={},a={};['uVP','uM','uEye','uA','uGlow','uJ[0]'].forEach(n=>u[n]=gl.getUniformLocation(p,n));['aP','aN','aC','aE','aJ'].forEach(n=>{const l=gl.getAttribLocation(p,n);if(l>=0)a[n]=l;});prog={p,u,a};}
    function upload(d){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return {b,n:d.length/10};}
    function rebuild(){const r=rigOf(st.L,st.seed);if(!r)return;if(st.bufs&&gl)Object.values(st.bufs).forEach(x=>gl.deleteBuffer(x.b));st.rig=r;st.bufs={};let jw=null;try{jw=M().joints&&M().joints(r);}catch(e){}if(gl)Object.keys(r.parts).forEach(n=>{st.bufs[n]=upload(r.parts[n].data);if(jw&&jw[n]){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,jw[n].J,gl.STATIC_DRAW);st.bufs[n].J={b,nb:jw[n].nb};}});st.dirty=false;}
    const persp=(fy,a,n,f)=>{const t=1/Math.tan(fy/2),nf=1/(n-f);return [t/a,0,0,0,0,t,0,0,0,0,(f+n)*nf,-1,0,0,2*f*n*nf,0];};
    const mul=(a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;};
    function lookAt(e,t){const f=norm([t[0]-e[0],t[1]-e[1],t[2]-e[2]]),sv=norm(cross(f,[0,1,0])),u=cross(sv,f);
        return [sv[0],u[0],-f[0],0,sv[1],u[1],-f[1],0,sv[2],u[2],-f[2],0,-dot(sv,e),-dot(u,e),dot(f,e),1];}
    const norm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    let SKM=null;const JF=new Float32Array(64);
    function draw(b,Mx,alpha,glow){const a=prog.a,u=prog.u;if(a.aJ!==undefined){if(b.J&&SKM){gl.bindBuffer(gl.ARRAY_BUFFER,b.J.b);gl.enableVertexAttribArray(a.aJ);gl.vertexAttribPointer(a.aJ,2,gl.FLOAT,false,8,0);JF.fill(0);b.J.nb.forEach((m,k)=>{const q=SKM[m];if(q)JF.set(q,k*16);});gl.uniformMatrix4fv(u['uJ[0]'],false,JF);}else{gl.disableVertexAttribArray(a.aJ);gl.vertexAttrib2f(a.aJ,0,0);}}gl.bindBuffer(gl.ARRAY_BUFFER,b.b);
        gl.enableVertexAttribArray(a.aP);gl.vertexAttribPointer(a.aP,3,gl.FLOAT,false,40,0);gl.enableVertexAttribArray(a.aN);gl.vertexAttribPointer(a.aN,3,gl.FLOAT,false,40,12);
        gl.enableVertexAttribArray(a.aC);gl.vertexAttribPointer(a.aC,3,gl.FLOAT,false,40,24);gl.enableVertexAttribArray(a.aE);gl.vertexAttribPointer(a.aE,1,gl.FLOAT,false,40,36);
        gl.uniformMatrix4fv(u.uM,false,Mx);gl.uniform1f(u.uA,alpha);gl.uniform1f(u.uGlow,glow||0);gl.drawArrays(gl.TRIANGLES,0,b.n);}
    function frame(now){raf=0;if(!st.open)return;raf=requestAnimationFrame(frame);
        if(st.dirty&&now-st.lastBuild>90){st.lastBuild=now;try{rebuild();}catch(e){console.error('Pérola:',e);st.dirty=false;}}
        if(!gl||!st.rig)return;const r=cv.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
        const t=now/1000,H=st.rig.H||1.8;st.yaw+=(st.tyaw-st.yaw)*.12;
        const face=st.view==='rosto',tgt=face?[0,H*.885,0]:[0,H*.5,0],dist=face?H*.5:H*1.75,c=st.cam||(st.cam={y:tgt[1],d:dist});c.y+=(tgt[1]-c.y)*.12;c.d+=(dist-c.d)*.12;
        const eye=[Math.sin(st.yaw)*c.d,c.y+c.d*.08,Math.cos(st.yaw)*c.d],V=lookAt(eye,[0,c.y,0]),VP=mul(persp(32*Math.PI/180,w/h,.05,50),V);
        gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
        gl.useProgram(prog.p);gl.uniformMatrix4fv(prog.u.uVP,false,VP);gl.uniform3fv(prog.u.uEye,eye);
        const clip=st.rig.clips&&st.rig.clips.includes(st.anim)?st.anim:'idle',ct=st.anim==='idle'||st.anim==='walk'?t:t-st.t0;let PM;try{PM=M().poseMatrices(st.rig,clip,ct,{});}catch(e){PM={};}
        SKM=PM;const ap=[];for(const n in st.bufs){const pt=st.rig.parts[n];if(!PM[n])continue;if(pt.alpha)ap.push(n);else draw(st.bufs[n],PM[n],1,0);}
        if(ap.length){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);ap.forEach(n=>draw(st.bufs[n],PM[n],st.rig.parts[n].alpha,0));gl.depthMask(true);gl.disable(gl.BLEND);}}

    // ------------------------------------------------------------ abrir, formar e fechar
    function show(){if(st.open)return;st.open=true;prevCut=!!window.GEMPIRE_CUTSCENE;window.GEMPIRE_CUTSCENE=true;build();paint();st.t0=performance.now()/1000;raf=requestAnimationFrame(frame);}
    function open(opts){st.opts=opts||{};if(st.open||!M()||!M().pearlCustom)return false;
        const tasks=[{label:'Lendo a gem',run:()=>initState()},{label:'Moldando o corpo de luz',weight:2,run:()=>{rigOf(st.L,st.seed);}},{label:'Preparando o ateliê',run:()=>{}}];
        if(typeof window.runLoadingScreen==='function')window.runLoadingScreen('A Pérola está se formando',tasks,show);else{tasks.forEach(t=>t.run());show();}
        return true;}
    function confirm(){if(!root||root.classList.contains('pcr-forming'))return;const L=Object.assign({},st.L,{seed:String(st.seed)});
        root.classList.add('pcr-forming');st.anim='pearlBow';st.t0=performance.now()/1000+.6;st.view='corpo';st.tyaw=0;
        setTimeout(()=>{try{if(window.GempirePearl)GempirePearl.form(L,st.name);}catch(e){console.error(e);}close(false);},1700);}
    function close(cancel){if(!st.open)return;st.open=false;if(raf)cancelAnimationFrame(raf);raf=0;document.removeEventListener('keydown',onKey);window.GEMPIRE_CUTSCENE=prevCut;
        const el=root;root=null;if(el){el.classList.add('pcr-out');setTimeout(()=>el.remove(),500);}
        try{if(st.bufs&&gl)Object.values(st.bufs).forEach(x=>gl.deleteBuffer(x.b));const ext=gl&&gl.getExtension('WEBGL_lose_context');if(ext)ext.loseContext();}catch(e){}gl=null;st.bufs=null;st.rig=null;st.cam=null;
        try{if(st.opts.onClose)st.opts.onClose(!!cancel);}catch(e){}
        if(!cancel&&typeof setStatusTicker==='function')try{setStatusTicker((window.GempirePearl?GempirePearl.name():'A Pérola')+' se formou e aguarda ao lado do trono.');}catch(e){}}
    window.GempirePearlCreator={open,close,isOpen:()=>st.open,_st:st};
})();
