(() => {
  const select = selector => document.querySelector(selector);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = select('.toggle');
  const nav = select('#nav');
  const breakpoint = matchMedia('(max-width:780px)');

  function setNavigation(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Chiudi la navigazione' : 'Apri la navigazione');
    nav.classList.toggle('visible', open);
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const open = !nav.classList.contains('visible');
    setNavigation(open);
    if (open) nav.querySelector('a').focus({preventScroll:true});
  });
  document.addEventListener('click', e => {
    if (!toggle.contains(e.target)) setNavigation(false);
  });
  document.addEventListener('focusin', e => {
    if (!nav.contains(e.target) && !toggle.contains(e.target)) setNavigation(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('visible')) {
      setNavigation(false);
      toggle.focus();
    }
  });
  breakpoint.addEventListener('change', () => setNavigation(false));

  const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
  const sections = links.map(a => select(a.hash));
  function markSection() {
    select('.masthead').classList.toggle('compact',scrollY>48);
    const line = Math.min(innerHeight * .42,310);
    const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const active = end ? links.length-1 : sections.findLastIndex(section => section.getBoundingClientRect().top <= line);
    links.forEach((a,i) => {
      if (i===active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  let busy = false;
  window.addEventListener('scroll',()=>{if(!busy){busy=true;requestAnimationFrame(()=>{markSection();busy=false;})}},{passive:true});
  window.addEventListener('resize',markSection);
  markSection();
  // La prenotazione interna funziona anche quando l'host serve una sola pagina.
  const booking = select('#prenota');
  let returnPoint;
  function openBooking() {
    if (booking.open) return;
    returnPoint = history.state?.sciabakaBooking;
    setNavigation(false);
    booking.showModal();
    booking.scrollTop = 0;
  }
  function syncBooking() {
    if (location.hash === '#prenota') return openBooking();
    if (booking.open) {
      for (const id of ['#calendar-dialog', '#time-dialog', '#request-info']) {
        const step = select(id);
        if (step.open) step.close();
      }
      booking.close();
    }
    // Il browser può riportare al titolo della sezione dopo popstate.
    const point = returnPoint;
    returnPoint = null;
    if (point) requestAnimationFrame(() => {
      if (!booking.open && location.hash === point.hash) scrollTo({top:point.y, behavior:'instant'});
    });
  }
  for (const link of document.querySelectorAll('[data-book]')) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== '#prenota') {
        try {
          const point = {hash:location.hash, y:scrollY};
          history.pushState({sciabakaBooking:point}, '', '#prenota');
        } catch {
          // Alcune anteprime incorporate bloccano le modifiche alla cronologia.
        }
      }
      openBooking();
    });
  }
  select('#chiudi').addEventListener('click', () => booking.close());
  booking.addEventListener('click', event => {
    if (event.target === booking) booking.close();
  });
  booking.addEventListener('close', () => {
    if (booking.open || location.hash !== '#prenota') return;
    // Per un accesso diretto, chiudere il modulo lascia il visitatore sul sito.
    if (history.state?.sciabakaBooking && history.length > 1) history.back();
    else history.replaceState(history.state, '', location.href.split('#')[0]);
  });
  window.addEventListener('popstate', syncBooking);
  window.addEventListener('hashchange', syncBooking);
  syncBooking();

  // Una sola regia per lo scorrimento, il tempo dei piatti e la pausa.
  const root=document.documentElement;
  const hero=select('.hero');
  const gallery=select('.gallery');
  const photos=select('.photos');
  const shots=[...photos.querySelectorAll('.shot')];
  const clips=[...photos.querySelectorAll('video')];
  const lead=select('.lead');
  shots[0].dataset.nota=lead.textContent;
  const film=select('#film');
  const movies=new Map();
  for(const button of document.querySelectorAll('button[data-video]')){
    const video=button.querySelector('video');
    movies.set(button,{video,visible:false,stopped:reduce.matches});
  }
  // Una sola decodifica per elemento. Con risparmio dati si prepara solo la zona vicina.
  const economical = navigator.connection?.saveData || /^(slow-)?2g$/.test(navigator.connection?.effectiveType);
  const ready = new WeakMap();
  const decoded = new WeakSet();
  function prepare(image) {
    if (!ready.has(image)) {
      image.loading = 'eager';
      const task = image.decode().catch(() => {
        if (!image.dataset.full) return false;
        image.src = image.dataset.full;
        return image.decode().then(()=>true);
      }).then(result => {
        if (result === false) return false;
        decoded.add(image);
        return true;
      }).catch(() => false);
      ready.set(image,task);
    }
    return ready.get(image);
  }
  const pictures = [...document.querySelectorAll('main img[decoding="async"]')];
  const nearby = new IntersectionObserver(entries=>{
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      nearby.unobserve(target);
      prepare(target);
    }
  }, {rootMargin:'850px 0px'});
  for (const image of pictures) nearby.observe(image);

  // Anticipa le foto durante l’acquerello, senza farle competere con la copertina.
  const openingReady = prepare(select('#terrazza'));
  if (!economical) {
    openingReady.then(async () => {
      const remaining = pictures.filter(image=>!ready.has(image));
      // Due alla volta, seguendo l’ordine di lettura.
      async function next() {
        while (remaining.length) await prepare(remaining.shift());
      }
      await Promise.all([next(),next()]);
    });
    const ahead = new IntersectionObserver(entries=>{
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting || reduce.matches) continue;
        ahead.unobserve(target);
        target.preload = 'auto';
      }
    }, {rootMargin:'480px 0px'});
    for (const video of document.querySelectorAll('button[data-video] video,.shot.current video')) ahead.observe(video);
    clips.forEach((clip,i)=>{
      const next = clips[i+1];
      if (next) clip.addEventListener('playing',()=>{next.preload='auto';},{once:true});
    });
  }
  const keyframes={duration:920,easing:'cubic-bezier(.76,0,.16,1)'};
  // Una navigazione comune per le viste in copertina e le fotografie ingrandite.
  function navigate(area, step, controls) {
    if(controls){
      const [back,forward]=controls.querySelectorAll('button');
      back.onclick=()=>step(-1);
      forward.onclick=()=>step(1);
    }
    area.addEventListener('keydown',e=>{
      if(!controls && e.target!==area)return;
      if(!controls && e.key===' '){
        e.preventDefault();
        if(!e.repeat)setMotion(!still);
        return;
      }
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      step(e.key==='ArrowRight' ? 1 : -1);
    });
    let start=null;
    area.addEventListener('pointerdown', e=>{
      if(root.classList.contains('prelude'))return;
      if(!e.isPrimary || e.button!==0 || e.target.closest('button,a'))return;
      area.setPointerCapture(e.pointerId);
      start={id:e.pointerId,x:e.clientX,y:e.clientY};
    });
    area.addEventListener('pointercancel',()=>{start=null;});
    area.addEventListener('pointerup',e=>{
      if(e.pointerId!==start?.id)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.5)step(dx<0?1:-1);
      else if(!controls && Math.hypot(dx,dy)<8)setMotion(!still);
      start=null;
    });
  }

  const arrival=select('.arrival');
  const vistas=[...arrival.querySelectorAll('.vista')];
  const album=select('#album');
  const collection=[...document.querySelectorAll('img[data-view]')];
  const albumText=select('.album-bar p');
  const print=select('.enlargement img');
  let viewIndex=0, photoIndex=0, viewTime=0, coverVisible=true;
  let previousView=null, wipe=null;
  const interval=9400;
  const twoDigits=n=>String(n).padStart(2,'0');
  // Mantieni visibile l'anteprima finché il file originale non è pronto.
  let printVersion = 0;
  async function enlarge(source, label) {
    const version = ++printVersion;
    if (!decoded.has(source)) await prepare(source);
    if (version !== printVersion) return;
    print.alt = source.alt;
    print.src = source.currentSrc || source.src;
    albumText.textContent = label;
    if (!still) print.animate([{opacity:.42},{opacity:1}],{duration:420,easing:'ease-out'});
    if (!source.dataset.full || source.getAttribute('src') === source.dataset.full) return;
    const full = new Image();
    full.src = source.dataset.full;
    try {
      await full.decode();
      if (version === printVersion && album.open) print.src = full.src;
    } catch { /* La copia leggera resta visibile anche se manca l'originale. */ }
  }
  album.addEventListener('close',()=>{printVersion++;});
  function showPrint(index) {
    photoIndex=(index+collection.length)%collection.length;
    const source=collection[photoIndex];
    enlarge(source,twoDigits(photoIndex+1)+' · '+source.dataset.view);
  }
  const placeAlbumLabel=album.getAttribute('aria-label');
  function openAlbum(id) {
    album.classList.remove('single');
    album.setAttribute('aria-label',placeAlbumLabel);
    showPrint(collection.findIndex(item=>item.id===id));
    album.showModal();
  }
  document.querySelectorAll('button[data-portrait]').forEach(button=>{
    button.addEventListener('click',()=>{
      const source=button.querySelector('img');
      album.classList.add('single');
      album.setAttribute('aria-label',button.dataset.portrait);
      enlarge(source,button.dataset.portrait);
      album.showModal();
    });
  });
  navigate(album,delta=>{
    if(!album.classList.contains('single'))showPrint(photoIndex+delta);
  },select('.album-bar'));
  select('.close-album').onclick=()=>album.close();
  document.querySelectorAll('button[data-photo]').forEach(button=>{
    button.onclick=()=>openAlbum(button.dataset.photo);
  });
  const finishView=()=>{
    if(wipe){wipe.cancel();wipe=null;}
    if(previousView){previousView.classList.remove('leaving');previousView=null;}
  };
  let requestedView=0;
  async function changeView(step) {
    const request=++requestedView;
    viewTime=0;
    const index=(viewIndex+step+vistas.length)%vistas.length;
    const to=vistas[index];
    if (!decoded.has(to) && !await prepare(to)) return;
    if (request!==requestedView) return;
    finishView();
    const from=vistas[viewIndex];
    viewIndex=index;
    from.classList.remove('chosen');
    from.setAttribute('aria-hidden','true');
    to.classList.add('chosen');
    to.setAttribute('aria-hidden','false');
    viewTime=0;
    to.style.transform='none';
    if(still || !to.animate)return;
    previousView=from;
    from.classList.add('leaving');
    const edge=step>0?'105%':'-5%';
    wipe=to.animate([
      {clipPath:'ellipse(0% 95% at '+edge+' 55%)',opacity:.25},
      {clipPath:'ellipse(150% 132% at '+edge+' 55%)',opacity:1}
    ],{duration:1360,easing:'cubic-bezier(.58,.04,.14,1)'});
    const running=wipe;
    running.onfinish=()=>{if(wipe===running)finishView();};
  }
  navigate(arrival,changeView);
  select('.replay').onclick=()=>{
    requestedView++;
    if(viewIndex!==0)changeView(-viewIndex);
    vistas[0].style.transform='none';
    finishView();viewTime=0;
    window.replayIntro();
  };
  const portrait = matchMedia('(max-width:780px) and (orientation:portrait)');
  function moveView(dt){
    viewTime+=dt;
    if(viewTime>=interval)changeView(1);
    const part=viewTime/interval;
    const zoom = portrait.matches ? .018 : .063;
    vistas[viewIndex].style.transform='scale('+(1+part*zoom)+')';
  }

  const mediaDialogOpen=()=>album.open || booking.open || nav.classList.contains('visible');
  let heroVisible=false,photoVisible=false;
  let still=reduce.matches;
  let current=0,elapsed=0,clock=0,previousFrame=0,animationId;
  let outgoing=null, transition=null;
  function setMotion(stopped){
    still=stopped;
    for(const movie of movies.values())movie.stopped=stopped;
    root.classList.toggle('still',still);
    lead.setAttribute('aria-live',still?'polite':'off');
    if(still) {
      finishView();
      root.classList.add('presented');
      completeShot();
      light.clearRect(0,0,gw,gh);
    }
    sync();
  }
  function previewClip(){
    const active=shots[current].querySelector('video');
    const play=!still && photoVisible && !document.hidden && !mediaDialogOpen();
    for(const clip of clips){
      if(play && clip===active && !clip.ended){
        if(clip.paused)clip.play().catch(()=>{});
      }else if(!clip.paused)clip.pause();
    }
  }
  for(const clip of clips){
    clip.addEventListener('playing',()=>clip.classList.add('ready'));
    // Passa al piatto successivo senza tornare alla copertina del video.
    clip.addEventListener('ended',()=>{
      if (!still && photoVisible && shots[current].contains(clip)) show(1);
    });
  }
  function sync(){
    cancelAnimationFrame(animationId);
    previousFrame=0;
    const visible=!document.hidden && !mediaDialogOpen();
    for(const movie of movies.values()){
      const video=movie.video;
      if(movie.visible && visible && !movie.stopped){
        if(video.paused)video.play().catch(()=>{});
      }else if(!video.paused)video.pause();
    }
    previewClip();
    if((coverVisible || heroVisible) && visible && !still) animationId=requestAnimationFrame(tick);
  }
  // Il bordo dell'immagine rimane fisso durante il cambio.
  function completeShot(){
    if(transition){transition.cancel();transition=null;}
    if(outgoing){outgoing.classList.remove('out');outgoing=null;}
  }
  let requestedShot=0;
  async function show(step){
    const request=++requestedShot;
    elapsed=0;
    const index=(current+step+shots.length)%shots.length;
    const active=shots[index];
    const poster=active.querySelector('img');
    if (!decoded.has(poster) && !await prepare(poster) && !active.querySelector('video')) return;
    if (request!==requestedShot) return;
    completeShot();
    const previous=shots[current];
    current=index;
    previous.classList.remove('current');
    active.classList.add('current');
    previous.setAttribute('aria-hidden','true');
    active.setAttribute('aria-hidden','false');
    lead.textContent=active.dataset.nota;
    const clip=active.querySelector('video');
    if(clip) {
      clip.classList.remove('ready');
      if(clip.readyState>0) clip.currentTime=0;
    }
    previewClip();
    if(still || !active.animate) return;
    outgoing=previous;
    previous.classList.add('out');
    const edge=step>0?'86% 20%':'12% 72%';
    transition=active.animate([{opacity:.4,clipPath:'circle(0% at '+edge+')'},{opacity:1,clipPath:'circle(130% at '+edge+')'}],keyframes);
    const running=transition;
    running.onfinish=()=>{if(transition===running)completeShot();};
    lead.animate([{opacity:.18,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:700,delay:125,fill:'backwards',easing:'cubic-bezier(.22,1,.36,1)'});
  }
  navigate(gallery,show);

  // Riflessi sulla darsena nello scatto del polpo.
  const glints=select('.glints');
  const polpo=glints.closest('.shot');
  const light=glints.getContext('2d');
  let gw,gh,points;
  const spark=document.createElement('canvas');
  spark.width=spark.height=100;
  const brush=spark.getContext('2d');
  const shine=brush.createRadialGradient(50,50,0,50,50,50);
  shine.addColorStop(0,'#fffae7');shine.addColorStop(.24,'#feffffa0');shine.addColorStop(.58,'#fffbd83d');shine.addColorStop(1,'#fff0c800');
  brush.fillStyle=shine;brush.fillRect(0,0,100,100);
  function fit(){
    const ratio=Math.min(2,window.devicePixelRatio || 1);
    gw=glints.clientWidth;gh=glints.clientHeight;
    glints.width=gw*ratio;glints.height=gh*ratio;
    light.setTransform(ratio,0,0,ratio,0,0);
    const full=polpo.querySelector("img").clientHeight;
    const scale=Math.max(gw/1088,full/1344);
    points=Array.from({length:62},(_,i)=>[
      (gw-1088*scale)*.5+(i*193.37%1088)*scale,
      full-1344*scale+(i*157.23%236)*scale,
      (11+(i*31.21%43))*scale,i*17.64
    ]);
    if(!still)drawGlints(clock);
  }
  function drawGlints(t){
    light.clearRect(0,0,gw,gh);
    for(const [x,y,r,p] of points){
      let alpha=Math.sin(p+t*2.85+.8*Math.cos(p*1.87+t*2.1));
      if(alpha<.43)continue;
      alpha=alpha*alpha*alpha;
      const sz=r*(.3+.74*alpha);
      light.globalAlpha=.6*alpha;
      light.drawImage(spark,x-sz/2+Math.cos(p+t*1.9)*5,y-sz*.36+Math.sin(t*2.5+p)*3,sz,sz*.72);
    }
  }
  let drawn=-1;
  function tick(now){
    const dt=previousFrame?Math.min(now-previousFrame,100):0;
    clock+=dt/1000;previousFrame=now;
    if(coverVisible && !root.classList.contains('prelude'))moveView(dt);
    if(photoVisible){
      elapsed+=dt;
      if(elapsed>=Number(shots[current].dataset.duration))show(1);
    }
    if(heroVisible && clock-drawn>.029){
      if(shots[current]===polpo && photoVisible)drawGlints(clock);
      drawn=clock;
    }
    animationId=requestAnimationFrame(tick);
  }
  // Si passa dal volto dello chef ai fornelli al primo taglio del filmato.
  function frameFilm(t){
    const focus=t<1.52 ? '2%' : (t<3.68 ? '80%' : '48%');
    if(film.style.getPropertyValue('--focus')!==focus)film.style.setProperty('--focus',focus);
  }
  if(film.requestVideoFrameCallback){
    function frame(_,metadata){
      frameFilm(metadata.mediaTime);
      film.requestVideoFrameCallback(frame);
    }
    film.requestVideoFrameCallback(frame);
  }else film.addEventListener('timeupdate',()=>frameFilm(film.currentTime));
  // Un tocco sull’inquadratura controlla il video, anche con Invio o Spazio.
  for(const [button,movie] of movies){
    const {video}=movie;
    const label=()=>button.setAttribute('aria-label',(video.paused?'Riproduci ':'Metti in pausa ')+button.dataset.video);
    video.addEventListener('play',label);
    video.addEventListener('pause',label);
    button.addEventListener('click',()=>{
      movie.stopped=!video.paused;
      sync();
    });
  }

  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const on=entry.isIntersecting,target=entry.target;
      if(target===arrival)coverVisible=on;
      else if(target===hero){
        heroVisible=on;
        if(on && !still)hero.classList.add('arrive');
      }
      else if(target===gallery)photoVisible=on;
      else if(movies.has(target))movies.get(target).visible=on;
      else if(on){if(!still)target.classList.add('arrive');observer.unobserve(target);}
    }
    sync();
  },{threshold:.04});
  [arrival,hero,gallery,...movies.keys(),select('.restaurant'),select('#pescato'),
    select('.menu-grid'),select('.moments'),select('.arrival-info'),select('footer')
  ].forEach(el=>observer.observe(el));
  const observerSize=new ResizeObserver(fit);
  observerSize.observe(glints);
  const state=new MutationObserver(sync);
  state.observe(album,{attributes:true,attributeFilter:['open']});
  state.observe(booking,{attributes:true,attributeFilter:['open']});
  state.observe(nav,{attributes:true,attributeFilter:['class']});
  reduce.addEventListener('change',()=>setMotion(reduce.matches));
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',()=>{
    cancelAnimationFrame(animationId);
    for(const {video} of movies.values())video.pause();
    for(const clip of clips)clip.pause();
  });
  window.addEventListener('pageshow',sync);
  setMotion(still);
  fit();
})();
