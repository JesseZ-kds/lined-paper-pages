'use strict';
// Subjects: everything in the subjects folder, as the file list (Paper: subjects), a canvas of quick links (a page for each subject, or each topic), a new note in a topic, and the
// study vault's subjects (no example note any more).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { openReading, closeBrowsers } = require('./lib/harness');
const { SRC, FAKES } = require('./lib/fakes');

after(closeBrowsers);

const NOTES = [['Subjects/RS/Beginning of Life/Abortion.md', 0], ['Subjects/RS/Beginning of Life/IVF.md', 1], ['Subjects/RS/End of Life/Euthanasia.md', 5], ['Subjects/RS/Plan.md', 2],
  ['Subjects/English/Macbeth/Act 1.md', 3], ['Subjects/History/Cold War/Berlin.md', 9], ['Subjects/Chemistry Higher Tier/Rates/Rates.md', 12], ['Definitions/Foetus.md', 0], ['Home.md', 0]];

const open = async () => {
  const r = await openReading({ name: 'subjects', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC, viewport: { width: 1100, height: 800 } });
  await r.page.evaluate(FAKES);
  await r.page.evaluate((notes) => {
    const plugin = window.plugin;
    const day = 86400000, now = Date.now();
    const made = window.makeVault(plugin, Object.fromEntries(notes.map(([p]) => [p, '# x'])));
    for (const [p, d] of notes) made.vault.files[p].stat = { mtime: now - d * day - 1000 };
    plugin.settings._srs = {};
    window.made = made;
  }, NOTES);
  return r;
};

test('Paper: subjects: everything in the subjects folder in the file list\'s own markup (the theme draws it): a section for each subject, folders first', async () => {
  const { page, context } = await open();
  try {
    const r = await page.evaluate(async () => {
      const plugin = window.plugin, { vault, open } = window.made;
      const base = plugin.vaultEntries();
      plugin.vaultEntries = () => base.concat([{ path: 'Subjects/RS/RS.canvas', folder: false }, { path: 'Subjects/RS/Empty topic', folder: true }]);
      plugin.app.workspace.getActiveFile = () => vault.files['Subjects/RS/Plan.md'];
      const host = document.createElement('div');
      document.body.appendChild(host);
      plugin.drawSubjects(host, {});
      const out = {};
      // (as Obsidian's file list: .nav-files-container > div > a spacer, then the folders, for the theme's rainbow folders)
      const list = host.querySelector('.nav-files-container > div');
      out.first = list.firstElementChild.className;
      out.sections = [...list.children].filter((c) => c.matches('.nav-folder')).map((c) => c.querySelector(':scope > .nav-folder-title > .nav-folder-title-content').textContent);
      const rs = list.querySelector(':scope > .nav-folder > .nav-folder-title[data-path="Subjects/RS"]').parentElement;
      out.rs = [...rs.querySelector(':scope > .nav-folder-children').children].slice(1).map((c) => (c.matches('.nav-folder') ? 'folder ' : 'file ') + c.querySelector('.tree-item-inner').textContent + (c.querySelector('.nav-file-tag') ? ' [' + c.querySelector('.nav-file-tag').textContent + ']' : ''));
      out.active = [...host.querySelectorAll('.nav-file-title.is-active')].map((x) => x.dataset.path);
      out.buttons = [...host.querySelectorAll('.nav-header .nav-action-button')].map((b) => b.getAttribute('aria-label'));
      out.notOurs = !host.querySelector('[data-path^="Definitions"], [data-path="Home.md"]');
      // a folder closes and opens; a note opens
      host.querySelector('.nav-folder-title[data-path="Subjects/RS/Beginning of Life"]').click();
      out.closed = [host.querySelector('.nav-folder-title[data-path="Subjects/RS/Beginning of Life"]').parentElement.classList.contains('is-collapsed'), !!host.querySelector('[data-path="Subjects/RS/Beginning of Life/IVF.md"]')];
      host.querySelector('.nav-folder-title[data-path="Subjects/RS/Beginning of Life"]').click();
      host.querySelector('.nav-file-title[data-path="Subjects/RS/Beginning of Life/IVF.md"]').click();
      await new Promise((ok) => setTimeout(ok, 20));
      out.opened = open.slice();
      // collapse all, expand all
      host.querySelector('.nav-action-button[aria-label="Collapse all"]').click();
      out.collapsed = host.querySelectorAll('.nav-folder:not(.is-collapsed)').length;
      host.querySelector('.nav-action-button[aria-label="Expand all"]').click();
      out.expanded = host.querySelectorAll('.nav-folder.is-collapsed').length;
      // no subjects folder
      window.makeVault(plugin, { 'Home.md': '' });
      plugin.vaultEntries = Object.getPrototypeOf(plugin).vaultEntries;
      plugin.drawSubjects(host, {});
      out.none = host.querySelector('.pane-empty').textContent;
      return out;
    });
    assert.equal(r.first, '', 'a spacer first, as in Obsidian\'s file list');
    assert.deepEqual(r.sections, ['Chemistry Higher Tier', 'English', 'History', 'RS'], 'a section for each subject');
    assert.deepEqual(r.rs, ['folder Beginning of Life', 'folder Empty topic', 'folder End of Life', 'file Plan', 'file RS [canvas]'], 'everything in it: folders first, then the files, any kind');
    assert.deepEqual(r.active, ['Subjects/RS/Plan.md'], 'the note open, shown');
    assert.deepEqual(r.buttons, ['New subject', 'Subjects canvas (a page for each subject)', 'Collapse all']);
    assert.ok(r.notOurs, 'only what is in the subjects folder');
    assert.deepEqual(r.closed, [true, false]);
    assert.deepEqual(r.opened, ['Subjects/RS/Beginning of Life/IVF.md']);
    assert.equal(r.collapsed, 0);
    assert.equal(r.expanded, 1, 'all open but the empty folder: it stays closed (no empty list)');
    assert.match(r.none, /No subjects yet: New subject \(above\) makes a folder in "Subjects"/);
  } finally {
    await context.close();
  }
});

