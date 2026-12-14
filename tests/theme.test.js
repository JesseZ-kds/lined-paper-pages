'use strict';
// Light or dark paper whatever Obsidian's theme (Settings → Light or dark paper, or a note's own
// cssclasses: dark-paper / light-paper), and the date from the note's date property in the title bar.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { openReading, closeBrowsers } = require('./lib/harness');
const { title, group, block } = require('./lib/notes');

after(closeBrowsers);

const note = { name: 'theme', cornell: true, blocks: [title('Immunity'), group('<p>cue</p>', '<p>notes <font color="#1e4fbf">blue</font></p>'), block('<p>more</p>')] };
const colours = () => {
  const view = document.querySelector('.markdown-preview-view');
  const v = (n) => getComputedStyle(view).getPropertyValue(n).trim();
  return { paper: v('--paper'), ink: v('--ink'), blue: v('--pen-blue'), classes: ['lp-dark', 'lp-light', 'theme-dark', 'theme-light'].filter((c) => view.classList.contains(c)) };
};
const LIGHT = { paper: '#fffffe', ink: '#1f2937', blue: '#1e4fbf' };
const DARK = { paper: '#1c2130', ink: '#d6deee', blue: '#8ab4f8' };

test('the setting: light or dark paper, whatever Obsidian\'s theme', async () => {
  for (const theme of ['theme-light', 'theme-dark']) {
    const { page, context } = await openReading(note, { theme });
    try {
      const r = await page.evaluate(async (c) => {
        const colours = new Function('return (' + c + ')()');
        const out = { auto: colours() };
        for (const v of ['dark', 'light']) { await window.plugin.setSetting('paper-theme', v); out[v] = colours(); }
        await window.plugin.setSetting('paper-theme', undefined);
        out.back = colours();
        return out;
      }, colours.toString());
      const dark = theme === 'theme-dark';
      assert.deepEqual(r.auto, { ...(dark ? DARK : LIGHT), classes: [dark ? 'lp-dark' : 'lp-light'] }, 'follows Obsidian');
      assert.deepEqual(r.dark, { ...DARK, classes: dark ? ['lp-dark'] : ['lp-dark', 'theme-dark'] }, 'always dark');
      assert.deepEqual(r.light, { ...LIGHT, classes: dark ? ['lp-light', 'theme-light'] : ['lp-light'] }, 'always light');
      assert.deepEqual(r.back, r.auto, 'and back');
    } finally {
      await context.close();
    }
  }
});

test('a note\'s own light or dark paper wins (with the plugin, and with the snippets alone)', async () => {
  for (const plugin of [true, false]) {
    const { page, context } = await openReading(note, { theme: 'theme-light', plugin });
    try {
      const r = await page.evaluate(async ({ c, plugin }) => {
        const colours = new Function('return (' + c + ')()');
        const view = document.querySelector('.markdown-preview-view');
        view.classList.add('dark-paper');
        if (plugin) { await window.plugin.setSetting('paper-theme', 'light'); }
        const dark = colours();
        view.classList.remove('dark-paper');
        if (plugin) window.plugin.applyPaperThemes();
        return { dark, light: colours() };
      }, { c: colours.toString(), plugin });
      assert.equal(r.dark.paper, DARK.paper);
      assert.equal(r.dark.blue, DARK.blue);
      assert.equal(r.light.paper, LIGHT.paper);
    } finally {
      await context.close();
    }
  }
});

