import { useEffect, useRef, useState } from 'react';
type Frame = { kind: string; text: string; at: string };
const SID = 'conv-acp-' + '1798343' + '031638';
const H = { 'Content-Type': 'application/json', 'x-agents-ui': '1' };
const now = () => new Date().toLocaleTimeString('en-US', { hour12: false });
export default function CoSPanel() {
  const [frames, setFrames] = useState<Frame[]>([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const abort = useRef<AbortController | null>(null);
  const add = (kind: string, text: string) =>
    setFrames((f) => [...f, { kind, text, at: now() }]);
  useEffect(() => {
    fetch('/agents/api/load', { method: 'POST', headers: H,
      body: JSON.stringify({ harness: 'theseus', sessionId: SID }) })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { add('error', 'replay failed: ' + JSON.stringify(j)); return; }
        const ups = j.updates || j.replayed_updates || [];
        if (!ups.length) add('sys', 'No replayed turns yet. Send a prompt.');
        ups.forEach((u: any) => add(u.kind || 'replay',
          u.text || JSON.stringify(u).slice(0, 2000)));
      })
      .catch((e) => add('error', 'replay error: ' + String(e)));
  }, []);
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [pending]);
  const send = async () => {
    const text = input.trim();
    if (!text || pending) return;
    setInput(''); add('user', text); setPending(true); setElapsed(0);
    const ctl = new AbortController(); abort.current = ctl;
    try {
      const r = await fetch('/agents/api/prompt', { method: 'POST', headers: H,
        signal: ctl.signal,
        body: JSON.stringify({ harness: 'theseus', sessionId: SID, text }) });
      if (!r.ok || !r.body) { add('error', 'prompt HTTP ' + r.status); return; }
      const rd = r.body.getReader(); const dec = new TextDecoder();
      let buf = ''; let ev = '';
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split(String.fromCharCode(10)); buf = lines.pop() || '';
        for (const ln of lines) {
          if (ln.startsWith('event:')) ev = ln.slice(6).trim();
          if (!ln.startsWith('data:')) continue;
          let d: any; try { d = JSON.parse(ln.slice(5)); } catch { continue; }
          if (ev === 'update') {
            const u = d.params?.update || {};
            const k = u.sessionUpdate || 'update';
            const t = u.content?.text || u.title ||
              (u.status ? k + ' ' + u.status : JSON.stringify(u).slice(0, 1500));
            add(k, t);
          } else if (ev === 'result') {
            const m = d._meta || {};
            add(m.error ? 'error' : 'sys',
              'done ' + (m.status || d.stopReason || '') + ' ' +
              (m.model || '') + ' ' + (m.error || ''));
          } else if (ev === 'error') add('error', JSON.stringify(d));
        }
      }
    } catch (e) { add('error', 'stream error: ' + String(e)); }
    setPending(false);
  };
  const cancel = () => {
    abort.current?.abort();
    fetch('/agents/api/cancel', { method: 'POST', headers: H,
      body: JSON.stringify({ harness: 'theseus', sessionId: SID }) }).catch(() => {});
    setPending(false); add('sys', 'cancel sent');
  };
  const col = (k: string) => k.includes('thought') ? '#c084fc'
    : k.includes('tool') ? '#6ee7b7' : k === 'error' ? '#f87171'
    : k === 'user' ? '#e5e7eb' : '#22d3ee';
  return (
    <div style={{ background: '#000', color: '#e5e7eb', height: '100%',
      display: 'flex', flexDirection: 'column', padding: 12, gap: 8 }}>
      <div style={{ color: '#22d3ee', fontWeight: 700 }}>CoS — JARVIS-on-Theseus</div>
      <div style={{ color: '#9ca3af', fontSize: 12 }}>
        Live thought / tool / message stream. First chunk can take 1-2 min.
      </div>
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex',
        flexDirection: 'column', gap: 6 }}>
        {frames.map((f, i) => (
          <div key={i} style={{ borderLeft: '2px solid ' + col(f.kind),
            paddingLeft: 8, wordBreak: 'break-word', whiteSpace: 'pre-wrap',
            fontStyle: f.kind.includes('thought') ? 'italic' : 'normal',
            fontFamily: f.kind.includes('tool') ? 'monospace' : 'inherit',
            fontSize: 13 }}>
            <span style={{ color: col(f.kind) }}>{f.at} {f.kind}</span>
            <div>{f.text}</div>
          </div>
        ))}
        {pending && <div style={{ color: '#22d3ee' }}>
          streaming… {elapsed}s</div>}
      </div>
      <textarea value={input} onChange={(e) => setInput(e.target.value)}
        placeholder="Prompt JARVIS / CoS" rows={3}
        style={{ background: '#0a0a0a', color: '#e5e7eb',
          border: '1px solid #164e63', borderRadius: 6, padding: 8 }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={send} disabled={pending}
          style={{ background: '#164e63', color: '#fff', borderRadius: 6,
            padding: '8px 16px', minHeight: 44 }}>Send</button>
        <button onClick={cancel} disabled={!pending}
          style={{ background: '#1f2937', color: '#fff', borderRadius: 6,
            padding: '8px 16px', minHeight: 44 }}>Cancel</button>
      </div>
    </div>
  );
}