test('the subjects canvas: a page for each subject, a card of links for each topic; what you add is kept', async () => {
  const { page, context } = await open();
  try {
    const r = await page.evaluate(async () => {
      const plugin = window.plugin, { vault, open } = window.made;
      await plugin.openSubjectsCanvas();
      const all = JSON.parse(vault.files['Subjects/Subjects.canvas'].text);
      // (a card of your own, joined to a page: kept when the canvas is made again)
      all.nodes.push({ id: 'mine', type: 'text', text: 'My plan', x: -400, y: 0, width: 200, height: 60 });
      all.edges = [{ id: 'e1', fromNode: 'mine', toNode: 'lp-page-0' }, { id: 'e2', fromNode: 'mine', toNode: 'gone' }];
      vault.files['Subjects/Subjects.canvas'].text = JSON.stringify(all);
      await plugin.openSubjectsCanvas();
      const again = JSON.parse(vault.files['Subjects/Subjects.canvas'].text);
      const groups = again.nodes.filter((n) => n.type === 'group');
      return {
        files: Object.keys(vault.files).filter((p) => p.endsWith('.canvas')), open: open.slice(),
        pages: groups.map((n) => [n.label, n.width, n.height >= 900]),
        rs: again.nodes.filter((n) => n.id.startsWith('lp-page-3')).map((n) => n.text || ''),
        kept: again.nodes.filter((n) => !n.id.startsWith('lp-')).map((n) => n.id), edges: again.edges.map((e) => e.id),
        overlap: groups.some((a, i) => groups.some((b, j) => i !== j && a.x < b.x + b.width && b.x < a.x + a.width)),
      };
    });
    assert.deepEqual(r.files, ['Subjects/Subjects.canvas'], 'one canvas, in the subjects folder');
    assert.deepEqual(r.open, ['Subjects/Subjects.canvas', 'Subjects/Subjects.canvas']);
    assert.deepEqual(r.pages, [['Chemistry Higher Tier', 640, true], ['English', 640, true], ['History', 640, true], ['RS', 640, true]], 'a page for each subject');
    assert.equal(r.overlap, false, 'side by side');
    assert.deepEqual(r.rs, ['', '# [[Subjects/RS/RS|RS]]', '## Beginning of Life\n- [[Subjects/RS/Beginning of Life/Abortion|Abortion]]\n- [[Subjects/RS/Beginning of Life/IVF|IVF]]', '## End of Life\n- [[Subjects/RS/End of Life/Euthanasia|Euthanasia]]', '## Other notes\n- [[Subjects/RS/Plan|Plan]]']);
    assert.deepEqual(r.kept, ['mine'], 'your own card kept');
    assert.deepEqual(r.edges, ['e1'], 'its line to a page kept (one to a card no longer there, not)');
  } finally {
    await context.close();
  }
});

test('New note in a topic: the Cornell template, today\'s date, opened; the study vault: the subjects chosen, no example note; an old example note taken away unless changed', async () => {
  const { page, context } = await open();
  try {
    const r = await page.evaluate(async () => {
      const plugin = window.plugin, { vault, open } = window.made;
      const f = await plugin.newNoteIn('Subjects/RS/End of Life');
      const f2 = await plugin.newNoteIn('Subjects/RS/End of Life');
      const out = { note: f.path, note2: f2.path, text: vault.files[f.path].text, open: open.slice() };
      // the study vault
      const v2 = window.makeVault(plugin, {});
      v2.vault.createFolder = async (p) => { v2.vault.files[p + '/.folder'] = { path: p + '/.folder', text: '' }; };
      plugin.showCardPanel = async () => {};
      await plugin.makeStudyVault(false, ['English', 'History', 'Science']);
      out.vault = Object.keys(v2.vault.files).sort();
      // an example note from an earlier version: as it was made (taken away), changed (kept)
      const P = window.plugin.constructor;
      const v3 = window.makeVault(plugin, { 'Subjects/Example/Beginning of Life (example).md': P.EXAMPLE_NOTE });
      out.removed = [await plugin.removeExample(), Object.keys(v3.vault.files)];
      const v4 = window.makeVault(plugin, { 'Subjects/Example/Beginning of Life (example).md': P.EXAMPLE_NOTE + '\nmy own line' });
      out.changed = [await plugin.removeExample(), Object.keys(v4.vault.files)];
      return out;
    });
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    assert.equal(r.note, `Subjects/RS/End of Life/${today} New note.md`);
    assert.equal(r.note2, `Subjects/RS/End of Life/${today} New note 2.md`, 'never over one there');
    assert.match(r.text, new RegExp(`^---\\ncssclasses:\\n  - lined-paper\\n  - cornell\\ndate: ${today}\\n---\\n# ${today} New note\\n`));
    assert.deepEqual(r.open, [r.note, r.note2]);
    for (const s of ['English', 'History', 'Science']) assert.ok(r.vault.includes(`Subjects/${s}/.folder`), s);
    assert.ok(!r.vault.some((p) => /Example|example/.test(p)), 'no example note: ' + r.vault.join(', '));
    assert.deepEqual(r.removed, [true, []], 'the example, as it was made: taken away');
    assert.deepEqual(r.changed, [false, ['Subjects/Example/Beginning of Life (example).md']], 'changed: yours, kept');
  } finally {
    await context.close();
  }
});

test('the subjects folder found however it is written or wherever it is; none: the vault\'s own folders; never an empty pane', async () => {
  const { page, context } = await open();
  try {
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const host = document.createElement('div');
      document.body.appendChild(host);
      const sections = () => [...host.querySelectorAll('.nav-files-container > div > .nav-folder > .nav-folder-title')].map((t) => t.dataset.path);
      const out = {};
      window.makeVault(plugin, { 'subjects/English/Act 1.md': '', 'Home.md': '' });
      plugin.drawSubjects(host, {}); out.lower = sections();
      window.makeVault(plugin, { 'School/Subjects/History/Berlin.md': '', 'School/Other/x.md': '', 'Archive/Subjects/Old/y.md': '' });
      plugin.drawSubjects(host, {}); out.nested = sections();
      window.makeVault(plugin, { 'English/Macbeth/Act 1.md': '', 'Science/Cells.md': '', 'Definitions/Foetus.md': '', 'Templates/Cornell note.md': '', 'Home.md': '' });
      plugin.drawSubjects(host, {}); out.top = sections();
      out.topFiles = [...host.querySelectorAll('.nav-files-container > div > .nav-file')].length;
      const was = plugin.vaultEntries;
      plugin.vaultEntries = () => { throw new Error('broken'); };
      plugin.drawSubjects(host, {}); out.error = host.textContent;
      plugin.vaultEntries = was;
      return out;
    });
    assert.deepEqual(r.lower, ['subjects/English'], 'subjects, in small letters');
    assert.deepEqual(r.nested, ['School/Subjects/History'], 'School/Subjects, the one nearest the top');
    assert.deepEqual(r.top, ['English', 'Science'], 'no subjects folder: the vault\'s folders, not Definitions or Templates');
    assert.equal(r.topFiles, 0, 'not the notes at the top (Home)');
    assert.match(r.error, /Subjects could not be shown: broken/);
  } finally {
    await context.close();
  }
});

test('a folder\'s arrow in the colour chosen for it: one of the theme\'s, any colour, or the theme\'s again; kept when the folder is renamed', async () => {
  const { page, context } = await open();
  try {
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const host = document.createElement('div');
      document.body.appendChild(host);
      const redraw = () => plugin.drawSubjects(host, {});
      const arrow = (p) => { const a = host.querySelector(`.nav-folder-title[data-path="${p}"] .nav-folder-collapse-indicator`); return [a.classList.contains('lp-arrow'), a.style.getPropertyValue('--lp-arrow')]; };
      redraw();
      const out = { before: arrow('Subjects/RS') };
      plugin.askArrowColour({ path: 'Subjects/RS', name: 'RS' }, redraw);
      const modal = document.querySelector('.modal');
      out.swatches = [...modal.querySelectorAll('.lp-arrow-swatch')].map((b) => b.title);
      modal.querySelector('.lp-arrow-swatch[title="green"]').click();
      out.green = arrow('Subjects/RS');
      out.computed = getComputedStyle(host.querySelector('.nav-folder-title[data-path="Subjects/RS"] .nav-folder-collapse-indicator')).color;
      out.other = arrow('Subjects/English');
      plugin.askArrowColour({ path: 'Subjects/RS/End of Life', name: 'End of Life' }, redraw);
      const pick = document.querySelector('.modal input[type="color"]');
      pick.value = '#ff8800'; pick.dispatchEvent(new Event('change'));
      out.custom = arrow('Subjects/RS/End of Life');
      plugin.renameArrowColours({ path: 'Subjects/Religion' }, 'Subjects/RS');
      out.renamed = { ...plugin.settings._arrowColours };
      plugin.askArrowColour({ path: 'Subjects/Religion', name: 'Religion' }, redraw);
      [...document.querySelectorAll('.modal button')].find((b) => b.textContent === 'The theme\'s colour').click();
      out.reset = { ...plugin.settings._arrowColours };
      return out;
    });
    assert.deepEqual(r.before, [false, ''], 'the theme\'s colour until one is chosen');
    assert.deepEqual(r.swatches, ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink'], 'the theme\'s colours');
    assert.deepEqual(r.green, [true, 'var(--color-green)']);
    assert.notEqual(r.computed, '', 'drawn in it');
    assert.deepEqual(r.other, [false, ''], 'only that folder');
    assert.deepEqual(r.custom, [true, '#ff8800'], 'any colour');
    assert.deepEqual(r.renamed, { 'Subjects/Religion': 'var(--color-green)', 'Subjects/Religion/End of Life': '#ff8800' }, 'moved with the folder (and the folders in it)');
    assert.deepEqual(r.reset, { 'Subjects/Religion/End of Life': '#ff8800' }, 'the theme\'s colour again');
  } finally {
    await context.close();
  }
});

