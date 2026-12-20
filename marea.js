/* Le due immagini di riferimento rimangono intatte. Il pigmento, le sagome
   e la linea di risacca vengono composti dal browser, nella scala del display. */
(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const root=document.documentElement;
  const wash=$('#wash'), sheet=$('#shoal'), water=$('.watercolor');
  const sea=$('#tide'), shoal=$('#fishes'), monogram=$('.signature');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  root.style.setProperty('--wash','url("'+wash.src+'")');

  // Due campi di corrente spostano i pigmenti. La grana di carta rimane ferma.
  const vertex=`#version 300 es
    void main() {
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(p*2.-1.,0.,1.);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    uniform sampler2D ink;
    uniform sampler2D field;
    uniform vec2 size;
    uniform float t, level, height;
    out vec4 fragColor;
    float n(vec2 p) {return texture(field,(p+.5)/256.).r-.5;}
    float washNoise(vec2 p) {
      mat2 m=mat2(1.63,1.22,-1.22,1.63);
      float a=n(p);
      p=m*p; a+=.54*n(p);
      p=m*p; a+=.26*n(p);
      return a;
    }
    vec3 paint(vec2 p) {
      float edge=1.-smoothstep(.88,.975,p.x);
      p=clamp(p,vec2(.02,.008),vec2(.967,.96));
      vec4 c=texture(ink,p);
      return (1.-c.rgb)*edge*c.a;
    }
    void main() {
      vec2 u=gl_FragCoord.xy/size;u.y=1.-u.y;
      float aspect=size.x/size.y,land=smoothstep(.72,1.32,aspect);
      float phase=t*.30+level*1.7;
      float x=u.x;
      vec2 p=vec2(x*aspect,u.y);
      float hair=n(gl_FragCoord.xy);
      float front=height+(1.-level)*.74;
      if(u.y>front+.15){fragColor=vec4(0.);return;}
      float a=washNoise(3.2*p+vec2(.16*phase,-.42*phase));
      float b=washNoise(4.5*p+vec2(-.31*phase,.21*phase)+a*.53);
      vec2 curl=vec2(a*.048+.024*sin(p.y*8.+phase),b*.038+.025*cos(6.*x+phase));
      float ripple=.018*sin(6.7*x-.75*phase)+.012*cos(10.3*x+.5*phase);
      float crest=front+ripple+.046*(2.*x-1.)*(2.*x-1.)+.022*a+.012*b;
      float distanceToSea=crest-u.y;
      float d=distanceToSea;
      if(abs(d)<.12){
        d+=.023*washNoise(vec2(p.x*23.+phase,p.y*38.)+vec2(b*2.,a));
        d+=.009*washNoise(p*137.+a)+hair*.007;
      }
      vec2 l=vec2(x*mix(1.08,1.91,land),u.y*mix(.89,1.06,land));
      vec2 r=vec2((1.-x)*mix(1.23,1.84,land),u.y*mix(.84,1.,land));
      float lift=level*.25;
      l+=curl+vec2(.071+lift*.12,.063+lift);
      r+=curl.yx+vec2(.07+lift*.12,.21+lift*.38);
      vec3 left=paint(l);
      vec3 right=paint(r);
      vec3 lower=paint(vec2(.94-.87*u.x,u.y*-1.05+1.22)+curl);
      float sides=abs(2.*x-1.);
      float reserve=smoothstep(.22,.96,sides);
      float k=mix(.22+.89*reserve,.085+.62*reserve,level);
      vec3 tint=(left+right)*k+lower*(1.-level)*smoothstep(.44,1.,u.y)*.87;
      vec3 paper=vec3(.997,.986,.958)+hair*.018;
      vec3 col=paper-tint;
      // Il bordo bagnato lascia un secondo tratto di pigmento sulla carta.
      float line=exp(-abs(d-.009)*103.);
      float flood=exp(-abs(d-.027)*27.);
      col-=vec3(.26,.17,.07)*line*(.72+a*.47);
      col-=vec3(.14,.08,.019)*flood*(.84+b*.28);
      float alpha=.47*smoothstep(-.05,.013,d)+.53*smoothstep(-.006,.008,d);
      // Nel tratto trasparente sopra la foto anche il colore deve essere zero.
      vec3 pigment=clamp(col,vec3(.02),vec3(1.));
      fragColor=vec4(pigment*alpha,alpha);
    }`;
  async function pigment() {
    // Una texture locale senza origine condivisa usa la versione Canvas qui sotto.
    if(location.protocol==='file:' && !wash.src.startsWith('data:'))return null;
    const gl=sea.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false,stencil:false});
    if(!gl)return null;
    const parallel=gl.getExtension('KHR_parallel_shader_compile');
    const program=gl.createProgram();
    function attach(type,code){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
    }
    attach(gl.VERTEX_SHADER,vertex);
    attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    // Lascia che il browser disegni il logo durante la compilazione.
    if(parallel){
      while(!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR) && !gl.isContextLost()){
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
    }
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniforms={};
    for(const key of ['t','height','level','size','ink','field'])uniforms[key]=gl.getUniformLocation(program,key);
    let seed=119;
    const noise=Uint8Array.from({length:65536},()=>{seed=(1664525*seed+1013904223)>>>0;return seed>>>24;});
    for(let i=0;i<2;i++){
      const target=gl.TEXTURE_2D;
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(target,gl.createTexture());
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      if(i)gl.texImage2D(target,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
      else gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,wash);
      gl.uniform1i(i?uniforms.field:uniforms.ink,i);
    }
    return (t,level,h)=>{
      gl.viewport(0,0,sea.width,sea.height);
      gl.uniform2f(uniforms.size,sea.width,sea.height);
      gl.uniform1f(uniforms.t,t);gl.uniform1f(uniforms.level,level);
      gl.uniform1f(uniforms.height,h);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }
  // Composizione con le stesse sorgenti anche senza accelerazione grafica.
  function paper(canvas) {
    const ctx=canvas.getContext('2d');
    return (t,level,height)=>{
      const w=canvas.width,h=canvas.height;
      ctx.clearRect(0,0,w,h);
      ctx.save();
      const f=height+(1-level)*.75;
      ctx.beginPath();ctx.moveTo(-2,-2);
      for(let x=0;x<=w+3;x+=2){
        const p=x/w;
        const y=f+.04*(2*p-1)**2+.02*Math.sin(6.7*p-.21*t)+.014*Math.cos(11*p+.18*t)
          +.004*Math.sin(97*p+t)+.003*Math.cos(p*269+.73*t)+.003*Math.cos(p*739+t);
        ctx.lineTo(x,y*h);
      }
      ctx.lineTo(w+4,-3);ctx.closePath();
      ctx.strokeStyle='#c1d8e93b';ctx.lineWidth=22;ctx.stroke();
      ctx.strokeStyle='#e3eef693';ctx.lineWidth=9;ctx.stroke();
      ctx.strokeStyle='#f9f9eeac';ctx.lineWidth=4;ctx.stroke();
      ctx.clip();ctx.fillStyle='#fefbf4';ctx.fillRect(0,0,w,h);
      const width=w*(w/h>1?.62:.87);
      ctx.globalCompositeOperation='multiply';
      for(const i of [0,1]){
        ctx.save();
        if(i){ctx.translate(w,0);ctx.scale(-1,1);}
        ctx.globalAlpha=.78-.27*level;
        const dx=-.035*w*(2+Math.cos(t*.32+i*4));
        const dy=h*(-.04-.16*level-.15*i+.035*Math.sin(t*.36+i));
        ctx.drawImage(wash,dx,dy,width,width*1.52);
        ctx.restore();
      }
      ctx.globalCompositeOperation='source-over';
      const center=ctx.createRadialGradient(w*.5,h*.34,0,w*.5,h*.34,w*.59);
      center.addColorStop(0,'#fefbf4ee');center.addColorStop(1,'#fefbf400');
      ctx.fillStyle=center;ctx.fillRect(0,0,w,h);
      ctx.restore();
    };
  }
  // Ogni profilo è tracciato sulla seconda immagine. L'asse va dalla testa
  // alla punta della coda, così il movimento cresce lungo la spina dorsale.
  const shapes=[
    [[209,278],[116,428],[97,252,238,252,236,362,202,391,166,441,95,444]],
    [[234,422],[275,623],[194,399,331,399,335,647,219,654,222,548,185,481]],
    [[176,627],[57,471],[38,448,163,447,219,520,218,649,144,661,113,577,47,516]],
    [[77,810],[130,630],[22,615,121,614,141,627,144,647,146,747,124,836,24,839]],
    [[186,728],[153,881],[145,690,258,690,258,785,194,891,132,903,139,836]],
    [[257,905],[170,1065],[206,876,291,874,337,963,288,1001,154,1094,141,1076,205,979]],
    [[141,1003],[25,1119],[7,977,166,972,166,1030,104,1116,16,1145]]
  ];
  function sprite([head,tail,outline]){
    const x=tail[0]-head[0], y=tail[1]-head[1], length=Math.hypot(x,y);
    const c=document.createElement('canvas');
    c.width=240;c.height=Math.ceil(length+68);
    const ctx=c.getContext('2d');
    ctx.translate(120,34);ctx.rotate(Math.atan2(x,y));ctx.translate(-head[0],-head[1]);
    ctx.beginPath();
    for(let i=0;i<outline.length;i+=2)ctx.lineTo(outline[i],outline[i+1]);
    ctx.closePath();ctx.clip();ctx.drawImage(sheet,0,0);
    const bends=document.createElement('canvas');
    bends.width=c.width;bends.height=c.height;
    return {image:c,length,bends};
  }
  let sprites=[];
  function drawFish(ctx,id,x,y,angle,length,t,opacity=1){
    const fish=sprites[id];if(!fish || opacity<=0)return;
    const c=fish.image,k=length/220,phase=t*(3.92+id*.135)+id*2.35;
    const u=k*220/(fish.length+20);
    const skin=fish.bends.getContext('2d');
    skin.clearRect(0,0,c.width,c.height);
    ctx.save();ctx.translate(x,y);
    ctx.rotate(angle+Math.sin(phase-.31)*.045);
    ctx.scale(u,u);
    ctx.globalAlpha=opacity;
    for(let row=0; row<c.height; row+=3){
      const along=clamp((row-30)/fish.length);
      const shift=along*along*fish.length*.106*Math.sin(phase-along*4.85);
      skin.drawImage(c,0,row,240,3,shift,row,240,3);
    }
    ctx.drawImage(fish.bends,-120,-34);
    ctx.restore();
  }
  // Individui in primo piano e in profondità. Alcuni passano oltre il bordo,
  // tre rimangono a nuotare nella parte alta della pagina.
  const paths=[
    [.24,.73,.057,.206,-1.03,.108],
    [.34,.92,.126,.177,-.78,.079],
    [.15,.18,-.12,.87,-2.62,.147],
    [.80,.25,1.14,.86,2.50,.138],
    [.78,.79,.946,.195,.84,.113],
    [.68,1.02,.755,-.16,.25,.128],
    [.064,.64,-.15,.42,-.75,.10]
  ];
  function school(c,t,progress){
    const ctx=c.getContext('2d'),w=c.width,h=c.height;
    const phone=water.clientWidth<=780;
    ctx.clearRect(0,0,w,h);
    const m=Math.min(w,h);
    const top=$('.masthead').getBoundingClientRect().height/water.clientHeight;
    const line=($('.opening h1').getBoundingClientRect().top-water.getBoundingClientRect().top)/water.clientHeight;
    const space=Math.max(0,line-top);
    const endY=top+space*.49;
    const low=($('.coordinates').getBoundingClientRect().bottom-water.getBoundingClientRect().top)/water.clientHeight+.034;
    const side=line+$('.opening h1').offsetHeight/water.clientHeight*.49;
    const heads=[];
    for(let id=0;id<paths.length;id++){
      const [x0,y0,x1,y1,angle,size]=paths[id];
      const pass=([0,1,4,5].includes(id)?1.54:1);
      const p=1-Math.pow(1-clamp(progress*pass),1.54);
      const arc=Math.sin(p*Math.PI);
      const finalY=({0:endY,1:low,4:phone?endY+.014:side}[id]??y1);
      const finalX=({0:phone?.23:.17,1:phone?.35:.28,4:phone?.81:.938}[id]??x1);
      const x=w*(x0+(finalX-x0)*p)+m*((.021-p*.009)*Math.sin(t*.61+id)+arc*(id<3?-.073:id===5&&phone?.112:.07));
      const y=h*(y0+(finalY-y0)*p)+m*.012*Math.cos(t*.75+id*.46);
      let a=angle+(phone?p*.24*Math.sign(angle):0)+.13*Math.cos(t*.94+id*3)+.29*arc*(id<3?1:-1);
      const k=m*size*(phone?1.28:1.04);
      const full=Math.min(k*.82,space*h*(id===1?.43:.61));
      const scale=k+(full-k)*ease((p-.64)/.36);
      const endAngle=({0:-1.31,1:1.51,4:phone?1.24:2.73})[id];
      if(endAngle!==undefined)a+=(endAngle-a)*ease((p-.6)/.4);
      const alpha=id===1?.79:.97;
      if(progress<1)drawFish(ctx,id,x,y,a,scale,t,alpha);
      else if(endAngle!==undefined)heads.push([id,x*c.clientWidth/w,y*c.clientHeight/h,a,scale*c.clientWidth/w,alpha]);
    }
    return heads;
  }
  // Ogni pesce ha una sua rotta in coordinate di pagina. Solo le sagome
  // vicine allo schermo vengono ridisegnate. Il resto del foglio è trasparente.
  function current(){
    const layer=$('#corrente');
    const fish=[];
    const pi=Math.PI;
    let width=0, height=0, top=0, phone=false, obstacles=[], oldWidth=0;
    function box(element){
      let x=0,y=0;
      const w=element.offsetWidth,h=element.offsetHeight;
      for(let node=element;node;node=node.offsetParent){x+=node.offsetLeft;y+=node.offsetTop;}
      return {x,y,w,h};
    }
    function reserve(rect,edgeX=0,edgeY=0){
      const {x,y,w,h}=rect;
      obstacles.push([x+w*edgeX,y+h*edgeY,x+w*(1-edgeX),y+h*(1-edgeY)]);
    }
    // Distanza dal bordo della carta e dai contenuti, in pixel CSS.
    function room(x,y){
      let free=Math.min(x,width-x,y-top,height-y);
      for(const [l,u,r,d] of obstacles){
        if(y<u-free || y>d+free)continue;
        const dx=Math.max(l-x,x-r),dy=Math.max(u-y,y-d);
        free=Math.min(free,dx>0 && dy>0 ? Math.hypot(dx,dy) : Math.max(dx,dy));
        if(free<=0)return 0;
      }
      return Math.max(0,free);
    }
    function add(id,x,y,angle,length,alpha,cover=false){
      const node=document.createElement('canvas'),radius=Math.ceil(length*.91+3);
      const ratio=Math.min(2,window.devicePixelRatio || 1);
      node.width=node.height=Math.ceil(radius*2*ratio);
      node.style.width=node.style.height=radius*2+'px';
      const ctx=node.getContext('2d');
      ctx.scale(node.width/(radius*2),node.width/(radius*2));
      layer.appendChild(node);
      const index=fish.length;
      fish.push({node,ctx,id,x,y,angle,length,alpha,cover,radius,turn:0,
        phase:index*2.39996+.7, speed:(.37+.16*(.5+.5*Math.sin(index*13.72)))*length});
    }
    function launch(heads){
      for(const f of fish.filter(f=>f.cover)){
        f.node.remove();
        fish.splice(fish.indexOf(f),1);
      }
      for(const [id,x,y,angle,length,alpha] of heads){
        const a=angle-pi/2;
        add(id,x-Math.cos(a)*length*.41,y-Math.sin(a)*length*.41,a,length,alpha,true);
      }
    }
    function layout(){
      width=layer.clientWidth;
      phone=width<=780;
      height=box($('.foot')).y;
      // 'offset' ignora i movimenti d'ingresso dei singoli elementi.
      const hero=box($('.arrival')), title=box($('.opening h1'));
      top=Math.max(0,box($('.opening')).y-hero.h*(phone?.076:.082));
      obstacles=[];
      const titleWidth=phone?width:Math.min(width,$('h1>span').offsetWidth+$('h1>span:last-child').offsetWidth+32);
      reserve({...title,w:titleWidth,x:(width-titleWidth)*.5});
      const line=box($('.coordinates'));
      reserve({x:width*.5-Math.min(width*.49,260),w:Math.min(width*.98,520),y:line.y-2,h:line.h+4});
      reserve({x:0,y:line.y+line.h+hero.h*.073,w:width,h:hero.h-line.y-line.h-hero.h*.073});
      const content='.location-copy > *, .catch-copy > *, .intro > :not(.actions-hero), .actions-hero .menu-link, .menu-list > *, .info-copy > *, .visit h2, .visit address, .visit .book';
      for(const el of document.querySelectorAll(content)){
        const rect=box(el);
        if(el.matches('h2,.eyebrow')){
          const range=document.createRange();
          range.selectNodeContents(el);
          const textWidth=Math.min(rect.w,range.getBoundingClientRect().width+12);
          if(el.matches('.visit h2'))rect.x+=(rect.w-textWidth)/2;
          rect.w=textWidth;
        }else if(el.matches('address') && rect.w>490){
          rect.x+=(rect.w-490)/2;rect.w=490;
        }
        reserve(rect);
      }
      for(const el of document.querySelectorAll('.postcards,.photos,.cinema,.aerial,.catch-portrait,.moment,.aperitivo-title,.aperitivo-copy')){
        const rect=box(el);
        if(el.matches('.catch-portrait'))reserve(rect,0,.053);
        else if(el.matches('.plates'))reserve(rect,-.05,-.05);
        else if(el.matches('.aerial,.postcards,.aperitivo-title,.aperitivo-copy'))reserve(rect);
        else reserve(rect,.035,.04);
      }
      if(oldWidth===width && fish.length){
        // Una risposta aperta o un cambio di impaginazione può spostare un ostacolo.
        for(const f of fish){
          if(room(f.x,f.y)>f.length*.35)continue;
          for(let d=16;d<height;d+=16){
            const dy=[d,-d].find(k=>room(f.x,f.y+k)>f.length*.6);
            if(dy){f.y+=dy;break;}
          }
        }
        return;
      }
      oldWidth=width;layer.replaceChildren();fish.length=0;
      const start=hero.h;
      const count=Math.max(8,Math.round((height-start)/(phone?272:255)));
      const size=phone?Math.min(43,width*.093):Math.min(68,Math.max(43,width*.044));
      // La semina lascia distanze diverse, senza legare i pesci a una sezione.
      for(let i=0;i<count;i++){
        const length=size*(.72+.35*(.5+.5*Math.cos(i*4.74)));
        const desired=start+(height-start)*(i+.35)/count;
        let best=null,score=-Infinity;
        for(let j=0;j<110;j++){
          const x=width*(.045+.91*((i*.431+j*.61803)%1));
          const y=desired+(phone?212:170)*Math.sin(j*2.369+i);
          const clear=room(x,y);
          if(clear<length*.57+3)continue;
          const separation=fish.reduce((v,f)=>Math.min(v,Math.hypot(f.x-x,f.y-y)),width);
          if(separation<length*3.1)continue;
          const value=Math.min(clear,length*1.28)+Math.min(separation,length*6)*.18-Math.abs(y-desired)*.24;
          if(value>score){best={x,y};score=value;}
        }
        if(best)add((i*3+2)%7,best.x,best.y,.7+i*2.365,length,.76+(i%4)*.068);
      }
    }
    function swim(f,t,dt){
      const len=f.length,phase=f.phase;
      const desired=f.angle+Math.sin(.68*t+phase)*.36+Math.sin(.31*t-phase)*.32;
      let choice=0,best=-Infinity;
      // Guarda in avanti e ai lati. Una curva ampia ha la precedenza
      // se c'è spazio sufficiente per girare anche con la coda.
      for(let i=-6;i<=6;i++){
        const a=desired+i*pi/6,dx=Math.cos(a)*len,dy=Math.sin(a)*len;
        const near=room(f.x+dx*.6,f.y+dy*.6)/len;
        const far=room(f.x+dx*1.48,f.y+dy*1.48)/len;
        let value=Math.min(.87,near)*3+Math.min(1.05,far)*1.3+Math.cos(a-desired)*1.25;
        value+=.34*Math.cos(a-f.angle-f.turn*.45);
        for(const other of fish){
          if(other===f || Math.abs(f.y-other.y)>len*4)continue;
          const dist=Math.hypot(f.x+dx-other.x,f.y+dy-other.y);
          value-=1.9*Math.max(0,2.4-dist/len);
        }
        if(value>best){best=value;choice=a;}
      }
      const delta=Math.atan2(Math.sin(choice-f.angle),Math.cos(choice-f.angle));
      f.turn+=(Math.max(-1.6,Math.min(1.6,delta*1.85))-f.turn)*(1-Math.exp(-4.3*dt));
      f.angle+=f.turn*dt;
      const speed=f.speed*(1+.18*Math.sin(t*.83+phase))*(1-.46*Math.min(1,Math.abs(f.turn)));
      const dx=Math.cos(f.angle)*speed*dt,dy=Math.sin(f.angle)*speed*dt;
      const next=room(f.x+dx,f.y+dy);
      if(next>len*.54 || next>room(f.x,f.y)){f.x+=dx;f.y+=dy;}
    }
    function draw(t,dt,opening){
      const y0=scrollY-140,y1=scrollY+innerHeight+140;
      for(const f of fish){
        const {id,length:len,node,radius:r,ctx}=f;
        const show=!(opening&&f.cover) && f.y>=y0 && f.y<=y1;
        if(node.hidden===show)node.hidden=!show;
        if(!show)continue;
        if(dt)swim(f,t,dt);
        const dx=Math.cos(f.angle)*len*.41,dy=Math.sin(f.angle)*len*.41;
        const opacity=f.alpha*ease((room(f.x,f.y)/len-.31)/.36);
        node.style.transform='translate3d('+(f.x-r)+'px,'+(f.y-r)+'px,0)';
        ctx.clearRect(0,0,r*2,r*2);
        drawFish(ctx,id,r+dx,r+dy,f.angle+pi/2,len,t+f.phase*.025,opacity);
      }
    }
    return {layout,launch,draw};
  }
  async function start(){
    const opening = root.classList.contains('prelude');
    const first = opening && Promise.allSettled([
      $('#terrazza').decode(), monogram.querySelector('img').decode(), document.fonts.ready
    ]);
    await Promise.all([wash.decode(),sheet.decode()]);
    sprites=shapes.map(sprite);
    let background=null, canvas=sea;
    try{background=await pigment();}catch(e){console.warn('Acquerello in modalità Canvas',e.message);}
    if(!background){
      canvas=sea.cloneNode(false);sea.replaceWith(canvas);
      background=paper(canvas);
    }
    const stream=current();
    let released=false;
    const visible=new Set([water]);
    let frame=0,stamp=0,clock=0,dirty=true;
    let begin=null;
    const pause=()=>reduce.matches || root.classList.contains('still');
    const fit=()=>{
      for(const c of [canvas,shoal]){
        const w=c.clientWidth,h=c.clientHeight;
        const maxPixels=c===canvas?1300000:2200000;
        const d=Math.min(2,window.devicePixelRatio || 1,Math.sqrt(maxPixels/Math.max(1,w*h)));
        // Il primo ResizeObserver può ripetere le stesse misure dopo il disegno.
        // Riassegnarle cancellerebbe il fotogramma e riallocherebbe il buffer.
        const width=Math.floor(w*d),height=Math.floor(h*d);
        if(c.width!==width)c.width=width;
        if(c.height!==height)c.height=height;
      }
      stream.layout();
      released=false;
      dirty=true;
    };
    function uncover(){
      root.classList.remove('prelude');
      monogram.style.opacity='';
      $('.skip-opening').style.opacity='';
    }
    function skip(){
      begin=null;uncover();dirty=true;sync();
    }
    function draw(now){
      frame=0;
      const paused=pause();
      const elapsed=begin===null?4:Math.max(0,(now-begin)/1000);
      if(!paused || dirty){
        const dt=stamp?now-stamp:0;
        if(!dirty && stamp && dt<(begin===null?38:14)){frame=requestAnimationFrame(draw);return;}
        stamp=now;
        const delta=paused?0:Math.min(.1,dt/1000);
        clock+=delta;
        if(visible.has(water)){
          const f=ease((elapsed-1.21)/1.94);
          const edge=Math.min(.59,Math.max(.45,($('.coordinates').getBoundingClientRect().bottom-water.getBoundingClientRect().top)/water.clientHeight+.057));
          background(clock+Math.min(elapsed,3.3)*.65,f,edge);
          if(elapsed<3.39)school(shoal,clock,elapsed/3.39);
          else if(!released){
            stream.launch(school(shoal,clock,1));
            released=true;
          }
          water.classList.add('painted');
          if(begin!==null){
            const alpha=1-ease((elapsed-1.38)/.51);
            if(elapsed<1.90){
              monogram.style.opacity=alpha;
              $('.skip-opening').style.opacity=alpha;
            }else if(root.classList.contains('prelude'))uncover();
            if(elapsed>=3.39)begin=null;
          }
        }
        stream.draw(clock,delta,begin!==null);
        dirty=false;
        if(!paused)frame=requestAnimationFrame(draw);
      }
    }
    function sync(){
      cancelAnimationFrame(frame);frame=0;stamp=0;
      if(document.hidden || document.querySelector('dialog[open]') || $('#nav').classList.contains('visible'))return;
      if(pause() && begin!==null){begin=null;uncover();}
      frame=requestAnimationFrame(draw);
    }
    function replay(){
      window.scrollTo({top:0,behavior:'instant'});
      visible.add(water);dirty=true;
      released=false;begin=performance.now();
      root.classList.add('prelude');
      $('.skip-opening').focus({preventScroll:true});
      sync();
    }
    fit();
    // Disegna il primo fotogramma durante lo scaricamento, prima di avviare il tempo
    // dell'intro. Nessuna attesa supplementare sui link diretti.
    if (opening && root.classList.contains('prelude')) {
      background(0,0,.5);
      await Promise.race([first,window.introSkipped,new Promise(resolve=>setTimeout(resolve,2400))]);
      if(root.classList.contains('prelude'))begin=performance.now();
    }
    const visibility=new IntersectionObserver(entries=>{
      for(const e of entries){
        if(e.isIntersecting)visible.add(e.target);
        else visible.delete(e.target);
      }
      dirty=true;sync();
    });
    visibility.observe(water);
    const size=new ResizeObserver(()=>{fit();sync();});
    size.observe(water);
    const pageSize=new ResizeObserver(()=>{stream.layout();dirty=true;sync();});
    pageSize.observe(document.body);
    document.fonts.ready.then(()=>{stream.layout();dirty=true;sync();});
    window.addEventListener('scroll',()=>{
      if(pause() && !dirty){dirty=true;sync();}
    },{passive:true});
    const state=new MutationObserver(()=>{
      $('.replay').hidden=pause();
      sync();
    });
    for(const el of [root,$('#nav'),...document.querySelectorAll('dialog')]){
      state.observe(el,{attributes:true,attributeFilter:['class','open']});
    }
    $('.skip-opening').onclick=()=>{skip();window.scrollTo({top:0,behavior:'instant'});};
    window.replayIntro=replay;
    $('.replay').hidden=pause();
    document.addEventListener('keydown',e=>{if(begin!==null && ['Escape','Tab','ArrowDown','PageDown',' '].includes(e.key))skip();});
    window.addEventListener('scroll',()=>{if(begin!==null && scrollY>16)skip();},{passive:true});
    document.addEventListener('visibilitychange',sync);
    sea.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      canvas=sea.cloneNode(false);sea.replaceWith(canvas);
      background=paper(canvas);fit();sync();
    });
    sync();
    clearTimeout(window.introSafety);
  }
  start().catch(()=>root.classList.remove('prelude'))
    .finally(()=>window.dispatchEvent(new Event('intro-ready')));
})();
