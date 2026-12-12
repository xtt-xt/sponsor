window.startWinter = function (appearance) {
  if (!window.IntersectionObserver) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const modal = document.getElementById('qr-modal');
  const board = document.getElementById('sponsor-list');
  const random = Math.random;
  const clamp = x => Math.max(0, Math.min(1, x));
  const tau = Math.PI * 2;
  let w, h, flakes, frame, last, time = 0, gustUntil = 0;
  const sparks = [];

  function layer(name) {
    const canvas = document.createElement('canvas');
    canvas.className = `winter-layer ${name}`;
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    return canvas.getContext('2d');
  }
  const sky = layer('sky'), snow = layer('banks');
  if (!sky || !snow) return;

  const brand = document.createElement('div');
  brand.className = 'winter-brand';
  const title = document.getElementById('top-title');
  const hat = document.createElement('button');
  hat.type = 'button';
  hat.className = 'winter-hat';
  hat.setAttribute('aria-label', '摇落雪花 · Shake out the snow');
  hat.innerHTML = `<svg viewBox="0 0 36 32" aria-hidden="true">
    <path fill="#a54236" d="M4 22Q8 2 19 3Q28 3 32 16L26 15L21 11L27 23Z"/>
    <path fill="#792f2b" d="M21 11Q17 7 17 9L21 22L27 23Z"/>
    <path fill="none" stroke="#e89a75" stroke-linecap="round" d="M9 16Q11 10 15 8"/>
    <g fill="#fffaf0" stroke="#c9bcaa"><circle cx="30" cy="17" r="4.5"/>
    <path d="M4 20Q15 18 26 21Q30 22 28 28Q27 30 24 29Q14 27 4 28Q0 28 1 23Q1 21 4 20Z"/></g></svg>`;
  title.before(brand);
  brand.append(hat, title);

  function resize() {
    w = document.documentElement.clientWidth;
    h = innerHeight;
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    for (const ctx of [sky, snow]) {
      ctx.canvas.width = w * scale;
      ctx.canvas.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    flakes = Array.from({length: Math.min(155, 36 + Math.floor(w*h/9500))}, () => ({
      x: random()*w, y: random()*h, phase: random()*tau, depth: random(), vx: 0, vy: 0
    }));
  }

  // Snow depth is sampled across each rim in relative coordinates, not screen pixels.
  const banks = new WeakMap(), visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting && target.isConnected) visible.add(target);
      else visible.delete(target);
    }
  });
  function observeCards() {
    observer.disconnect();
    visible.clear();
    document.querySelectorAll('.sponsor-card').forEach(el => observer.observe(el));
  }
  observeCards();
  new MutationObserver(observeCards).observe(board, {childList:true});

  function measure(el) {
    const rect = el.getBoundingClientRect();
    if (rect.top < -25 || rect.top > h+12 || !rect.width || el.classList.contains('await-entry')) return;
    if (!banks.has(el)) {
      const count = Math.max(16, Math.round(rect.width/12));
      const limit = 8;
      const phase = random()*tau;
      const cells = Array.from({length:count}, (_,i) => {
        const cap = limit*(.7 + .15*Math.sin(i*.55+phase) + .15*random());
        return {cap, depth:cap*random()*.23, rate:.23+random()*.25};
      });
      banks.set(el, {cells, release:null});
    }
    return {el, rect, bank:banks.get(el)};
  }

  function paintBank({rect, bank}, dt) {
    const {cells, release} = bank;
    const dx = (rect.width-6)/cells.length;
    const y = rect.top+1;
    const age = release ? time-release.start : 0;
    const depths = cells.map((cell,i) => {
      if (release) {
        const delay = Math.abs((i+.5)/cells.length-release.at)*.23;
        const t = clamp((age-delay)/.15);
        if (t > 0 && !cell.loose) {
          cell.loose = true;
          if (cell.depth > .7) release.bits.push({i, delay, size:cell.depth, drift:random()*2-1});
        }
        return cell.depth*(1-t);
      }
      cell.depth = Math.min(cell.cap, cell.depth+dt*cell.rate);
      return cell.depth;
    });
    snow.beginPath();
    const opacity = clamp(Math.max(...depths)/1.5);
    snow.globalAlpha = opacity;
    snow.moveTo(rect.left+3,y);
    depths.forEach((d,i) => {
      const x = rect.left+3+i*dx;
      snow.quadraticCurveTo(x+dx/2,y-d,x+dx,y-(d+(depths[i+1] || 0))/2);
    });
    snow.closePath();
    snow.strokeStyle = '#839baa80';
    snow.lineWidth = 1;
    snow.stroke();
    snow.fillStyle = '#f7fcff';
    snow.fill();
    snow.globalAlpha = 1;
    if (!release) return;
    for (const bit of release.bits) {
      const t = clamp((age-bit.delay)/.48);
      const x = rect.left+3+(bit.i+.5)*dx + t*bit.drift*12;
      const drop = y-bit.size*.4 + 32*t*t;
      snow.globalAlpha = 1-t*t;
      snow.beginPath();
      snow.ellipse(x,drop,dx*.56*(1-.65*t),bit.size*.5,bit.drift*t,0,tau);
      snow.fill();
      snow.stroke();
      dot(snow,x+4,drop+5*t,1.4);
    }
    snow.globalAlpha = 1;
    if (age > .72) {
      for (const cell of cells) { cell.depth = 0; cell.loose = false; }
      bank.release = null;
    }
  }

  function dot(ctx,x,y,r) {
    ctx.beginPath(); ctx.arc(x,y,r,0,tau); ctx.fill();
  }
  function crystal(ctx,x,y,r,angle) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
    ctx.beginPath();
    for (let i=0; i<6; i++) {
      ctx.moveTo(0,0); ctx.lineTo(r,0);
      ctx.moveTo(.8*r,-.23*r); ctx.lineTo(.55*r,0); ctx.lineTo(.8*r,.23*r);
      ctx.rotate(tau/6);
    }
    ctx.stroke(); ctx.restore();
  }

  function fall(f, dt, rims, dark) {
    const oldY = f.y;
    const wind = 10*Math.sin(time*.72) + (gustUntil>time ? 60 : 0);
    f.x += (wind + 15*Math.sin(time+f.phase) + f.vx)*dt;
    f.y += (17+f.depth*43+f.vy)*dt;
    f.vx *= Math.exp(-4*dt); f.vy *= Math.exp(-4*dt);
    if (f.x < -6) f.x = w+6;
    if (f.x > w+6) f.x = -6;
    // Different depth planes let some snow reach cards lower in the list.
    for (const {rect,bank} of rims) {
      if (bank.release || f.x < rect.left || f.x >= rect.right) continue;
      const cells = bank.cells;
      const i = Math.floor((f.x-rect.left)/rect.width*cells.length);
      const top = rect.top-cells[i].depth;
      if (oldY < top && f.y >= top && random() < .38) {
        for (const c of cells.slice(Math.max(0,i-1),i+2)) c.depth = Math.min(c.cap,c.depth+.8);
        f.y = h+10;
        break;
      }
    }
    if (f.y > h+6) { f.y = -6; f.x = random()*w; }
    sky.globalAlpha = .3+f.depth*.54;
    const r = .65+1.55*f.depth;
    if (f.depth > .945) crystal(sky,f.x,f.y,5,time*.4+f.phase);
    else {
      if (!dark) { sky.fillStyle='#94abb980'; dot(sky,f.x,f.y+.65,r+.42); }
      sky.fillStyle='#f8fcff'; dot(sky,f.x,f.y,r);
    }
  }

  function push(x,y,radius,speed) {
    for (const f of flakes) {
      const dx = f.x-x, dy = f.y-y, d = Math.hypot(dx,dy);
      if (d < radius) {
        const force = speed*(1-d/radius)/Math.max(1,d);
        f.vx += dx*force; f.vy += dy*force;
      }
    }
  }
  document.addEventListener('pointermove', e => {
    if (frame && !modal.open) push(e.clientX,e.clientY,65,5);
  }, {passive:true});
  let taps = 0, lastTap = -10;
  document.addEventListener('click', e => {
    if (!frame || e.target.closest('dialog')) return;
    const box = e.target.getBoundingClientRect();
    const x = e.detail ? e.clientX : box.left+box.width/2;
    const y = e.detail ? e.clientY : box.top+box.height/2;
    push(x,y,145,280);
    if (hat.contains(e.target)) {
      hat.animate?.({rotate:['0deg','-19deg','22deg','-8deg','0deg']},420);
      taps = time-lastTap < 1 ? taps+1 : 1;
      lastTap = time;
      if (taps === 5) { gustUntil = time+2; taps = 0; }
    }
    const card = e.target.closest('.sponsor-card');
    for (const el of card ? [card] : visible) {
      const rim = measure(el);
      if (!rim) continue;
      const {rect,bank} = rim;
      if (!card && (x<rect.left || x>rect.right || y<rect.top-12 || y>rect.top)) continue;
      if (!bank.release) bank.release = {start:time, at:clamp((x-rect.left)/rect.width), bits:[]};
      return;
    }
    if (card || e.target.closest('button:not(.winter-hat),a,summary')) return;
    for (let i=0;i<10 && sparks.length<80;i++) {
      const a = tau*(i+random())/10, v = 35+random()*60;
      sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-35,born:time,i});
    }
  },true);

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now-last < 1000/45) return;
    const dt = Math.min(.06,(now-last)/1000);
    time += dt; last = now;
    const rims = Array.from(visible, measure).filter(Boolean);
    const dark = appearance() === 'dark';
    sky.clearRect(0,0,w,h); snow.clearRect(0,0,w,h);
    sky.strokeStyle = dark ? '#eef9ff' : '#9db3c3';
    for (const f of flakes) fall(f,dt,rims,dark);
    for (const rim of rims) paintBank(rim,dt);
    for (let i=sparks.length-1; i>=0; i--) {
      const s = sparks[i], t = time-s.born;
      if (t>=.85) { sparks.splice(i,1); continue; }
      const x = s.x+s.vx*t, y = s.y+s.vy*t+100*t*t;
      snow.globalAlpha = 1-t/.85;
      snow.strokeStyle = dark ? '#fff' : '#7799ae';
      snow.fillStyle = s.i%3 ? '#e6f5ff' : '#d5ac65';
      if (s.i%4) dot(snow,x,y,1.9); else crystal(snow,x,y,5,t*3+s.i);
    }
    snow.globalAlpha = 1;
  }
  function sync() {
    cancelAnimationFrame(frame); frame = null;
    hat.hidden = sky.canvas.hidden = snow.canvas.hidden = reduced.matches;
    if (document.hidden || reduced.matches) return;
    last = performance.now(); frame = requestAnimationFrame(tick);
  }
  resize(); sync();
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
};