test('the subjects canvas is the master of the colours: a page\'s colour changed there is its folder\'s arrow colour, and Arrow colour changes the page', async () => {
  const { page, context } = await open();
  try {
    const r = await page.evaluate(async () => {
      const plugin = window.plugin, { vault } = window.made;
      const P = plugin.constructor;
      const host = document.createElement('div');
      document.body.appendChild(host);
      plugin.app.workspace.getLeavesOfType = (t) => (t === 'lp-subjects' ? [{ view: { draw: () => plugin.drawSubjects(host, {}) } }] : []);
      const arrow = (p) => { const a = host.querySelector(`.nav-folder-title[data-path="${p}"] .nav-folder-collapse-indicator`); return a.style.getPropertyValue('--lp-arrow'); };
      const groups = () => Object.fromEntries(JSON.parse(vault.files['Subjects/Subjects.canvas'].text).nodes.filter((n) => n.type === 'group').map((n) => [n.label, n.color]));
      plugin.drawSubjects(host, {});
      const out = {};
      await plugin.openSubjectsCanvas();
      out.first = groups();
      out.untouched = await plugin.canvasColoursChanged(vault.files['Subjects/Subjects.canvas']);
      // on the canvas: English's page to green (preset 4), History's to a colour of its own
      const edit = (f) => { const d = JSON.parse(vault.files['Subjects/Subjects.canvas'].text); d.nodes.forEach(f); vault.files['Subjects/Subjects.canvas'].text = JSON.stringify(d); };
      edit((n) => { if (n.label === 'English') n.color = '4'; if (n.label === 'History') n.color = '#123456'; });
      out.changed = await plugin.canvasColoursChanged(vault.files['Subjects/Subjects.canvas']);
      out.arrows = { English: arrow('Subjects/English'), History: arrow('Subjects/History'), RS: arrow('Subjects/RS') };
      // a page's colour taken off: its arrow the theme's again
      edit((n) => { if (n.label === 'History') delete n.color; });
      await plugin.canvasColoursChanged(vault.files['Subjects/Subjects.canvas']);
      out.cleared = arrow('Subjects/History');
      // Arrow colour on RS: its page follows
      plugin.askArrowColour({ path: 'Subjects/RS', name: 'RS' }, () => plugin.drawSubjects(host, {}));
      document.querySelector('.modal .lp-arrow-swatch[title="purple"]').click();
      await new Promise((ok) => setTimeout(ok, 50));
      out.after = groups();
      // (another canvas: not the subjects' one)
      out.other = await plugin.canvasColoursChanged({ path: 'Subjects/RS/RS.canvas' });
      out.convert = [P.arrowOfCanvas('1'), P.arrowOfCanvas('6'), P.arrowOfCanvas('#abcdef'), P.arrowOfCanvas(undefined), P.canvasOfArrow('var(--color-cyan)'), P.canvasOfArrow('#00ff00')];
      return out;
    });
    assert.deepEqual(r.first, { 'Chemistry Higher Tier': '1', English: '2', History: '3', RS: '4' }, 'first: the theme\'s colours in turn');
    assert.equal(r.untouched, false, 'nothing changed on the canvas: no colour changed');
    assert.equal(r.changed, true);
    assert.deepEqual(r.arrows, { English: 'var(--color-green)', History: '#123456', RS: '' }, 'the pages changed give their colour to their arrows, only theirs');
    assert.equal(r.cleared, '', 'a colour taken off: the theme\'s again');
    assert.equal(r.after.RS, '6', 'Arrow colour purple: RS\'s page purple');
    assert.equal(r.after.English, '4', 'the others as they were');
    assert.equal(r.other, false);
    assert.deepEqual(r.convert, ['var(--color-red)', 'var(--color-purple)', '#abcdef', '', '5', '#00ff00']);
  } finally {
    await context.close();
  }
});

