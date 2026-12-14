import Foundation

enum ExtractionScripts {
    static func body(for platform: Platform) -> String {
        switch platform {
        case .instagram: instagram
        case .tiktok: tiktok
        }
    }

    private static let instagram = #"""
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const users = new Map(), seenComments = new Set();
    const valid = value => /^[A-Za-z0-9._]{1,30}$/.test(value || "");
    const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
    const ageMinutes = raw => {
      const text = String(raw || "").toLowerCase().replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
      const absolute = Date.parse(text);
      if (Number.isFinite(absolute)) return Math.max(0, (Date.now() - absolute) / 60000);
      if (/just now|\bnow\b|الآن|للتو/.test(text)) return 0;
      const match = text.match(/(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|s|m|h|d|w|mo|ثانية|ثواني|دقيقة|دقائق|ساعة|ساعات|يوم|أيام|أسبوع|شهر)/i);
      if (!match) return null;
      const n = Number(match[1]), unit = match[2].toLowerCase();
      if (/^(seconds?|secs?|s|ثانية|ثواني)$/.test(unit)) return n / 60;
      if (/^(minutes?|mins?|m|دقيقة|دقائق)$/.test(unit)) return n;
      if (/^(hours?|hrs?|h|ساعة|ساعات)$/.test(unit)) return n * 60;
      if (/^(days?|d|يوم|أيام)$/.test(unit)) return n * 1440;
      if (/^(weeks?|w|أسبوع)$/.test(unit)) return n * 10080;
      return n * 43200;
    };
    const record = () => {
      for (const link of document.querySelectorAll('a[href]')) {
        const name = (link.innerText || "").trim();
        if (!valid(name) || link.getAttribute("href") !== `/${name}/` || !visible(link)) continue;
        let row = link;
        for (let depth = 0; depth < 8 && row; depth++, row = row.parentElement) {
          if (row.querySelector('a[href*="/c/"]')) break;
        }
        if (!row || !row.querySelector('a[href*="/c/"]')) continue;
        const time = row.querySelector("time[datetime], time[title], abbr[title]");
        const age = time ? ageMinutes(time.getAttribute("datetime") || time.getAttribute("title") || time.innerText) : null;
        const key = name.toLowerCase(), signature = `${key}|${row.innerText.trim().slice(0, 180)}`;
        seenComments.add(signature);
        const old = users.get(key);
        if (!old || (age !== null && (old.age === null || age < old.age))) users.set(key, { name, age, order: old?.order ?? users.size });
      }
    };
    record();
    let scroller = null;
    const first = document.querySelector('a[href*="/c/"]');
    for (let node = first?.parentElement; node && !scroller; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (node.scrollHeight > node.clientHeight + 20 && /(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`)) scroller = node;
    }
    if (scroller) {
      const startTop = scroller.scrollTop;
      let stagnant = 0, previous = seenComments.size;
      for (let page = 0; page < 30 && stagnant < 3; page++) {
        scroller.scrollTop = Math.min(scroller.scrollTop + Math.max(220, Math.floor(scroller.clientHeight * 0.8)), scroller.scrollHeight);
        await wait(400); record();
        stagnant = seenComments.size === previous ? stagnant + 1 : 0;
        previous = seenComments.size;
      }
      scroller.scrollTop = startTop;
    }
    return Array.from(users.values())
      .sort((a, b) => a.age !== null && b.age !== null ? a.age - b.age || a.order - b.order : a.age !== null ? -1 : b.age !== null ? 1 : a.order - b.order)
      .map(item => item.name);
    """#

    private static let tiktok = #"""
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const users = new Map(), seenComments = new Set();
    const ageMinutes = text => {
      const normalized = String(text || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
      const lines = normalized.split(/\n+/).map(line => line.trim()).filter(Boolean);
      if (lines.some(line => /just now|\bnow\b|الآن|للتو/i.test(line))) return 0;
      const line = lines.find(value => /منذ|\bago\b/i.test(value)) || lines.find(value => /^\d+\s*(?:secs?|seconds?|mins?|minutes?|hrs?|hours?|days?|weeks?|months?|years?|[smhdwy]|mo|ث|ثانية|ثواني|د|دقيقة|دقائق|س|ساعة|ساعات|ي|يوم|أيام|أسبوع|شهر|سنة)$/i.test(value));
      if (!line) return null;
      const match = line.match(/(\d+)\s*(months?|mos?|minutes?|mins?|seconds?|secs?|hours?|hrs?|days?|weeks?|years?|mo|s|m|h|d|w|y|ثانية|ثواني|دقيقة|دقائق|دقيقه|ساعة|ساعات|ساعه|يوم|أيام|ايام|أسبوع|أسابيع|شهر|أشهر|سنة|سنوات|ث|د|س|ي)/i);
      if (!match) return null;
      const n = Number(match[1]), u = match[2].toLowerCase();
      if (/^(s|sec|secs|second|seconds|ث|ثانية|ثواني)$/.test(u)) return n / 60;
      if (/^(m|min|mins|minute|minutes|د|دقيقة|دقائق|دقيقه)$/.test(u)) return n;
      if (/^(h|hr|hrs|hour|hours|س|ساعة|ساعات|ساعه)$/.test(u)) return n * 60;
      if (/^(d|day|days|ي|يوم|أيام|ايام)$/.test(u)) return n * 1440;
      if (/^(w|week|weeks|أسبوع|أسابيع)$/.test(u)) return n * 10080;
      if (/^(mo|month|months|شهر|أشهر)$/.test(u)) return n * 43200;
      return n * 525600;
    };
    const panel = () => document.querySelector('[class*="DivCommentMain"]') || document.querySelector('[data-e2e="comment-list"]') || document.querySelector('[data-e2e="comment-list-item"]')?.parentElement;
    const getRows = () => {
      const root = panel() || document;
      for (const selector of ['[data-e2e="comment-username-1"] a[href^="/@"]','[data-e2e="comment-list-item"] a[href^="/@"]','[class*="DivCommentItemWrapper"] a[href^="/@"]','a[href^="/@"]']) {
        const found = Array.from(root.querySelectorAll(selector));
        if (found.length) return found;
      }
      return [];
    };
    const record = () => {
      for (const anchor of getRows()) {
        const match = (anchor.getAttribute("href") || "").match(/^\/@([A-Za-z0-9._]{2,24})(?:\/|$)/);
        if (!match) continue;
        let row = anchor;
        for (let i = 0; i < 9 && row; i++, row = row.parentElement) {
          if ((row.className?.toString() || "").includes("DivCommentItemWrapper") || row.getAttribute?.("data-e2e") === "comment-list-item") break;
        }
        const text = row?.innerText || anchor.parentElement?.parentElement?.innerText || "";
        const age = ageMinutes(text), name = match[1], key = name.toLowerCase();
        seenComments.add(`${key}|${text.trim().slice(0, 240)}`);
        const old = users.get(key);
        if (!old || (age !== null && (old.age === null || age < old.age))) users.set(key, { name, age, order: old?.order ?? users.size });
      }
    };
    record();
    let scroller = null;
    for (let node = panel() || getRows()[0]; node && !scroller; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (node.scrollHeight > node.clientHeight + 20 && /(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`)) scroller = node;
    }
    if (scroller) {
      const startTop = scroller.scrollTop;
      let stagnant = 0, previous = seenComments.size;
      for (let page = 0; page < 40 && stagnant < 3; page++) {
        scroller.scrollTop = Math.min(scroller.scrollTop + Math.max(220, Math.floor(scroller.clientHeight * 0.8)), scroller.scrollHeight);
        await wait(450); record();
        stagnant = seenComments.size === previous ? stagnant + 1 : 0;
        previous = seenComments.size;
      }
      scroller.scrollTop = startTop;
    }
    return Array.from(users.values())
      .sort((a, b) => a.age !== null && b.age !== null ? a.age - b.age || a.order - b.order : a.age !== null ? -1 : b.age !== null ? 1 : a.order - b.order)
      .map(item => item.name);
    """#
}

