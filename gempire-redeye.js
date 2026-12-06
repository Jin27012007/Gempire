// Gempire · Olho Vermelho
// Missões com rota: cada sonda pode varrer vários mundos (um sistema inteiro) em uma viagem,
// transmitindo cada relatório assim que conclui a varredura. Inclui exploração automática,
// recolhimento e o desenho das sondas em órbita, no sistema e em trânsito na galáxia.
(function(){
    'use strict';
    const SURVEY_SECONDS=10;
    const list=()=>(state.redEyeMissions=Array.isArray(state.redEyeMissions)?state.redEyeMissions:[]);
    const active=()=>list().filter(m=>m&&m.active);
    const P=id=>PLANETS[id];
    const name=id=>(P(id)&&(P(id).shortName||P(id).name))||'?';
    const sysOf=id=>(P(id)&&P(id).systemId)||'home_system';
    const ticker=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,e);};
    const refresh=()=>{if(typeof updateHUD==='function')updateHUD();if(typeof renderDrawerContent==='function')renderDrawerContent();};

    function normalize(m){
        if(!Array.isArray(m.targets))m.targets=[m.planetId].filter(Boolean);
        if(typeof m.idx!=='number')m.idx=Math.max(0,m.targets.indexOf(m.planetId));
        if(!m.from)m.from=m.phase==='returning'?m.planetId:(m.originId||'homeworld');
        if(typeof m.surveyed!=='number')m.surveyed=0;
        return m;
    }
    // Mundos já designados a uma missão ativa (ainda não varridos) não são escolhidos de novo.
    function claimed(){
        const s=new Set();
        active().forEach(m=>{normalize(m);if(m.phase==='returning')return;m.targets.slice(m.idx).forEach(id=>s.add(id));});
        return s;
    }
    function openTargets(ids){const c=claimed();return ids.filter(id=>P(id)&&!P(id).scouted&&!c.has(id));}
    // Ordem de visita: vizinho mais próximo a partir da origem.
    function route(origin,ids){
        const left=ids.slice(),out=[];let at=origin;
        while(left.length){left.sort((a,b)=>getSpaceTravelSeconds(at,a)-getSpaceTravelSeconds(at,b));at=left.shift();out.push(at);}
        return out;
    }
    function launch(targets,requestedOrigin,quiet){
        targets=openTargets((Array.isArray(targets)?targets:[targets]).filter(Boolean));
        if(!targets.length){if(!quiet)ticker('Nenhum mundo desconhecido livre para reconhecer nesse destino.',true);return null;}
        let origin=requestedOrigin&&P(requestedOrigin)?requestedOrigin:pickRedEyeOrigin(targets[0]);
        if(!origin||getAvailableRedEyeCountAt(origin)<1){if(!quiet)ticker('Não há Olho Vermelho livre'+(requestedOrigin?' em '+name(requestedOrigin):'')+'. Aguarde uma missão ou construa outra unidade.',true);return null;}
        targets=route(origin,targets);
        const m={id:'eye_'+Date.now()+'_'+Math.floor(Math.random()*1e5),originId:origin,targets,idx:0,planetId:targets[0],from:origin,
            phase:'outbound',phaseProgress:0,phaseDuration:getSpaceTravelSeconds(origin,targets[0]),progress:0,active:true,surveyed:0,auto:!!quiet,reportDraft:null};
        list().push(m);
        ticker('Olho Vermelho partiu de '+name(origin)+(targets.length>1?' para varrer '+targets.length+' mundos de '+getStarSystemName(sysOf(targets[0])):' rumo a '+name(targets[0]))+'.');
        refresh();return m;
    }
    function startRedEyeMission(target,origin){
        if(!Array.isArray(target)&&(!P(target)||P(target).scouted)){ticker('Selecione um planeta ainda não reconhecido.',true);return;}
        return launch(target,origin,false);
    }
    function sweepSystem(systemId,origin){
        const ids=getPlanetsInStarSystem(systemId).map(p=>p.id);
        return launch(ids,origin,false);
    }
    function transmit(p){
        const report=createRedEyeReport(p);
        p.scouted=true;p.travelUnlocked=true;p.reconnaissance=report;
        state.redEyeReports=Array.isArray(state.redEyeReports)?state.redEyeReports:[];
        state.redEyeReports.unshift(report);state.redEyeReports=state.redEyeReports.slice(0,40);
        ticker('📡 Relatório transmitido: '+report.planetName+' reconhecido. Viagens liberadas.');
        if(typeof addChronicle==='function')addChronicle('Reconhecimento espacial',report.planetName+' foi catalogado pelo Olho Vermelho; viagens espaciais liberadas.','Destino reconhecido');
        if(window.GempireAudio&&GempireAudio.play)try{GempireAudio.play("notify");}catch(e){}
    }
    function goHome(m,factor){
        const at=m.planetId||m.from;m.phase='returning';m.phaseProgress=0;
        m.phaseDuration=Math.max(6,getSpaceTravelSeconds(at,m.originId)*(factor==null?1:factor));m.from=at;
    }
    function next(m){
        // Pula alvos que outra sonda já reconheceu no caminho.
        while(m.idx<m.targets.length&&P(m.targets[m.idx])&&P(m.targets[m.idx]).scouted)m.idx++;
        if(m.idx>=m.targets.length){goHome(m);return;}
        const to=m.targets[m.idx];m.phase='outbound';m.phaseProgress=0;m.phaseDuration=getSpaceTravelSeconds(m.from,to);m.planetId=to;
    }
    function updateRedEyeMission(dt){
        const ms=active();if(!ms.length){auto(dt);return;}
        const sig=ms.map(m=>m.phase+m.idx).join(',');dt=Math.max(0,Number(dt)||0);
        ms.forEach(m=>{normalize(m);
            m.phaseProgress=(Number(m.phaseProgress)||0)+dt;
            m.progress=Math.min(100,m.phaseProgress/Math.max(1,Number(m.phaseDuration)||1)*100);
            if(m.phaseProgress<m.phaseDuration)return;
            if(m.phase==='outbound'){
                const p=P(m.planetId);
                if(!p||p.scouted){m.idx++;next(m);return;}
                m.phase='survey';m.phaseProgress=0;m.phaseDuration=SURVEY_SECONDS;
            }else if(m.phase==='survey'){
                const p=P(m.planetId);if(p&&!p.scouted)transmit(p);
                m.surveyed++;m.from=m.planetId;m.idx++;next(m);
            }else{
                m.phase='completed';m.progress=100;m.active=false;
                ticker('Olho Vermelho retornou a '+name(m.originId)+(m.surveyed?' após reconhecer '+m.surveyed+' mundo(s).':'.'));
            }
        });
        // Missões antigas concluídas não precisam ficar no save.
        state.redEyeMissions=list().filter(m=>m&&m.active).concat(list().filter(m=>m&&!m.active).slice(-6));
        auto(dt);
        const changed=sig!==active().map(m=>m.phase+m.idx).join(','),t=performance.now();
        if(changed||t-(updateRedEyeMission.uiAt||0)>500){updateRedEyeMission.uiAt=t;refresh();}
    }
    function recall(id){
        const m=active().find(x=>x.id===id);if(!m)return;normalize(m);if(m.phase==='returning')return;
        // Em trânsito, volta proporcional ao trecho já percorrido.
        const factor=m.phase==='outbound'?Math.min(1,m.phaseProgress/Math.max(1,m.phaseDuration)):1;
        if(m.phase==='outbound'&&m.from!==m.planetId){const at=m.from;m.planetId=at;}
        m.targets=m.targets.slice(0,m.idx);goHome(m,factor);
        ticker('Olho Vermelho recolhido; retornando a '+name(m.originId)+'.');refresh();
    }
    // Exploração automática: sondas livres seguem para o sistema desconhecido mais próximo.
    let autoClock=0;
    function auto(dt){
        if(!state.redEyeAuto)return;autoClock+=dt;if(autoClock<2)return;autoClock=0;
        const origins=getRedEyeOrigins();if(!origins.length)return;
        const c=claimed(),bySys=new Map();
        Object.values(PLANETS).forEach(p=>{if(p.scouted||c.has(p.id))return;const s=sysOf(p.id);if(!bySys.has(s))bySys.set(s,[]);bySys.get(s).push(p.id);});
        if(!bySys.size)return;
        let best=null;
        origins.forEach(o=>bySys.forEach((ids,s)=>{const d=Math.min(...ids.map(id=>getSpaceTravelSeconds(o,id)));if(!best||d<best.d)best={o,ids,d};}));
        if(best)launch(best.ids,best.o,true);
    }
    function toggleAuto(on){
        state.redEyeAuto=on==null?!state.redEyeAuto:!!on;autoClock=2;
        ticker(state.redEyeAuto?'Exploração automática ativada: Olhos Vermelhos livres buscarão mundos desconhecidos.':'Exploração automática desativada.');
        refresh();
    }
    const PHASE={outbound:'a caminho',survey:'varrendo',returning:'retornando'};
    function panel(){
        const total=getTotalRedEyeCount(),free=getAvailableRedEyeCount(),ms=active().map(normalize);
        const left=Object.values(PLANETS).filter(p=>!p.scouted).length;
        let h='<div class="card redeye-panel"><div class="card-header"><b class="card-title">👁 Olhos Vermelhos</b><span class="badge">'+free+' livre(s) / '+total+'</span></div>';
        if(!total){h+='<p class="structure-desc">Nenhum Olho Vermelho construído. Erga um na aba Estruturas (até 3 por mundo).</p></div>';return h;}
        h+='<p class="structure-desc">Cada sonda varre um sistema inteiro numa só viagem e transmite cada relatório na hora. '+left+' mundo(s) ainda desconhecido(s).</p>';
        h+='<button class="btn btn-block '+(state.redEyeAuto?'btn-emerald active':'')+'" onclick="GempireRedEye.toggleAuto()">'+(state.redEyeAuto?'✓ Exploração automática ligada':'Ativar exploração automática')+'</button>';
        if(!ms.length)h+='<small style="display:block;color:var(--text-muted);margin-top:6px">Nenhuma sonda em missão.</small>';
        ms.forEach(m=>{
            const sys=getStarSystemName(sysOf(m.targets[m.targets.length-1]||m.planetId));
            const where=m.phase==='returning'?'→ '+name(m.originId):name(m.planetId);
            h+='<div class="stat-box"><b>'+escapeHTML(name(m.originId))+' → '+escapeHTML(m.targets.length>1?'Sistema '+sys:name(m.targets[0]||m.planetId))+'</b>'+
               '<small style="display:block;color:var(--text-muted)">'+(PHASE[m.phase]||m.phase)+' · '+escapeHTML(where)+' · '+m.surveyed+'/'+m.targets.length+' varrido(s)'+(m.auto?' · automática':'')+'</small>'+
               '<div class="founding-progress"><div style="width:'+Math.round(m.progress||0)+'%"></div></div>'+
               (m.phase!=='returning'?'<button class="btn btn-block" onclick="GempireRedEye.recall(\''+m.id+'\')">↩ Recolher</button>':'')+'</div>';
        });
        return h+'</div>';
    }
    function sweepButton(systemId){
        const n=openTargets(getPlanetsInStarSystem(systemId).map(p=>p.id)).length;
        if(!n||getTotalRedEyeCount()<1)return '';
        return '<button class="btn btn-emerald" '+(getAvailableRedEyeCount()<1?'disabled':'')+' onclick="GempireRedEye.sweepSystem(\''+systemId+'\')">👁 Varrer'+(n>1?' ('+n+')':'')+'</button>';
    }

    // ---- Desenho -----------------------------------------------------------------------
    function drawOrbiters(planet,cx,cy,radius,time){
        const n=getAvailableRedEyeCountAt(planet.id);if(n<1)return;
        const s=Math.max(5,Math.min(13,radius*.055));
        for(let i=0;i<n;i++){
            const a=time*.00011*(1+i*.18)+i*2.09+1,rx=radius*(1.55+i*.09),ry=radius*(.52+i*.05),x=cx+Math.cos(a)*rx,y=cy+Math.sin(a)*ry;
            if(Math.sin(a)<0&&Math.hypot(x-cx,y-cy)<radius*1.02)continue;
            ctx.save();ctx.globalAlpha=.9;GempirePlanetArt.drawRedEye(ctx,x,y,s,time+i*700);ctx.restore();
        }
    }
    const lerp=(a,b,k)=>a+(b-a)*k;
    function drawSystemEyes(time){
        const pts={};starMapHitTargets.forEach(t=>{if(t.type==='planet')pts[t.id]=t;});
        // Sondas estacionadas.
        Object.keys(pts).forEach(id=>{const n=getAvailableRedEyeCountAt(id),t=pts[id];for(let i=0;i<n;i++){const a=time*.0012+i*2.1;GempirePlanetArt.drawRedEye(ctx,t.x+Math.cos(a)*15,t.y+Math.sin(a)*9,3.6,time);}});
        active().forEach(m=>{normalize(m);
            const k=Math.min(1,(m.phaseProgress||0)/Math.max(1,m.phaseDuration||1));
            const a=m.phase==='returning'?m.from:m.phase==='survey'?m.planetId:m.from,b=m.phase==='returning'?m.originId:m.planetId;
            let x,y;
            if(m.phase==='survey'&&pts[b]){const ang=time*.003;x=pts[b].x+Math.cos(ang)*14;y=pts[b].y+Math.sin(ang)*9;
                ctx.save();ctx.strokeStyle='rgba(248,113,113,'+(.35+.3*Math.sin(time*.01))+')';ctx.lineWidth=1;ctx.beginPath();ctx.arc(pts[b].x,pts[b].y,10+8*((time*.001)%1),0,Math.PI*2);ctx.stroke();ctx.restore();}
            else if(pts[a]&&pts[b]){x=lerp(pts[a].x,pts[b].x,k);y=lerp(pts[a].y,pts[b].y,k);}
            else if(pts[b]){const {cx,cy}=getVisibleCenter(canvasWidth,canvasHeight),ang=Math.atan2(pts[b].y-cy,pts[b].x-cx),far=Math.max(canvasWidth,canvasHeight)*.6;
                const ox=pts[b].x+Math.cos(ang)*far,oy=pts[b].y+Math.sin(ang)*far;x=lerp(ox,pts[b].x,k);y=lerp(oy,pts[b].y,k);}
            else if(pts[a]){const {cx,cy}=getVisibleCenter(canvasWidth,canvasHeight),ang=Math.atan2(pts[a].y-cy,pts[a].x-cx),far=Math.max(canvasWidth,canvasHeight)*.6;
                x=lerp(pts[a].x,pts[a].x+Math.cos(ang)*far,k);y=lerp(pts[a].y,pts[a].y+Math.sin(ang)*far,k);}
            if(x==null)return;GempirePlanetArt.drawRedEye(ctx,x,y,6.5,time);
        });
    }
    function drawGalaxyEyes(time){
        const stars={};starMapHitTargets.forEach(t=>{if(t.type==='star')stars[t.id]=t;});
        active().forEach(m=>{normalize(m);
            const a=sysOf(m.phase==='survey'?m.planetId:m.from),b=sysOf(m.phase==='returning'?m.originId:m.planetId);
            const A=stars[a],B=stars[b];if(!A&&!B)return;
            const k=m.phase==='survey'?1:Math.min(1,(m.phaseProgress||0)/Math.max(1,m.phaseDuration||1));
            let x,y;
            if(a===b||m.phase==='survey'){const S=B||A,ang=time*.002;x=S.x+Math.cos(ang)*(S.radius+6);y=S.y+Math.sin(ang)*(S.radius*.6+4);}
            else if(A&&B){x=lerp(A.x,B.x,k);y=lerp(A.y,B.y,k);
                ctx.save();ctx.setLineDash([3,5]);ctx.strokeStyle='rgba(248,113,113,.45)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(B.x,B.y);ctx.stroke();ctx.restore();}
            else return;
            GempirePlanetArt.drawRedEye(ctx,x,y,6,time);
        });
    }

    const baseFleet=window.drawFleetShips;
    if(typeof baseFleet==='function')window.drawFleetShips=function(planet,cx,cy,radius,time){baseFleet.apply(this,arguments);try{drawOrbiters(planet,cx,cy,radius,time);}catch(e){}};
    const baseMap=window.drawStarMap;
    if(typeof baseMap==='function')window.drawStarMap=function(time){baseMap.apply(this,arguments);try{state.starMapView==='system'?drawSystemEyes(time):drawGalaxyEyes(time);}catch(e){}};

    window.startRedEyeMission=startRedEyeMission;
    window.updateRedEyeMission=updateRedEyeMission;
    window.GempireRedEye={startRedEyeMission,sweepSystem,recall,toggleAuto,panel,sweepButton,launch,_route:route};
})();