test('the date property is shown in the title bar\'s corner, not written in the title', async () => {
  const { page, context } = await openReading(note, { theme: 'theme-light' });
  try {
    const r = await page.evaluate(async () => {
      const h = document.querySelector('h1');
      const before = h.getBoundingClientRect();
      window.plugin.noteDateInfo = () => ({ file: {}, key: 'date', value: '2026-10-26', fm: { date: '2026-10-26' } });
      window.plugin.layout(document.querySelector('.markdown-preview-view'), window.plugin.states.get(document.querySelector('.markdown-preview-view')));
      const d = h.querySelector('.paper-date');
      const after = h.getBoundingClientRect(), db = d.getBoundingClientRect();
      const once = h.querySelectorAll('.paper-date').length;
      window.plugin.noteDateInfo = () => ({ file: {}, key: null, value: '', fm: {} });
      window.plugin.layout(document.querySelector('.markdown-preview-view'), window.plugin.states.get(document.querySelector('.markdown-preview-view')));
      return { text: d.textContent, once, sameTitle: before.top === after.top && before.height === after.height, corner: db.right > after.right - 80 && db.top < after.top + 40, gone: h.querySelectorAll('.paper-date').length };
    });
    assert.deepEqual(r, { text: '26 Oct 2026', once: 1, sameTitle: true, corner: true, gone: 0 });
  } finally {
    await context.close();
  }
});

