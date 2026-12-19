export function mountRack(rack: HTMLElement) {
  const track = rack.querySelector<HTMLElement>('[data-rack-scroll]');
  const arrows = rack.querySelector<HTMLElement>('[data-rack-arrows]');
  const status = rack.querySelector<HTMLElement>('[data-rack-status]');
  const links = [...rack.querySelectorAll<HTMLAnchorElement>('[data-rack-choice]')];
  const panels = [...rack.querySelectorAll<HTMLElement>('[data-rack-detail]')];
  if (!track || !arrows || !status || !links.length || links.length !== panels.length) return;
  const [previous, next] = arrows.querySelectorAll<HTMLButtonElement>('button');
  if (!previous || !next) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 0;
  const buttons = links.map((link, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = link.className;
    button.setAttribute('aria-controls', panels[i].id);
    button.setAttribute('aria-pressed', String(i === selected));
    button.append(...link.childNodes);
    button.addEventListener('click', () => select(i));
    button.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : Math.max(0, Math.min(buttons.length - 1, i + (event.key === 'ArrowRight' ? 1 : -1)));
      buttons[index].focus();
      select(index);
    });
    link.replaceWith(button);
    return button;
  });

  function select(index: number) {
    if (index === selected) return;
    buttons[selected].setAttribute('aria-pressed', 'false');
    panels[selected].hidden = true;
    selected = index;
    buttons[index].setAttribute('aria-pressed', 'true');
    panels[index].hidden = false;
    const title = panels[index].querySelector('h3')?.textContent;
    status!.textContent = title ? `Koleksi dipilih: ${title}` : '';
  }

  const updateArrows = () => {
    previous.setAttribute('aria-disabled', String(track.scrollLeft < 1));
    next.setAttribute('aria-disabled', String(track.scrollLeft + track.clientWidth >= track.scrollWidth - 1));
  };
  for (const button of [previous, next]) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      track.scrollBy({ left: buttons[0].offsetWidth * Number(button.dataset.step), behavior: motion.matches ? 'instant' : 'smooth' });
    });
  }
  let lastScroll = track.scrollLeft;
  let swayFrame = 0;
  let settleTimer = 0;
  const onScroll = () => {
    updateArrows();
    if (motion.matches || swayFrame) return;
    swayFrame = requestAnimationFrame(() => {
      swayFrame = 0;
      const delta = track.scrollLeft - lastScroll;
      lastScroll = track.scrollLeft;
      const tilt = Math.max(-5, Math.min(5, -delta * .22));
      track.style.setProperty('--rack-sway', `${tilt.toFixed(2)}deg`);
      clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        track.style.setProperty('--rack-sway', '0deg');
      }, 90);
    });
  };
  track.addEventListener('scroll', onScroll, { passive: true });
  new ResizeObserver(updateArrows).observe(track);
  arrows.hidden = false;
  updateArrows();

  let drag: { id: number; x: number; start: number } | undefined;
  let dragged = false;
  track.addEventListener('pointerdown', event => {
    dragged = false;
    if (event.pointerType !== 'mouse' || event.button !== 0 || !(event.target instanceof Element) || !event.target.closest('button.rack-choice')) return;
    drag = { id: event.pointerId, x: event.clientX, start: track.scrollLeft };
  });
  track.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!(event.buttons & 1)) { drag = undefined; return; }
    const dx = event.clientX - drag.x;
    if (!dragged && Math.abs(dx) < 6) return;
    if (!dragged) {
      dragged = true;
      track.setPointerCapture(event.pointerId);
    }
    track.scrollLeft = drag.start - dx;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) {
    track.addEventListener(type, () => { drag = undefined; });
  }
  track.addEventListener('click', event => {
    if (!dragged || !event.detail) return;
    dragged = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}
