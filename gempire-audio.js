/* =========================================================================
 * GEMPIRE · Som (música, ambiente e efeitos)
 *
 * Tudo é sintetizado em tempo real com Web Audio: nenhum arquivo de áudio,
 * então o jogo continua cabendo num único HTML.
 *
 * Música gerativa, com clima por tela, trocando suavemente:
 *   Trono   · cristalino: pads em lídio, sinos de vidro, baixo suave
 *   Galáxia · espaço profundo: acordes suspensos, sinos esparsos, drone grave
 *   Crosta  · mineral: dórico, marimba de pedra
 *   Guerra  · (qualquer guerra aberta) menor, tambores graves e ostinato
 * Ambiente: zumbido do espaço e do planeta por baixo da música.
 * Efeitos: cliques, avisos, erros, crônica, Gems emergindo, Diamantes,
 * construções, forja, naves, desastres (meteoro, terremoto, erupção,
 * tsunami, tempestade, escudo, interceptação, emboscada), golpes de cinese,
 * Gems poofadas e estilhaçadas, guerra declarada, vitória e derrota.
 *
 * O navegador só libera o som depois do primeiro toque/tecla do jogador.
 * Volumes ficam em localStorage (gempire_audio_v1), fora dos saves.
 * ========================================================================= */
(function(){
    'use strict';
    const KEY='gempire_audio_v1';
    const cfg=(()=>{try{const c=JSON.parse(localStorage.getItem(KEY)||'{}');return {on:c.on!==false,music:Number.isFinite(c.music)?c.music:.55,sfx:Number.isFinite(c.sfx)?c.sfx:.8,amb:Number.isFinite(c.amb)?c.amb:.5};}catch(e){return {on:true,music:.55,sfx:.8,amb:.5};}})();
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(cfg));}catch(e){}};
    const mtof=m=>440*Math.pow(2,(m-69)/12);
    const rnd=(a,b)=>a+Math.random()*(b-a);
    const pick=a=>a[Math.floor(Math.random()*a.length)];

    let ctx=null,master,musicBus,sfxBus,ambBus,revIn,noiseBuf,started=false;
    function init(){
        if(ctx)return ctx;
        const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
        try{ctx=new AC({latencyHint:'playback'});}catch(e){try{ctx=new AC();}catch(e2){return null;}}
        const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.knee.value=12;comp.ratio.value=4;comp.attack.value=.005;comp.release.value=.25;
        master=ctx.createGain();master.connect(comp);comp.connect(ctx.destination);
        musicBus=ctx.createGain();sfxBus=ctx.createGain();ambBus=ctx.createGain();
        [musicBus,sfxBus,ambBus].forEach(b=>b.connect(master));
        // Reverberação leve: quatro linhas de atraso com realimentação e filtro (bem mais barata
        // que a convolução, que engasgava o áudio em aparelhos modestos).
        revIn=ctx.createGain();revIn.gain.value=.9;const revOut=ctx.createGain();revOut.gain.value=.42;
        const pre=ctx.createBiquadFilter();pre.type='lowpass';pre.frequency.value=4200;revIn.connect(pre);
        [[.0437,.78,-.6],[.0571,.76,.6],[.0683,.74,-.25],[.0797,.72,.25]].forEach(([dt,fb,pn])=>{
            const d=ctx.createDelay(.2);d.delayTime.value=dt;const g=ctx.createGain();g.gain.value=fb;const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2600;
            pre.connect(d);d.connect(lp);lp.connect(g);g.connect(d);
            const p=ctx.createStereoPanner?ctx.createStereoPanner():null;if(p){p.pan.value=pn;lp.connect(p);p.connect(revOut);}else lp.connect(revOut);
        });
        revOut.connect(master);
        noiseBuf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const nd=noiseBuf.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
        applyVolumes();
        return ctx;
    }
    function applyVolumes(){
        if(!ctx)return;const t=ctx.currentTime,on=cfg.on?1:0;
        master.gain.setTargetAtTime(on,t,.08);
        musicBus.gain.setTargetAtTime(cfg.music*.55,t,.3);sfxBus.gain.setTargetAtTime(cfg.sfx*.9,t,.05);ambBus.gain.setTargetAtTime(cfg.amb*.35,t,.5);
    }

    // ------------------------------------------------------------ vozes
    // Envelope simples: ataque linear, queda exponencial até quase zero.
    function env(g,t,a,peak,d){g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+d);}
    let cineBus=null,cineOn=false; // trilha da abertura: um barramento próprio que some ao pular
    // Cada voz é desligada do grafo quando termina (sem isso os nós se acumulam e o áudio pesa com o tempo).
    let live=0,vStop=0;const dead=[];
    function out(node,bus,wet){if(cineOn&&cineBus&&bus===sfxBus)bus=cineBus;node.connect(bus);let s=null;if(wet>0){s=ctx.createGain();s.gain.value=wet;node.connect(s);s.connect(revIn);}
        dead.push([Math.max(vStop,ctx.currentTime)+.6,node,s]);vStop=0;}
    function sweep(){if(!ctx)return;const t=ctx.currentTime;for(let i=dead.length-1;i>=0;i--){const d=dead[i];if(d[0]<t){try{d[1].disconnect();}catch(e){}if(d[2])try{d[2].disconnect();}catch(e){}dead.splice(i,1);}}}
    const busy=lim=>live>lim; // muitas vozes soando: a música espera
    function osc(type,f,t,stop){const o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);o.start(t);o.stop(stop);live++;o.onended=()=>{live--;try{o.disconnect();}catch(e){}};if(stop>vStop)vStop=stop;return o;}
    function noise(t,dur){const s=ctx.createBufferSource();s.buffer=noiseBuf;s.loop=true;s.start(t,Math.random()*1.5);s.stop(t+dur);live++;s.onended=()=>{live--;try{s.disconnect();}catch(e){}};if(t+dur>vStop)vStop=t+dur;return s;}
    function pan(v){if(!ctx.createStereoPanner)return null;const p=ctx.createStereoPanner();p.pan.value=v;return p;}

    // Pad: duas serras desafinadas por nota, filtro passa-baixa, ataque e soltura lentos.
    function pad(notes,t,dur,vol,cut,bus){
        const g=ctx.createGain(),f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=cut||900;f.Q.value=.4;
        g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(2.5,dur*.35));g.gain.setValueAtTime(vol,t+dur*.7);g.gain.exponentialRampToValueAtTime(0.0001,t+dur+2.5);
        notes.forEach((m,i)=>{(i===0?[-7,7]:[rnd(-6,6)]).forEach(c=>{const o=osc('sawtooth',mtof(m),t,t+dur+2.6);o.detune.value=c;const pg=ctx.createGain();pg.gain.value=(i===0?.5:.8)/notes.length;o.connect(pg);pg.connect(f);});});
        f.connect(g);out(g,bus||musicBus,.5);
    }
    // Sino de vidro: parcial fundamental + parciais inarmônicas, queda longa.
    function bell(m,t,vol,bus,wet,len){
        const f0=mtof(m),g=ctx.createGain();env(g,t,.005,vol,len||2.6);
        [[1,1],[2.76,.35],[5.4,.13]].forEach(([r,a])=>{if(f0*r>16000)return;const o=osc('sine',f0*r,t,t+(len||2.6)+.1);const pg=ctx.createGain();pg.gain.value=a;o.connect(pg);pg.connect(g);});
        const p=pan(rnd(-.5,.5));if(p){g.connect(p);out(p,bus||musicBus,wet??.8);}else out(g,bus||musicBus,wet??.8);
    }
    // Marimba de pedra / dedilhado.
    function pluck(m,t,vol,bus,type,len){
        const g=ctx.createGain(),f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(mtof(m)*6,t);f.frequency.exponentialRampToValueAtTime(mtof(m)*1.5,t+(len||.6));
        env(g,t,.004,vol,len||.6);const o=osc(type||'triangle',mtof(m),t,t+(len||.6)+.05);o.connect(f);f.connect(g);out(g,bus||musicBus,.35);
    }
    function sub(m,t,dur,vol,bus){const g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+1.2);g.gain.setValueAtTime(vol,t+dur*.8);g.gain.exponentialRampToValueAtTime(0.0001,t+dur+1.5);const o=osc('sine',mtof(m),t,t+dur+1.6);o.connect(g);out(g,bus||musicBus,.1);}
    // Tambor grave (taiko): seno com queda de afinação + ruído abafado.
    function drum(t,vol,bus,f){
        const g=ctx.createGain();env(g,t,.003,vol,.55);const o=osc('sine',f||110,t,t+.7);o.frequency.exponentialRampToValueAtTime((f||110)*.38,t+.35);o.connect(g);out(g,bus||musicBus,.25);
        const ng=ctx.createGain(),nf=ctx.createBiquadFilter();nf.type='lowpass';nf.frequency.value=700;env(ng,t,.002,vol*.5,.12);const n=noise(t,.2);n.connect(nf);nf.connect(ng);out(ng,bus||musicBus,.2);
    }
    // Metais graves: serra filtrada com abertura de filtro.
    function brass(notes,t,dur,vol,bus){
        const g=ctx.createGain(),f=ctx.createBiquadFilter();f.type='lowpass';f.Q.value=2;f.frequency.setValueAtTime(250,t);f.frequency.linearRampToValueAtTime(1400,t+dur*.35);f.frequency.exponentialRampToValueAtTime(400,t+dur);
        g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+.12);g.gain.setValueAtTime(vol,t+dur*.75);g.gain.exponentialRampToValueAtTime(0.0001,t+dur+.4);
        notes.forEach(m=>{[-5,5].forEach(c=>{const o=osc('sawtooth',mtof(m),t,t+dur+.5);o.detune.value=c;const pg=ctx.createGain();pg.gain.value=1/notes.length/2;o.connect(pg);pg.connect(f);});});
        f.connect(g);out(g,bus||musicBus,.4);
    }

    // ------------------------------------------------------------ música gerativa
    // Cada clima: andamento, duração do acorde em tempos, progressão (MIDI) e escala para melodia.
    const MOODS={
        throne:{bpm:66,beats:8,cut:1100,chords:[[50,57,61,64,66],[52,59,62,66,69],[47,54,59,62,66],[43,50,59,62,66]],scale:[74,76,78,81,83,85,86,88],
            beat(t,b,ch,s){if(b%2===0&&Math.random()<.55)bell(pick(s.scale),t,.05);if(b===0)sub(ch[0]-12,t,s.dur,.09);if(Math.random()<.12)bell(pick(s.scale)+12,t+s.spb/2,.025);}},
        starmap:{bpm:52,beats:12,cut:700,chords:[[45,52,57,59,64],[41,48,55,59,64],[48,55,60,62,67],[43,50,55,57,62]],scale:[69,71,72,76,79,81,84],
            beat(t,b,ch,s){if(b===0)sub(ch[0]-12,t,s.dur,.12);if(Math.random()<.22)bell(pick(s.scale),t,.04,null,.95,4);if(b===6&&Math.random()<.5)bell(ch[ch.length-1]+12,t,.03,null,1,5);}},
        colony:{bpm:72,beats:8,cut:850,chords:[[48,55,58,62,63],[53,57,60,63,67],[51,55,58,62,65],[46,53,57,62,65]],scale:[60,62,63,65,67,69,70,72,74],
            beat(t,b,ch,s){if(b===0)sub(ch[0]-12,t,s.dur,.09);const m=pick(s.scale);if(Math.random()<.5)pluck(m,t,.07,null,'triangle',.7);if(Math.random()<.25)pluck(m+7,t+s.spb/2,.04,null,'triangle',.5);}},
        // Era de Ouro: o Trono mais luminoso, com sinos em cascata.
        golden:{bpm:70,beats:8,cut:1600,chords:[[50,57,62,66,69],[47,54,59,62,66],[43,50,55,59,62],[45,52,57,61,64]],scale:[74,76,78,79,81,83,85,86,88,90],
            beat(t,b,ch,s){if(b===0)sub(ch[0]-12,t,s.dur,.1);bell(pick(s.scale),t,.045);if(Math.random()<.5)bell(pick(s.scale)+12,t+s.spb/2,.03);if(b===4)sparkleM(t,ch);}},
        war:{bpm:84,beats:8,cut:650,chords:[[45,52,57,60],[41,48,53,57],[38,45,50,53],[40,47,52,56]],scale:[57,59,60,62,64,65,68,69],
            beat(t,b,ch,s){drum(t,b%4===0?.32:.14,null,b%4===0?95:130);if(b%4===3)drum(t+s.spb/2,.12,null,140);
                pluck(ch[0]-12+(b%2?7:0),t,.09,null,'sawtooth',.25);pluck(ch[0]-12+(b%2?7:0),t+s.spb/2,.06,null,'sawtooth',.2);
                if(b===0&&Math.random()<.6)brass([ch[0],ch[1]],t,s.spb*3,.08);if(b===4&&Math.random()<.35)bell(pick(s.scale)+12,t,.035);}}
    };
    // Cutscenes (forja de Diamante, nascimento da Matriarca): só pads e sinos raros.
    // Poucas vozes, para o áudio não engasgar enquanto a cena pesa no processador.
    MOODS.cutscene={bpm:56,beats:8,cut:900,chords:[[50,57,62,66],[47,54,59,62],[43,50,55,59],[45,52,57,61]],scale:[74,78,81,83,86],
        beat(t,b,ch,s){if(b===0)sub(ch[0]-12,t,s.dur,.08);if(b===4&&Math.random()<.5)bell(pick(s.scale),t,.035,null,.9,3);}};
    const inCutscene=()=>!!(document.getElementById('forge-cutscene')||document.getElementById('intro-cutscene'));
    function sparkleM(t,ch){[0,4,7,12].forEach((iv,i)=>bell(ch[ch.length-1]+12+iv,t+i*.09,.025,null,.9,2));}
    let mood='throne',nextMood='throne',chordIx=0,beatIx=0,nextT=0,timer=null;
    function scheduler(){
        if(!ctx||ctx.state!=='running')return;
        const cs=inCutscene();if(cs!==(nextMood==='cutscene'))refreshMood();
        // Agenda ~2,5 s à frente: se a página travar um instante, a música já está na fila do áudio.
        const ahead=ctx.currentTime+2.5;
        while(nextT<ahead){
            if(beatIx===0){mood=nextMood;}
            const M=MOODS[mood],spb=60/M.bpm,dur=spb*M.beats,ch=M.chords[chordIx%M.chords.length],s={spb,dur,scale:M.scale};
            if(nextT<ctx.currentTime)nextT=ctx.currentTime+.05;
            if(beatIx===0&&cfg.music>0&&!busy(70))pad(ch,nextT,dur,mood==='war'?.07:mood==='cutscene'?.075:.09,M.cut);
            if(cfg.music>0&&!busy(45))try{M.beat(nextT,beatIx,ch,s);}catch(e){}
            nextT+=spb;beatIx++;
            if(beatIx>=M.beats){beatIx=0;chordIx++;}
        }
    }
    // Ambiente contínuo: ruído filtrado bem baixo, "respiração" do espaço ou do planeta.
    let amb=null;
    function startAmbience(){
        if(amb||!ctx)return;
        const s=ctx.createBufferSource();s.buffer=noiseBuf;s.loop=true;
        const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=220;f.Q.value=.7;
        const g=ctx.createGain();g.gain.value=.5;
        const lfo=ctx.createOscillator();lfo.frequency.value=.07;const lg=ctx.createGain();lg.gain.value=90;lfo.connect(lg);lg.connect(f.frequency);lfo.start();
        const hum=ctx.createOscillator();hum.type='sine';hum.frequency.value=mtof(26);const hg=ctx.createGain();hg.gain.value=.25;hum.connect(hg);hg.connect(ambBus);hum.start();
        s.connect(f);f.connect(g);g.connect(ambBus);s.start();
        amb={f,hum};
    }
    function ambienceFor(m){if(!amb)return;const t=ctx.currentTime;amb.f.frequency.setTargetAtTime(m==='starmap'?160:m==='colony'?320:m==='war'?260:220,t,2);amb.hum.frequency.setTargetAtTime(mtof(m==='starmap'?21:m==='war'?24:26),t,3);}

    function currentMood(){
        try{
            if(inCutscene())return 'cutscene';
            if(state.war&&Array.isArray(state.war.active)&&state.war.active.length)return 'war';
            const sc=state.currentScreen;if(sc==='starmap')return 'starmap';if(sc==='colony')return 'colony';
            if(window.GempirePerfection&&GempirePerfection.golden())return 'golden';
        }catch(e){}
        return 'throne';
    }

    // ------------------------------------------------------------ efeitos
    const last={};
    const gate=(k,ms)=>{const n=performance.now();if(last[k]&&n-last[k]<ms)return false;last[k]=n;return true;};
    const ready=()=>ctx&&ctx.state==='running'&&cfg.on&&cfg.sfx>0;
    const T=()=>ctx.currentTime+.01;
    function boom(t,vol,len){
        const g=ctx.createGain();env(g,t,.005,vol,len||1.4);const o=osc('sine',70,t,t+(len||1.4)+.1);o.frequency.exponentialRampToValueAtTime(28,t+(len||1.4));o.connect(g);out(g,sfxBus,.3);
        const ng=ctx.createGain(),f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(1800,t);f.frequency.exponentialRampToValueAtTime(120,t+(len||1.4));env(ng,t,.004,vol*.9,len||1.4);const n=noise(t,(len||1.4)+.1);n.connect(f);f.connect(ng);out(ng,sfxBus,.35);
    }
    function sweepNoise(t,dur,from,to,vol,type,q){
        const g=ctx.createGain(),f=ctx.createBiquadFilter();f.type=type||'bandpass';f.Q.value=q||1.2;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+dur);
        g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+dur*.4);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);const n=noise(t,dur+.05);n.connect(f);f.connect(g);out(g,sfxBus,.4);
    }
    function rumble(t,dur,vol){
        const g=ctx.createGain(),f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=110;
        g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+.3);g.gain.setValueAtTime(vol,t+dur*.6);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
        const trem=ctx.createOscillator();trem.frequency.value=9;const tg=ctx.createGain();tg.gain.value=vol*.5;trem.connect(tg);tg.connect(g.gain);trem.start(t);trem.stop(t+dur);
        const n=noise(t,dur+.05);n.connect(f);f.connect(g);out(g,sfxBus,.2);
    }
    function sparkle(t,n,base,vol,step){const sc=[0,2,4,7,9,12,14,16,19,21,24];for(let i=0;i<n;i++)bell(base+sc[Math.min(sc.length-1,i)],t+i*(step||.055),vol,sfxBus,.7,1.2);}
    function zap(t,from,to,dur,vol,type){const g=ctx.createGain();env(g,t,.002,vol,dur);const o=osc(type||'square',from,t,t+dur+.05);o.frequency.exponentialRampToValueAtTime(to,t+dur);const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=3500;o.connect(f);f.connect(g);out(g,sfxBus,.3);}
    const hashPitch=s=>{let h=0;String(s||'').split('').forEach(c=>h=(h*31+c.charCodeAt(0))|0);return 72+Math.abs(h)%12;};

    const SFX={
        click(){const t=T();const g=ctx.createGain();env(g,t,.002,.09,.06);const o=osc('sine',1900,t,t+.08);o.frequency.exponentialRampToValueAtTime(1250,t+.05);o.connect(g);out(g,sfxBus,.15);},
        tab(){sweepNoise(T(),.35,500,2600,.09,'bandpass',.9);},
        notify(){const t=T();bell(88,t,.05,sfxBus,.5,1);bell(95,t+.09,.04,sfxBus,.5,1.2);},
        error(){const t=T();[0,.13].forEach(d=>{const g=ctx.createGain();env(g,t+d,.004,.08,.11);const o=osc('square',190,t+d,t+d+.13);o.frequency.exponentialRampToValueAtTime(150,t+d+.1);const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=900;o.connect(f);f.connect(g);out(g,sfxBus,.1);});},
        chronicle(){const t=T();[76,79,83].forEach((m,i)=>bell(m,t+i*.12,.05,sfxBus,.8,2.2));},
        emerge(){const t=T();sparkle(t,6,79,.045);sweepNoise(t,.8,2000,7000,.03,'highpass',.7);},
        diamond(){const t=T();pad([50,57,62,66,69],t,2.8,.14,1800,sfxBus);sparkle(t+.3,9,74,.05,.09);boom(t,.18,2.2);},
        build(){const t=T();[0,.22].forEach(d=>{boom(t+d,.12,.35);const g=ctx.createGain();env(g,t+d,.002,.06,.15);const n=noise(t+d,.2);const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=900;n.connect(f);f.connect(g);out(g,sfxBus,.2);});},
        forge(){const t=T();const g=ctx.createGain();env(g,t,.002,.12,1.6);[[1,1],[2.4,.6],[3.9,.4],[5.3,.25],[7.1,.15]].forEach(([r,a])=>{const o=osc('sine',420*r,t,t+1.7);const pg=ctx.createGain();pg.gain.value=a;o.connect(pg);pg.connect(g);});out(g,sfxBus,.6);
            const ng=ctx.createGain();env(ng,t,.001,.1,.08);const n=noise(t,.1);n.connect(ng);out(ng,sfxBus,.2);sparkle(t+.15,4,84,.03,.07);},
        ship(){const t=T(),g=ctx.createGain(),f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(200,t);f.frequency.exponentialRampToValueAtTime(1600,t+1.6);
            g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(.12,t+.5);g.gain.exponentialRampToValueAtTime(0.0001,t+2.2);
            const o=osc('sawtooth',55,t,t+2.3);o.frequency.exponentialRampToValueAtTime(110,t+1.8);o.connect(f);f.connect(g);out(g,sfxBus,.3);sweepNoise(t+.2,1.8,300,3000,.06,'bandpass',.8);},
        warHorn(){const t=T();brass([45,52],t,1.6,.2,sfxBus);brass([45,52,57],t+1.7,2.2,.2,sfxBus);drum(t,.35,sfxBus,90);drum(t+1.7,.35,sfxBus,90);},
        victory(){const t=T();[[57,61,64],[59,62,66],[61,64,69]].forEach((c,i)=>brass(c,t+i*.38,i===2?2.2:.34,.15,sfxBus));sparkle(t+1,8,81,.04,.08);},
        defeat(){const t=T();[[57,60,64],[53,57,60],[52,56,59]].forEach((c,i)=>brass(c,t+i*.6,i===2?2.4:.55,.13,sfxBus));drum(t,.3,sfxBus,80);},
        poof(n){const t=T();const g=ctx.createGain();env(g,t,.002,.13,.22);const o=osc('sine',700,t,t+.25);o.frequency.exponentialRampToValueAtTime(90,t+.2);o.connect(g);out(g,sfxBus,.3);
            sweepNoise(t,.35,3000,600,.07,'bandpass',1);bell(pick([84,86,88,91]),t+.08,.03,sfxBus,.8,1.4);if(n>3)sparkle(t+.1,3,88,.02,.05);},
        shatter(){const t=T();sweepNoise(t,.6,8000,2000,.12,'highpass',.5);for(let i=0;i<9;i++)bell(rnd(90,104)|0,t+rnd(0,.25),.03,sfxBus,.6,.7);},
        meteor(){const t=T();const g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(.08,t+.9);g.gain.exponentialRampToValueAtTime(0.0001,t+1.3);const o=osc('sine',2200,t,t+1.35);o.frequency.exponentialRampToValueAtTime(260,t+1.3);o.connect(g);out(g,sfxBus,.3);
            sweepNoise(t,1.3,5000,400,.05,'bandpass',2);boom(t+1.25,.3,2);rumble(t+1.3,1.6,.1);},
        intercept(){const t=T();zap(t,1800,180,.25,.08);zap(t+.18,1600,160,.25,.07);boom(t+.4,.13,.8);sparkle(t+.5,3,86,.02,.04);},
        quake(){const t=T();rumble(t,3,.28);boom(t,.15,1.8);},
        eruption(){const t=T();boom(t,.3,2.4);rumble(t+.2,3.2,.2);for(let i=0;i<10;i++){const d=rnd(.3,2.8),g=ctx.createGain();env(g,t+d,.001,.05,.04);const n=noise(t+d,.06);const f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=2500;n.connect(f);f.connect(g);out(g,sfxBus,.1);}},
        tsunami(){const t=T();sweepNoise(t,3.6,180,1400,.16,'lowpass',.6);sweepNoise(t+1.6,2.6,1400,200,.12,'lowpass',.6);rumble(t,3,.08);},
        storm(){const t=T();sweepNoise(t,3.2,400,900,.08,'bandpass',3);sweepNoise(t+.8,2.6,700,300,.06,'bandpass',3);zap(t+rnd(.4,1.6),3000,200,.18,.05,'sawtooth');},
        shield(){const t=T(),g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(.08,t+.4);g.gain.exponentialRampToValueAtTime(0.0001,t+2);
            [220,330,440].forEach(f=>{const o=osc('sine',f,t,t+2.1);const v=ctx.createOscillator();v.frequency.value=6;const vg=ctx.createGain();vg.gain.value=4;v.connect(vg);vg.connect(o.frequency);v.start(t);v.stop(t+2.1);o.connect(g);});out(g,sfxBus,.6);},
        ambush(){const t=T();[0,.18,.36,.7,.88].forEach((d,i)=>drum(t+d,i===3?.3:.2,sfxBus,i===3?85:120));},
        kinesis(data){const t=T(),m=hashPitch(data&&data.label),big=data&&data.big;
            const g=ctx.createGain();env(g,t,.01,.09,big?1.4:.7);[0,7,12].forEach(iv=>{const o=osc('sine',mtof(m+iv),t,t+(big?1.5:.8));o.frequency.exponentialRampToValueAtTime(mtof(m+iv+(big?-12:5)),t+(big?1.2:.6));o.connect(g);});out(g,sfxBus,.7);
            sweepNoise(t,big?1:.5,1200,6000,.05,'bandpass',2);if(big)boom(t+.1,.22,1.6);else sparkle(t+.1,3,m+12,.025,.05);}
    };
    // ------------------------------------------------------------ trilha da abertura
    // A cutscene chama cue(nome) no momento certo de cada cena (sincronizado com o quadro).
    const CUES={
        // vazio e planetoide tenso
        void(){const t=T();rumble(t,3.4,.09);pad([38,45,50,53],t,4.2,.11,500,sfxBus);bell(74,t+.6,.03,sfxBus,1,4);},
        crack(k){const t=T(),v=.05+.025*(k||0);boom(t,v,.35);const g=ctx.createGain(),f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=1800;env(g,t,.002,v*.9,.18);const n=noise(t,.25);n.connect(f);f.connect(g);out(g,sfxBus,.5);},
        explode(){const t=T();boom(t,.34,2.8);rumble(t,2.4,.12);sweepNoise(t,1.6,6000,300,.12,'lowpass',.7);sparkle(t+.25,7,79,.04,.06);},
        escape(){const t=T();sweepNoise(t,1.8,300,3200,.06,'bandpass',1.4);[74,78,81,86].forEach((m,i)=>bell(m,t+.2+i*.16,.035,sfxBus,.9,2.5));},
        comet(){const t=T();sweepNoise(t,3.4,250,2600,.08,'bandpass',.9);pad([50,57,62,66,69],t,3.2,.09,1300,sfxBus);sparkle(t+1.2,6,81,.025,.18);brass([50,57],t+2.2,1.3,.05,sfxBus);},
        impact(){const t=T();boom(t,.42,3.2);rumble(t,2.8,.15);sweepNoise(t,2.2,5000,200,.14,'lowpass',.6);},
        condense(){const t=T();sweepNoise(t,2.2,600,7000,.04,'highpass',.8);[62,66,69,74,78,81,86].forEach((m,i)=>bell(m,t+i*.22,.03,sfxBus,1,3));},
        awaken(){const t=T();pad([50,57,62,66,69,74],t,3.4,.15,2000,sfxBus);sparkle(t+.2,10,74,.05,.09);sub(38,t,3,.1,sfxBus);}
    };
    function cue(name,arg){
        if(!ready()||!CUES[name])return;
        if(!cineBus){cineBus=ctx.createGain();cineBus.connect(sfxBus);}
        cineBus.gain.cancelScheduledValues(ctx.currentTime);cineBus.gain.setValueAtTime(1,ctx.currentTime);
        cineOn=true;try{CUES[name](arg);}catch(e){}cineOn=false;
    }
    // Pulou a cena: a trilha some em meio segundo.
    function cueStop(){if(!ctx||!cineBus)return;const t=ctx.currentTime;cineBus.gain.cancelScheduledValues(t);cineBus.gain.setValueAtTime(cineBus.gain.value,t);cineBus.gain.linearRampToValueAtTime(0,t+.5);}
    function play(name,arg,ms){
        if(!ready()||!SFX[name]||busy(130))return;if(!gate(name,ms??(name==='click'?45:150)))return;
        try{SFX[name](arg);}catch(e){}
    }

    // ------------------------------------------------------------ ganchos no jogo
    function wrap(obj,key,fn){try{const orig=obj&&obj[key];if(typeof orig!=='function'||orig.__snd)return;const w=function(){return fn.call(this,orig,arguments);};w.__snd=true;obj[key]=w;}catch(e){}}
    function hookGlobals(){
        wrap(window,'setStatusTicker',function(orig,args){
            const msg=String(args[0]||''),el=document.getElementById('status-ticker'),same=el&&el.textContent===msg;
            const r=orig.apply(this,args);
            if(!same&&msg){
                if(/Diamante emergiu|nova Diamante/i.test(msg))play('diamond',null,2000);
                else if(/emergiu/i.test(msg))play('emerge',null,300);
                else if(/construíd|concluíd|erguid/i.test(msg))play('build',null,400);
                else if(args[1]===true||/^⚠/.test(msg))play('error',null,350);
                else play('notify',null,400);
            }
            return r;
        });
        wrap(window,'switchScreen',function(orig,args){const before=state.currentScreen;const r=orig.apply(this,args);if(state.currentScreen!==before)play('tab',null,250);refreshMood();return r;});
        wrap(window,'addChronicle',function(orig,args){const r=orig.apply(this,args);play('chronicle',null,1500);return r;});
        wrap(window,'buildShip',function(orig,args){const n=(state.shipFleet||[]).length;const r=orig.apply(this,args);if((state.shipFleet||[]).length>n)play('ship',null,800);return r;});
        wrap(window,'buildStructure',function(orig,args){const r=orig.apply(this,args);play('build',null,400);return r;});
        wrap(window,'developDiamondWeapon',function(orig,args){const n=(state.diamondWeapons||[]).length;const r=orig.apply(this,args);if((state.diamondWeapons||[]).length>n)play('forge',null,400);return r;});
    }
    function hookModules(){
        if(window.GempireDisasterFX)wrap(GempireDisasterFX,'spawn',function(orig,args){
            const r=orig.apply(this,args);const [pid,kind,data]=args;
            // Só soa o que acontece no planeta que está na tela.
            if(pid===(state.activeColonyPlanetId||'homeworld')||state.currentScreen==='colony'&&pid===state.activeColonyPlanetId){
                const map={meteor:'meteor',intercept:'intercept',quake:'quake',eruption:'eruption',tsunami:'tsunami',storm:'storm',shield:'shield',ambush:'ambush',natives:'ambush',kinesis:'kinesis'};
                if(map[kind])play(map[kind],data,kind==='kinesis'?250:1200);
            }
            return r;
        });
        if(window.GempireGemFate){
            wrap(GempireGemFate,'poof',function(orig,args){const n=orig.apply(this,args);if(n>0)play('poof',n,180);return n;});
            wrap(GempireGemFate,'enemyShatter',function(orig,args){const n=orig.apply(this,args);if(n>0)play('shatter',n,600);return n;});
        }
        if(window.GempireKinArms)wrap(GempireKinArms,'forge',function(orig,args){const before=(state.kinArms||{}).made||0;const r=orig.apply(this,args);if(((state.kinArms||{}).made||0)!==before)play('forge',null,300);return r;});
    }
    // Guerras: compara as guerras abertas e o histórico a cada verificação.
    let warIds=null,histLen=null;
    function watchWars(){
        try{
            const w=state.war||{},ids=(w.active||[]).map(x=>x.id).join(','),h=(w.history||[]).length;
            if(warIds!==null){
                if(h>histLen){const r=(w.history[0]||{}).result;play(r==='victory'?'victory':r==='defeat'?'defeat':'chronicle',null,2000);}
                else if(ids&&ids!==warIds&&ids.split(',').some(id=>!warIds.split(',').includes(id)))play('warHorn',null,3000);
            }
            warIds=ids;histLen=h;
        }catch(e){}
    }
    function refreshMood(){const m=currentMood();if(m!==nextMood){nextMood=m;ambienceFor(m);}}

    // Cliques em botões: um toque cristalino (os botões desabilitados não soam).
    document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button,.btn,[role="button"],summary');if(b&&!b.disabled)play('click');},true);

    // ------------------------------------------------------------ início
    function start(){
        if(!init())return;
        if(ctx.state!=='running')ctx.resume().catch(()=>{});
        if(started)return;started=true;
        hookGlobals();hookModules();
        nextT=ctx.currentTime+.2;mood=nextMood=currentMood();
        timer=setInterval(()=>{scheduler();sweep();},250);
        startAmbience();ambienceFor(mood);
        setInterval(()=>{hookModules();refreshMood();watchWars();},1500);
    }
    ['pointerdown','keydown','touchstart'].forEach(ev=>window.addEventListener(ev,start,{passive:true}));
    document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend().catch(()=>{});else if(cfg.on)ctx.resume().catch(()=>{});});

    // ------------------------------------------------------------ controles
    function set(k,v){
        if(k==='on')cfg.on=!!v;else cfg[k]=Math.max(0,Math.min(1,Number(v)||0));
        save();applyVolumes();syncButton();
        if(k==='sfx')play('notify',null,0);
    }
    function toggle(){set('on',!cfg.on);if(cfg.on)start();}
    function syncButton(){const b=document.getElementById('btn-sound');if(b){b.textContent=cfg.on?'🔊':'🔇';b.title=cfg.on?'Som ligado':'Som desligado';b.classList.toggle('active',cfg.on);}}
    function settingsHTML(){
        const row=(k,l,d)=>'<div class="menu-option"><div><strong>'+l+'</strong><small>'+d+'</small></div><input type="range" min="0" max="100" value="'+Math.round(cfg[k]*100)+'" aria-label="'+l+'" oninput="GempireAudio.set(\''+k+'\',this.value/100)"></div>';
        return '<div class="menu-option"><div><strong>Som</strong><small>Música, ambiente e efeitos sonoros, todos gerados no próprio jogo.</small></div><input type="checkbox" aria-label="Som" '+(cfg.on?'checked':'')+' onchange="GempireAudio.set(\'on\',this.checked)"></div>'+
            row('music','Música','Trilha que muda com a tela: Trono, Galáxia, Crosta, guerra e Era de Ouro.')+
            row('amb','Ambiente','O fundo do espaço e do planeta.')+
            row('sfx','Efeitos sonoros','Cliques, avisos, desastres, golpes de cinese, Gems poofadas…');
    }
    document.addEventListener('DOMContentLoaded',syncButton);

    window.GempireAudio={_live:()=>live,_dead:()=>dead.length,start,play,cue,cueStop,set,toggle,settingsHTML,cfg,_mood:()=>nextMood,_ctx:()=>ctx,_master:()=>master};
})();
