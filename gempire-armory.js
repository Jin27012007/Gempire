/* =========================================================================
 * GEMPIRE · Arsenal rebelde
 *
 * Nos planetas onde a resistência cresce, as rebeldes montam forjas
 * escondidas e produzem armas. Cada arma dá um bônus nos atributos da Gem
 * enquanto ela a empunha:
 *   Espada            +6 Destreza, +5 Combate
 *   Arco              +6 Astúcia, +4 Destreza      (emboscadas à distância)
 *   Machado           +7 Força, +3 Combate
 *   Martelo de guerra +11 Força, +3 Combate, −3 Velocidade
 *   Escudo            +1 Resistência, +2 Combate   (segunda mão: vai junto de outra arma)
 * Cada rebelde empunha uma arma e, se houver, um escudo. Armas além do número
 * de rebeldes ficam guardadas (o arsenal cresce até um pouco além delas).
 *
 * Produção: células (fase 2) forjam devagar, insurreições (3) mais rápido e
 * mundos rebeldes (4) a todo vapor. Cada arma consome minerais roubados do
 * planeta; sem minerais, a forja anda a meia velocidade. As rebeldes
 * escolhem as armas conforme quem são: soldadas preferem machados, martelos
 * e espadas; técnicas, arcos e espadas.
 * O Império destrói armas em contenções e ataques vitoriosos, e os canhões
 * das naves em órbita bombardeiam as forjas durante a guerra.
 * Guardado em planet.resistance.arsenal.
 * ========================================================================= */
