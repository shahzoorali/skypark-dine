import type { LiveConfig } from '@/lib/live';

/**
 * Browser: listens to one public AppSync Events channel and calls `onChange`
 * for each notice, and once on connecting. Reconnects by itself. Returns a stop.
 * (Tables have their own socket in components/Ordering.tsx.)
 */
export function listen(live: LiveConfig, onChange: () => void): () => void {
  let stopped = false;
  let tries = 0;
  let ws: WebSocket | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const auth = { host: live.host, 'x-api-key': live.key };
  const header = btoa(JSON.stringify(auth)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const open = () => {
    let alive: ReturnType<typeof setTimeout> | undefined;
    let quietMs = 300_000;
    const s = (ws = new WebSocket(live.url, ['aws-appsync-event-ws', `header-${header}`]));
    const heard = () => { clearTimeout(alive); alive = setTimeout(() => s.close(), quietMs); };
    s.onopen = () => s.send(JSON.stringify({ type: 'connection_init' }));
    s.onmessage = event => {
      let msg: { type?: string; connectionTimeoutMs?: number };
      try { msg = JSON.parse(String(event.data)); } catch { return; }
      if (msg.type === 'connection_ack') {
        quietMs = msg.connectionTimeoutMs ?? quietMs;
        s.send(JSON.stringify({ type: 'subscribe', id: `s${Date.now()}`, channel: live.channel, authorization: auth }));
      }
      if (msg.type === 'subscribe_success') tries = 0;
      if (msg.type === 'subscribe_success' || msg.type === 'data') onChange();
      heard();
    };
    s.onclose = () => {
      clearTimeout(alive);
      if (stopped) return;
      tries = Math.min(tries + 1, 6);
      timer = setTimeout(open, 1000 * 2 ** tries);
    };
  };
  open();
  return () => { stopped = true; clearTimeout(timer); ws?.close(); };
}
