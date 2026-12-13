// Gera gempire-diamond-bodies.js a partir das silhuetas do criador de Diamante
// (assets/diamond-silhouettes). Cada imagem vira uma grade de tons (0 = vazio,
// 1..15 = luminância) comprimida em RLE, usada por gempire-models.js para
// "inflar" o corpo 3D da Diamante com a mesma frente do desenho.
// Uso: node tools/build-diamond-bodies.js   (requer Playwright com Chromium)
const fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),RH=360;
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const src=html.slice(html.indexOf('const DIAMOND_VITRAL_STYLES'),html.indexOf('const DIAMOND_GEM_CUTS'));
const STYLES=Function(src+';return DIAMOND_VITRAL_STYLES;')();
(async()=>{
    const b=await chromium.launch(),p=await b.newPage();
    const out={};
    for(const [k,cfg] of Object.entries(STYLES)){
        const file=path.join(ROOT,'assets/diamond-silhouettes',cfg.asset),mime=cfg.asset.endsWith('.svg')?'image/svg+xml':'image/png';
        const uri='data:'+mime+';base64,'+fs.readFileSync(file).toString('base64');
        const r=await p.evaluate(async([uri,RH])=>{
            const im=new Image();im.src=uri;await im.decode();
            const w=Math.round(RH*im.naturalWidth/im.naturalHeight),c=document.createElement('canvas');c.width=w;c.height=RH;
            const x=c.getContext('2d');x.drawImage(im,0,0,w,RH);const d=x.getImageData(0,0,w,RH).data,codes=[];
            for(let i=0;i<w*RH;i++){const a=d[i*4+3];if(a<128){codes.push(0);continue;}
                const l=.2126*d[i*4]+.7152*d[i*4+1]+.0722*d[i*4+2];codes.push(1+Math.round(l/255*14));}
            const bytes=[];let cur=codes[0],n=0;for(const v of codes.concat([-1])){if(v===cur&&n<255){n++;continue;}bytes.push(cur,n);cur=v;n=1;}
            let s='';for(const v of bytes)s+=String.fromCharCode(v);return {w,h:RH,rle:btoa(s)};
        },[uri,RH]);
        out[k]=Object.assign(r,{label:cfg.label,anchors:cfg.anchors});
        console.log(k,r.w+'x'+r.h,r.rle.length,'chars');
    }
    await b.close();
    const js='/* Gerado por tools/build-diamond-bodies.js a partir de assets/diamond-silhouettes. Não editar à mão. */\n'+
        '(function(){var D='+JSON.stringify(out)+';if(typeof window!=="undefined")window.GempireDiamondBodies=D;if(typeof module!=="undefined")module.exports=D;})();\n';
    fs.writeFileSync(path.join(ROOT,'gempire-diamond-bodies.js'),js);
    console.log('ok',Math.round(js.length/1024),'KB');
})();
