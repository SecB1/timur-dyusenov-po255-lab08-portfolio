// Навигация и просмотр фотографий работают независимо от 3D.
(() => {
  const $ = selector => document.querySelector(selector);
  const nav = $('#menu');
  const menu = $('.menu-toggle');
  const viewer = $('dialog');
  const links = [...document.querySelectorAll('.frame')];
  const auto = $('.auto');
  const photo = $('.picture img');
  const sound = $('.sound');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  document.body.classList.add('ready');

  function toggleMenu(show) {
    nav.classList.toggle('open',show);
    menu.setAttribute('aria-expanded',String(show));
  }
  menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  $('.header').addEventListener('focusout', e => {
    if (e.relatedTarget && !$('.header').contains(e.relatedTarget)) toggleMenu(false);
  });

  // Мягкий синтезатор. Аудиоконтекст создаётся только по нажатию на кнопку.
  let audio, master, delayStop;
  let audible = false;
  function synth() {
    audio = new AudioContext();
    master = audio.createGain();
    master.gain.value = 0;
    master.connect(audio.destination);
    // Слои аккорда ре мажор с плавной модуляцией громкости и стереопанорамы.
    const notes = [73.42,110,146.83,220.2,277.18,329.63,440.15,554.37];
    notes.forEach((f,i) => {
      const note=audio.createOscillator(), amp=audio.createGain(), pan=audio.createStereoPanner();
      const lfo=audio.createOscillator(), volume=audio.createGain();
      note.frequency.value=f;
      amp.gain.value=.065/(1+i*.35);
      volume.gain.value=amp.gain.value*.93;
      lfo.frequency.value=.027+i*.012;
      lfo.connect(volume).connect(amp.gain);
      pan.pan.value=.58*Math.sin(i*1.85);
      note.connect(amp).connect(pan).connect(master);
      lfo.start();
      note.start();
    });
  }
  function bell(i) {
    if (!audible || audio.state !== 'running') return;
    const t=audio.currentTime, note=audio.createOscillator(), volume=audio.createGain();
    note.frequency.value=[440,554.37,659.25,739.99,880,1108.73][i%6];
    note.connect(volume).connect(master);
    volume.gain.setValueAtTime(0,t);
    volume.gain.linearRampToValueAtTime(.05,t+.09);
    volume.gain.exponentialRampToValueAtTime(.00001,t+3.25);
    note.start(t);
    note.stop(t+3.28);
  }
  sound.onclick = () => {
    if (!audio) synth();
    audible=!audible;
    clearTimeout(delayStop);
    if (audible) audio.resume();
    else delayStop=setTimeout(()=>audio.suspend(),700);
    master.gain.setTargetAtTime(audible ? .68 : 0,audio.currentTime,audible ? .5 : .09);
    sound.setAttribute('aria-pressed',String(audible));
    $('.sound-label').textContent=audible?'Звук вкл.':'Звук выкл.';
    if (audible) bell(0);
  };
  if (!window.AudioContext) sound.style.display='none';
  document.addEventListener('formchange', e=>bell(e.detail+1));

  // Модальное окно. Источники, заголовки и описания берём из HTML-карточек.
  let current=0, playing=false, timer, bar;
  function format(value) { return String(value).padStart(2,'0'); }
  function schedule() {
    clearTimeout(timer);
    bar?.cancel();
    if (!playing || document.hidden || !viewer.open) return;
    timer=setTimeout(()=>show(current+1),6000);
    if (!reduce.matches) {
      bar=$('.timeline').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],6000);
    }
  }
  function setPlay(on) {
    playing=on;
    const label=on?'Приостановить слайд-шоу':'Запустить слайд-шоу';
    auto.title=label;
    auto.setAttribute('aria-label',label);
    auto.querySelector('use').setAttribute('href',on?'#pause':'#play');
    schedule();
  }
  function show(id) {
    current=(id+links.length)%links.length;
    const link=links[current];
    const card=link.closest('article');
    photo.src=link.href;
    photo.alt=link.querySelector('img').alt;
    $('.position').textContent=format(current+1)+' / '+format(links.length);
    $('.save').href=link.href;
    $('#photo-title').textContent=card.querySelector('h3').textContent;
    $('.description p').textContent=card.querySelector('p').textContent;
    if (!reduce.matches) photo.animate([{opacity:.2,transform:'scale(.98)'},{opacity:1,transform:'none'}],380);
    bell(current);
    schedule();
  }
  function open(id,play) {
    viewer.showModal();
    show(id);
    setPlay(play);
    document.dispatchEvent(new Event('viewerchange'));
  }
  links.forEach((link,i)=>link.onclick = e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || !viewer.showModal) return;
    e.preventDefault();
    open(i,false);
  });
  $('.slideshow').onclick=()=>open(0,true);
  $('.prev').onclick=()=>show(current-1);
  $('.next').onclick=()=>show(current+1);
  $('.close').onclick=()=>viewer.close();
  auto.onclick=()=>setPlay(!playing);
  viewer.onclose=()=>{
    setPlay(false);
    document.dispatchEvent(new Event('viewerchange'));
  };
  viewer.onkeydown=e=>{
    if (e.key==='ArrowLeft') show(current-1);
    if (e.key==='ArrowRight') show(current+1);
    if (e.key===' ' && e.target===viewer) {
      e.preventDefault();
      setPlay(!playing);
    }
  };
  let startX;
  photo.onpointerdown=e=>{
    if (!e.isPrimary) return;
    startX=e.clientX;
    photo.setPointerCapture(e.pointerId);
  };
  photo.onpointerup=e=>{
    if (!e.isPrimary || startX===undefined) return;
    const dx=e.clientX-startX;
    if (Math.abs(dx)>45) show(current-Math.sign(dx));
    startX=undefined;
  };
  photo.onpointercancel=()=>{startX=undefined;};
  document.addEventListener('visibilitychange',()=>{
    schedule();
    if (audible) document.hidden?audio.suspend():audio.resume();
  });
})();