test('contents pages: one in each subject (its topics, their notes in date order, questions), the master over them; a note of yours never written over; kept up to date', async () => {
  const { page, context } = await openReading({ name: 'contents', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const cue = (q) => `>> [!cue]\n>> ${q}\n>\n>> [!notes]\n>> notes\n`;
      const { vault } = window.makeVault(plugin, {
        'Subjects/RS/Beginning of Life/2026-11-19 Abortion.md': cue('Why?') + '\n' + cue('When?'),
        'Subjects/RS/Beginning of Life/2026-11-12 IVF.md': cue('What is IVF?'),
        'Subjects/RS/Beginning of Life/Characters/Sanctity.md': '---\ndate: 2026-11-01\n---\n# x',
        'Subjects/RS/Plan.md': '# plan',
        'Subjects/English/English.md': 'my own English page',
        'Subjects/English/Macbeth/Act 1.md': '# a',
        'Home.md': '',
      });
      vault.files['Subjects/RS/Plan.md'].stat = { mtime: Date.now() };
      vault.files['Subjects/English/Macbeth/Act 1.md'].stat = { mtime: Date.now() - 86400000 };
      const entries = plugin.vaultEntries.bind(plugin);
      plugin.vaultEntries = () => entries().concat([{ path: 'Subjects/RS/Beginning of Life/Timeline.pdf', folder: false }]);
      const master = await plugin.writeSubjectContents();
      const out = { master, files: Object.keys(vault.files).sort(), rs: vault.files['Subjects/RS/RS.md'].text, en: vault.files['Subjects/English/English contents.md'].text, mine: vault.files['Subjects/English/English.md'].text, top: vault.files['Subjects/Subjects.md'].text };
      // made again: nothing changes, nothing written (and its own pages not listed in themselves)
      let writes = 0; const mod = vault.modify; vault.modify = async (...a) => { writes++; return mod(...a); };
      await plugin.writeSubjectContents();
      out.again = writes;
      // a new note: the subject's page and the master change
      await vault.create('Subjects/RS/Beginning of Life/2026-11-26 Embryo.md', '# e');
      await plugin.writeSubjectContents();
      out.added = /Embryo/.test(vault.files['Subjects/RS/RS.md'].text) && /\| \[\[Subjects\/RS\/RS\\\|RS\]\] \| 1 \| 5 \|/.test(vault.files['Subjects/Subjects.md'].text);
      // the canvas: each subject's title links its contents page; the contents pages are not among its notes
      await plugin.openSubjectsCanvas(true);
      const canvas = JSON.parse(vault.files['Subjects/Subjects.canvas'].text);
      out.canvas = canvas.nodes.filter((n) => /-title$/.test(n.id)).map((n) => n.text);
      out.canvasOwn = /RS\/RS\||English contents|Subjects\/Subjects\|/.test(canvas.nodes.filter((n) => /-box-/.test(n.id)).map((n) => n.text).join('\n'));
      // what is kept up to date: changes in the subjects folder, not elsewhere or its own pages
      let n = 0; const was = window.setTimeout; window.setTimeout = (f, ms) => { n++; return 0; };
      let reads = 0; const pe = plugin.schedulePageEdit; plugin.schedulePageEdit = () => { reads++; };
      plugin.scheduleSubjects('Home.md'); plugin.scheduleSubjects('Subjects/RS/RS.md'); out.ignored = n; out.reads = reads;
      plugin.schedulePageEdit = pe;
      plugin.scheduleSubjects('Subjects/RS/Plan.md'); plugin.scheduleSubjects(); out.scheduled = n;
      window.setTimeout = was;
      return out;
    });
    assert.equal(r.master, 'Subjects/Subjects.md');
    assert.equal(r.mine, 'my own English page', 'a note of yours with the name: never written over');
    assert.equal(r.rs, `---
format: contents
---
[[Subjects/Subjects|↑ Subjects]] · 1 topic · 4 notes · 3 questions

## Beginning of Life

- [[Subjects/RS/Beginning of Life/2026-11-12 IVF|2026-11-12 IVF]] · 2026-11-12 · 1 question
- [[Subjects/RS/Beginning of Life/2026-11-19 Abortion|2026-11-19 Abortion]] · 2026-11-19 · 2 questions
- [[Subjects/RS/Beginning of Life/Timeline.pdf|Timeline]] · PDF

### Characters

- [[Subjects/RS/Beginning of Life/Characters/Sanctity|Sanctity]] · 2026-11-01

## Not in a topic yet

- [[Subjects/RS/Plan|Plan]]
`);
    assert.equal(r.en, '---\nformat: contents\n---\n# English\n\n[[Subjects/Subjects|↑ Subjects]] · 1 topic · 2 notes\n\n## Macbeth\n\n- [[Subjects/English/Macbeth/Act 1|Act 1]]\n\n## Not in a topic yet\n\n- [[Subjects/English/English|English]]\n', 'beside your own English page (listed, as yours), as "English contents"');
    assert.equal(r.top, `---
format: contents
---
2 subjects · 6 notes

| Subject | Topics | Notes | Questions | Last written |
| --- | --- | --- | --- | --- |
| [[Subjects/English/English contents\\|English]] | 1 | 2 | 0 | ${new Date(Date.now() - 86400000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)} |
| [[Subjects/RS/RS\\|RS]] | 1 | 4 | 3 | ${new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)} |

## English

- Macbeth (1)

## RS

- Beginning of Life (3)
  - Characters (1)

## Written last

- [[Subjects/RS/Plan|Plan]] · RS · ${new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
- [[Subjects/English/Macbeth/Act 1|Act 1]] · English › Macbeth · ${new Date(Date.now() - 86400000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
`);
    assert.equal(r.again, 0, 'made again with nothing changed: nothing written');
    assert.ok(r.added, 'a new note: on its subject\'s page and in the master');
    assert.deepEqual(r.canvas, ['# [[Subjects/English/English contents|English]]', '# [[Subjects/RS/RS|RS]]'], 'the canvas titles link the contents pages');
    assert.equal(r.canvasOwn, false, 'the contents pages are not listed as notes');
    assert.equal(r.ignored, 0, 'not made again for a change outside the subjects, or to its own pages');
    assert.equal(r.reads, 1, 'its own page changed: read for names typed on it');
    assert.equal(r.scheduled, 2, 'for a change in the subjects, or a setting');
  } finally {
    await context.close();
  }
});

test('a folder\'s title: "Unit 1" shown as "Unit 1 - Born a Crime" on the contents pages and the canvas; given in Subjects (Title) or on the canvas; kept when the folder is renamed', async () => {
  const { page, context } = await openReading({ name: 'titles', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, {
        'Subjects/English/Unit 1/Chapter 1.md': '# a', 'Subjects/English/Unit 2/Poem.md': '# b', 'Subjects/History/Cold War/Berlin.md': '# c',
      });
      const flush = async () => { await plugin.writeSubjectContents(); await plugin.openSubjectsCanvas(false); };
      let scheduled = 0; plugin.scheduleSubjects = () => { scheduled++; };
      const out = {};
      // in Subjects: Title on Unit 1
      plugin.askTitle({ path: 'Subjects/English/Unit 1', name: 'Unit 1' });
      const inp = document.querySelector('.modal input');
      inp.value = 'Born a Crime'; inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      out.titles1 = { ...plugin.settings._folderTitles };
      out.scheduled = scheduled;
      await plugin.openSubjectsCanvas(true);
      await flush();
      out.page = vault.files['Subjects/English/English.md'].text.split('\n').filter((l) => l.startsWith('## '));
      out.master = vault.files['Subjects/Subjects.md'].text.split('\n').filter((l) => /^- Unit/.test(l));
      const canvas = () => JSON.parse(vault.files['Subjects/Subjects.canvas'].text);
      out.cards = canvas().nodes.filter((n) => /-box-/.test(n.id)).map((n) => n.text.split('\n')[0]);
      // on the canvas: Unit 2's card heading typed, History's page renamed
      const edit = (f) => { const d = canvas(); d.nodes.forEach(f); vault.files['Subjects/Subjects.canvas'].text = JSON.stringify(d); };
      edit((n) => {
        if (n.type === 'text' && /^## Unit 2/.test(n.text)) n.text = n.text.replace(/^## Unit 2/, '## Unit 2: Poetry Anthology');
        if (n.type === 'group' && n.label === 'History') n.label = 'History - Modern World';
      });
      out.changed = await plugin.canvasColoursChanged(vault.files['Subjects/Subjects.canvas']);
      out.titles2 = { ...plugin.settings._folderTitles };
      await flush();
      out.after = canvas().nodes.filter((n) => n.type === 'group' || /-box-/.test(n.id)).map((n) => n.label || n.text.split('\n')[0]);
      out.again = await plugin.canvasColoursChanged(vault.files['Subjects/Subjects.canvas']);
      // a title taken off on the canvas: back to the folder's name
      edit((n) => { if (n.type === 'group' && n.label === 'History - Modern World') n.label = 'History'; });
      await plugin.canvasColoursChanged(vault.files['Subjects/Subjects.canvas']);
      out.titles3 = { ...plugin.settings._folderTitles };
      plugin.renameArrowColours({ path: 'Subjects/English/Unit 01' }, 'Subjects/English/Unit 1');
      out.renamed = { ...plugin.settings._folderTitles };
      return out;
    });
    assert.deepEqual(r.titles1, { 'Subjects/English/Unit 1': 'Born a Crime' });
    assert.equal(r.scheduled, 1, 'the pages made again');
    assert.deepEqual(r.page, ['## Unit 1 - Born a Crime', '## Unit 2'], 'the subject\'s contents page');
    assert.deepEqual(r.master, ['- Unit 1 - Born a Crime (1)', '- Unit 2 (1)'], 'the master');
    assert.deepEqual(r.cards, ['## Unit 1 - Born a Crime', '## Unit 2', '## Cold War'], 'the canvas');
    assert.equal(r.changed, true);
    assert.deepEqual(r.titles2, { 'Subjects/English/Unit 1': 'Born a Crime', 'Subjects/English/Unit 2': 'Poetry Anthology', 'Subjects/History': 'Modern World' }, 'typed on the canvas: a card\'s heading, a page\'s name');
    assert.deepEqual(r.after, ['English', '## Unit 1 - Born a Crime', '## Unit 2 - Poetry Anthology', 'History - Modern World', '## Cold War'], 'the canvas made again with them');
    assert.equal(r.again, false, 'nothing more to take');
    assert.deepEqual(r.titles3, { 'Subjects/English/Unit 1': 'Born a Crime', 'Subjects/English/Unit 2': 'Poetry Anthology' });
    assert.deepEqual(r.renamed, { 'Subjects/English/Unit 01': 'Born a Crime', 'Subjects/English/Unit 2': 'Poetry Anthology' }, 'kept when the folder is renamed');
  } finally {
    await context.close();
  }
});

