const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs/promises');

async function smoke() {
  const release = path.resolve(__dirname, 'release');
  const profile = await fs.mkdtemp(path.join(release, 'test-profile-'));
  const executable = process.argv[2] || path.join(release, 'win-unpacked', 'BLOCKDASH.exe');
  const child = spawn(executable, [
    '--headless', '--disable-gpu', '--remote-debugging-port=0', '--user-data-dir=' + profile
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    const port = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('DevTools startup timed out')), 10000);
      child.stderr.on('data', chunk => {
        const match = chunk.toString().match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      });
      child.once('error', reject);
    });
    let page;
    for (let tries = 0; tries < 25 && !page; tries++) {
      const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      page = pages.find(item => item.url === 'blockdash://game/');
      if (!page) await new Promise(resolve => setTimeout(resolve, 150));
    }
    if (!page) throw new Error('Packaged game did not open');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const result = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { ws.close(); reject(new Error('Game check timed out')); }, 10000);
      const evaluate = () => {
        ws.send(JSON.stringify({ id: 2, method: 'Runtime.evaluate', params: {
          expression: `new Promise(resolve => {
            const check = async () => {
              if (!document.querySelector('#startBtn') || document.readyState !== 'complete' || !document.querySelector('#boot')?.classList.contains('hidden')) {
                setTimeout(check, 100);
                return;
              }
              const character = document.querySelector('#characterEntry');
              const before = character.style.top;
              await new Promise(done => setTimeout(done, 220));
              const demoMoves = before !== character.style.top;
              character.dispatchEvent(new PointerEvent('pointermove', {
                bubbles: true, pointerType: 'mouse',
                clientX: parseFloat(character.style.left), clientY: parseFloat(character.style.top)
              }));
              const charactersOpen = document.querySelector('#app').classList.contains('selecting-character');
              await new Promise(done => setTimeout(done, 650));
              const centered = Math.abs(parseFloat(character.style.left) - innerWidth / 2) < 2 &&
                Math.abs(parseFloat(character.style.top) - innerHeight / 2) < 2;
              document.querySelector('#characterNext').click();
              const selectedName = document.querySelector('#focusedName').textContent;
              document.querySelector('#characterBack').click();
              document.querySelector('#settingsBtn').click();
              const settingsOpen = document.querySelector('#settingsScreen').open;
              document.querySelector('#settingsBack').click();
              const music = document.querySelector('#lobbyMusic');
              const musicPlayable = !music.paused && music.currentTime > 0;
              const routes = ['advanced', 'sky', 'deep', 'hard'];
              const previews = [];
              for (const route of routes) {
                document.querySelector('input[value="' + route + '"]').click();
                await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
                if (document.querySelector('#app').dataset.difficulty !== route) break;
                previews.push(document.querySelector('#game').toDataURL());
              }
              const routesWork = previews.length === routes.length && new Set(previews).size === routes.length;
              const hard = document.querySelector('input[value="hard"]');
              hard.click();
              document.querySelector('#startBtn').click();
              const handoff = document.querySelector('#app').dataset.scene === 'handoff';
              const canvas = document.querySelector('#game');
              const firstFrame = canvas.toDataURL();
              await new Promise(done => setTimeout(done, 1050));
              const countdown = document.querySelector('#countdown').textContent;
              const hud = document.querySelector('#hud');
              const hiddenDuringCountdown = hud.classList.contains('hidden');
              const flightContinues = firstFrame !== canvas.toDataURL();
              const musicContinues = !music.paused && music.currentTime > 1;
              await new Promise(done => setTimeout(done, 2100));
              resolve({ title: document.title,
                url: location.href, charactersOpen, centered, selectedName, settingsOpen, musicPlayable, demoMoves, handoff,
                countdown, hiddenDuringCountdown, flightContinues, musicContinues, routesWork,
                hudRevealed: !hud.classList.contains('hidden'), scene: document.querySelector('#app').dataset.scene });
            };
            check();
          })`, awaitPromise: true, returnByValue: true
        } }));
      };
      ws.onopen = () => {
        ws.send(JSON.stringify({ id: 1, method: 'Log.enable' }));
        evaluate();
      };
      ws.onmessage = event => {
        const data = JSON.parse(event.data);
        if (data.method === 'Log.entryAdded') console.log(data.params.entry.text);
        if (data.id !== 2) return;
        if (data.error?.code === -32000) {
          setTimeout(evaluate, 100);
          return;
        }
        clearTimeout(timeout);
        ws.close();
        resolve(data.result?.result?.value ?? data);
      };
    });
    if (result.title !== 'BLOCKDASH' || result.countdown !== '2' || !result.charactersOpen || !result.centered ||
        result.selectedName !== 'KG' || !result.settingsOpen ||
        !result.musicPlayable || !result.demoMoves || !result.handoff || !result.musicContinues ||
        !result.hiddenDuringCountdown || !result.flightContinues || !result.hudRevealed || !result.routesWork || result.scene !== 'run') {
      throw new Error(JSON.stringify(result));
    }
    console.log('Packaged app kept music and flight running through countdown, then revealed the HUD.');
  } finally {
    child.kill();
  }
}

smoke().catch(error => { console.error(error); process.exitCode = 1; });