test('dates on the calendar: each dated page linked to its title from its day\'s daily note (the Calendar plugin\'s); a date changed or taken away, or a note moved: its link goes, and a daily note made only for it is deleted', async () => {
  const { page, context } = await openReading(note, { theme: 'theme-light' });
  try {
    const r = await page.evaluate(async () => {
      const pl = window.plugin;
      const files = {}, meta = {};
      const put = (path, text) => (files[path] = { path, text, name: path.replace(/^.*\//, ''), basename: path.replace(/^.*\//, '').replace(/\.md$/, '') });
      put('Templates/Day.md', '# {{title}}\n');
      put('Daily/2026-10-28.md', 'my own words\n');
      const lesson = (fm, titles) => { put('Lesson.md', '# x'); meta['Lesson.md'] = { frontmatter: fm, headings: titles.map((h) => ({ heading: h, level: 1 })) }; };
      lesson({ cssclasses: ['lined-paper', 'cornell'], date: '2026-10-26', 'page-dates': ['What is life? — 2026-10-28'] }, ['Lesson', 'What is life?', 'No date']);
      put('Plain.md', '#'); meta['Plain.md'] = { frontmatter: { date: '2026-10-26' }, headings: [] };
      let trashed = [];
      pl.app.vault = {
        getMarkdownFiles: () => Object.values(files).filter((f) => !f.path.startsWith('Daily/') && !f.path.startsWith('Templates/')),
        getAbstractFileByPath: (p) => files[p] || null, read: async (f) => f.text,
        createFolder: async () => {}, create: async (p, text) => put(p, text), modify: async (f, text) => { f.text = text; },
        trash: async (f) => { trashed.push(f.path); delete files[f.path]; },
      };
      pl.app.metadataCache = { getFileCache: (f) => meta[f.path] || null };
      pl.app.internalPlugins = { getPluginById: (id) => (id === 'daily-notes' ? { instance: { options: { folder: 'Daily', template: 'Templates/Day' } } } : null) };
      pl.saveData = async () => {};
      pl.settings._calendar = {}; pl.settings._calendarMade = {};
      await pl.syncCalendar();
      const out = { d26: files['Daily/2026-10-26.md'] && files['Daily/2026-10-26.md'].text, d28: files['Daily/2026-10-28.md'].text };
      // the page's date changed (28 → 30), the note's date taken away
      lesson({ cssclasses: ['lined-paper'], 'page-dates': ['What is life? — 2026-10-30'] }, ['Lesson', 'What is life?', 'No date']);
      await pl.syncCalendar();
      out.after = { d26: files['Daily/2026-10-26.md'] ? 'there' : 'gone', d28: files['Daily/2026-10-28.md'].text, d30: files['Daily/2026-10-30.md'] && files['Daily/2026-10-30.md'].text };
      out.trashed = trashed;
      // nothing changed: nothing written
      let writes = 0; pl.app.vault.modify = async (f, text) => { writes++; f.text = text; };
      await pl.syncCalendar();
      out.writes = writes;
      return out;
    });
    assert.equal(r.d26, '# 2026-10-26\n\n%% lp-dates %%\n- [[Lesson#Lesson|Lesson]]\n%% /lp-dates %%\n', 'the note\'s date: its first title, in a daily note made from the template');
    assert.equal(r.d28, 'my own words\n\n%% lp-dates %%\n- [[Lesson#What is life?|What is life?]] · Lesson\n%% /lp-dates %%\n', 'a page date: that page\'s title, under what you wrote');
    assert.equal(r.after.d26, 'gone', 'the date taken away: the daily note made for it deleted');
    assert.equal(r.after.d28, 'my own words\n', 'the date changed: its link gone, your words kept');
    assert.match(r.after.d30 || '', /- \[\[Lesson#What is life\?\|What is life\?\]\] · Lesson/, 'and on its new day');
    assert.deepEqual(r.trashed, ['Daily/2026-10-26.md']);
    assert.equal(r.writes, 0);
  } finally {
    await context.close();
  }
});

test('the date can be changed: click it, pick a date, it goes into the date property', async () => {
  const { page, context } = await openReading(note, { theme: 'theme-light' });
  try {
    const r = await page.evaluate(async () => {
      const pl = window.plugin;
      const fm = { cssclasses: ['lined-paper'], Date: '2026-10-26' };
      const file = { path: 'n.md' };
      pl.noteDateInfo = () => ({ file, key: 'Date', value: fm.Date });
      pl.app.fileManager = { processFrontMatter: (f, fn) => { fn(fm); return Promise.resolve(); } };
      document.addEventListener('click', (e) => pl.onDateClick(e), true);   // (registerDomEvent in Obsidian)
      const view = document.querySelector('.markdown-preview-view');
      pl.layout(view, pl.states.get(view));
      const d = view.querySelector('.lp-prop-date');
      const shown = d.textContent;
      d.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const input = document.querySelector('.lp-date-picker');
      const out = { shown, type: input.type, value: input.value };
      input.value = '2026-11-05';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      out.saved = fm.Date;
      out.closed = !document.querySelector('.lp-date-picker');
      // Esc: no change
      view.querySelector('.lp-prop-date').dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const again = document.querySelector('.lp-date-picker');
      again.value = '2020-01-01';
      again.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      out.kept = fm.Date;
      // a note without a date yet: the date goes into a new `date` property
      const fm2 = {};
      pl.noteDateInfo = () => ({ file, key: null, value: '' });
      pl.app.fileManager = { processFrontMatter: (f, fn) => { fn(fm2); return Promise.resolve(); } };
      const p = pl.editDate(view, view.querySelector('h1'));
      p.value = '2026-12-24';
      p.blur();
      await new Promise((res) => setTimeout(res, 20));
      out.added = fm2;
      return out;
    });
    assert.deepEqual(r, { shown: '26 Oct 2026', type: 'date', value: '2026-10-26', saved: '2026-11-05', closed: true, kept: '2026-11-05', added: { date: '2026-12-24' } });
  } finally {
    await context.close();
  }
});

// every page that starts with a # title has a date in its title bar: its own (page-dates), or the note's
for (const [mode, cssPaging] of [['plugin pagination', false], ['CSS pagination', true]]) {
  test(`every page's title bar has a date, its own or the note's; click it to change that page's (${mode})`, async (t) => {
    const pages = { name: 'pages', cornell: true, blocks: [title('Part one'), group('<p>cue</p>', '<p>notes</p>'), title('Part two'), group('<p>cue</p>', '<p>notes</p>'), title('Part three'), group('<p>cue</p>', '<p>notes</p>')] };
    const { page, context } = await openReading(pages, { cssPaging });
    if (!page) return t.skip(`${mode} is not available in this browser`);
    try {
      const r = await page.evaluate(async () => {
        const pl = window.plugin;
        const fm = { date: '2026-10-26', 'page-dates': ['2026-10-28'] };
        pl.noteDateInfo = () => ({ file: {}, key: 'date', value: fm.date, fm });
        pl.app.fileManager = { processFrontMatter: (f, fn) => { fn(fm); return Promise.resolve(); } };
        document.addEventListener('click', (e) => pl.onDateClick(e), true);
        const view = document.querySelector('.markdown-preview-view');
        pl.layout(view, pl.states.get(view));
        const P = (() => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;height:var(--page-h)'; view.appendChild(d); const h = d.getBoundingClientRect().height; d.remove(); return h; })();
        const top = view.querySelector('.markdown-preview-sizer').getBoundingClientRect().top;
        const dates = [...view.querySelectorAll('h1')].map((h) => {
          const d = h.querySelector('.paper-date');
          const y = d.getBoundingClientRect().top - top;
          return [d.textContent, Math.floor(y / P), Math.round(y - Math.floor(y / P) * P) < 60];
        });
        // page 3 has no date of its own: click it and pick one
        view.querySelectorAll('h1')[2].querySelector('.lp-prop-date').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        const input = document.querySelector('.lp-date-picker');
        const startsFrom = input.value;
        input.value = '2026-11-02';
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        return { dates, startsFrom, list: fm['page-dates'], noteDate: fm.date };
      });
      assert.deepEqual(r.dates, [['26 Oct 2026', 0, true], ['28 Oct 2026', 1, true], ['26 Oct 2026', 2, true]], 'each page\'s date at the top of its page');
      assert.equal(r.startsFrom, '2026-10-26', 'the picker starts from the date shown');
      assert.deepEqual(r.list, ['Part two — 2026-10-28', 'Part three — 2026-11-02'], 'that page\'s own date, by its title, as a list (the list of older versions read by place)');
      assert.equal(r.noteDate, '2026-10-26', 'the note\'s date unchanged');
    } finally {
      await context.close();
    }
  });
}

// The PDF export has the dates too: each page's title bar, the note's date or the page's own
const { render, compare, describeMismatch } = require('./lib/harness');
for (const [mode, cssPaging] of [['plugin pagination', false], ['CSS pagination', true]]) {
  for (const source of [true, false]) {
    test(`the PDF has every page's date in its title bar (${source ? 'from the note\'s source' : 'without the source'}, ${mode})`, async (t) => {
      const fm = { date: '2026-10-26', 'page-dates': ['2026-10-28'] };
      const blocks = [], text = ['---', 'date: 2026-10-26', 'page-dates:', '  - 2026-10-28', '---'], lines = [];
      for (const name of ['Part one', 'Part two', 'Part three']) {
        lines.push(text.length); blocks.push(title(name)); text.push('# ' + name, '');
        lines.push(text.length); blocks.push(group('<p>cue</p>', `<p>notes of ${name.split(' ')[1]}</p>`)); text.push('>> [!cue]', '>> cue', '>', '>> [!notes]', '>> notes', '');
      }
      const r = await render({ name: 'pdf-dates', cornell: true, blocks }, {
        cssPaging,
        exportCtx: { frontmatter: fm, text: source ? text.join('\n') : '', lines },
        prepare: `(() => { const pl = window.plugin; const fm = ${JSON.stringify(fm)}; pl.noteDateInfo = () => ({ file: {}, key: 'date', value: fm.date, fm }); const v = document.querySelector('.markdown-preview-view'); pl.layout(v, pl.states.get(v)); })()`,
      });
      if (r.cssPaged === null) return t.skip(`${mode} is not available in this browser`);
      assert.deepEqual(r.errors, []);
      // the dates in the PDF: on which page, near its top-right corner
      const months = r.pdf.words.filter((w) => w.w === 'Oct');
      const dates = months.map((m) => {
        const day = r.pdf.words.find((w) => w.page === m.page && Math.abs(w.bottom - m.bottom) < 2 && w.x < m.x && m.x - w.x < 40);
        return [day && day.w, m.page, m.bottom < 60, m.x > 450];
      }).sort((a, b) => a[1] - b[1]);
      if (source) {
        assert.deepEqual(dates, [['26', 1, true, true], ['28', 2, true, true], ['26', 3, true, true]], 'each page\'s date in its corner');
      } else {
        // (without the source the export can't tell the titles apart while it renders them; the
        // whole export is dated once it is all there, as below. Page 1 always has the note's date.)
        assert.ok(dates.some((d) => d[0] === '26' && d[1] === 1 && d[2] && d[3]), 'page 1 has the note\'s date: ' + JSON.stringify(dates));
      }
      const c = compare(r.reading, r.pdf);
      assert.ok(c.ok, 'reading view = PDF: ' + describeMismatch(c));
    });
  }
}