test('an empty folder stays closed in Subjects; a subject\'s units with no notes yet are listed on its contents page', async () => {
  const { page, context } = await openReading({ name: 'empty', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, {});
      plugin.vaultEntries = () => ['Subjects', 'Subjects/Science', 'Subjects/Science/Unit 1', 'Subjects/Science/Unit 2'].map((path) => ({ path, folder: true }));
      const host = document.createElement('div');
      document.body.appendChild(host);
      plugin.drawSubjects(host, {});
      const unit = () => host.querySelector('.nav-folder-title[data-path="Subjects/Science/Unit 1"]');
      const out = { closed: unit().parentElement.classList.contains('is-collapsed'), arrow: unit().querySelector('.collapse-icon').classList.contains('is-collapsed'), children: !!unit().parentElement.querySelector('.nav-folder-children') };
      unit().click();
      out.still = unit().parentElement.classList.contains('is-collapsed');
      await plugin.writeSubjectContents();
      out.page = vault.files['Subjects/Science/Science.md'].text;
      return out;
    });
    assert.deepEqual([r.closed, r.arrow, r.children, r.still], [true, true, false, true], 'closed, its arrow closed, no list under it, and a click does not open it onto nothing');
    assert.equal(r.page, '---\nformat: contents\n---\n[[Subjects/Subjects|↑ Subjects]] · 2 topics · 0 notes\n\n## Unit 1\n\n*No notes yet*\n\n## Unit 2\n\n*No notes yet*\n', 'its units listed, no heading repeating the page\'s name');
  } finally {
    await context.close();
  }
});

test('Subjects: hide a file or folder (and show it again); a folder showing only one of its folders (English: only Sem 1\'s units); the contents pages first', async () => {
  // (Obsidian's menu, as a list of its items: their titles, and a click on one)
  const src = SRC.replace('MarkdownView: class {},', `MarkdownView: class {}, Menu: class { constructor() { this.items = []; window.__menu = this; }
    addItem(f) { const it = { title: '', click: null, setTitle(t) { this.title = t; return this; }, setIcon() { return this; }, onClick(c) { this.click = c; return this; } }; f(it); this.items.push(it); return this; }
    addSeparator() { return this; } showAtMouseEvent() {} },`);
  const { page, context } = await openReading({ name: 'hide', cornell: true, blocks: [] }, { theme: 'theme-light', src });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      window.makeVault(plugin, {
        'Subjects/English/Sem 1/Unit 1/Chapter 1.md': '# a', 'Subjects/English/Sem 1/Unit 2/Poem.md': '# b', 'Subjects/English/Sem 2/Unit 3/Play.md': '# c',
        'Subjects/English/Reading list.md': '# r', 'Subjects/History/Cold War/Berlin.md': '# d',
      });
      plugin.app.workspace.trigger = () => {};
      await plugin.writeSubjectContents();
      const host = document.createElement('div');
      document.body.appendChild(host);
      plugin.drawSubjects(host, {});
      const list = (p) => { const t = host.querySelector(`.nav-folder-title[data-path="${p}"]`); return [...t.parentElement.querySelector(':scope > .nav-folder-children').children].slice(1).map((c) => c.querySelector('.tree-item-inner').textContent); };
      const menu = (p) => { host.querySelector(`[data-path="${p}"]`).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })); return window.__menu.items; };
      const pick = (p, title) => menu(p).find((i) => i.title === title).click();
      const out = {};
      out.top = [...host.querySelectorAll('.nav-files-container > div > .tree-item')].map((c) => c.querySelector('.tree-item-inner').textContent);
      out.english = list('Subjects/English');
      out.menuSem1 = menu('Subjects/English/Sem 1').map((i) => i.title).filter((t) => /Show|Hide/.test(t));
      pick('Subjects/English/Sem 1', 'Show only Sem 1 in English');
      out.only = list('Subjects/English');
      out.menuUnit = menu('Subjects/English/Sem 1/Unit 1').map((i) => i.title).filter((t) => /Show|Hide/.test(t));
      pick('Subjects/English/Sem 1/Unit 1', 'Hide from Subjects');
      out.hidden = list('Subjects/English');
      out.eye = [...host.querySelectorAll('.nav-action-button')].map((b) => b.getAttribute('aria-label')).pop();
      host.querySelector('.nav-action-button[aria-label="Show hidden (1)"]').click();
      out.shown = [list('Subjects/English'), !!host.querySelector('.lp-hidden [data-path="Subjects/English/Sem 1/Unit 1"], .lp-hidden > [data-path="Subjects/English/Sem 1/Unit 1"]')];
      pick('Subjects/English/Sem 1/Unit 1', 'Show here again');
      pick('Subjects/English', 'Show all of English');
      out.all = list('Subjects/English');
      // a file hidden too, and the paths following a rename
      pick('Subjects/English/Reading list.md', 'Hide from Subjects');
      plugin.settings._only = { 'Subjects/English': 'Subjects/English/Sem 1' };
      plugin.renameArrowColours({ path: 'Subjects/Eng' }, 'Subjects/English');
      out.renamed = [plugin.settings._hidden, plugin.settings._only];
      return out;
    });
    assert.deepEqual(r.top, ['Subjects', 'English', 'History'], 'the master contents page first');
    assert.deepEqual(r.english, ['English', 'Sem 1', 'Sem 2', 'Reading list'], 'the subject\'s contents page first, then its folders, then the rest');
    assert.deepEqual(r.menuSem1, ['Show only Sem 1 in English', 'Hide from Subjects']);
    assert.deepEqual(r.only, ['English', 'Unit 1', 'Unit 2'], 'English with only Sem 1: its units in its place (its contents page still first)');
    assert.deepEqual(r.menuUnit, ['Show all of English', 'Hide from Subjects']);
    assert.deepEqual(r.hidden, ['English', 'Unit 2'], 'hidden: not listed');
    assert.equal(r.eye, 'Show hidden (1)');
    assert.deepEqual(r.shown, [['English', 'Unit 1', 'Unit 2'], true], 'Show hidden: listed, faded');
    assert.deepEqual(r.all, ['English', 'Sem 1', 'Sem 2', 'Reading list'], 'shown again, and all of English');
    assert.deepEqual(r.renamed, [['Subjects/Eng/Reading list.md'], { 'Subjects/Eng': 'Subjects/Eng/Sem 1' }], 'kept when the folder is renamed');
  } finally {
    await context.close();
  }
});

