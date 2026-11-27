// Minimal CDP driver for headless google-chrome (Node 20: run with --experimental-websocket)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
export async function launch(port = 9333) {
  const dir = fs.mkdtempSync('/tmp/chr-');
  const p = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let list;
  for (let i = 0; i < 50; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (list.find(t => t.type === 'page')) break; } catch {} await new Promise(r => setTimeout(r, 200)); }
  const t = list.find(t => t.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pend = new Map(); const logs = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
    else if (d.method === 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.type + ' ' + d.params.args.map(a => a.value ?? a.description).join(' '));
    else if (d.method === 'Log.entryAdded') logs.push('log ' + d.params.entry.level + ' ' + d.params.entry.text + ' ' + (d.params.entry.url || '')); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, d => d.error ? rej(new Error(method + ': ' + d.error.message)) : res(d.result)); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable'); await send('Network.enable');
  const net = []; ws.addEventListener('message', m => { const d = JSON.parse(m.data); if (d.method === 'Network.requestWillBeSent') net.push(d.params.request.url.slice(0, 80)); });
  const api = {
    send, logs, net,
    async viewport(w, h, mobile) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile: !!mobile }); if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true }); else await send('Emulation.setTouchEmulationEnabled', { enabled: false }); },
    async goto(url) { await send('Page.navigate', { url }); await new Promise(r => setTimeout(r, 900)); },
    async eval(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; },
    async shot(file, full) { let clip; if (full) { const m = await send('Page.getLayoutMetrics'); clip = { x: 0, y: 0, width: m.cssContentSize.width, height: Math.min(m.cssContentSize.height, 6000), scale: 1 }; }
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!full, ...(clip ? { clip } : {}) }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
    async emulateMedia(features) { await send('Emulation.setEmulatedMedia', { features }); },
    close() { try { ws.close(); } catch {} p.kill('SIGKILL'); },
  };
  return api;
}
