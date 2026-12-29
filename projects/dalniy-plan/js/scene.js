(() => {
  const $ = selector=>document.querySelector(selector);
  const canvas=$('#art'), stage=$('.stage'), motion=$('.motion');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const stars=document.createDocumentFragment();
  for(let i=0; i<148; i++) {
    const star=document.createElement('i');
    const size=i%12===0?2:1;
    star.style.cssText='width:'+size+'px;height:'+size+'px;left:'+Math.random()*100+
      '%;top:'+Math.random()*78+'%;animation-delay:-'+Math.random()*12+'s';
    stars.append(star);
  }
  $('.stars').append(stars);

  let paused=reduced.matches, visible=true, active=false;
  let current=0, displayed=0, transition=1, time=0;
  let vx=0,vy=0, pointerX=0,pointerY=0, tiltX=0,tiltY=0;
  let drag=null, frame=0, previous=0;
  const initial=[[.08,.03,2.91],[.26,.16,1.32],[.18,-.15,3.39]];
  const clamp=n=>Math.max(-.055,Math.min(.055,n));

  // Пока скрипт не готов, на экране остаётся снимок первой скульптуры.
  document.body.classList.add('interactive');
  let renderer;
  try {
    renderer=Sculpture.create(canvas);
  } catch {
    document.body.classList.remove('interactive');
    return;
  }

  let view=Sculpture.rotation(0,0,0);
  function turn(x,y) {
    view=Sculpture.combine(Sculpture.rotation(x,y,0),view);
  }
  function reset() {
    view=Sculpture.rotation(0,0,0);
    vx=vy=0;
  }
  function paint(dt) {
    if (!paused && !drag) {
      time+=dt;
      if (Math.abs(vx)+Math.abs(vy)>.0001) turn(vx*dt*60,vy*dt*60);
      vx*=Math.exp(-4.4*dt);
      vy*=Math.exp(-4.4*dt);
      tiltX+=(pointerY-tiltX)*(1-Math.exp(-5*dt));
      tiltY+=(pointerX-tiltY)*(1-Math.exp(-5*dt));
    }
    if (transition<1) {
      transition=Math.min(1,transition+dt*1.5);
      if (transition>=.5 && current!==displayed) {
        displayed=current;
        reset();
      }
    }
    const [a,b,c]=initial[displayed];
    const change=Math.sin(Math.PI*transition);
    renderer.paint(displayed, a+.24*Math.sin(time*.44)+tiltX,
      b+.28*Math.sin(time*.32)+tiltY+change*1.7,
      c+time*.135+change*.7, .989*(1-change**4),view);
  }

  function tick(now) {
    frame=0;
    const elapsed=now-previous;
    if (elapsed>1000/renderer.fps-1.5 || paused) {
      paint(Math.min(.067,elapsed/1000));
      previous=now;
    }
    if (!paused || transition<1) frame=requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    active=visible && !document.hidden && !$('dialog').open;
    document.body.classList.toggle('frozen',paused || !active);
    if (active) {
      previous=performance.now();
      paint(0);
      if (!paused || transition<1) frame=requestAnimationFrame(tick);
    }
  }
  function pause(value) {
    paused=value;
    document.body.classList.toggle('motion-off',paused);
    if (paused && transition<1) {
      transition=1;
      displayed=current;
      reset();
    }
    const title=paused?'Запустить анимацию':'Остановить анимацию';
    motion.title=title;
    motion.setAttribute('aria-label',title);
    motion.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    vx=vy=0;
    refresh();
  }
  function change(step) {
    current=(current+step+initial.length)%initial.length;
    $('#current').textContent=String(current+1).padStart(2,'0');
    $('.meter').style.setProperty('--progress',100*(current+1)/initial.length+'%');
    document.dispatchEvent(new CustomEvent('formchange',{detail:current}));
    if (paused || reduced.matches) {
      displayed=current;
      transition=1;
      reset();
    } else transition=0;
    refresh();
  }
  $('.previous').onclick=()=>change(-1);
  $('.following').onclick=()=>change(1);
  motion.onclick=()=>pause(!paused);
  reduced.addEventListener('change',e=>pause(e.matches));
  pause(paused);

  canvas.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,t:e.timeStamp};
    vx=vy=0;
  };
  canvas.onpointermove=e=>{
    if (!drag || !e.isPrimary) return;
    const amount=4/canvas.clientWidth;
    const dx=amount*(e.clientX-drag.x), dy=amount*(e.clientY-drag.y);
    const speed=16.67/Math.max(8,e.timeStamp-drag.t);
    turn(dy,dx);
    vx=clamp(dy*speed);
    vy=clamp(dx*speed);
    drag={x:e.clientX,y:e.clientY,t:e.timeStamp};
    if (paused) paint(0);
  };
  canvas.onlostpointercapture=e=>{
    if (paused || !drag || e.timeStamp-drag.t>100) vx=vy=0;
    drag=null;
  };
  canvas.onkeydown=e=>{
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) return;
    e.preventDefault();
    if (e.key===' ') pause(!paused);
    if (e.key==='ArrowUp') turn(-.16,0);
    if (e.key==='ArrowDown') turn(.16,0);
    if (e.key==='ArrowLeft') turn(0,-.16);
    if (e.key==='ArrowRight') turn(0,.16);
    paint(0);
  };
  $('.hero').onpointermove=e=>{
    if (paused || drag || e.pointerType!=='mouse') return;
    pointerX=(e.clientX/innerWidth-.5)*.45;
    pointerY=(e.clientY/innerHeight-.5)*.4;
  };
  $('.hero').onpointerleave=()=>{ pointerX=pointerY=0; };
  new ResizeObserver(()=>{
    renderer.resize();
    refresh();
  }).observe(stage);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    refresh();
  }).observe($('.hero'));
  document.addEventListener('visibilitychange',refresh);
  document.addEventListener('viewerchange',refresh);
})();
