/* =========================================================================
 * GEMPIRE · Registro individual das Gems (fichas)
 *
 * Cada Gem tem uma ficha: nome de faceta, rank, atributos rolados ao
 * emergir, temperamento (obediência), prótese, idade, local de nascença,
 * colônia atual e corte.
 *
 * Nome: [Gem] — Faceta [iniciais da Diamante][nº da Gem][inicial do planeta][rank]
 *   Ex.: Ametista — Faceta PD10HA  → 10ª Ametista do Império, da corte da
 *   Primeira Diamante, nascida em Homeworld, rank A.
 *
 * O resto do jogo conta Gems por casta (censo, ranks, temperamento e
 * próteses por planeta). O registro se reconcilia com essas contagens:
 *  - nascimentos pelo Injetor criam fichas completas;
 *  - Gems que saem de um planeta vão para o "limbo" e são reaproveitadas
 *    quando a mesma casta chega a outro planeta (viagens, expedições);
 *  - Gems que surgem por outros caminhos ganham ficha reconstruída.
 * Guardado em planet.gemRoster (salvo com os planetas) e state.gemLimbo.
 * ========================================================================= */
(function(){
    'use strict';
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const dur=s=>typeof formatDuration==='function'?formatDuration(s):Math.ceil(s)+'s';
    const label=c=>(typeof FOUNDING_GEM_DATA!=='undefined'&&FOUNDING_GEM_DATA[c]?.label)||c;
    const SKIP=new Set(['prime','offcolor']);
    const RANKS=['S','A','B','C','D','E'];
    const RANK_NAME={S:'Excepcional',A:'Perfeita',B:'Padrão',C:'Irregular',D:'Falha',E:'Off-color'};
    const RANK_COLOR={S:'#fde047',A:'#7dd3fc',B:'#c4b5fd',C:'#6ee7b7',D:'#f2cf86',E:'#94a3b8'};
    const TRAITS=['devota','obediente','temida','covarde','afrontosa'];
    const OBEDIENCE={devota:100,obediente:80,temida:62,covarde:35,afrontosa:15};
    const VARIANT_LABEL={carnelian:'Cornalina',amethyst:'Ametista',jasper:'Jasper',rose:'Rose',citrine:'Citrino',onyx:'Onyx',tigerEye:'Olho-de-Tigre',chalcedony:'Calcedônia',rutile:'Rutilo'};
    const LIMBO_MS=30*60000;
    const ATTR=['str','spd','dex','cun','cmb'];

    const strip=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'');
    const gemLabel=(c,v)=>(c==='quartz'&&v&&VARIANT_LABEL[v])||label(c);
    function ownerName(o){try{if(typeof getDemantoidOwnerName==='function')return getDemantoidOwnerName(o);}catch(e){}return o==='first'?(state.firstDiamond?.name||'Primeira Diamante'):'Diamante';}
    // Iniciais do primeiro e do segundo nome da Diamante: "Diamante Rosa" → DR.
    function initials(o){const w=strip(ownerName(o)).split(/\s+/).filter(x=>/^[A-Za-z]/.test(x));return (w.slice(0,2).map(x=>x[0].toUpperCase()).join(''))||'D';}
    function planetInitial(p){return (strip(p&&(p.shortName||p.name)||'X').replace(/[^A-Za-z]/g,'')[0]||'X').toUpperCase();}
    const planetName=id=>{const p=PLANETS[id];return p?(p.shortName||p.name||id):'planeta desconhecido';};
    function governorOf(p){const g=String(p&&p.governor||'');return g.startsWith('matriarch_')?g:'first';}
    function censusOf(p){try{return typeof getPlanetCensus==='function'?getPlanetCensus(p.id)||{}:(p.id===(state.activeColonyPlanetId||'homeworld')?state.census:{});}catch(e){return {};}}

    function ensure(){
        state.gemNameSeq=state.gemNameSeq&&typeof state.gemNameSeq==='object'?state.gemNameSeq:{};
        state.gemLimbo=Array.isArray(state.gemLimbo)?state.gemLimbo:[];
        state.gemRosterSeq=Number(state.gemRosterSeq)||0;
        return state;
    }
    function roster(p){if(!Array.isArray(p.gemRoster))p.gemRoster=[];return p.gemRoster;}

    // ------------------------------------------------------------ criação
    function rollAttrs(caste,rank,variant){
        const A=window.GempireAttributes;if(A&&A.roll){const g=A.roll(caste,rank,variant);return ATTR.map(k=>g[k]);}
        return [15,18,18,15,6];
    }
    function make(p,caste,rank,owner,variant,legacy){
        const s=ensure(),key=gemLabel(caste,variant);
        if(caste==='quartz'&&!variant&&typeof getQuartzVariantForPlanet==='function'){try{variant=getQuartzVariantForPlanet(p,Math.floor(Math.random()*4));}catch(e){}}
        const n=s.gemNameSeq[gemLabel(caste,variant)]=(Number(s.gemNameSeq[gemLabel(caste,variant)])||0)+1;
        owner=owner||governorOf(p);rank=RANKS.includes(rank)?rank:'B';
        const rec={id:++s.gemRosterSeq,c:caste,r:rank,o:owner,bp:p.id,bt:now(),bc:Number(state.cycleCount)||1,
            a:rollAttrs(caste,rank,variant),ob:Math.round(Math.random()*16-8),m:'obediente',x:0,
            nm:'Faceta '+initials(owner)+n+planetInitial(p)+rank,k:n};
        if(variant)rec.v=variant;if(legacy)rec.L=1;
        return rec;
    }
    // Nascimento pelo Injetor (ou criação manual da Diamante).
    function born(p,caste,quantity,info,owner){
        if(!p||!caste||SKIP.has(caste)||!(quantity>0))return [];
        const off=Math.min(quantity,Number(info&&info.off)||0),sN=Math.min(quantity-off,Number(info&&info.s)||0),rank=(info&&info.rank)||'B';
        const list=roster(p),out=[];
        for(let i=0;i<quantity;i++){
            const rk=i<off?'E':i<off+sN?'S':rank;
            let v=null;if(caste==='quartz'){v=info&&info.variant;if(!v&&typeof getQuartzVariantForPlanet==='function'){try{v=getQuartzVariantForPlanet(p,i);}catch(e){}}}
            const rec=make(p,caste,rk,owner,v,false);list.push(rec);out.push(rec);
        }
        dirty[p.id]=true;return out;
    }

    // ------------------------------------------------------------ reconciliação com as contagens do jogo
    const dirty={};
    function targets(p,caste,total){
        // Ranks: registro de qualidade (S..D) + off-colors (E) desta casta.
        const q=(p.quality&&p.quality[caste])||{},off=Object.entries(p.offColors?.groups||{}).filter(([k])=>k.split('|')[0]===caste).reduce((a,[,n])=>a+(Number(n)||0),0);
        const r={};let sum=0;['S','A','B','C','D'].forEach(k=>{r[k]=Math.max(0,Math.floor(Number(q[k])||0));sum+=r[k];});r.E=Math.max(0,Math.floor(off));sum+=r.E;
        if(sum<total)r.B+=total-sum;
        const t=(p.temper&&p.temper[caste])||{},m={};let ms=0;TRAITS.forEach(k=>{m[k]=Math.max(0,Math.floor(Number(t[k])||0));ms+=m[k];});if(ms<total)m.obediente+=total-ms;
        const f=(p.prosthetics&&p.prosthetics.fitted&&p.prosthetics.fitted[caste])||{};
        return {r,m,f:{C:Math.max(0,Number(f.C)||0),D:Math.max(0,Number(f.D)||0)}};
    }
    // Ajusta um campo (rank ou traço) para bater com a contagem: sobras passam para os que faltam.
    function sync(list,field,want){
        const have={};list.forEach(g=>{have[g[field]]=(have[g[field]]||0)+1;});
        const need=[];Object.keys(want).forEach(k=>{for(let i=(have[k]||0);i<want[k];i++)need.push(k);});
        if(!need.length)return;
        // Fichas reconstruídas mudam primeiro; as nascidas no Injetor mantêm o rank do nome sempre que possível.
        const order=list.filter(g=>g.L).concat(list.filter(g=>!g.L).reverse());
        for(const g of order){if(!need.length)break;const k=g[field];if((have[k]||0)>(want[k]||0)){have[k]--;g[field]=need.pop();}}
    }
    function reconcile(p){
        if(!p||!p.colonized)return;
        const s=ensure(),list=roster(p),census=censusOf(p),by={};
        list.forEach(g=>{(by[g.c]=by[g.c]||[]).push(g);});
        const castes=new Set(Object.keys(by).concat(Object.keys(census).filter(k=>!SKIP.has(k)&&Number(census[k])>0)));
        let changed=false;const keep=[];
        castes.forEach(c=>{
            const have=by[c]||[],total=Math.max(0,Math.floor(Number(census[c])||0)),t=targets(p,c,total);
            if(have.length>total){
                // Saem primeiro as de rank sobrando; vão para o limbo (podem reaparecer em outro planeta).
                const cnt={};have.forEach(g=>cnt[g.r]=(cnt[g.r]||0)+1);
                let extra=have.length-total;
                for(let i=have.length-1;i>=0&&extra>0;i--){const g=have[i];if((cnt[g.r]||0)>(t.r[g.r]||0)){cnt[g.r]--;s.gemLimbo.push({g,at:now(),from:p.id});have.splice(i,1);extra--;}}
                while(extra>0&&have.length){const g=have.pop();s.gemLimbo.push({g,at:now(),from:p.id});extra--;}
                changed=true;
            }else if(have.length<total){
                const cnt={};have.forEach(g=>cnt[g.r]=(cnt[g.r]||0)+1);
                let miss=total-have.length;
                // Primeiro, Gems da mesma casta em trânsito (limbo), preferindo ranks que faltam.
                for(let pass=0;pass<2&&miss>0;pass++){
                    for(let i=0;i<s.gemLimbo.length&&miss>0;i++){const e=s.gemLimbo[i];if(!e||e.g.c!==c)continue;
                        if(pass===0&&(cnt[e.g.r]||0)>=(t.r[e.g.r]||0))continue;
                        cnt[e.g.r]=(cnt[e.g.r]||0)+1;have.push(e.g);s.gemLimbo.splice(i,1);i--;miss--;}
                }
                // Depois, fichas reconstruídas (Gems que surgiram por outros caminhos).
                while(miss>0){const rk=['S','A','B','C','D','E'].find(k=>(cnt[k]||0)<(t.r[k]||0))||'B';cnt[rk]=(cnt[rk]||0)+1;have.push(make(p,c,rk,null,null,true));miss--;}
                changed=true;
            }
            if(have.length){
                sync(have,'r',t.r);sync(have,'m',t.m);
                // Próteses: as primeiras Gems C/D da lista usam as próteses encaixadas.
                const left={C:t.f.C,D:t.f.D};have.forEach(g=>{if((g.r==='C'||g.r==='D')&&left[g.r]>0){g.x=1;left[g.r]--;}else g.x=0;});
            }
            keep.push(...have);
        });
        if(changed||keep.length!==list.length){p.gemRoster=keep;}
        dirty[p.id]=true;
    }
    function expireLimbo(){const s=ensure(),t=now();s.gemLimbo=s.gemLimbo.filter(e=>e&&e.g&&t-e.at<LIMBO_MS);if(s.gemLimbo.length>2000)s.gemLimbo.splice(0,s.gemLimbo.length-2000);}

    // ------------------------------------------------------------ médias para o combate
    const cache={};
    function stat(pid){
        const p=PLANETS[pid];if(!p||!Array.isArray(p.gemRoster))return null;
        if(cache[pid]&&!dirty[pid])return cache[pid];
        const o={};p.gemRoster.forEach(g=>{const e=o[g.c]=o[g.c]||{n:0,s:[0,0,0,0,0],best:[0,0,0,0,0]};e.n++;g.a.forEach((v,i)=>{e.s[i]+=v;if(v>e.best[i])e.best[i]=v;});});
        cache[pid]=o;dirty[pid]=false;return o;
    }
    function avg(pid,caste){const e=(stat(pid)||{})[caste];if(!e||!e.n)return null;const o={};ATTR.forEach((k,i)=>o[k]=e.s[i]/e.n);return o;}
    function best(pid,caste){const e=(stat(pid)||{})[caste];if(!e||!e.n)return null;const o={};ATTR.forEach((k,i)=>o[k]=e.best[i]);return o;}

    let acc=0;
    function update(dt){
        acc+=Number(dt)||0;if(acc<2)return;acc=0;
        Object.values(PLANETS).forEach(p=>{if(p&&p.colonized)try{reconcile(p);}catch(e){console.error(e);}});
        expireLimbo();
    }

    // ------------------------------------------------------------ busca e ficha
    function all(){
        const out=[];Object.values(PLANETS).forEach(p=>{if(p&&p.colonized&&Array.isArray(p.gemRoster))p.gemRoster.forEach(g=>out.push({g,pid:p.id}));});
        ensure().gemLimbo.forEach(e=>out.push({g:e.g,pid:null,from:e.from}));
        return out;
    }
    const fullName=g=>gemLabel(g.c,g.v)+' — '+g.nm;
    function search(q,limit){
        const n=strip(q).toLowerCase().replace(/\s+/g,' ').trim();const list=all();
        if(!n)return list.sort((a,b)=>b.g.bt-a.g.bt).slice(0,limit||8);
        const nc=n.replace(/^faceta\s*/,'').replace(/\s/g,'');
        return list.filter(({g})=>{const nm=strip(fullName(g)).toLowerCase();return nm.includes(n)||strip(g.nm).toLowerCase().replace(/^faceta\s*/,'').includes(nc)||strip(label(g.c)).toLowerCase().includes(n);}).sort((a,b)=>{const ea=strip(a.g.nm).toLowerCase().endsWith(nc)?0:1,eb=strip(b.g.nm).toLowerCase().endsWith(nc)?0:1;return ea-eb||b.g.bt-a.g.bt;}).slice(0,limit||40);
    }
    function find(id){return all().find(e=>e.g.id===Number(id))||null;}
    function rankBadge(r){return '<span class="gr-rank" style="--rk:'+RANK_COLOR[r]+'">'+r+'</span>';}
    function rowHTML(e){const g=e.g;return '<button type="button" class="gr-row" onclick="GempireRoster.open('+g.id+')">'+rankBadge(g.r)+'<span class="gr-name"><span><b>'+esc(gemLabel(g.c,g.v))+'</b> — '+esc(g.nm)+'</span><small>'+(e.pid?esc(planetName(e.pid)):'fora das colônias')+(g.x?' · prótese':'')+'</small></span></button>';}
    let query='';
    function results(){const r=search(query);return (query?'':'<small class="governance-muted">Recém-emergidas</small>')+(r.length?r.map(rowHTML).join(''):'<small class="governance-muted">Nenhuma Gem com esse nome de faceta.</small>');}
    function searchCard(){
        const total=Object.values(PLANETS).reduce((a,p)=>a+(p&&p.colonized&&Array.isArray(p.gemRoster)?p.gemRoster.length:0),0);
        return '<div class="card gr-card"><div class="card-header"><span class="card-title">🔍 Buscar Gem</span><span class="badge">'+total.toLocaleString('pt-BR')+' fichas</span></div>'+
            '<div class="gr-search"><span aria-hidden="true">🔍</span><input id="gem-search" type="search" autocomplete="off" placeholder="Nome da faceta (ex.: PD10HA) ou Gem" value="'+esc(query)+'" oninput="GempireRoster.setQuery(this.value)"></div>'+
            '<small class="governance-muted">Nome: Gem — Faceta [iniciais da Diamante][nº da Gem][inicial do planeta][rank]</small>'+
            '<div id="gem-search-results" class="gr-results">'+results()+'</div></div>';
    }
    function setQuery(v){query=String(v||'').slice(0,40);const el=document.getElementById('gem-search-results');if(el)el.innerHTML=results();}
    function attrRow(k,lab,v,base,rng,main,extra){
        const max=Math.max(50,rng?rng[1]:50),pct=Math.min(100,v/max*100),bp=Math.min(100,base/max*100);
        return '<div class="gr-attr'+(main?' main':'')+'"><span>'+lab+(main?' ★':'')+'</span><i><b style="width:'+bp+'%"></b>'+(v>base?'<em style="left:'+bp+'%;width:'+(pct-bp)+'%"></em>':'')+'</i><strong>'+Math.round(v)+'</strong><small>'+(rng?rng[0]+'–'+rng[1]:'')+(extra?' · '+extra:'')+'</small></div>';
    }
    function sheet(id){
        const e=find(id);if(!e)return '<p>Gem não encontrada: ela pode ter sido poofada, estilhaçada ou deixado o registro.</p>';
        const g=e.g,A=window.GempireAttributes,T=window.GempireTemperament;
        const rng=A&&A.QUARTZ_VARIANT&&g.c==='quartz'&&g.v&&A.QUARTZ_VARIANT[g.v]||A&&A.RANGE&&A.RANGE[g.c]||null;
        const cls=A&&A.CLASS_OF?A.CLASS_OF[g.c]:null,clsInfo=A&&A.CLASS?A.CLASS[cls]:null,main=clsInfo?clsInfo.main:[];
        const gains=(e.pid&&A&&A._T)?((A._T().e[e.pid]||{})[g.c]||null):null;
        const dexG=gains?Math.min(25,gains.dex||0):0,cunG=gains?gains.cun||0:0,cmbG=gains?gains.cmb||0:0;
        const [str,spd,dex,cun,cmb]=g.a,res=rng?rng.res:2;
        const trait=T&&T.TRAITS?T.TRAITS[g.m]:null,obed=Math.max(0,Math.min(100,(OBEDIENCE[g.m]??70)+g.ob));
        const age=Math.max(0,(now()-g.bt)/1000),cycles=Math.max(0,(Number(state.cycleCount)||1)-(g.bc||1));
        const pros=g.x?'Sim · membro aprimorado (opera como rank '+(g.r==='D'?'C':'B')+')':(g.r==='C'||g.r==='D'?'Não · aguardando prótese da Oficina':'Não precisa');
        const where=e.pid?esc(planetName(e.pid)):'Fora das colônias (em trânsito, em bolha ou desaparecida desde que deixou '+esc(planetName(e.from))+')';
        const info=[
            ['Rank',rankBadge(g.r)+' '+RANK_NAME[g.r]],
            ['Classe',clsInfo?clsInfo.label:'—'],
            ['Obediência',obed+'%'+(trait?' · <span style="color:'+trait.color+'">'+trait.icon+' '+trait.label+'</span>':'')],
            ['Prótese',pros],
            ['Idade',dur(age)+(cycles?' · '+cycles+' ciclo'+(cycles>1?'s':''):' · emergiu neste ciclo')],
            ['Nascida em',esc(planetName(g.bp))+' · ciclo '+(g.bc||1)],
            ['Local atual',where],
            ['Corte',esc(ownerName(g.o))],
            ['Registro',g.k+'ª '+esc(gemLabel(g.c,g.v))+' do Império'+(g.L?' · ficha reconstruída (emergiu antes do registro ou fora do Injetor)':'')]
        ];
        return '<div class="gr-sheet">'+
            '<div class="gr-head" style="--rk:'+RANK_COLOR[g.r]+'"><div class="gr-gem" style="background:'+esc((FOUNDING_GEM_DATA[g.c]||{}).color||'#ccc')+'"></div><div><b>'+esc(gemLabel(g.c,g.v))+'</b><span>'+esc(g.nm)+'</span>'+(g.v&&g.c==='quartz'?'<small>Quartzo · variante '+esc(VARIANT_LABEL[g.v]||g.v)+'</small>':'')+'</div></div>'+
            '<dl class="gr-info">'+info.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'+
            '<div class="gr-attrs"><div class="gr-attrs-title">Atributos <small>(★ principal da classe · faixa da casta)</small></div>'+
            attrRow('str','Força',str,str,rng&&rng.str,main.includes('str'),'inalterável')+
            attrRow('spd','Velocidade',spd,spd,rng&&rng.spd,main.includes('spd'),'inalterável')+
            attrRow('dex','Destreza',dex+dexG,dex,rng&&rng.dex,main.includes('dex'),dexG?'+'+Math.round(dexG)+' de treino':'melhora com treino')+
            '<div class="gr-attr"><span>Resistência</span><i class="gr-res">'+'◆'.repeat(res)+'<u>'+'◆'.repeat(5-res)+'</u></i><strong>'+res+'</strong><small>1–5 · da casta</small></div>'+
            attrRow('cun','Astúcia',cun+cunG,cun,rng&&rng.cun,main.includes('cun'),cunG?'+'+Math.round(cunG)+' de esforço':'sem limite')+
            attrRow('cmb','Combate',cmb+cmbG,cmb,rng&&rng.cmb,main.includes('cmb'),cmbG?'+'+Math.round(cmbG)+' de treino':'sem limite')+
            '</div></div>';
    }
    function open(id){
        let m=document.getElementById('gem-sheet-modal');
        if(!m){m=document.createElement('div');m.id='gem-sheet-modal';m.className='modal-backdrop';m.onclick=ev=>{if(ev.target===m)close();};
            m.innerHTML='<div class="modal-window gr-window"><div class="card-header"><b class="title-font">Ficha da Gem</b><button class="btn" type="button" onclick="GempireRoster.close()" aria-label="Fechar">✕</button></div><div id="gem-sheet-body"></div></div>';document.body.appendChild(m);}
        m.classList.remove('hidden');m.dataset.id=id;document.getElementById('gem-sheet-body').innerHTML=sheet(id);
    }
    function close(){const m=document.getElementById('gem-sheet-modal');if(m)m.remove();}

    window.GempireRoster={born,reconcile,update,avg,best,search,find,sheet,open,close,searchCard,setQuery,initials,fullName,_all:all};
})();
