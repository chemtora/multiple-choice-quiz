// 問題CSVの読み込み。
(function () {
  'use strict';

  // ExcelのCSVはShift_JISのことがあるので、UTF-8として読めなければShift_JISで読む
  function decode(buffer) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch (e) {
      return new TextDecoder('shift_jis').decode(buffer);
    }
  }

  // 引用符と、セル内の改行・カンマに対応
  function parseRows(text) {
    const rows = [];
    let row = [], cell = '', quoted = false;
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"' && cell === '') quoted = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.map(r => r.map(s => s.trim()));
  }

  // 戻り値: { questions: [{q, answer, wrongs, note}], problems: [読み飛ばした行の説明] }
  function parseQuestions(text) {
    const rows = parseRows(text);
    let cols = { q: 0, a: 1, w: [2, 3, 4], note: 5 };
    let start = 0;
    const head = rows[0] || [];
    if (/^(問題|問題文|question|q)$/i.test(head[0] || '')) {
      const find = re => head.findIndex(h => re.test(h));
      const wrong = head.map((h, i) => (/^(選択肢|誤答|不正解|wrong|choice)/i.test(h) ? i : -1)).filter(i => i >= 0);
      cols = { q: 0, a: find(/^(正解|解答|答え|answer)/i), w: wrong, note: find(/^(解説|note|explanation)/i) };
      start = 1;
      if (cols.a < 0 || !cols.w.length) {
        return { questions: [], problems: ['1行目の見出しに「正解」と「選択肢1」が必要です'] };
      }
    }
    const questions = [], problems = [];
    rows.slice(start).forEach((r, i) => {
      if (r.every(c => c === '')) return;
      const label = `${i + start + 1}件目の行`;
      const q = r[cols.q] || '', answer = r[cols.a] || '';
      const wrongs = cols.w.map(c => r[c] || '').filter(Boolean);
      if (!q) return problems.push(`${label}: 問題文がありません`);
      if (!answer) return problems.push(`${label}: 正解がありません`);
      if (!wrongs.length) return problems.push(`${label}: 不正解の選択肢がありません`);
      if (wrongs.length > 3) return problems.push(`${label}: 不正解の選択肢は3つまでです`);
      if (new Set([answer, ...wrongs]).size !== wrongs.length + 1) {
        return problems.push(`${label}: 同じ選択肢が重複しています`);
      }
      questions.push({ q, answer, wrongs, note: (cols.note >= 0 && r[cols.note]) || '' });
    });
    return { questions, problems };
  }

  // ^{2} を上付き、_{4} を下付きにしたHTMLを返す（それ以外の記号はすべて無害化）
  function richText(s) {
    return s
      .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
      .replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>')
      .replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>');
  }

  window.QuizCsv = { decode, parseQuestions, richText };
})();
