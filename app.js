(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const state = { platform: 'instagram', names: [], toastTimer: 0 };
  const platformLabels = { instagram: 'Instagram', tiktok: 'TikTok', other: 'القائمة العامة' };
  const instructions = {
    instagram: ['افتح Instagram ثم مركز الحسابات.', 'اختر معلوماتك وأذوناتك ← تنزيل معلوماتك.', 'نزّل قائمة المتابعين أو الذين تتابعهم بصيغة JSON أو HTML، ثم اختر الملف هنا.'],
    tiktok: ['افتح TikTok ثم الملف الشخصي والقائمة ☰.', 'اذهب إلى الإعدادات والخصوصية ← الحساب ← تنزيل بياناتك.', 'اختر JSON إن توفر، نزّل الملف، ثم اختر ملف المتابعين أو المتابَعين هنا.'],
    other: ['اختر ملف TXT أو CSV أو JSON أو HTML يحتوي على أسماء أو روابط ملفات شخصية.']
  };
  function showToast(message) {
    const node = $('#toast'); node.textContent = message; node.classList.add('show');
    window.clearTimeout(state.toastTimer); state.toastTimer = window.setTimeout(() => node.classList.remove('show'), 2200);
  }
  function setStatus(message = '') { $('#status').textContent = message; }
  function setPlatform(platform) {
    state.platform = platform;
    document.querySelectorAll('.platform').forEach(button => {
      const selected = button.dataset.platform === platform;
      button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', String(selected));
    });
    $('#fileHint').textContent = platform === 'other' ? 'ملف TXT أو JSON أو HTML أو CSV.' : 'فك ضغط ZIP واختر ملف JSON أو HTML المناسب.';
    $('#downloadInstructions').replaceChildren(...instructions[platform].map(text => {
      const li = document.createElement('li'); li.textContent = text; return li;
    }));
    $('#fileInput').value = '';
  }
  function decodeEntities(text) {
    const node = document.createElement('textarea'); node.innerHTML = text; return node.value;
  }
  function cleanCandidate(raw) {
    let value = decodeEntities(String(raw ?? '').trim()).replace(/^['"`]+|['"`,;\s]+$/g, '');
    if (!value) return null;
    try {
      const maybeUrl = value.startsWith('//') ? `https:${value}` : value;
      if (/^(?:https?:\/\/|www\.)/i.test(maybeUrl)) {
        const url = new URL(maybeUrl.startsWith('www.') ? `https://${maybeUrl}` : maybeUrl);
        const host = url.hostname.toLowerCase();
        if (state.platform === 'instagram' && !/(^|\.)instagram\.com$/.test(host)) return null;
        if (state.platform === 'tiktok' && !/(^|\.)tiktok\.com$/.test(host)) return null;
        const parts = url.pathname.split('/').filter(Boolean);
        if (!parts.length || ['p','reel','reels','stories','explore','accounts','about','direct','video','tag','music'].includes(parts[0].toLowerCase())) return null;
        value = parts[0].replace(/^@/, '');
      }
    } catch { return null; }
    value = value.replace(/^@/, '').replace(/[\u200e\u200f]/g, '');
    if (value.includes('/') || value.includes(' ') || value.includes('@')) return null;
    const pattern = state.platform === 'tiktok' ? /^[A-Za-z0-9._]{2,24}$/ : /^[A-Za-z0-9._]{1,30}$/;
    return pattern.test(value) ? value : null;
  }
  function collectFromValue(value, found) {
    if (typeof value === 'string') {
      const text = value.trim();
      if (/^(?:https?:\/\/|www\.|@)/i.test(text)) {
        const name = cleanCandidate(text); if (name) found.push(name);
        return;
      }
      const candidates = text.match(/(?:https?:\/\/|www\.)[^\s"'<>]+|@[A-Za-z0-9._]{1,30}/g) || [];
      for (const candidate of candidates) { const name = cleanCandidate(candidate); if (name) found.push(name); }
      return;
    }
    if (Array.isArray(value)) { value.forEach(item => collectFromValue(item, found)); return; }
    if (value && typeof value === 'object') {
      const directKeys = /^(username|user_name|screen_name|handle|profile_url|profileurl|account_name)$/i;
      for (const [key, child] of Object.entries(value)) {
        if (typeof child === 'string' && directKeys.test(key)) {
          const name = cleanCandidate(child); if (name) found.push(name);
        }
      }
      const linkLists = value.string_list_data || value.stringListData;
      if (Array.isArray(linkLists)) {
        for (const item of linkLists) {
          if (item && typeof item === 'object') {
            for (const key of ['value', 'href', 'url']) {
              if (typeof item[key] === 'string') { const name = cleanCandidate(item[key]); if (name) found.push(name); }
            }
          }
        }
      }
      for (const [key, child] of Object.entries(value)) {
        if (key === 'string_list_data' || key === 'stringListData') continue;
        if (child && typeof child === 'object') collectFromValue(child, found);
      }
    }
  }
  function extractNamesFromText(text) {
    const found = [];
    const urlParts = text.match(/(?:https?:\/\/|www\.)[^\s"'<>]+/g) || [];
    for (const url of urlParts) { const urlName = cleanCandidate(url); if (urlName) found.push(urlName); }
    const atNames = text.match(/@[A-Za-z0-9._]{1,30}/g) || [];
    for (const candidate of atNames) { const name = cleanCandidate(candidate); if (name) found.push(name); }
    for (const line of text.split(/[\r\n]+/)) {
      const candidate = line.trim();
      if (!candidate || candidate.includes(' ') || candidate.includes('\t') || /[<>={}"']/.test(candidate)) continue;
      const name = cleanCandidate(candidate);
      if (name) found.push(name);
    }
    if (/<[a-z][\s\S]*>/i.test(text)) {
      const doc = new DOMParser().parseFromString(text, 'text/html');
      doc.querySelectorAll('a[href]').forEach(anchor => { const name = cleanCandidate(anchor.getAttribute('href')); if (name) found.push(name); });
    }
    return found;
  }
  function dedupe(names) {
    const seen = new Set();
    return names.filter(name => { const key = name.toLocaleLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; });
  }
  function renderResults() {
    const query = $('#searchInput').value.trim().toLocaleLowerCase();
    const mode = $('#sortSelect').value;
    let visible = state.names.filter(name => name.toLocaleLowerCase().includes(query));
    if (mode === 'az') visible = visible.slice().sort((a,b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    if (mode === 'za') visible = visible.slice().sort((a,b) => b.localeCompare(a, undefined, { sensitivity: 'base' }));
    const container = $('#usernameList'); container.replaceChildren();
    $('#countBadge').textContent = String(state.names.length);
    $('#resultSummary').textContent = `${platformLabels[state.platform]} · ${visible.length === state.names.length ? state.names.length : `${visible.length} من ${state.names.length}`} اسم`;
    if (!visible.length) {
      const empty = document.createElement('div'); empty.className = 'empty-list'; empty.textContent = state.names.length ? 'لا توجد نتائج مطابقة.' : 'لم يتم العثور على أسماء صالحة.'; container.append(empty); return;
    }
    visible.forEach((name, index) => {
      const row = document.createElement('div'); row.className = 'username-row';
      const number = document.createElement('span'); number.className = 'row-number'; number.textContent = String(index + 1).padStart(2, '0');
      const text = document.createElement('span'); text.className = 'username-name'; text.textContent = `@${name}`;
      const copy = document.createElement('button'); copy.className = 'copy-one'; copy.type = 'button'; copy.textContent = 'نسخ'; copy.setAttribute('aria-label', `نسخ ${name}`);
      copy.addEventListener('click', async () => { await copyText(`@${name}`); showToast(`تم نسخ @${name}`); });
      row.append(number, text, copy); container.append(row);
    });
  }
  function updateNames(names, label = 'النص') {
    state.names = dedupe(names);
    $('#results').hidden = false;
    $('#searchInput').value = ''; $('#sortSelect').value = 'source'; renderResults();
    if (!state.names.length) setStatus(`لم أعثر على أسماء صالحة في ${label}. راجع الملف أو جرّب لصق الأسماء يدويًا.`);
    else { setStatus(`تم استخراج ${state.names.length} اسمًا فريدًا من ${label}.`); $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const temp = document.createElement('textarea'); temp.value = text; temp.style.position = 'fixed'; temp.style.opacity = '0'; document.body.append(temp); temp.select();
      const ok = document.execCommand('copy'); temp.remove(); if (!ok) throw new Error('copy failed');
    }
  }
  function downloadText(text, filename) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' }); const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(file) {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) { setStatus('حجم الملف أكبر من الحد المسموح (50 ميغابايت). اختر ملفًا أصغر.'); return; }
    setStatus('جارٍ قراءة الملف على جهازك…');
    try {
      let names = [];
      if (/\.zip$/i.test(file.name)) { setStatus('فك ضغط ZIP أولًا، ثم اختر ملف JSON أو HTML الموجود داخل مجلد المتابعين.'); return; }
      const text = await file.text();
      if (/\.json$/i.test(file.name) || /json/i.test(file.type)) {
        try { const json = JSON.parse(text); collectFromValue(json, names); }
        catch { names = extractNamesFromText(text); }
      } else names = extractNamesFromText(text);
      updateNames(names, file.name);
    } catch { setStatus('تعذّر قراءة الملف. جرّب ملف JSON أو HTML أو TXT.'); }
  }
  document.querySelectorAll('.platform').forEach(button => button.addEventListener('click', () => setPlatform(button.dataset.platform)));
  $('#fileInput').addEventListener('change', event => importFile(event.target.files?.[0]));
  $('#processButton').addEventListener('click', () => {
    const names = extractNamesFromText($('#pasteInput').value);
    updateNames(names, 'النص الملصق');
  });
  $('#clearInput').addEventListener('click', () => { $('#pasteInput').value = ''; setStatus('تم مسح النص.'); });
  $('#searchInput').addEventListener('input', renderResults);
  $('#sortSelect').addEventListener('change', renderResults);
  $('#copyButton').addEventListener('click', async () => {
    if (!state.names.length) return;
    try { await copyText(state.names.map(name => `@${name}`).join('\n')); showToast(`تم نسخ ${state.names.length} اسمًا`); }
    catch { showToast('تعذّر النسخ. جرّب تحديد الأسماء يدويًا.'); }
  });
  $('#copyLinksButton').addEventListener('click', async () => {
    if (!state.names.length) return;
    const base = state.platform === 'tiktok' ? 'https://www.tiktok.com/@' : 'https://www.instagram.com/';
    try { await copyText(state.names.map(name => `${base}${name}`).join('\n')); showToast('تم نسخ روابط الملفات الشخصية'); }
    catch { showToast('تعذّر النسخ.'); }
  });
  $('#downloadButton').addEventListener('click', () => {
    if (state.names.length) downloadText(state.names.map(name => `@${name}`).join('\n'), `${state.platform}-usernames.txt`);
  });
  $('#themeButton').addEventListener('click', () => {
    const light = document.body.classList.toggle('light'); localStorage.setItem('username-tool-theme', light ? 'light' : 'dark');
  });
  if (localStorage.getItem('username-tool-theme') === 'light') document.body.classList.add('light');
  setPlatform(state.platform);
})();
