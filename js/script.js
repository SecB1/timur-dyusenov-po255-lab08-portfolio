document.documentElement.classList.add('js');

const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
if (menu && nav) {
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') === 'true';
    menu.setAttribute('aria-expanded', String(!open));
    nav.classList.toggle('open', !open);
  });
}

const slide = document.querySelector('#slide');
const caption = document.querySelector('#caption');
if (slide && caption) {
  const works = [
    ['p0', 'Стол программиста'],
    ['p1', 'Mercedes-Benz'],
    ['p2', 'Дневник тренировок'],
    ['p4', 'Эскизы сайта']
  ];
  let current = 0;
  function changeSlide(step) {
    current = (current + step + works.length) % works.length;
    slide.querySelector('.photo').className = 'photo ' + works[current][0];
    slide.querySelector('img').alt = works[current][1];
    caption.textContent = works[current][1];
  }
  document.querySelector('#next').addEventListener('click', () => changeSlide(1));
  document.querySelector('#prev').addEventListener('click', () => changeSlide(-1));
}

for (const card of document.querySelectorAll('.project-card')) {
  const dialog = card.querySelector('dialog');
  const more = card.querySelector('.more');
  if (!dialog || !more) continue;
  more.addEventListener('click', event => {
    event.preventDefault();
    dialog.showModal();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}