test('a contents page edited by you: a unit\'s heading, or a subject\'s name in the master\'s table, is that folder\'s title; a renamed contents page is kept (never a second)', async () => {
  const { page, context } = await openReading({ name: 'edits', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, { 'Subjects/Science/Unit 1/Cells.md': '# a', 'Subjects/Science/Unit 2/Forces.md': '# b', 'Subjects/English/Unit 1/Act 1.md': '# c' });
      let scheduled = 0; plugin.scheduleSubjects = () => { scheduled++; };
      await plugin.writeSubjectContents();
      const out = {};
      // on Subjects/Science/Science: Unit 2's heading typed
      const sci = 'Subjects/Science/Science.md';
      vault.files[sci].text = vault.files[sci].text.replace('## Unit 2', '## Unit 2 - Forces and Motion');
      out.edited = await plugin.pageEdited(sci);
      out.titles = { ...plugin.settings._folderTitles };
      out.scheduled = scheduled;
      out.same = await plugin.pageEdited(sci);
      // on the master: English's name in the table
      const top = 'Subjects/Subjects.md';
      vault.files[top].text = vault.files[top].text.replace('\\|English]]', '\\|English - Year 10]]');
      await plugin.pageEdited(top);
      out.titles2 = { ...plugin.settings._folderTitles };
      await plugin.writeSubjectContents();
      out.page = vault.files[sci].text.split('\n').filter((l) => /^#/.test(l));
      out.english = vault.files['Subjects/English/English.md'].text.split('\n')[3];
      // the Science contents page renamed: kept, written to, no second one
      const f = vault.files[sci]; delete vault.files[sci]; f.path = 'Subjects/Science/Science Year 10.md'; f.basename = 'Science Year 10'; vault.files[f.path] = f;
      await plugin.writeSubjectContents();
      out.files = Object.keys(vault.files).filter((p) => p.startsWith('Subjects/Science/') && p.split('/').length === 3).sort();
      out.renamedPage = vault.files['Subjects/Science/Science Year 10.md'].text.split('\n')[3];
      return out;
    });
    assert.equal(r.edited, true);
    assert.deepEqual(r.titles, { 'Subjects/Science/Unit 2': 'Forces and Motion' }, 'a unit\'s heading typed: its title');
    assert.equal(r.scheduled, 1, 'everything made again');
    assert.equal(r.same, false, 'nothing more');
    assert.deepEqual(r.titles2, { 'Subjects/Science/Unit 2': 'Forces and Motion', 'Subjects/English': 'Year 10' }, 'a subject\'s name typed in the master\'s table');
    assert.deepEqual(r.page, ['## Unit 1', '## Unit 2 - Forces and Motion']);
    assert.equal(r.english, '# English - Year 10', 'the subject\'s own page says its title');
    assert.deepEqual(r.files, ['Subjects/Science/Science Year 10.md'], 'the renamed page kept; no second one made');
    assert.match(r.renamedPage, /^\[\[Subjects\/Subjects\|↑ Subjects\]\]|^# Science/, 'still written');
  } finally {
    await context.close();
  }
});

test('a semester shown (Sem 1): each subject its units only, without the semester\'s folder, in Subjects and on the master page; switched on the master page, by its links or its property, or in Settings', async () => {
  const { page, context } = await openReading({ name: 'sems', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, {
        'Subjects/English/Sem 1/Unit 1/Chapter 1.md': '# a', 'Subjects/English/Sem 1/Unit 2/Poem.md': '# b', 'Subjects/English/Sem 2/Unit 3/Play.md': '# c',
        'Subjects/History/Semester 1/Unit 1/Berlin.md': '# d', 'Subjects/Maths/Unit 1/Algebra.md': '# e', 'Subjects/Maths/Unit 2/Geometry.md': '# f',
      });
      const host = document.createElement('div');
      document.body.appendChild(host);
      plugin.app.workspace.getLeavesOfType = (t) => (t === 'lp-subjects' ? [{ view: { draw: () => plugin.drawSubjects(host, {}) } }] : []);
      const list = (p) => { const t = host.querySelector(`.nav-folder-title[data-path="${p}"]`); return [...t.parentElement.querySelector(':scope > .nav-folder-children').children].slice(1).map((c) => c.querySelector('.tree-item-inner').textContent); };
      const top = () => vault.files['Subjects/Subjects.md'].text;
      const out = {};
      await plugin.writeSubjectContents();
      plugin.drawSubjects(host, {});
      out.all = [top().split('\n').slice(0, 5), list('Subjects/English')];
      await plugin.setSubjectsShow('Sem 1');
      out.sem1 = [top(), list('Subjects/English'), list('Subjects/History'), list('Subjects/Maths')];
      // the master's property typed: Sem 2
      vault.files['Subjects/Subjects.md'].text = top().replace('show: Sem 1', 'show: Sem 2');
      await plugin.pageEdited('Subjects/Subjects.md');
      out.sem2 = [plugin.settings['subjects-show'], list('Subjects/English'), top().split('\n').filter((l) => /^(##|-|\*)/.test(l))];
      // All again (a link on the master page: Show: All)
      await plugin.setSubjectsShow('All');
      out.back = [plugin.settings['subjects-show'], list('Subjects/English'), /\| Subject \|/.test(top())];
      return out;
    });
    assert.deepEqual(r.all[0], ['---', 'format: contents', 'show: All', '---', 'Show: **All** · [Sem 1](obsidian://lined-paper-subjects?show=Sem%201) · [Sem 2](obsidian://lined-paper-subjects?show=Sem%202)'], 'the switch at the top of the master page');
    assert.deepEqual(r.all[1], ['English', 'Sem 1', 'Sem 2']);
    assert.equal(r.sem1[0], `---
format: contents
show: Sem 1
---
Show: [All](obsidian://lined-paper-subjects?show=) · **Sem 1** · [Sem 2](obsidian://lined-paper-subjects?show=Sem%202)

## [[Subjects/English/English|English]]

- Unit 1
- Unit 2

## [[Subjects/History/History|History]]

- Unit 1

## [[Subjects/Maths/Maths|Maths]]

- Unit 1
- Unit 2
`, 'only each subject and its units');
    assert.deepEqual(r.sem1.slice(1), [['English', 'Unit 1', 'Unit 2'], ['History', 'Unit 1'], ['Maths', 'Unit 1', 'Unit 2']], 'Subjects: the semester\'s units, no semester folders (Semester 1 is Sem 1; a subject without semesters as it is)');
    assert.deepEqual(r.sem2.slice(0, 2), ['Sem 2', ['English', 'Unit 3']], 'the master\'s property switches it');
    assert.deepEqual(r.back, [undefined, ['English', 'Sem 1', 'Sem 2'], true], 'All: everything again');
  } finally {
    await context.close();
  }
});

test('everything shows the same: the semester shown, a folder shown only, and what is hidden, on the contents pages and the canvas as in Subjects; a change remakes them all', async () => {
  const { page, context } = await openReading({ name: 'sync', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, {
        'Subjects/English/Sem 1/Unit 1/Chapter 1.md': '# a', 'Subjects/English/Sem 1/Unit 2/Poem.md': '# b', 'Subjects/English/Sem 2/Unit 3/Play.md': '# c',
        'Subjects/Maths/Unit 1/Algebra.md': '# d', 'Subjects/Maths/Unit 2/Geometry.md': '# e',
      });
      const heads = (p) => vault.files[p].text.split('\n').filter((l) => /^## /.test(l));
      const cards = () => JSON.parse(vault.files['Subjects/Subjects.canvas'].text).nodes.filter((n) => /-box-/.test(n.id)).map((n) => n.text.split('\n')[0]);
      const out = {};
      await plugin.writeSubjectContents(); await plugin.openSubjectsCanvas(false) || await plugin.openSubjectsCanvas(true);
      out.all = [heads('Subjects/English/English.md'), cards()];
      await plugin.setSubjectsShow('Sem 1');
      out.sem1 = [heads('Subjects/English/English.md'), vault.files['Subjects/English/English.md'].text.split('\n')[3], cards()];
      // a unit hidden: gone from the pages and the canvas too (once made again)
      plugin.settings._hidden = ['Subjects/Maths/Unit 2'];
      await plugin.writeSubjectContents(); await plugin.openSubjectsCanvas(false);
      out.hidden = [heads('Subjects/Maths/Maths.md'), cards(), /Unit 2/.test(vault.files['Subjects/Subjects.md'].text.split('## [[Subjects/Maths')[1])];
      // a title typed on the page of a unit shown in Sem 1: the right folder takes it
      const f = 'Subjects/English/English.md';
      vault.files[f].text = vault.files[f].text.replace('## Unit 2', '## Unit 2 - Poetry');
      await plugin.pageEdited(f);
      out.title = plugin.settings._folderTitles;
      return out;
    });
    assert.deepEqual(r.all, [['## Sem 1', '## Sem 2'], ['## Unit 1', '## Unit 2', '## Unit 3', '## Unit 1', '## Unit 2']], 'All: the semesters on the page; on the canvas, every unit a card (in its semester\'s box)');
    assert.deepEqual(r.sem1, [['## Unit 1', '## Unit 2'], '[[Subjects/Subjects|↑ Subjects]] · Sem 1 · 2 topics · 2 notes', ['## Unit 1', '## Unit 2', '## Unit 1', '## Unit 2']], 'Sem 1: its units on the subject\'s page and on the canvas, as in Subjects');
    assert.deepEqual(r.hidden, [['## Unit 1'], ['## Unit 1', '## Unit 2', '## Unit 1'], false], 'hidden: left out of the pages and the canvas');
    assert.deepEqual(r.title, { 'Subjects/English/Sem 1/Unit 2': 'Poetry' });
  } finally {
    await context.close();
  }
});

