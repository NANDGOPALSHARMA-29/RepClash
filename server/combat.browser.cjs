// Optional production PWA smoke test. Requires Chrome, playwright-core and mongodb-memory-server-core.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const mongo = require('mongoose');
const express = require('express');
const path = require('node:path');
const manual = process.argv.includes('--manual');
const visible = manual || process.argv.includes('--watch');
process.env.MONGOMS_VERSION ||= '8.3.16';
async function smoke() {
  const db = await MongoMemoryServer.create();
  let browser, io, server;
  const pages = [];
  try {
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = db.getUri();
    process.env.JWT_SECRET = 'test-only-browser-key';
    const app = express();
    server = require('node:http').createServer(app);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const url = 'http://127.0.0.1:' + server.address().port;
    process.env.CLIENT_ORIGIN = url;
    await mongo.connect(db.getUri());
    const { createApp } = require('./dist/app');
    const { attachCombat } = require('./dist/services/combat');
    const { AUTH_COOKIE_NAME, signAuthToken } = require('./dist/utils/jwt');
    const { User } = require('./dist/models/User');
    const dist = path.resolve(__dirname, '../client/dist');
    // Keep test cookies and API/socket traffic on the temporary loopback server.
    app.use((_, res, next) => {
      res.setHeader(
        'Content-Security-Policy',
        "connect-src 'self' " +
          url.replace('http:', 'ws:') +
          ' https://storage.googleapis.com blob: data:',
      );
      next();
    });
    app.use(express.static(dist));
    app.get('/clash', (_, res) => res.sendFile(path.join(dist, 'index.html')));
    app.get('/clash/live', (_, res) => res.sendFile(path.join(dist, 'index.html')));
    app.use(createApp());
    io = attachCombat(server);
    browser = await chromium.launch({
      channel: 'chrome',
      headless: !visible,
      args: [
        ...(manual ? [] : ['--use-fake-device-for-media-stream']),
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
      ],
    });
    if (manual)
      console.log(
        'Local practice only. Allow camera in window 1. Press Ready in both windows. Close both windows to stop.',
      );
    for (const i of manual ? [1, 2] : [0, 1, 2]) {
      const webcam = manual && i === 1;
      const user = await User.create({
        name: manual ? (webcam ? 'Your webcam' : 'Test stream') : 'Test player ' + i,
        email: i + '@example.org',
        passwordHash: 'test',
      });
      const ctx = await browser.newContext({
        viewport: { width: 360, height: 760 },
        isMobile: true,
        hasTouch: true,
        serviceWorkers: 'block',
        ...(webcam ? {} : { permissions: i ? ['camera'] : [] }),
      });
      await ctx.addCookies([
        { name: AUTH_COOKIE_NAME, value: signAuthToken(String(user._id)), url, httpOnly: true },
      ]);
      const page = await ctx.newPage();
      if (i && visible) {
        const session = await ctx.newCDPSession(page);
        const { windowId } = await session.send('Browser.getWindowForTarget');
        await session.send('Browser.setWindowBounds', {
          windowId,
          bounds: { left: (i - 1) * 480, top: 0, width: 480, height: 900 },
        });
      }
      // Independent synthetic streams avoid two contexts sharing a Chrome camera driver.
      if (i && !webcam)
        await page.addInitScript(() => {
          navigator.mediaDevices.getUserMedia = async () => {
            const canvas = document.createElement('canvas');
            canvas.width = 640;
            canvas.height = 360;
            const ctx = canvas.getContext('2d');
            const stream = canvas.captureStream(15);
            const draw = setInterval(() => {
              if (!stream.active) return clearInterval(draw);
              ctx.fillStyle = '#222';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.fillStyle = 'white';
              ctx.font = '24px sans-serif';
              ctx.fillText('Local test stream · no camera', 120, 180);
            }, 67);
            return stream;
          };
        });
      await page.addInitScript(() => {
        for (const tier of ['heavy', 'full'])
          localStorage.setItem('rep-clash:pose:v1:' + tier, 'lite');
      });
      pages.push(page);
      page.on('pageerror', (err) => console.error(err.message));
      await page.goto(url + '/clash/live');
      if (!i) {
        await page.getByText(/camera permission denied/i).waitFor({ timeout: 15000 });
        assert.equal(io.sockets.sockets.size, 0);
        console.log('Camera denial blocks matchmaking');
        await ctx.close();
      }
    }
    if (manual) {
      await Promise.all(
        pages.map((page) =>
          page.isClosed() ? undefined : page.waitForEvent('close', { timeout: 0 }),
        ),
      );
      return;
    }
    const [, a, b] = pages;
    const pair = [a, b];
    await Promise.all(
      pair.map(async (page) => {
        const ready = page.getByRole('button', { name: /ready/i });
        await ready.waitFor({ timeout: 45000 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await ready.click();
      }),
    );
    await a.getByText(/00:2\d remaining/i).waitFor({ timeout: 12000 });
    async function visibility(hidden) {
      await a.evaluate((value) => {
        Object.defineProperty(document, 'hidden', { value, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    }
    await visibility(true);
    await b.getByText(/opponent disconnected/i).waitFor({ timeout: 4000 });
    await visibility(false);
    await b.getByText(/opponent disconnected/i).waitFor({ state: 'hidden', timeout: 9000 });
    await Promise.all(
      pair.map((page) => page.getByText(/it's a draw/i).waitFor({ timeout: 36000 })),
    );
    console.log('Two mobile browser contexts, countdown, lifecycle recovery and timed draw passed');
    await a.getByRole('button', { name: /^rematch/i }).click();
    await b.getByRole('button', { name: /accept rematch/i }).click();
    for (const page of pair) await page.getByText(/opponent found!/i).waitFor({ timeout: 8000 });
    await a.evaluate(() => {
      const track = document.querySelector('video').srcObject.getVideoTracks()[0];
      track.stop();
      track.dispatchEvent(new Event('ended'));
    });
    await a.getByText(/camera disconnected/i).waitFor({ timeout: 5000 });
    await b.getByText(/match cancelled/i).waitFor({ timeout: 5000 });
    // The final test requires exactly one client, even in an interactive watch run.
    await a.context().close();
    await b.getByRole('button', { name: /try again/i }).click();
    await b.getByText(/finding your opponent/i).waitFor({ timeout: 20000 });
    const since = Date.now();
    const clock = b.getByRole('timer');
    await b.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await b.waitForTimeout(4500);
    await b.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await b.waitForTimeout(800);
    const remaining = Number(await clock.innerText({ timeout: 2000 }));
    assert.ok(remaining > 0 && remaining <= 26, 'Queue restarted on tab switch: ' + remaining);
    console.log('Tab switch preserved queue deadline, remaining seconds', remaining);
    await b.getByText(/no opponent found/i).waitFor({ timeout: 36000 });
    assert.ok(Date.now() - since >= 28500 && Date.now() - since < 33500);
    await b.waitForFunction(() => !document.querySelector('video').srcObject);
    console.log('Rematch, camera loss, queue timeout and camera cleanup passed');
  } catch (err) {
    for (const p of pages)
      if (!p.isClosed()) console.log((await p.locator('body').innerText()).slice(-500));
    throw err;
  } finally {
    await browser?.close();
    if (io) await io.close();
    else server?.close();
    await mongo.disconnect();
    await db.stop();
  }
}
smoke().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
