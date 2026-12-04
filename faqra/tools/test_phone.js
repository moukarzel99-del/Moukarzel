// Phone-size test: node tools/test_phone.js   (serves the repo itself, needs playwright)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2] || path.join(root, 'shots');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }), r.end(b)));
});
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  for (const [name, dev] of [['portrait', devices['iPhone 13']], ['landscape', devices['iPhone 13 landscape']]]) {
    const ctx = await browser.newContext({ ...dev, deviceScaleFactor: +(process.env.DSF || 1) });
    const page = await ctx.newPage();
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(url); await page.waitForFunction(() => window.__walk, null, { timeout: 60000 });
    await page.waitForTimeout(800);
    const vp = page.viewportSize();
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !document.getElementById('msg')), `${name} ${vp.width}x${vp.height}: loads, no overflow`);
    await page.screenshot({ path: `${out}/${name}-start.png` });

    if (name === 'portrait') {
      // --- pure-logic checks on the real collision code ---
      const res = await page.evaluate(() => {
        const w = window.__walk, { colliders, RADIUS, player } = w, save = { ...player };
        const overlap = () => colliders.some(c => { if (c.lv !== w.levelOf(player.y)) return false; const nx = Math.max(c.x0, Math.min(player.x, c.x1)), nz = Math.max(c.z0, Math.min(player.z, c.z1)); return Math.hypot(player.x - nx, player.z - nz) < RADIUS - 1e-3; });
        // 1. reachability: flood the plan with real moves from the start point
        const step = 0.1, seen = new Set(), q = [[player.x, player.z, player.y]], rooms = new Set(); let bad = 0, top = 0;
        const key = (x, z, y) => Math.round(x / step) + ',' + Math.round(z / step) + ',' + Math.round(y / 0.6); seen.add(key(player.x, player.z, player.y));
        while (q.length) {
          const [x, z, y] = q.pop(); player.y = y; top = Math.max(top, y); const r = w.roomAt(x, z); if (r) rooms.add(r.id);
          for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
            player.x = x; player.z = z; player.y = y; w.tryMove(dx, dz); if (overlap()) bad++;
            if (Math.hypot(player.x - x - dx, player.z - z - dz) > 0.03) continue;      // blocked
            const k = key(player.x, player.z, player.y); if (!seen.has(k)) { seen.add(k); q.push([player.x, player.z, player.y]); }
          }
        }
        const [W, D] = w.house.meta.size; let escaped = 0;
        for (const k of seen) { const [i, j] = k.split(',').map(Number); if (i * step < 0 || i * step > W || j * step < 0 || j * step > D) escaped++; }
        // 2. fuzz: big random shoves must never end inside anything
        let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; let fuzzBad = 0;
        Object.assign(player, save);
        for (let i = 0; i < 20000; i++) { const a = rnd() * 6.283, l = rnd() * 0.6; w.tryMove(Math.cos(a) * l, Math.sin(a) * l); if (overlap()) fuzzBad++; }
        Object.assign(player, save);
        return { rooms: [...rooms], cells: seen.size, bad, escaped, fuzzBad, top, LH: w.LH, all: w.house.rooms.filter(r => !r.nofloor).map(r => r.id).concat('stairs') };
      });
      ok(res.all.every(r => res.rooms.includes(r)), `every room reachable on foot: ${res.rooms.join(', ')} (${res.cells} cells)`);
      ok(res.escaped === 0, 'cannot leave the plot');
      ok(Math.abs(res.top - res.LH) < 1e-6, `the stairs lead up to the bedroom floor (highest point reached ${res.top.toFixed(2)} m)`);
      ok(res.bad === 0 && res.fuzzBad === 0, 'never ends inside a wall or solid furniture (flood + 20000 random shoves)');
    }

    // --- real touch input through CDP ---
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const get = () => page.evaluate(() => ({ ...window.__walk.player }));
    const jx = 80, jy = vp.height - 100;
    // drag-to-look
    let a = await get();
    await touch('touchStart', [[vp.width * .7, vp.height * .4]]);
    for (let i = 1; i <= 10; i++) await touch('touchMove', [[vp.width * .7 - i * 8, vp.height * .4 + i * 3]]);
    await touch('touchEnd', []);
    let b = await get();
    ok(Math.abs(b.yaw - a.yaw) > 0.3 && Math.abs(b.pitch - a.pitch) > 0.05 && b.x === a.x, `${name}: drag turns the view (yaw ${(b.yaw - a.yaw).toFixed(2)} rad)`);
    // joystick forward, held long enough to hit whatever is ahead: must stop at it
    await page.evaluate(() => { const p = window.__walk.player; p.yaw = Math.PI / 2; p.pitch = 0; });   // face plan-left
    a = await get();
    await touch('touchStart', [[jx, jy]]); await touch('touchMove', [[jx, jy - 60]]);
    await page.waitForTimeout(1200); const mid = await get();
    await page.screenshot({ path: `${out}/${name}-walking.png` });
    // look with a second finger while walking
    await touch('touchMove', [[jx, jy - 60], [vp.width * .7, vp.height * .5]]);
    await page.waitForTimeout(120);
    await touch('touchMove', [[jx, jy - 60], [vp.width * .7 + 40, vp.height * .5]]);
    await page.waitForTimeout(120);
    const two = await get();
    await touch('touchMove', [[jx, jy - 60]]);
    await page.evaluate(() => { window.__walk.player.yaw = Math.PI / 2; });
    await page.waitForTimeout(9000); b = await get();
    await touch('touchEnd', []);
    await page.waitForTimeout(900); const c = await get(); await page.waitForTimeout(400); const c2 = await get();
    ok(mid.x < a.x - 0.3, `${name}: joystick walks forward (${(a.x - mid.x).toFixed(2)} m in 1.2 s)`);
    ok(two.yaw !== mid.yaw, `${name}: second finger looks while walking`);
    const inside = await page.evaluate(() => { const w = window.__walk, p = w.player; return w.colliders.every(c => c.lv !== w.levelOf(p.y) || Math.hypot(p.x - Math.max(c.x0, Math.min(p.x, c.x1)), p.z - Math.max(c.z0, Math.min(p.z, c.z1))) >= w.RADIUS - 1e-3); });
    ok(inside && b.x > 0.5 + 0.2, `${name}: held joystick is stopped by a wall/obstacle at x=${b.x.toFixed(2)} m`);
    ok(c2.x === c.x && c2.z === c.z && Math.hypot(c.x - b.x, c.z - b.z) < 0.01, `${name}: releasing the joystick stops`);
    await page.screenshot({ path: `${out}/${name}-stopped.png` });
    // walk straight at a bare wall (behind the sofa) and keep pushing
    await page.evaluate(() => Object.assign(window.__walk.player, { x: 5.3, z: 5.98, y: 0, yaw: Math.PI / 2, pitch: 0 }));
    await touch('touchStart', [[jx, jy]]); await touch('touchMove', [[jx, jy - 60]]);
    await page.waitForTimeout(3000); const wl = await get(); await touch('touchEnd', []);
    const face = await page.evaluate(() => window.__walk.house.walls.find(w => w.id === 'w-2' && !w.lv).rect[2] + window.__walk.RADIUS);
    ok(Math.abs(wl.x - face) < 0.005, `${name}: pushing into a wall stops exactly at its face (x=${wl.x.toFixed(3)} m, wall face + body radius = ${face.toFixed(3)} m)`);

    if (name === 'landscape') {   // tour shots
      // climb the stairs with the joystick held forward
      await page.evaluate(() => Object.assign(window.__walk.player, { x: 9.83, z: 4.5, y: 0, yaw: 0, pitch: 0 }));
      await touch('touchStart', [[jx, jy]]); await touch('touchMove', [[jx, jy - 60]]); await page.waitForTimeout(2500);
      const up1 = await get(); await page.screenshot({ path: `${out}/view-onstairs.png` });
      await page.evaluate(() => { window.__walk.player.yaw = Math.PI / 2; }); await page.waitForTimeout(2500); const up2 = await get(); await touch('touchEnd', []);
      ok(up1.y > 1.2 && Math.abs(up2.y - 3.3) < 1e-6, `landscape: joystick climbs the stairs (${up1.y.toFixed(2)} m at the landing, ${up2.y.toFixed(2)} m at the top)`);
      const O = [4.3, .7], views = { entry: [2.47, .75, 180], living: [4.0, 3.8, 60], living2: [.5, .8, -150], sofa: [2.3, 3.0, 150, -.3], dining: [2.3, .7, -120, -.2], kitchen: [3.9, .6, -165, -.25], wc: [4.95, 4.62, -130, -.25], stairfoot: [5.53, 3.9, 0, .25],
        terrace: [-.9, 3.0, -90], garden: [-3.0, 8.0, -40, .05], gardentable: [-1.9, 4.6, 20, -.15], lounge: [.2, 9.9, -20, -.1], jacuzzi: [2.4, 10.2, -105, -.25], house: [-3.4, 10.3, -35, .25], backin: [3.45, 7.2, 0],
        hall: [2.8, .75, 0, -.05, 1], hall2: [2.8, .3, 180, -.05, 1], stairtop: [2.75, .45, -100, -.3, 1], bed1pass: [1.95, .5, 180, -.05, 1], bath1: [1.3, .95, 120, -.2, 1], bath1b: [1.0, 1.15, -20, -.2, 1], bath1c: [1.25, .8, 160, -.3, 1],
        bed1: [1.95, 2.6, 160, -.1, 1], bed1b: [.4, 3.0, -160, -.1, 1], bed1c: [2.0, 4.6, 40, -.1, 1], bed2pass: [2.78, 1.4, 180, -.05, 1], bath2: [3.55, 1.85, -60, -.2, 1], bath2b: [3.9, 1.95, 150, -.3, 1], bath2c: [3.6, 2.0, 0, -.25, 1],
        bed2: [2.8, 3.1, -110, -.1, 1], bed2b: [5.6, 2.5, 150, -.1, 1], bed2c: [3.4, 5.2, -60, -.1, 1] };
      await page.evaluate(() => window.__walk.setPixelRatio(1));
      for (const [n, [x, z, yaw, pitch = -0.1, lv = 0]] of Object.entries(views)) {
        await page.evaluate(([x, z, yaw, pitch, y]) => Object.assign(window.__walk.player, { x, z, y, yaw: yaw * Math.PI / 180, pitch }), [x + O[0], z + O[1], yaw, pitch, lv * 3.3]);
        await page.waitForTimeout(400); await page.screenshot({ path: `${out}/view-${n}.png` });
      }
      console.log('INFO scene: ' + JSON.stringify(await page.evaluate(() => ({ ...window.__walk.stats, calls: window.__walk.renderer.info.render.calls, tris: window.__walk.renderer.info.render.triangles }))));
      await page.evaluate(() => { window.__walk.forceRender = true; });
      const fps = await page.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); (function f() { n++; performance.now() - t < 1000 ? requestAnimationFrame(f) : r(n); })(); }));
      console.log(`INFO software-rendered fps in the test browser: ${fps} (not a phone figure)`);
    }
    await ctx.close();
  }
  ok(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); server.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