(function(){
    'use strict';
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const activeId=()=>state.activeColonyPlanetId||'homeworld';
    const econ=p=>p.id===activeId()?state:ensurePlanetEconomy(p,false);
    const WEAPONS={
        sword:{label:'Espada',plural:'Espadas',icon:'🗡️',buff:{dex:6,cmb:5},desc:'Lâmina versátil.'},
        bow:{label:'Arco',plural:'Arcos',icon:'🏹',buff:{cun:6,dex:4},desc:'Ataca à distância; ideal para emboscadas.'},
        axe:{label:'Machado',plural:'Machados',icon:'🪓',buff:{str:7,cmb:3},desc:'Golpes pesados.'},
        hammer:{label:'Martelo de guerra',plural:'Martelos de guerra',icon:'🔨',buff:{str:11,cmb:3,spd:-3},desc:'Esmaga defesas, mas pesa.'},
        shield:{label:'Escudo',plural:'Escudos',icon:'🛡️',buff:{res:1,cmb:2},desc:'Vai na outra mão: mais difícil de poofar.'}
    };
    const HAND=['sword','bow','axe','hammer'];
    const COST=8; // minerais por arma
    const RATE=[0,0,.25,.6,1.5]; // armas por minuto, por fase
    const SOLDIER=new Set(['quartz','ruby','topaz','jade','obsidian','snowflake_obsidian','agate','hessonite','pyrope','bismuth']);
    const ATTR_LABEL={str:'Força',spd:'Velocidade',dex:'Destreza',res:'Resistência',cun:'Astúcia',cmb:'Combate'};

    function arsenal(r){
        const a=r.arsenal=r.arsenal&&typeof r.arsenal==='object'?r.arsenal:{};
        Object.keys(WEAPONS).forEach(k=>a[k]=Math.max(0,Math.floor(Number(a[k])||0)));a.progress=Number(a.progress)||0;a.made=Number(a.made)||0;a.lost=Number(a.lost)||0;
        return a;
    }
    const handCount=a=>HAND.reduce((s,k)=>s+a[k],0);
    const total=a=>handCount(a)+a.shield;
    // Proporção soldadas × técnicas entre as rebeldes.
    function soldierShare(r){let s=0,n=0;Object.entries(r.memberCastes||{}).forEach(([k,v])=>{const c=k.split('|')[0],x=Math.max(0,Number(v)||0);n+=x;if(SOLDIER.has(c))s+=x;});return n?s/n:.5;}
    function pick(r,a){
        const m=Math.max(1,Number(r.members)||0);
        if(a.shield<handCount(a)*.6&&a.shield<m+2)return 'shield';
        const s=soldierShare(r),w={sword:1,bow:.4+1.6*(1-s),axe:.3+1.2*s,hammer:.2+1*s};
        let t=Object.values(w).reduce((x,y)=>x+y,0)*Math.random();for(const k of HAND){t-=w[k];if(t<=0)return k;}return 'sword';
    }
    // Chamado pelo módulo de Resistência a cada passo (segundos).
    function tick(p,r,step){
        const a=arsenal(r),ph=Math.max(0,Math.min(4,Number(r.phase)||0)),m=Number(r.members)||0;
        if(!m||!RATE[ph])return;
        if(handCount(a)>=m+4&&a.shield>=m+2)return;
        const e=econ(p),hasOre=(Number(e.minerals)||0)>=COST;
        a.progress+=RATE[ph]*(hasOre?1:.5)*step/60;
        while(a.progress>=1){
            a.progress-=1;const k=pick(r,a);
            if(k==='shield'?a.shield>=m+2:handCount(a)>=m+4){continue;}
            a[k]++;a.made++;if(hasOre)e.minerals=Math.max(0,(Number(e.minerals)||0)-COST);
            if(p.id===activeId())state.minerals=e.minerals;
        }
    }
    // Bônus médio por rebelde (o que cada uma empunha, em média).
    function avgBuff(p){
        const r=p&&p.resistance,out={str:0,spd:0,dex:0,res:0,cun:0,cmb:0};if(!r||!r.arsenal)return out;
        const a=arsenal(r),m=Number(r.members)||0;if(!m)return out;
        const h=handCount(a),sh=Math.min(1,m/Math.max(1,h)),ss=Math.min(1,m/Math.max(1,a.shield));
        HAND.forEach(k=>{const n=a[k]*sh;Object.entries(WEAPONS[k].buff).forEach(([s,v])=>out[s]+=n*v/m);});
        Object.entries(WEAPONS.shield.buff).forEach(([s,v])=>out[s]+=a.shield*ss*v/m);
        return out;
    }
    function armedShare(p){const r=p&&p.resistance;if(!r||!r.arsenal||!r.members)return 0;return Math.min(1,handCount(arsenal(r))/r.members);}
    // Perdas: fração do arsenal destruída (contenção, ataque, bombardeio).
    function destroy(p,frac,why){
        const r=p&&p.resistance;if(!r||!r.arsenal)return 0;const a=arsenal(r);let n=0;
        Object.keys(WEAPONS).forEach(k=>{const d=Math.round(a[k]*frac+(Math.random()<a[k]*frac%1?1:0));const x=Math.min(a[k],d);a[k]-=x;n+=x;});
        a.lost+=n;return n;
    }
    // Bombardeio orbital: cada salva pode atingir uma forja.
    function bomb(p,volley){const r=p&&p.resistance;if(!r||!r.arsenal||!total(arsenal(r)))return 0;return destroy(p,Math.min(.25,volley/800));}
    function summaryText(p){const r=p&&p.resistance;if(!r||!r.arsenal)return '';const a=arsenal(r);return Object.keys(WEAPONS).filter(k=>a[k]>0).map(k=>a[k]+' '+(a[k]===1?WEAPONS[k].label:WEAPONS[k].plural).toLowerCase()).join(', ');}
    function buffText(p){const b=avgBuff(p);return Object.entries(b).filter(([,v])=>Math.abs(v)>=.05).map(([k,v])=>(v>0?'+':'')+(Math.round(v*10)/10).toLocaleString('pt-BR')+' '+ATTR_LABEL[k]).join(', ');}
    // Linha para o painel de Resistência.
    function line(p,known){
        const r=p&&p.resistance;if(!r||!r.arsenal)return '';const a=arsenal(r);
        if(!total(a))return '';
        if(!known)return '<div class="resist-arsenal"><b>⚒ Forjas rebeldes</b><small>As rebeldes estão forjando armas. Safiras ou espiãs revelariam o arsenal.</small></div>';
        return '<div class="resist-arsenal"><b>⚒ Arsenal rebelde · '+total(a)+' arma(s)</b><small>'+Object.keys(WEAPONS).filter(k=>a[k]>0).map(k=>WEAPONS[k].icon+' '+a[k]+' '+esc((a[k]===1?WEAPONS[k].label:WEAPONS[k].plural).toLowerCase())).join(' · ')+'</small>'+
            '<small>'+Math.round(armedShare(p)*100)+'% das rebeldes armadas · bônus médio por rebelde: '+esc(buffText(p)||'nenhum')+'</small>'+
            (Number(r.phase)>=2&&Number(r.members)>0?'<small class="governance-muted">Forja '+(Number(r.phase)>=4?'a todo vapor':Number(r.phase)>=3?'acelerada':'lenta')+' · cada arma rouba '+COST+' minerais. Contenções e ataques destroem armas; canhões de naves em órbita bombardeiam as forjas na guerra.</small>':'')+'</div>';
    }
    function codex(){return '<div class="attr-table-wrap"><table class="attr-table"><thead><tr><th>Arma</th><th>Bônus enquanto empunhada</th></tr></thead><tbody>'+Object.values(WEAPONS).map(w=>'<tr><td>'+w.icon+' '+esc(w.label)+'</td><td>'+Object.entries(w.buff).map(([k,v])=>(v>0?'+':'')+v+' '+ATTR_LABEL[k]).join(', ')+' <small>'+esc(w.desc)+'</small></td></tr>').join('')+'</tbody></table></div>';}

    window.GempireArmory={WEAPONS,arsenal,tick,avgBuff,armedShare,destroy,bomb,line,codex,summaryText,buffText};
})();
