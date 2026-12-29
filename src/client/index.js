import { createElement as h, Fragment, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { definePterodactylExtension, http, httpErrorToHuman, toast, useExtensionAction, useServerPermission } from '@pterodactyl/sdk';

const LIMIT = 100;
const STORAGE_PREFIX = 'direct-downloader:v1:';
const LEGACY_PREFIX = 'openpull:v1:';
const keyFor = (id) => `${STORAGE_PREFIX}${id}`;
const buttonStyle = { border: '1px solid var(--color-border, #374151)', borderRadius: 6, padding: '7px 11px', background: 'var(--color-card, #1f2937)', color: 'var(--color-foreground, #f9fafb)', cursor: 'pointer', fontSize: 13, fontWeight: 600 };
const inputStyle = { width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 6, border: '1px solid var(--color-border, #374151)', background: 'var(--color-input, #111827)', color: 'var(--color-foreground, #f9fafb)', font: 'inherit', fontSize: 13 };
const muted = { color: 'var(--color-muted-foreground, #9ca3af)', fontSize: 12 };

function loadHistory(serverId) {
  try {
    let raw = localStorage.getItem(keyFor(serverId));
    if (raw === null) {
      // One-time migration from the previous OpenPull storage key.
      const legacy = localStorage.getItem(`${LEGACY_PREFIX}${serverId}`);
      if (legacy !== null) {
        localStorage.setItem(keyFor(serverId), legacy);
        localStorage.removeItem(`${LEGACY_PREFIX}${serverId}`);
        raw = legacy;
      }
    }
    const value = JSON.parse(raw || '[]');
    if (!Array.isArray(value)) return [];
    return value
      .filter(item => item && typeof item === 'object')
      .slice(0, LIMIT)
      // A 'queued' record that survived a reload was never sent; surface it as retryable.
      .map(item => item.state === 'queued' ? { ...item, state: 'failed', message: 'Interrupted before the request was sent. Retry to submit it again.' } : item);
  } catch { return []; }
}
function validUrl(raw) {
  try {
    const u = new URL(raw.trim());
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password ? u.toString() : null;
  } catch { return null; }
}
function nameFromUrl(raw) {
  try {
    const part = new URL(raw).pathname.split('/').filter(Boolean).pop();
    if (!part) return null;
    const decoded = decodeURIComponent(part).replace(/[\\/\x00-\x1f]/g, '_').trim();
    return decoded && decoded !== '.' && decoded !== '..' ? decoded : null;
  } catch { return null; }
}
function makeId() { return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`; }

// The native "New file" control: the outermost element whose own text is exactly "New file",
// inside the toolbar row that also holds "New folder".
function findNewFileControl() {
  const matches = [...document.querySelectorAll('a, button')].filter(el => el.textContent.trim() === 'New file');
  const outer = matches.find(el => !matches.some(other => other !== el && other.contains(el)));
  if (!outer || !outer.parentElement || !outer.parentElement.textContent.includes('New folder')) return null;
  return outer;
}

// Download arrow (same 24px outline style as the Panel's icons).
const DOWNLOAD_ICON_PATHS = [
  { tag: 'path', d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' },
  { tag: 'polyline', points: '7 10 12 15 17 10' },
  { tag: 'line', x1: '12', y1: '15', x2: '12', y2: '3' },
];

function replaceIconWithDownload(button) {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const icon = button.querySelector('svg');
  const svg = icon || document.createElementNS(SVG_NS, 'svg');
  if (icon) {
    while (icon.firstChild) icon.removeChild(icon.firstChild);
  } else {
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
  }
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'lucide lucide-download');
  for (const spec of DOWNLOAD_ICON_PATHS) {
    const el = document.createElementNS(SVG_NS, spec.tag);
    for (const [key, value] of Object.entries(spec)) if (key !== 'tag') el.setAttribute(key, value);
    svg.appendChild(el);
  }
  if (!icon) button.insertBefore(svg, button.firstChild);
}

// Copy the native control so the new button gets the Panel's own styling, then relabel it.
function cloneAsFromUrl(source, onClick) {
  const clone = source.cloneNode(true);
  clone.removeAttribute('href');
  clone.setAttribute('data-direct-downloader', 'from-url');
  const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeValue.trim() === 'New file') { node.nodeValue = 'From URL'; break; }
  }
  replaceIconWithDownload(clone);
  clone.addEventListener('click', (event) => { event.preventDefault(); onClick(); });
  return clone;
}

function Toolbar({ data }) {
  const canCreate = useServerPermission('file.create');
  const canModify = useServerPermission('file.update');
  const canPull = canCreate && canModify;
  const serverId = data.server.attributes.uuid;
  const directory = data.directory || '/';
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('download');
  const [urls, setUrls] = useState('');
  const [filename, setFilename] = useState('');
  const [waitForFinish, setWaitForFinish] = useState(false);
  const [history, setHistory] = useState(() => loadHistory(serverId));
  const [busy, setBusy] = useState(false);
  const [placement, setPlacement] = useState('pending'); // 'pending' | 'toolbar' | 'inline'
  const lines = useMemo(() => urls.split(/\r?\n/).map(x => x.trim()).filter(Boolean), [urls]);
  const persist = (items) => { setHistory(items); try { localStorage.setItem(keyFor(serverId), JSON.stringify(items.slice(0, LIMIT))); } catch { toast.error('Could not save Direct Downloader history in this browser.'); } };
  // use_header: take the filename from the server's Content-Disposition, if it sends one.
  // foreground: Wings returns only after the file is saved, or with an error.
  const send = (job) => http.post(`/api/client/servers/${encodeURIComponent(serverId)}/files/pull`, {
    url: job.url,
    directory: job.directory,
    ...(job.filename ? { filename: job.filename } : {}),
    use_header: true,
    foreground: job.foreground === true,
  });
  const openModal = () => { setOpen(true); setTab('download'); };

  // Wings does not follow redirects, so the Panel follows them first and Wings gets the final address.
  // If this Panel doesn't have the resolver route, the link is sent as given.
  const dispatch = async (job) => {
    let url = job.url;
    let note = null;
    try {
      const { data } = await http.post(`/api/client/servers/${encodeURIComponent(serverId)}/extensions/direct-downloader/resolve`, { url: job.url });
      url = data.url;
      if (url !== job.url) note = `Redirect resolved to ${url}`;
    } catch (error) {
      if (error?.response?.status === 404) {
        note = 'Redirect check is unavailable on this Panel, so the link was sent as given.';
      } else {
        throw new Error(httpErrorToHuman(error));
      }
    }
    await send({ ...job, url });
    return { url, note };
  };

  const submit = useExtensionAction('pull remote files', async () => {
    if (!canPull) return toast.error('You need file.create and file.update permissions to pull files.');
    if (!lines.length) return toast.error('Paste at least one HTTP or HTTPS URL.');
    const normalized = lines.map(validUrl);
    if (normalized.some(x => !x)) return toast.error('One or more lines are not valid HTTP/HTTPS URLs.');
    if (lines.length > 1 && filename.trim()) return toast.error('A custom filename can only be used for a single URL.');
    if (filename.trim() && (/[\\/\x00-\x1f]/.test(filename) || filename.trim() === '.' || filename.trim() === '..')) return toast.error('The custom filename cannot contain path separators or control characters.');
    setBusy(true);
    const foreground = waitForFinish;
    const jobs = normalized.map((url) => ({
      id: makeId(), url, directory, foreground,
      // Only a name the user typed is sent; otherwise Wings uses the server's filename.
      filename: lines.length === 1 ? (filename.trim() || null) : null,
      state: 'queued', createdAt: new Date().toISOString(),
      message: foreground ? 'Waiting for Wings to finish' : 'Waiting to submit',
    }));
    let next = [...jobs, ...history].slice(0, LIMIT); persist(next);
    for (const job of jobs) {
      try {
        const sent = await dispatch(job);
        const base = job.foreground ? 'Downloaded by Wings' : 'Accepted by Wings';
        next = next.map(x => x.id === job.id ? { ...x, url: sent.url, state: job.foreground ? 'completed' : 'submitted', message: [base, sent.note].filter(Boolean).join(' · ') } : x);
      } catch (error) {
        next = next.map(x => x.id === job.id ? { ...x, state: 'failed', message: httpErrorToHuman(error) } : x);
      }
      persist(next);
    }
    setBusy(false);
    const stateOf = (job) => next.find(x => x.id === job.id)?.state;
    const done = jobs.filter(j => stateOf(j) === 'completed').length;
    const accepted = jobs.filter(j => stateOf(j) === 'submitted').length;
    const failed = jobs.length - done - accepted;
    if (done) toast.success(`${done} file${done === 1 ? '' : 's'} downloaded.`);
    if (accepted) toast.success(`${accepted} request${accepted === 1 ? '' : 's'} accepted by Wings.`);
    if (failed) toast.error(`${failed} request${failed === 1 ? '' : 's'} failed. See History to retry.`);
    setUrls(''); setFilename(''); await data.refresh();
  });

  const retry = useExtensionAction('retry failed download', async (item) => {
    if (!canPull) return toast.error('You need file.create and file.update permissions to pull files.');
    try {
      const sent = await dispatch(item);
      const completed = item.foreground === true;
      const base = completed ? 'Retry downloaded by Wings' : 'Retry accepted by Wings';
      persist(history.map(x => x.id === item.id ? { ...x, url: sent.url, state: completed ? 'completed' : 'submitted', createdAt: new Date().toISOString(), message: [base, sent.note].filter(Boolean).join(' · ') } : x));
      toast.success(completed ? 'Downloaded by Wings.' : 'Retry accepted by Wings.'); await data.refresh();
    } catch (error) {
      const message = httpErrorToHuman(error);
      persist(history.map(x => x.id === item.id ? { ...x, message } : x)); toast.error(message);
    }
  });

  const close = () => { if (!busy) setOpen(false); };
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy]);

  // Put "From URL" in the native toolbar row, after "New file". If the row can't be found,
  // fall back to a plain button rendered in the extension slot below it.
  useLayoutEffect(() => {
    if (!canPull) { setPlacement('inline'); return undefined; }
    const source = findNewFileControl();
    if (!source) { setPlacement('inline'); return undefined; }
    const clone = cloneAsFromUrl(source, openModal);
    source.after(clone);
    setPlacement('toolbar');
    return () => clone.remove();
  }, [canPull, directory]);

  const field = (title, child) => h('label', { style: { display: 'grid', gap: 6, fontSize: 13, fontWeight: 600 } }, title, child);
  const statusColor = (state) => ({ completed: '#22c55e', submitted: '#84cc16', queued: '#60a5fa' })[state] || '#f59e0b';
  const statusLabel = (state) => ({ completed: 'Downloaded', submitted: 'Accepted', queued: 'Queued' })[state] || 'Failed';

  const modal = h('div', { role: 'presentation', onMouseDown: e => { if (e.target === e.currentTarget) close(); }, style: { position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,.68)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 } },
    h('section', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Direct Downloader remote downloads', style: { width: 'min(620px, 100%)', maxHeight: 'min(85vh, 760px)', overflow: 'auto', background: 'var(--color-card, #1f2937)', color: 'var(--color-foreground, #f9fafb)', border: '1px solid var(--color-border, #374151)', borderRadius: 10, boxShadow: '0 20px 60px rgba(0,0,0,.45)', padding: 20 } },
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 } }, h('div', null, h('div', { style: { fontSize: 18, fontWeight: 700 } }, 'Direct Downloader'), h('div', { style: muted }, `Download into ${directory}`)), h('button', { type: 'button', style: buttonStyle, onClick: close, disabled: busy, 'aria-label': 'Close' }, '✕')),
      h('div', { style: { display: 'flex', gap: 8, borderBottom: '1px solid var(--color-border, #374151)', marginBottom: 16 } }, ...['download', 'history'].map(name => h('button', { key: name, type: 'button', onClick: () => setTab(name), style: { ...buttonStyle, border: 0, borderBottom: tab === name ? '2px solid var(--color-primary, #3b82f6)' : '2px solid transparent', borderRadius: 0, background: 'transparent' } }, name === 'download' ? 'New downloads' : `History (${history.length})`))),
      tab === 'download' ? h('div', { style: { display: 'grid', gap: 13 } },
        field('File URLs (one per line)', h('textarea', { value: urls, onChange: e => setUrls(e.target.value), rows: 6, placeholder: 'https://example.com/mod.jar\nhttps://example.com/config.zip', style: { ...inputStyle, resize: 'vertical', fontFamily: 'ui-monospace, SFMono-Regular, monospace' } })),
        lines.length === 1 ? field('Custom filename (optional)', h('input', { value: filename, onChange: e => setFilename(e.target.value), placeholder: 'Use the filename the server sends', style: inputStyle })) : null,
        h('label', { style: { display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, lineHeight: 1.4 } },
          h('input', { type: 'checkbox', checked: waitForFinish, onChange: e => setWaitForFinish(e.target.checked), style: { marginTop: 3 } }),
          h('span', null, 'Wait for each download to finish', h('div', { style: muted }, 'Shows the real result, but the Panel gives Wings about 15 seconds, so use it for small files. Turn it off to queue larger downloads in the background.'))),
        h('div', { style: muted }, `${lines.length} URL${lines.length === 1 ? '' : 's'} · Destination: ${directory}`),
        h('div', { style: { padding: 10, borderRadius: 6, background: 'rgba(234,179,8,.09)', border: '1px solid rgba(234,179,8,.25)', fontSize: 12, lineHeight: 1.5 } }, 'Security: only submit URLs from sources you trust. Wings fetches the URL from the node; do not use private/internal network addresses or untrusted redirects.'),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, h('button', { type: 'button', style: buttonStyle, onClick: close, disabled: busy }, 'Cancel'), h('button', { type: 'button', style: { ...buttonStyle, background: 'var(--color-primary, #2563eb)', borderColor: 'var(--color-primary, #2563eb)', color: '#fff', opacity: busy ? .65 : 1 }, onClick: submit, disabled: busy || !canPull || !lines.length }, busy ? 'Downloading…' : `Download ${lines.length || ''}`)),
      ) : h('div', { style: { display: 'grid', gap: 10 } },
        history.length === 0 ? h('p', { style: muted }, 'No download requests yet.') : null,
        ...history.map(item => h('div', { key: item.id, style: { padding: 11, border: '1px solid var(--color-border, #374151)', borderRadius: 7, display: 'grid', gap: 6 } },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' } }, h('span', { style: { fontSize: 13, fontWeight: 600, overflowWrap: 'anywhere' } }, item.filename || nameFromUrl(item.url) || item.url), h('span', { style: { fontSize: 11, color: statusColor(item.state), whiteSpace: 'nowrap' } }, statusLabel(item.state))),
          h('div', { style: { ...muted, overflowWrap: 'anywhere' } }, item.url), h('div', { style: muted }, `${item.directory} · ${new Date(item.createdAt).toLocaleString()} · ${item.message || ''}`),
          item.state === 'failed' ? h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', style: buttonStyle, onClick: () => retry(item), disabled: !canPull }, 'Retry')) : null,
        )),
        history.length ? h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', style: buttonStyle, onClick: () => { if (window.confirm('Clear Direct Downloader history for this server?')) persist([]); } }, 'Clear history')) : null,
      ),
      h('div', { style: { ...muted, marginTop: 16, borderTop: '1px solid var(--color-border, #374151)', paddingTop: 10 } }, '“Downloaded” means Wings reported the file was saved. “Accepted” means Wings queued the request and did not confirm the result.'),
    ));

  return h(Fragment, null,
    placement === 'inline' ? h('div', { style: { display: 'inline-flex', alignItems: 'center', gap: 8 } },
      h('button', { type: 'button', style: buttonStyle, disabled: !canPull, title: canPull ? 'Download remote files directly into this server' : 'Requires file.create and file.update permissions', onClick: openModal }, '↓ From URL')) : null,
    open ? createPortal(modal, document.body) : null,
  );
}

export default definePterodactylExtension({
  setup({ slots }) { slots.register('server.files.toolbar', Toolbar); },
});
