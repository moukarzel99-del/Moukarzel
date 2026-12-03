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
        const overlap = () => colliders.some(c => { const nx = Math.max(c.x0, Math.min(player.x, c.x1)), nz = Math.max(c.z0, Math.min(player.z, c.z1)); return Math.hypot(player.x - nx, player.z - nz) < RADIUS - 1e-3; });
        // 1. reachability: flood the plan with real moves from the start point
        const step = 0.1, seen = new Set(), q = [[player.x, player.z]], rooms = new Set(); let bad = 0;
        const key = (x, z) => Math.round(x / step) + ',' + Math.round(z / step); seen.add(key(player.x, player.z));
        while (q.length) {
          const [x, z] = q.pop(); const r = w.roomAt(x, z); if (r) rooms.add(r.id);
          for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
            player.x = x; player.z = z; w.tryMove(dx, dz); if (overlap()) bad++;
            if (Math.hypot(player.x - x - dx, player.z - z - dz) > 0.03) continue;      // blocked
            const k = key(player.x, player.z); if (!seen.has(k)) { seen.add(k); q.push([player.x, player.z]); }
          }
        }
        const [W, D] = w.house.meta.size; let escaped = 0;
        for (const k of seen) { const [i, j] = k.split(',').map(Number); if (i * step < 0 || i * step > W || j * step < 0 || j * step > D) escaped++; }
        // 2. fuzz: big random shoves must never end inside anything
        let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; let fuzzBad = 0;
        Object.assign(player, save);
        for (let i = 0; i < 20000; i++) { const a = rnd() * 6.283, l = rnd() * 0.6; w.tryMove(Math.cos(a) * l, Math.sin(a) * l); if (overlap()) fuzzBad++; }
        Object.assign(player, save);
        return { rooms: [...rooms], cells: seen.size, bad, escaped, fuzzBad, all: w.house.rooms.map(r => r.id) };
      });
      ok(res.all.every(r => res.rooms.includes(r)), `every room reachable on foot: ${res.rooms.join(', ')} (${res.cells} cells)`);
      ok(res.escaped === 0, 'cannot leave the house footprint');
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
    await page.waitForTimeout(300); const c = await get();
    ok(mid.x < a.x - 0.3, `${name}: joystick walks forward (${(a.x - mid.x).toFixed(2)} m in 1.2 s)`);
    ok(two.yaw !== mid.yaw, `${name}: second finger looks while walking`);
    const inside = await page.evaluate(() => { const w = window.__walk, p = w.player; return w.colliders.every(c => Math.hypot(p.x - Math.max(c.x0, Math.min(p.x, c.x1)), p.z - Math.max(c.z0, Math.min(p.z, c.z1))) >= w.RADIUS - 1e-3); });
    ok(inside && b.x > 0.5 + 0.2, `${name}: held joystick is stopped by a wall/obstacle at x=${b.x.toFixed(2)} m`);
    ok(c.x === b.x && c.z === b.z, `${name}: releasing the joystick stops`);
    await page.screenshot({ path: `${out}/${name}-stopped.png` });
    // walk straight at a bare wall (salon, between the sideboard and the sofa) and keep pushing
    await page.evaluate(() => Object.assign(window.__walk.player, { x: 5.0, z: 18.47, yaw: Math.PI / 2, pitch: 0 }));
    await touch('touchStart', [[jx, jy]]); await touch('touchMove', [[jx, jy - 60]]);
    await page.waitForTimeout(3000); const wl = await get(); await touch('touchEnd', []);
    const face = await page.evaluate(() => window.__walk.house.walls.find(w => w.id === 'salon-left').rect[2] + window.__walk.RADIUS);
    ok(Math.abs(wl.x - face) < 0.005, `${name}: pushing into a wall stops exactly at its face (x=${wl.x.toFixed(3)} m, wall face + body radius = ${face.toFixed(3)} m)`);

    if (name === 'landscape') {   // tour shots
      const views = { entrance: [2.71, 11.19, -150], salon: [3.17, 15.67, -170], salon2: [6.16, 17.91, 150], salon3: [6.25, 22.39, 45], dining: [6.44, 18.10, -135], dining2: [8.68, 20.71, 40], kitchen: [4.38, 14.55, -10], kitchen2: [6.53, 13.06, 90], kbalcon: [7.37, 15.30, -20], maid: [7.37, 16.32, 180, -0.3], maidwc: [8.26, 17.20, -60, -0.3], wc: [4.57, 10.35, 60, -0.25], corridor: [2.71, 8.96, 0], mbr: [2.99, 3.73, 45], mbr2: [1.03, 3.26, -40], bath1: [1.92, 4.57, 110, -0.3], bath2: [1.92, 6.25, 110, -0.3], ch2: [3.54, 1.87, -150], ch2b: [6.06, 1.87, 150], ch1: [3.54, 6.72, -120], ch1b: [6.06, 5.78, 150], balcon1: [3.64, 1.12, -60], balcony: [7.37, 21.64, -150], balcony2: [4.20, 23.51, -110], frombalcony: [5.32, 24.44, 10] };
      await page.evaluate(() => window.__walk.setPixelRatio(1));
      for (const [n, [x, z, yaw, pitch = -0.1]] of Object.entries(views)) {
        await page.evaluate(([x, z, yaw, pitch]) => Object.assign(window.__walk.player, { x, z, yaw: yaw * Math.PI / 180, pitch }), [x, z, yaw, pitch]);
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