test('a folder\'s folders in its colour, a little darker at each level down (the theme\'s rainbow colour, and a chosen arrow colour)', async () => {
  const { page, context } = await openReading({ name: 'shade', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      window.makeVault(plugin, { 'Subjects/English/Sem 1/Unit 1/Chapter 1.md': '# a', 'Subjects/History/Cold War/Cuba.md': '# b' });
      plugin.settings._arrowColours = { 'Subjects/English': '#c80000' };
      // (a theme's rainbow folders: a colour for each subject, as AnuPpuccin's --rainbow-folder-color)
      const st = document.createElement('style');
      st.textContent = '.nav-files-container > div > .nav-folder { --rainbow-folder-color: 200, 100, 50; }';
      document.head.appendChild(st);
      const host = document.createElement('div');
      document.body.appendChild(host);
      plugin.drawSubjects(host, {});
      const rain = (p) => getComputedStyle(host.querySelector(`[data-path="${p}"]`).parentElement).getPropertyValue('--rainbow-folder-color').trim();
      const arrow = (p) => getComputedStyle(host.querySelector(`[data-path="${p}"] .nav-folder-collapse-indicator`)).color;
      return { rain: ['Subjects/English', 'Subjects/English/Sem 1', 'Subjects/English/Sem 1/Unit 1', 'Subjects/History/Cold War'].map(rain), arrows: ['Subjects/English', 'Subjects/English/Sem 1', 'Subjects/English/Sem 1/Unit 1'].map(arrow), history: arrow('Subjects/History/Cold War') };
    });
    assert.deepEqual(r.rain, ['200, 100, 50', '172, 86, 43', '148, 74, 37', '172, 86, 43'], 'the subject\'s colour, darker at each level');
    assert.deepEqual(r.arrows, ['rgb(200, 0, 0)', 'rgb(172, 0, 0)', 'rgb(148, 0, 0)'], 'the arrow\'s colour too');
    assert.notEqual(r.history, 'rgb(172, 0, 0)', 'only under the folder it was chosen for');
  } finally {
    await context.close();
  }
});

test('All shown: a semester\'s units on its subject\'s page (### each, empty ones too), on the master and on the canvas, not "Nothing here yet"; a unit\'s title typed on its heading', async () => {
  const { page, context } = await openReading({ name: 'units', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, { 'Subjects/Science/Sem 1/Unit 2/Cells.md': '# a' });
      plugin.vaultEntries = () => ['Subjects', 'Subjects/Science', 'Subjects/Science/Sem 1', 'Subjects/Science/Sem 1/Unit 1', 'Subjects/Science/Sem 1/Unit 2', 'Subjects/Science/Sem 2', 'Subjects/Science/Sem 2/Unit 3']
        .map((path) => ({ path, folder: true })).concat([{ path: 'Subjects/Science/Sem 1/Unit 2/Cells.md', folder: false }]);
      await plugin.writeSubjectContents();
      await plugin.openSubjectsCanvas(true);
      const out = { page: vault.files['Subjects/Science/Science.md'].text, master: vault.files['Subjects/Subjects.md'].text.split('## Science')[1],
        cards: JSON.parse(vault.files['Subjects/Subjects.canvas'].text).nodes.filter((n) => /-box-/.test(n.id)).map((n) => n.text) };
      const nodes = JSON.parse(vault.files['Subjects/Subjects.canvas'].text).nodes, cardsN = nodes.filter((n) => /-box-/.test(n.id));
      const inside = (g, c) => c.x >= g.x && c.x + c.width <= g.x + g.width && c.y >= g.y && c.y + c.height <= g.y + g.height;
      out.boxes = nodes.filter((n) => /-sem-/.test(n.id)).map((g) => [g.label, cardsN.map((c, i) => (inside(g, c) ? i : -1)).filter((i) => i >= 0)]);
      out.widths = [...new Set(cardsN.map((c) => c.width))];
      // (on the canvas: a unit's card heading, and a semester box's name, typed)
      const d = JSON.parse(vault.files['Subjects/Subjects.canvas'].text);
      for (const n of d.nodes) { if (n.text === '## Unit 3\n*Nothing here yet*') n.text = '## Unit 3 - Space\n*Nothing here yet*'; if (n.label === 'Sem 2') n.label = 'Sem 2 - Physics'; }
      vault.files['Subjects/Subjects.canvas'].text = JSON.stringify(d);
      await plugin.canvasColoursChanged(vault.files['Subjects/Subjects.canvas']);
      out.canvasTitles = { ...plugin.settings._folderTitles };
      await plugin.writeSubjectContents();   // (as a moment after the canvas changed: the pages follow)
      const f = 'Subjects/Science/Science.md';
      vault.files[f].text = vault.files[f].text.replace('### Unit 1', '### Unit 1 - Biology');
      await plugin.pageEdited(f);
      out.title = plugin.settings._folderTitles;
      return out;
    });
    assert.equal(r.page, `---
format: contents
---
[[Subjects/Subjects|↑ Subjects]] · 2 topics · 1 note

## Sem 1

### Unit 1

*No notes yet*

### Unit 2

- [[Subjects/Science/Sem 1/Unit 2/Cells|Cells]]

## Sem 2

### Unit 3

*No notes yet*
`, 'each semester with its units, empty ones too');
    assert.equal(r.master, '\n\n- Sem 1 (1)\n  - Unit 1 (0)\n  - Unit 2 (1)\n- Sem 2 (0)\n  - Unit 3 (0)\n', 'the master: the semesters with their units');
    assert.deepEqual(r.cards, ['## Unit 1\n*Nothing here yet*', '## Unit 2\n- [[Subjects/Science/Sem 1/Unit 2/Cells|Cells]]', '## Unit 3\n*Nothing here yet*'], 'the canvas: every unit a card of its own, as big as any other');
    assert.deepEqual(r.boxes, [['Sem 1', [0, 1]], ['Sem 2', [2]]], 'each semester a box named after it, its units\' cards inside it');
    assert.deepEqual(r.widths, [560], 'all the same size');
    assert.deepEqual(r.canvasTitles, { 'Subjects/Science/Sem 2/Unit 3': 'Space', 'Subjects/Science/Sem 2': 'Physics' }, 'typed on the canvas: a unit\'s card, a semester\'s box');
    assert.deepEqual(r.title, { 'Subjects/Science/Sem 2/Unit 3': 'Space', 'Subjects/Science/Sem 2': 'Physics', 'Subjects/Science/Sem 1/Unit 1': 'Biology' }, 'a unit\'s title typed on its heading');
  } finally {
    await context.close();
  }
});

