'use strict';
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const fr = document.documentElement.lang === 'fr';
  const lang = (a,b) => fr ? a : b;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const menu = $('.navtoggle'), nav = $('#navigation'), dialog = $('#viewer');
  function showMenu(show) {
    menu.setAttribute('aria-expanded', String(show));
    nav.classList.toggle('visible', show);
  }
  menu.addEventListener('click', () => showMenu(!nav.classList.contains('visible')));
  document.addEventListener('click', e => {
    if (!e.target.closest('.navtoggle') && !nav.contains(e.target)) showMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('visible')) {
      showMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('header')) showMenu(false);
  });
  all('.language').forEach(el => el.addEventListener('click', () => {
    el.hash = location.hash;
  }));
  // The home loop loads separately from the full gameplay recording.
  const scene = $('#grove'), motion = $('.motion');
  let wantsMotion = !reduced.matches && !navigator.connection?.saveData;
  let onscreen = true;
  function refreshMotion() {
    if (!scene) return;
    if (!wantsMotion || !onscreen || dialog.open || document.hidden) {
      scene.pause();
    } else {
      if (!scene.getAttribute('src')) scene.src = scene.dataset.file;
      scene.muted = true;
      scene.play().catch(() => { if (!dialog.open && onscreen) wantsMotion = false; });
    }
  }
  if (scene) {
    motion.hidden = false;
    const toggleIcon = () => {
      motion.classList.toggle('is-playing', !scene.paused);
      motion.setAttribute('aria-label', scene.paused ? lang('Lire la vidéo de fond', 'Play background video') : lang('Suspendre la vidéo de fond', 'Pause background video'));
    };
    scene.addEventListener('play', toggleIcon);
    scene.addEventListener('pause', toggleIcon);
    motion.addEventListener('click', () => { wantsMotion = scene.paused; refreshMotion(); });
    document.addEventListener('visibilitychange', refreshMotion);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { onscreen = entry.isIntersecting; refreshMotion(); }).observe(scene);
    } else refreshMotion();
  }
  // Real anchors work online, in a repository subdirectory, and with file URLs.
  const items = all('.topic'), toc = all('.toc a'), expand = $('.toggle-all');
  function updateButton() {
    const open = items.every(item => item.open);
    expand.classList.toggle('all', open);
    $('span', expand).textContent = open ? lang('Tout replier','Collapse all') : lang('Tout déplier','Expand all');
  }
  function markItem(index) {
    toc.forEach((a,i) => {
      a.classList.toggle('active', index === i);
      if (index === i) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  function jump(id, scroll) {
    const item = items.find(row => row.id === id);
    if (!item) return;
    item.open = true;
    markItem(items.indexOf(item));
    if (scroll) requestAnimationFrame(() => item.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'}));
  }
  if (items.length) {
    const contents = $('.toc-toggle');
    const smallScreen = window.matchMedia('(max-width:760px)');
    function setContents(open) {
      contents.setAttribute('aria-expanded', String(open));
      $('#topic-list').hidden = smallScreen.matches && !open;
    }
    function adaptToc() {
      contents.hidden = !smallScreen.matches;
      setContents(!smallScreen.matches);
    }
    adaptToc();
    smallScreen.addEventListener('change',adaptToc);
    contents.addEventListener('click', () => setContents(contents.getAttribute('aria-expanded') !== 'true'));
    expand.hidden = false;
    expand.addEventListener('click', () => {
      const open = !items.every(item => item.open);
      items.forEach(item => item.open = open);
      updateButton();
    });
    let pending = false;
    function updateToc() {
      pending = false;
      const line = $('header').offsetHeight + 66;
      let active = 0;
      items.forEach((row,i) => { if (row.getBoundingClientRect().top <= line) active = i; });
      if (location.hash) {
        const target = document.getElementById(location.hash.slice(1));
        if (target && target.getBoundingClientRect().top > line && target.getBoundingClientRect().top < innerHeight*.78) {
          active = items.indexOf(target);
        }
      }
      markItem(active);
    }
    window.addEventListener('scroll', () => { if(!pending) {pending = true; requestAnimationFrame(updateToc);} },{passive:true});
    toc.forEach(a => a.addEventListener('click', ev => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
      ev.preventDefault();
      if (location.hash !== a.hash) history.pushState(null, '', a.hash);
      if (smallScreen.matches) setContents(false);
      jump(a.hash.slice(1), true);
    }));
    items.forEach((row,i) => row.addEventListener('toggle', () => {
      updateButton();
      if (row.open && row.querySelector('summary:focus')) {
        history.replaceState(null,'','#'+row.id);
        markItem(i);
      } else if (!row.open && location.hash === '#'+row.id) {
        history.replaceState(null,'',location.href.split('#')[0]);
      }
    }));
    window.addEventListener('hashchange', () => jump(location.hash.slice(1), true));
    markItem(0);
    if (location.hash) {
      jump(location.hash.slice(1), false);
      window.addEventListener('load', () => {
        const row = items.find(el => '#'+el.id === location.hash);
        if(row) row.scrollIntoView({block:'start',behavior:'instant'});
      },{once:true});
    }
    updateButton();
  }
  const copy = $('#copy');
  if (copy) copy.addEventListener('click', async () => {
    const code = $('pre code');
    let done = false;
    try {
      await navigator.clipboard.writeText(code.textContent);
      done = true;
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      try { done = document.execCommand('copy'); } catch {}
      if (done) selection.removeAllRanges();
    }
    $('span',copy).textContent = done ? lang('Copié','Copied') : lang('Texte sélectionné','Text selected');
    setTimeout(() => $('span',copy).textContent = lang('Copier','Copy'), 2300);
  });
  // The dialog uses the native player for video and a pannable image viewer for graphs.
  const movie = $('#screen'), canvas = $('#canvas'), photo = $('#photo'), title = $('#modal-title');
  const fit = $('.fit'), up = $('.up'), down = $('.down');
  const pointers = new Map();
  let shots = [], index = 0, scale = 1, x = 0, y = 0, drag = null, moved = false;
  function openViewer(video) {
    dialog.classList.toggle('playing', video);
    movie.hidden = !video;
    canvas.hidden = video;
    dialog.showModal();
    refreshMotion();
  }
  function closeViewer() { if (dialog.open) dialog.close(); }
  $('.close').addEventListener('click', closeViewer);
  dialog.addEventListener('close', () => {
    movie.pause();
    movie.removeAttribute('src');
    movie.removeAttribute('poster');
    movie.load();
    photo.removeAttribute('src');
    pointers.clear();
    refreshMotion();
  });
  all('[data-video]').forEach(button => button.addEventListener('click', () => {
    const clip = button.dataset.video;
    title.textContent = button.dataset.title;
    movie.setAttribute('aria-label', title.textContent);
    const isCut = clip === 'defence' || clip === 'plants';
    movie.poster = (isCut?'assets/':'posters/')+clip+'.webp';
    movie.src = (isCut?'assets/':'media/')+clip+'.mp4';
    movie.loop = !['gameplay','menu','fog','ground'].includes(clip);
    openViewer(true);
    movie.play().catch(() => {});
  }));
  const clamp = (n,low,high) => Math.min(high,Math.max(low,n));
  function redraw() {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const aspect = photo.naturalWidth / photo.naturalHeight || w/h;
    const dx=Math.max(0,(Math.min(w,h*aspect)*scale-w)/2);
    const dy=Math.max(0,(Math.min(h,w/aspect)*scale-h)/2);
    x=clamp(x,-dx,dx);
    y=clamp(y,-dy,dy);
    photo.style.transform = 'translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
    canvas.classList.toggle('moving', scale>1);
    fit.textContent = Math.round(scale*100)+'%';
    down.disabled = scale<=1;
    up.disabled = scale>=8;
  }
  function zoomTo(n,px=0,py=0) {
    const next = clamp(n,1,8);
    x = px-(px-x)*next/scale;
    y = py-(py-y)*next/scale;
    scale = next;
    redraw();
  }
  function point(e) {
    const box=canvas.getBoundingClientRect();
    return {x:e.clientX-box.left-box.width/2,y:e.clientY-box.top-box.height/2};
  }
  function showPhoto(n) {
    index = (n+shots.length)%shots.length;
    const thumb = $('img', shots[index]);
    photo.src = thumb.src;
    photo.alt = thumb.alt;
    $('#photo-caption').textContent = thumb.alt;
    $('#number').textContent = (index+1)+' / '+shots.length;
    $('.step').hidden = shots.length<=1;
    $('.modal-nav').style.justifyContent = shots.length>1 ? 'space-between':'center';
    x=y=0;
    scale=1;
    redraw();
  }
  all('.zoom').forEach(button => button.addEventListener('click', () => {
    const topic = button.closest('.topic');
    shots=all('.zoom',topic);
    title.textContent = $('h2',topic).textContent;
    openViewer(false);
    showPhoto(shots.indexOf(button));
  }));
  photo.addEventListener('load',redraw);
  $('.previous').addEventListener('click',()=>showPhoto(index-1));
  $('.next').addEventListener('click',()=>showPhoto(index+1));
  fit.addEventListener('click',()=>zoomTo(1));
  down.addEventListener('click',()=>zoomTo(scale/1.5));
  up.addEventListener('click',()=>zoomTo(scale*1.5));
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    const pos = point(e);
    zoomTo(scale*Math.exp(-e.deltaY*.0025),pos.x,pos.y);
  },{passive:false});
  canvas.addEventListener('click',e=>{
    if(moved) return;
    const pos=point(e);
    zoomTo(scale<=1?2.5:1,pos.x,pos.y);
  });
  function gesture() {
    const [a,b]=[...pointers.values()];
    return !b ? {...a,d:0} : {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  canvas.addEventListener('pointerdown', e=>{
    if(e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,point(e));
    moved=pointers.size>1;
    drag=gesture();
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,point(e));
    const pos=gesture();
    if(!moved && Math.abs(pos.x-drag.x)+Math.abs(pos.y-drag.y)<4)return;
    moved=true;
    x+=pos.x-drag.x;
    y+=pos.y-drag.y;
    zoomTo(drag.d ? scale*pos.d/drag.d:scale,pos.x,pos.y);
    drag=pos;
  });
  function release(e) {
    pointers.delete(e.pointerId);
    drag=pointers.size?gesture():null;
  }
  canvas.addEventListener('pointerup',release);
  canvas.addEventListener('pointercancel',release);
  window.addEventListener('resize',()=>{if(dialog.open && !canvas.hidden)redraw();});
  dialog.addEventListener('keydown', e=>{
    if(canvas.hidden) return;
    if (e.key==='ArrowRight') showPhoto(index+1);
    else if(e.key==='ArrowLeft')showPhoto(index-1);
    else if(e.key==='+' || e.key==='=')zoomTo(scale*1.5);
    else if(e.key==='-')zoomTo(scale/1.5);
    else if(e.key==='0')zoomTo(1);
    else return;
    e.preventDefault();
  });
})();
