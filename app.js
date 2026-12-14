(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const state = { platform: 'instagram', names: [], timedNames: [], resultsTimed: false, toastTimer: 0, timeFilter: true };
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
  const safariScript = `(() => {
  const host = location.hostname.toLowerCase();
  const seen = new Set(), rows = [];
  const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const valid = value => /^[A-Za-z0-9._]{1,30}$/.test(value || '');
  const timeOf = row => {
    const time = row.querySelector('time[datetime], time[title], [data-e2e*="comment-time"]');
    if (!time) return null;
    const raw = time.getAttribute('datetime') || time.getAttribute('title') || time.innerText || '';
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
    const text = raw.toLowerCase();
    if (/now|just now|الآن|للتو/.test(text)) return Date.now();
    const relative = text.match(/(\\d+)\\s*(s|sec|m|min|h|hr|d|ث|ثانية|د|دقيقة|س|ساعة|يوم)/i);
    if (!relative) return null;
    const unit = relative[2].toLowerCase();
    const multiplier = /^(s|sec|ث|ثانية)$/.test(unit) ? 1000 : /^(m|min|د|دقيقة)$/.test(unit) ? 60000 : /^(h|hr|س|ساعة)$/.test(unit) ? 3600000 : 86400000;
    return Date.now() - Number(relative[1]) * multiplier;
  };
  if (/(^|\\.)instagram\\.com$/.test(host)) {
    for (const link of document.querySelectorAll('a[href]')) {
      const name = (link.innerText || '').trim();
      if (!valid(name) || link.getAttribute('href') !== '/' + name + '/' || !visible(link)) continue;
      let row = link;
      for (let depth = 0; depth < 4 && row; depth++, row = row.parentElement) {
        if (row.querySelector('a[href*="/c/"]')) break;
      }
      if (!row || !row.querySelector('a[href*="/c/"]')) continue;
      const key = name.toLowerCase();
      if (!seen.has(key)) { seen.add(key); rows.push({ name, time: timeOf(row), order: rows.length }); }
    }
  } else if (/(^|\\.)tiktok\\.com$/.test(host)) {
    const list = document.querySelector('[data-e2e="comment-list"]') || document.querySelector('[class*="DivCommentListContainer"]');
    const comments = list ? list.querySelectorAll('[data-e2e^="comment-level-"]') : [];
    for (const row of comments) {
      if (!visible(row)) continue;
      const link = row.querySelector('a[href^="/@"]');
      const name = link?.getAttribute('href')?.match(/^\\/@([A-Za-z0-9._]{1,30})(?:\\/|$)/)?.[1];
      if (!valid(name)) continue;
      const key = name.toLowerCase();
      if (!seen.has(key)) { seen.add(key); rows.push({ name, time: timeOf(row), order: rows.length }); }
    }
  }
  rows.sort((a, b) => a.time !== null && b.time !== null ? b.time - a.time : a.time !== null ? -1 : b.time !== null ? 1 : a.order - b.order);
  completion(rows.map(row => '@' + row.name).join('\\n'));
})();`;
  $('#safariScript').value = safariScript;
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
  function cleanHandle(raw) {
    const value = String(raw ?? '').trim().replace(/^@/, '').replace(/[\u200e\u200f]/g, '');
    const pattern = state.platform === 'tiktok' ? /^[A-Za-z0-9._]{2,24}$/ : /^[A-Za-z0-9._]{1,30}$/;
    return pattern.test(value) ? value : null;
  }
  function cleanCandidate(raw) {
    let value = decodeEntities(String(raw ?? '').trim()).replace(/^['"`]+|['"`,;\s|]+$/g, '');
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
    const urlParts = text.match(/(?:https?:\/\/|www\.)[^\s"'<>|]+/g) || [];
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
  function looksLikePostLink(value) {
    const links = String(value).match(/https?:\/\/[^\s"'<>]+/gi) || [];
    return links.some(link => {
      try {
        const url = new URL(link);
        const path = url.pathname.split('/').filter(Boolean);
        return /(^|\.)instagram\.com$/i.test(url.hostname) && ['p','reel','reels','tv'].includes((path[0] || '').toLowerCase())
          || /(^|\.)tiktok\.com$/i.test(url.hostname) && path.some(part => part.toLowerCase() === 'video');
      } catch { return false; }
    });
  }
  function normalizeDigits(text) {
    return String(text).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  }
  function ageSecondsFrom(value) {
    const text = normalizeDigits(String(value ?? '')).trim().toLowerCase();
    if (!text) return null;
    if (/\b(?:just now|now)\b|الآن|للتو/.test(text)) return 0;
    if (/\b(?:a|an)\s+second\s+ago\b|منذ\s+ثانية/.test(text)) return 1;
    if (/\b(?:a|an)\s+minute\s+ago\b|منذ\s+دقيقة/.test(text)) return 60;
    if (/\b(?:a|an)\s+hour\s+ago\b|منذ\s+ساعة/.test(text)) return 3600;
    const iso = text.match(/\b\d{4}-\d{2}-\d{2}(?:[t ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:z|[+-]\d{2}:?\d{2})?)?\b/i);
    if (iso) {
      const timestamp = Date.parse(iso[0]);
      if (Number.isFinite(timestamp)) return (Date.now() - timestamp) / 1000;
    }
    const match = text.match(/(?:منذ\s*)?(\d+(?:\.\d+)?)\s*(seconds?|secs?|sec|s|ثواني|ثانية|ث|minutes?|mins?|min|m|دقائق|دقيقة|د|hours?|hrs?|hr|h|ساعات|ساعة|س|days?|d|أيام|ايام|يوم)(?=\b|\s|$|[.,،])/i);
    if (!match) return null;
    const n = Number(match[1]), unit = match[2].toLowerCase();
    if (/^(s|sec|secs|second|seconds|ث|ثانية|ثواني)$/.test(unit)) return n;
    if (/^(m|min|mins|minute|minutes|د|دقيقة|دقائق)$/.test(unit)) return n * 60;
    if (/^(h|hr|hrs|hour|hours|س|ساعة|ساعات)$/.test(unit)) return n * 3600;
    if (/^(d|day|days|يوم|أيام|ايام)$/.test(unit)) return n * 86400;
    return null;
  }
  function usernameFrom(value) {
    const text = String(value ?? '').trim();
    const url = text.match(/(?:https?:\/\/|www\.)[^\s"'<>|]+/i)?.[0];
    if (url) { const result = cleanCandidate(url); if (result) return result; }
    for (const handle of text.match(/@[A-Za-z0-9._]{1,30}/g) || []) { const result = cleanHandle(handle); if (result) return result; }
    return null;
  }
  function extractTimedLines(text) {
    const result = { entries: [], missingTime: 0, outsideRange: 0, unreadable: 0 };
    for (const line of String(text).split(/[\r\n]+/).map(x => x.trim()).filter(Boolean)) {
      const age = ageSecondsFrom(line);
      const name = usernameFrom(line);
      if (!name) { result.unreadable += 1; continue; }
      if (age === null) { result.missingTime += 1; continue; }
      if (age < 1 || age > 28800) { result.outsideRange += 1; continue; }
      result.entries.push({ name, age });
    }
    const seen = new Set();
    result.entries = result.entries.filter(entry => { const key = entry.name.toLocaleLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; }).sort((a,b) => a.age - b.age);
    return result;
  }
  function extractTimedJson(value) {
    const result = { entries: [], missingTime: 0, outsideRange: 0, unreadable: 0 };
    const timeKeys = /^(created_at|createdat|create_time|timestamp|time|date|datetime)$/i;
    const nameKeys = /^(username|user_name|screen_name|handle)$/i;
    const commentKeys = /^(text|comment|comment_text|content)$/i;
    const toTimestamp = raw => {
      if (typeof raw === 'number' || /^\d{10,13}$/.test(String(raw ?? ''))) {
        let n = Number(raw); if (n < 1e12) n *= 1000; return n;
      }
      const parsed = Date.parse(String(raw ?? '')); return Number.isFinite(parsed) ? parsed : null;
    };
    const walk = node => {
      if (Array.isArray(node)) { node.forEach(walk); return; }
      if (!node || typeof node !== 'object') return;
      const entries = Object.entries(node);
      const commentLike = entries.some(([key, val]) => commentKeys.test(key) && typeof val === 'string');
      if (commentLike) {
        let rawName = entries.find(([key, val]) => nameKeys.test(key) && typeof val === 'string')?.[1];
        if (!rawName) {
          for (const key of ['user', 'author', 'from', 'owner']) {
            const nested = node[key];
            if (nested && typeof nested === 'object') { rawName = Object.entries(nested).find(([k,v]) => nameKeys.test(k) && typeof v === 'string')?.[1]; if (rawName) break; }
          }
        }
        const rawTime = entries.find(([key]) => timeKeys.test(key))?.[1];
        const name = cleanCandidate(rawName || '');
        const timestamp = toTimestamp(rawTime);
        if (name && timestamp !== null) {
          const age = (Date.now() - timestamp) / 1000;
          if (age >= 1 && age <= 28800) result.entries.push({ name, age }); else result.outsideRange += 1;
        } else if (name) result.missingTime += 1;
        else result.unreadable += 1;
      }
      for (const child of Object.values(node)) if (child && typeof child === 'object') walk(child);
    };
    walk(value); const seen = new Set(); result.entries = result.entries.filter(entry => { const key = entry.name.toLocaleLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; }).sort((a,b) => a.age - b.age); return result;
  }
  function dedupe(names) {
    const seen = new Set();
    return names.filter(name => { const key = name.toLocaleLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; });
  }
  function renderResults() {
    const query = $('#searchInput').value.trim().toLocaleLowerCase();
    const mode = $('#sortSelect').value;
    let visible = state.names.filter(name => name.toLocaleLowerCase().includes(query));
    if (mode === 'recent' && state.resultsTimed) visible = state.timedNames.filter(entry => entry.name.toLocaleLowerCase().includes(query)).map(entry => entry.name);
    if (mode === 'az') visible = visible.slice().sort((a,b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    if (mode === 'za') visible = visible.slice().sort((a,b) => b.localeCompare(a, undefined, { sensitivity: 'base' }));
    const container = $('#usernameList'); container.replaceChildren();
    $('#countBadge').textContent = String(state.names.length);
    $('#resultSummary').textContent = `${platformLabels[state.platform]} · ${visible.length === state.names.length ? state.names.length : `${visible.length} من ${state.names.length}`} اسم${state.resultsTimed ? ' · الأحدث أولًا · آخر 8 ساعات' : ''}`;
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
    state.resultsTimed = false; state.timedNames = [];
    $('#results').hidden = false;
    $('#searchInput').value = ''; $('#sortSelect').value = 'source'; renderResults();
    if (!state.names.length) setStatus(`لم أعثر على أسماء صالحة في ${label}. راجع الملف أو جرّب لصق الأسماء يدويًا.`);
    else { setStatus(`تم استخراج ${state.names.length} اسمًا فريدًا من ${label}.`); $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  function updateTimedResults(result, label) {
    state.timedNames = result.entries || [];
    state.resultsTimed = true;
    state.names = state.timedNames.map(entry => entry.name);
    $('#results').hidden = false;
    $('#searchInput').value = ''; $('#sortSelect').value = 'recent'; renderResults();
    const details = `خارج المدة: ${result.outsideRange} · بلا وقت مقروء: ${result.missingTime} · غير صالح: ${result.unreadable}.`;
    if (!state.names.length) setStatus(`لم أجد تعليقًا صالحًا بعمر 1 ثانية إلى 8 ساعات في ${label}. ${details}`);
    else { setStatus(`استخرجت ${state.names.length} اسمًا خلال آخر 8 ساعات، مرتبة من الأحدث، من ${label}. ${details}`); $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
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
      if (state.timeFilter) {
        if (/\.json$/i.test(file.name) || /json/i.test(file.type)) {
          try { updateTimedResults(extractTimedJson(JSON.parse(text)), file.name); }
          catch { updateTimedResults(extractTimedLines(text), file.name); }
        } else updateTimedResults(extractTimedLines(text), file.name);
        return;
      }
      if (/\.json$/i.test(file.name) || /json/i.test(file.type)) {
        try { const json = JSON.parse(text); collectFromValue(json, names); }
        catch { names = extractNamesFromText(text); }
      } else names = extractNamesFromText(text);
      updateNames(names, file.name);
    } catch { setStatus('تعذّر قراءة الملف. جرّب ملف JSON أو HTML أو TXT.'); }
  }
  document.querySelectorAll('.platform').forEach(button => button.addEventListener('click', () => setPlatform(button.dataset.platform)));
  $('#timeFilter').addEventListener('change', event => {
    state.timeFilter = event.target.checked;
    localStorage.setItem('username-tool-time-filter', state.timeFilter ? 'on' : 'off');
    $('#processButton').querySelector('span').textContent = state.timeFilter ? 'استخراج تعليقات آخر 8 ساعات' : 'تنظيف واستخراج الأسماء';
    $('#pasteInput').placeholder = state.timeFilter ? '@user · 5m ago\n@another — منذ ٣ دقائق\n@older · 7h ago' : 'مثال:\n@username\nhttps://www.instagram.com/another_name/\nthird.name';
  });
  $('#fileInput').addEventListener('change', event => importFile(event.target.files?.[0]));
  $('#processButton').addEventListener('click', () => {
    const text = $('#pasteInput').value;
    if (state.timeFilter && text.split(/[\r\n]+/).some(line => ageSecondsFrom(line) !== null)) updateTimedResults(extractTimedLines(text), 'النص الملصق');
    else updateNames(extractNamesFromText(text), 'النص الملصق');
  });
  $('#openPostButton').addEventListener('click', () => {
    let url;
    try { url = new URL($('#postUrlInput').value.trim()); } catch { setStatus('الصق رابط منشور صحيحًا على Instagram أو TikTok.'); return; }
    const host = url.hostname.toLowerCase();
    const allowed = /(^|\.)instagram\.com$/.test(host) || /(^|\.)tiktok\.com$/.test(host);
    if (url.protocol !== 'https:' || !allowed) { setStatus('الرابط يجب أن يكون من Instagram أو TikTok ويبدأ بـ https.'); return; }
    setPlatform(/(^|\.)tiktok\.com$/.test(host) ? 'tiktok' : 'instagram');
    window.open(url.href, '_blank', 'noopener');
    setStatus('افتح التعليقات في Safari، ثم شغّل اختصار استخراج الأسماء من قائمة المشاركة.');
  });
  $('#copyScriptButton').addEventListener('click', async () => {
    try { await copyText(safariScript); showToast('تم نسخ نص الاختصار'); }
    catch { showToast('تعذّر النسخ. حدّد النص وانسخه يدويًا.'); }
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
  state.timeFilter = localStorage.getItem('username-tool-time-filter') !== 'off';
  $('#timeFilter').checked = state.timeFilter;
  $('#processButton').querySelector('span').textContent = state.timeFilter ? 'استخراج تعليقات آخر 8 ساعات' : 'تنظيف واستخراج الأسماء';
  $('#pasteInput').placeholder = state.timeFilter ? '@user · 5m ago\n@another — منذ ٣ دقائق\n@older · 7h ago' : 'مثال:\n@username\nhttps://www.instagram.com/another_name/\nthird.name';
  setPlatform(state.platform);
})();