test('a contents page open in editing mode is not written under your cursor (no "modified externally"): it is written once you are no longer editing it', async () => {
  const { page, context } = await openReading({ name: 'editing', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, { 'Subjects/RS/Unit 1/Abortion.md': '# a' });
      await plugin.writeSubjectContents();
      const p = 'Subjects/RS/RS.md';
      let mode = 'source';
      plugin.app.workspace.getLeavesOfType = (t) => (t === 'markdown' ? [{ view: { file: { path: p }, getMode: () => mode } }] : []);
      await vault.create('Subjects/RS/Unit 1/IVF.md', '# b');
      await plugin.writeSubjectContents();
      const out = { editing: /IVF/.test(vault.files[p].text), waiting: plugin._pagesWaiting, master: /Unit 1 \(2\)/.test(vault.files['Subjects/Subjects.md'].text) };
      mode = 'preview';
      await plugin.writeSubjectContents();
      out.reading = /IVF/.test(vault.files[p].text);
      return out;
    });
    assert.deepEqual(r, { editing: false, waiting: true, master: true, reading: true }, 'held back while edited (the other pages written), then written');
  } finally {
    await context.close();
  }
});

test('a title on a canvas card gets no date (the date in a title bar is a note\'s, not a canvas\'s)', async () => {
  const { page, context } = await openReading({ name: 'canvasdate', cornell: true, blocks: [] }, { theme: 'theme-light' });
  try {
    const r = await page.evaluate(() => {
      const pp = window.__processors;
      // (a note printed before: its properties, with a date)
      const note = document.createElement('div'); note.innerHTML = '<h1>Lesson</h1>';
      pp.forEach((f) => f(note, { sourcePath: 'Lesson.md', frontmatter: { date: '2026-12-10' }, getSectionInfo: () => ({ text: '---\ndate: 2026-12-10\n---\n# Lesson', lineStart: 3, lineEnd: 3 }) }));
      // a card on the subjects canvas: # English
      const card = document.createElement('div'); card.innerHTML = '<h1>English</h1>';
      const node = document.createElement('div'); node.className = 'canvas-node'; node.appendChild(card); document.body.appendChild(node);
      pp.forEach((f) => f(card, { sourcePath: 'Subjects/Subjects.canvas', getSectionInfo: () => null }));
      return { note: note.querySelector('h1').textContent, card: card.querySelector('h1').textContent };
    });
    assert.match(r.note, /Lesson.*2026|Lesson.*Dec/, 'a note\'s title: its date');
    assert.equal(r.card, 'English', 'a canvas card\'s title: no date');
  } finally {
    await context.close();
  }
});

test('Alt+F with text selected: that text is the word; the definition goes where it was, never on a new line (a link reading as it, or embedded on a line of its own)', async () => {
  // (Obsidian's Setting rows, enough for the box: a text field, a button)
  const src = SRC.replace('MarkdownView: class {},', `MarkdownView: class {}, Setting: class { constructor(el) { this.el = el.appendChild(document.createElement('div')); }
    setName() { return this; } setDesc() { return this; }
    addText(f) { const i = this.el.appendChild(document.createElement('input')); const t = { inputEl: i, setPlaceholder() { return t; }, setValue(v) { i.value = v; return t; }, onChange(c) { i.addEventListener('input', () => c(i.value)); return t; } }; f(t); return this; }
    addTextArea(f) { return this.addText(f); }
    addButton(f) { const b = this.el.appendChild(document.createElement('button')); const o = { setButtonText(x) { b.textContent = x; return o; }, setCta() { return o; }, onClick(c) { b.addEventListener('click', c); return o; } }; f(o); return this; } },`);
  const { page, context } = await openReading({ name: 'altf', cornell: true, blocks: [] }, { theme: 'theme-light', src });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      window.makeVault(plugin, {});
      plugin.blockKnown = async () => {};
      const run = async (text, from, to, kind = 'def') => {
        const ed = window.makeEditor(text, from, to);
        plugin.app.workspace.activeEditor = { editor: ed };
        document.querySelectorAll('.modal').forEach((m) => m.remove());
        plugin.newFormatNote(kind);
        const modal = document.querySelector('.modal');
        const first = [...modal.querySelectorAll('input')].map((i) => i.value).filter(Boolean)[0] || '';
        modal.querySelector('button').click();
        await new Promise((ok) => setTimeout(ok, 50));
        return [first, ed.text];
      };
      return {
        word: await run('>> - Some couples use IVF to have a child', { line: 0, ch: 22 }, { line: 0, ch: 25 }),
        line: await run('>> Embryo', { line: 0, ch: 3 }, { line: 0, ch: 9 }),
        empty: await run('>> ', { line: 0, ch: 3 }),
        quote: await run('The foetus is not yet a person', { line: 0, ch: 0 }, { line: 0, ch: 30 }, 'quote'),
      };
    });
    assert.deepEqual(r.word, ['IVF', '>> - Some couples use [[IVF#^def|IVF]] to have a child'], 'a word in a sentence: the word in the box; a link reading as it, in its place');
    assert.deepEqual(r.line, ['Embryo', '>> ![[embryo#^def]]'], 'a line of its own selected: embedded on that line');
    assert.equal(r.empty[1], '>> ', '(nothing typed for the word: nothing made)');
    assert.equal(r.quote[0], 'The foetus is not yet a person', 'Alt+O: the selected text is the quote');
  } finally {
    await context.close();
  }
});
