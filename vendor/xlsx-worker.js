// Kurssipreppari: SheetJS runs isolated in this worker (known parser issues in 0.18.5 stay contained; the app kills it on timeout).
importScripts('xlsx.full.min.js');
onmessage = e => {
  const { op, buf, names } = e.data || {};
  try {
    if (op === 'sheet') {
      const wb = XLSX.read(buf, { type: 'array' });
      postMessage({ ok: true, text: wb.SheetNames.map(n => `[taulukko: ${n}]\n` + XLSX.utils.sheet_to_csv(wb.Sheets[n], { blankrows: false })).join('\n\n') });
    } else if (op === 'cfb') {
      const c = XLSX.CFB.read(buf, { type: 'array' }), streams = {};
      for (const n of names || []) { const x = XLSX.CFB.find(c, n); streams[n] = x && x.content ? Uint8Array.from(x.content) : null; }
      postMessage({ ok: true, streams });
    } else postMessage({ ok: false, error: 'unknown op' });
  } catch (err) { postMessage({ ok: false, error: String((err && err.message) || err) }); }
};
