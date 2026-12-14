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
    assert.deepEqual(r.rs, ['', '# [[Subjects/RS/RS.base|RS]]', '## Beginning of Life\n- [[Subjects/RS/Beginning of Life/Abortion|Abortion]]\n- [[Subjects/RS/Beginning of Life/IVF|IVF]]', '## End of Life\n- [[Subjects/RS/End of Life/Euthanasia|Euthanasia]]', '## Other notes\n- [[Subjects/RS/Plan|Plan]]']);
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

test('the master page and a base for each subject: the base a live table of its notes (by unit, a view for each semester); an old contents page taken away (a note of yours kept); a base you changed left as it is', async () => {
  const { page, context } = await openReading({ name: 'bases', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const cue = (q) => `>> [!cue]\n>> ${q}\n>\n>> [!notes]\n>> notes\n`;
      const { vault } = window.makeVault(plugin, {
        'Subjects/RS/Sem 1/Unit 1/2026-11-19 Abortion.md': cue('Why?') + '\n' + cue('When?'),
        'Subjects/RS/Sem 2/Unit 3/IVF.md': cue('What is IVF?'),
        'Subjects/RS/Plan.md': '# plan',
        'Subjects/RS/RS.md': '---\nformat: contents\n---\nan old contents page',
        'Subjects/English/English.md': 'my own English page',
        'Subjects/English/Macbeth/Act 1.md': '# a',
        'Home.md': '',
      });
      let trashed = []; vault.trash = async (f) => { trashed.push(f.path); delete vault.files[f.path]; };
      vault.files['Subjects/RS/Plan.md'].stat = { mtime: Date.now() };
      plugin.settings._folderTitles = { 'Subjects/RS/Sem 1/Unit 1': 'Beginning of Life' };
      plugin.settings._hidden = ['Subjects/RS/Plan.md'];
      const master = await plugin.writeSubjectContents();
      const out = { master, trashed, mine: vault.files['Subjects/English/English.md'] && vault.files['Subjects/English/English.md'].text,
        base: vault.files['Subjects/RS/RS.base'].text, top: vault.files['Subjects/Subjects.md'].text, files: Object.keys(vault.files).filter((p) => p.endsWith('.base')).sort() };
      // made again: nothing changes, nothing written
      let writes = 0; const mod = vault.modify; vault.modify = async (...x) => { writes++; return mod(...x); };
      await plugin.writeSubjectContents();
      out.again = writes;
      // a base changed in Obsidian (a column added): left as it is
      vault.files['Subjects/RS/RS.base'].text += '# mine\n';
      plugin.settings._folderTitles['Subjects/RS/Sem 2/Unit 3'] = 'IVF';
      await plugin.writeSubjectContents();
      out.kept = /# mine/.test(vault.files['Subjects/RS/RS.base'].text);
      // Sem 2 shown: the English base (not changed by you) opens on... no semesters: All; RS's left alone
      await plugin.setSubjectsShow('Sem 2');
      out.englishViews = (vault.files['Subjects/English/English.base'].text.match(/name: "[^"]+"/g) || []);
      return out;
    });
    assert.equal(r.master, 'Subjects/Subjects.md');
    assert.deepEqual(r.trashed, ['Subjects/RS/RS.md'], 'the old contents page taken away');
    assert.equal(r.mine, 'my own English page', 'a note of yours with the name: kept');
    assert.deepEqual(r.files, ['Subjects/English/English.base', 'Subjects/RS/RS.base'], 'a base in each subject');
    assert.match(r.base, /^filters:\n  and:\n    - file.inFolder\("Subjects\/RS"\)\n    - file.ext == "md"\n    - not:\n        - "file.path == \\"Subjects\/RS\/Plan.md\\""\n/, 'its notes, what is hidden left out');
    assert.match(r.base, /file\.inFolder\(\\"Subjects\/RS\/Sem 1\/Unit 1\\"\), \\"Sem 1 › Unit 1 - Beginning of Life\\"/, 'a unit with its semester and its title');
    assert.deepEqual(r.base.match(/name: "[^"]+"/g), ['name: "All"', 'name: "Sem 1"', 'name: "Sem 2"', 'name: "Written lately"'], 'a view for all, each semester, and the notes written lately');
    assert.match(r.base, /    groupBy:\n      property: formula.unit\n/, 'grouped by unit');
    assert.match(r.top, /\| \[\[Subjects\/RS\/RS.base\\\|RS\]\] \| 2 \| 2 \| 3 \|/, 'the master links each subject\'s base');
    assert.equal(r.again, 0, 'nothing written when nothing changed');
    assert.equal(r.kept, true, 'a base you changed: left as you made it');
    assert.deepEqual(r.englishViews, ['name: "All"', 'name: "Written lately"']);
  } finally {
    await context.close();
  }
});

test('the design chosen with checkboxes (Settings → Subjects): what the master page, the canvas, the bases and the list show; never a date, notes in date order', async () => {
  const { page, context } = await openReading({ name: 'design', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, {
        'Subjects/RS/Sem 1/Unit 1/Abortion.md': '---\ndate: 2026-11-19\n---\n# Abortion',
        'Subjects/RS/Sem 1/Unit 2/Euthanasia.md': '# e',
        'Subjects/RS/Sem 2/Unit 3/IVF.md': '# i',
        'Home.md': '',
      });
      vault.files['Subjects/RS/Sem 1/Unit 1/Abortion.md'].stat = { mtime: Date.now() };
      const s = plugin.settings;
      await plugin.writeSubjectContents();
      const out = { all: vault.files['Subjects/Subjects.md'].text, base: vault.files['Subjects/RS/RS.base'].text };
      await plugin.openSubjectsCanvas(true);
      out.canvas = JSON.parse(vault.files['Subjects/Subjects.canvas'].text).nodes;
      // everything off
      for (const k of ['sj-switch', 'sj-summary', 'sj-table-counts', 'sj-units', 'sj-recent', 'sj-cv-title', 'sj-cv-notes', 'sj-cv-sems', 'sj-base-sems', 'sj-base-recent', 'sj-list-first']) s[k] = false;
      await plugin.writeSubjectContents();
      out.few = vault.files['Subjects/Subjects.md'].text;
      out.base2 = vault.files['Subjects/RS/RS.base'].text;
      await plugin.openSubjectsCanvas(true);
      out.canvas2 = JSON.parse(vault.files['Subjects/Subjects.canvas'].text).nodes;
      out.list = plugin.subjectsTree(plugin.vaultEntries(), 'Subjects', { list: true }).children.find((c) => c.name === 'RS').children.map((c) => c.path.replace(/^.*\//, ''));
      s['sj-list-own'] = false;
      out.list2 = plugin.subjectsTree(plugin.vaultEntries(), 'Subjects', { list: true }).children.find((c) => c.name === 'RS').children.map((c) => c.path.replace(/^.*\//, ''));
      return out;
    });
    // all on (to start with): everything, but no date anywhere
    assert.match(r.all, /Show: /);
    assert.match(r.all, /\| Subject \| Topics \| Notes \| Questions \|\n/);
    assert.match(r.all, /## Written last\n\n- \[\[Subjects\/RS\/Sem 1\/Unit 1\/Abortion\|Abortion\]\] · RS › /);
    assert.doesNotMatch(r.all, /2026|Last written|Nov|Dec/, 'never a date on the master page');
    assert.doesNotMatch(r.base, / - note\.date\n| - file\.mtime\n|displayName: (Date|Last written)/, 'no date columns in a base');
    assert.match(r.base, /    sort:\n      - property: note.date\n        direction: ASC\n/, 'its notes in the order of their dates');
    assert.ok(r.canvas.some((n) => n.id === 'lp-page-0-title'), 'a title card');
    assert.ok(r.canvas.some((n) => n.type === 'group' && n.label === 'Sem 1'), 'a semester a box');
    // all off
    assert.doesNotMatch(r.few, /Show: |subjects · |Topics|## Written last|## RS/);
    assert.match(r.few, /\| Subject \|\n\| --- \|\n\| \[\[Subjects\/RS\/RS.base\\\|RS\]\] \|\n/, 'the table: the subjects only');
    assert.deepEqual(r.base2.match(/name: "[^"]+"/g), ['name: "All"'], 'All only');
    assert.ok(!r.canvas2.some((n) => n.id === 'lp-page-0-title'), 'no title card');
    assert.ok(!r.canvas2.some((n) => n.type === 'group' && n.label === 'Sem 1'), 'no semester box');
    assert.deepEqual(r.canvas2.filter((n) => n.type === 'text').map((n) => n.text), ['## Sem 1 › Unit 1', '## Sem 1 › Unit 2', '## Sem 2 › Unit 3'], 'the units one under the other, names only');
    assert.notEqual(r.list[0], 'RS.base', 'the base in its place, not first');
    assert.ok(r.list.includes('RS.base'));
    assert.ok(!r.list2.includes('RS.base'), 'the base left out of the list');
  } finally {
    await context.close();
  }
});

test('Note: move to a subject\'s unit: every folder of the subjects with its title (hidden ones left out); type a few letters, Enter: the note moved there (never over one)', async () => {
  const { page, context } = await openReading({ name: 'moveunit', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, {
        'Subjects/English/Sem 1/Unit 1/Act 1.md': '# a',
        'Subjects/English/Sem 2/Unit 3/Poem.md': '# p',
        'Subjects/Old/x.md': '# x',
        'Inbox/Act 1.md': '# new',
      });
      plugin.settings._folderTitles = { 'Subjects/English/Sem 1/Unit 1': 'Born a Crime' };
      plugin.settings._hidden = ['Subjects/Old'];
      const moved = [];
      plugin.app.fileManager = { renameFile: async (f, p) => { moved.push(p); } };
      const labels = plugin.subjectFolders().map((f) => f.label);
      const file = { path: 'Inbox/Act 1.md', name: 'Act 1.md', basename: 'Act 1', parent: { path: 'Inbox' } };
      const m = plugin.askUnit(file);
      const inp = document.querySelector('.modal input') || document.querySelector('input');
      inp.value = 'born';
      inp.dispatchEvent(new Event('input'));
      const shown = [...document.querySelectorAll('.lp-unit-list .suggestion-item')].map((d) => d.textContent);
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      for (let i = 0; i < 20 && !moved.length; i++) await new Promise((res) => setTimeout(res, 20));
      return { labels, shown, moved, m: !!m };
    });
    assert.deepEqual(r.labels, ['English', 'English › Sem 1', 'English › Sem 1 › Unit 1 - Born a Crime', 'English › Sem 2', 'English › Sem 2 › Unit 3']);
    assert.deepEqual(r.shown, ['English › Sem 1 › Unit 1 - Born a Crime'], 'the folders matching what is typed');
    assert.deepEqual(r.moved, ['Subjects/English/Sem 1/Unit 1/Act 1 2.md'], 'moved there; a note of that name there already: "Act 1 2"');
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
      out.page = (vault.files['Subjects/English/English.base'].text.match(/\\"Unit \d[^\\]*\\"/g) || []).map((x) => x.replace(/\\"/g, ''));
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
    assert.deepEqual(r.page, ['Unit 2', 'Unit 1 - Born a Crime'], 'the subject\'s base: its units, with their titles');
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

test('an empty folder stays closed in Subjects; a subject\'s units with no notes yet are listed on the master page', async () => {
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
      out.page = vault.files['Subjects/Subjects.md'].text.split('## Science')[1];
      return out;
    });
    assert.deepEqual([r.closed, r.arrow, r.children, r.still], [true, true, false, true], 'closed, its arrow closed, no list under it, and a click does not open it onto nothing');
    assert.equal(r.page, '\n\n- Unit 1 (0)\n- Unit 2 (0)\n', 'its units listed on the master, with no notes yet');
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

test('the master page edited by you: a subject\'s name typed in its table is that folder\'s title (everything follows); a renamed master page is kept (never a second)', async () => {
  const { page, context } = await openReading({ name: 'edits', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, { 'Subjects/Science/Unit 1/Cells.md': '# a', 'Subjects/English/Unit 1/Act 1.md': '# c' });
      let scheduled = 0; plugin.scheduleSubjects = () => { scheduled++; };
      await plugin.writeSubjectContents();
      const out = {};
      const top = 'Subjects/Subjects.md';
      vault.files[top].text = vault.files[top].text.replace('\\|English]]', '\\|English - Year 10]]');
      out.edited = await plugin.pageEdited(top);
      out.titles = { ...plugin.settings._folderTitles };
      out.scheduled = scheduled;
      out.same = await plugin.pageEdited(top);
      await plugin.writeSubjectContents();
      out.row = (vault.files[top].text.match(/^\| \[\[Subjects\/English[^\n]*/m) || [''])[0];
      // the master renamed: kept, written to, no second one
      const f = vault.files[top]; delete vault.files[top]; f.path = 'Subjects/My subjects.md'; f.basename = 'My subjects'; f.parent = { path: 'Subjects' }; vault.files[f.path] = f;
      await plugin.writeSubjectContents();
      out.files = Object.keys(vault.files).filter((p) => p.split('/').length === 2 && p.endsWith('.md')).sort();
      return out;
    });
    assert.equal(r.edited, true);
    assert.deepEqual(r.titles, { 'Subjects/English': 'Year 10' }, 'a subject\'s name typed in the master\'s table: its title');
    assert.equal(r.scheduled, 1, 'everything made again');
    assert.equal(r.same, false, 'nothing more');
    assert.match(r.row, /^\| \[\[Subjects\/English\/English.base\\\|English - Year 10\]\]/, 'the master says it');
    assert.deepEqual(r.files, ['Subjects/My subjects.md'], 'the renamed master kept; no second one made');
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

## [[Subjects/English/English.base|English]]

- Unit 1
- Unit 2

## [[Subjects/History/History.base|History]]

- Unit 1

## [[Subjects/Maths/Maths.base|Maths]]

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

test('everything shows the same: the semester shown, a folder shown only, and what is hidden, in the bases, the master and the canvas as in Subjects; a change remakes them all', async () => {
  const { page, context } = await openReading({ name: 'sync', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, {
        'Subjects/English/Sem 1/Unit 1/Chapter 1.md': '# a', 'Subjects/English/Sem 1/Unit 2/Poem.md': '# b', 'Subjects/English/Sem 2/Unit 3/Play.md': '# c',
        'Subjects/Maths/Unit 1/Algebra.md': '# d', 'Subjects/Maths/Unit 2/Geometry.md': '# e',
      });
      const views = (p) => (vault.files[p].text.match(/name: "[^"]+"/g) || []).map((x) => x.slice(7, -1));
      const cards = () => JSON.parse(vault.files['Subjects/Subjects.canvas'].text).nodes.filter((n) => /-box-/.test(n.id)).map((n) => n.text.split('\n')[0]);
      const out = {};
      await plugin.writeSubjectContents(); await plugin.openSubjectsCanvas(false) || await plugin.openSubjectsCanvas(true);
      out.all = [views('Subjects/English/English.base'), cards()];
      await plugin.setSubjectsShow('Sem 1');
      out.sem1 = [views('Subjects/English/English.base'), cards()];
      // a unit hidden: gone from the base, the master and the canvas too (once made again)
      plugin.settings._hidden = ['Subjects/Maths/Unit 2'];
      await plugin.writeSubjectContents(); await plugin.openSubjectsCanvas(false);
      out.hidden = [/not:\n        - file.inFolder\("Subjects\/Maths\/Unit 2"\)/.test(vault.files['Subjects/Maths/Maths.base'].text), cards(), /Unit 2/.test(vault.files['Subjects/Subjects.md'].text.split('## [[Subjects/Maths')[1])];
      return out;
    });
    assert.deepEqual(r.all, [['All', 'Sem 1', 'Sem 2', 'Written lately'], ['## Unit 1', '## Unit 2', '## Unit 3', '## Unit 1', '## Unit 2']], 'All: the base opens on all; on the canvas, every unit a card (in its semester\'s box)');
    assert.deepEqual(r.sem1, [['Sem 1', 'All', 'Sem 2', 'Written lately'], ['## Unit 1', '## Unit 2', '## Unit 1', '## Unit 2']], 'Sem 1: the base opens on Sem 1; the canvas its units, as in Subjects');
    assert.deepEqual(r.hidden, [true, ['## Unit 1', '## Unit 2', '## Unit 1'], false], 'hidden: left out of the base, the master and the canvas');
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

test('All shown: a semester\'s units on the master and on the canvas (empty ones too), not "Nothing here yet"; a unit\'s or a semester\'s title typed on the canvas', async () => {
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
      const out = { master: vault.files['Subjects/Subjects.md'].text.split('## Science')[1],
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
      return out;
    });
    assert.equal(r.master, '\n\n- Sem 1 (1)\n  - Unit 1 (0)\n  - Unit 2 (1)\n- Sem 2 (0)\n  - Unit 3 (0)\n', 'the master: the semesters with their units');
    assert.deepEqual(r.cards, ['## Unit 1\n*Nothing here yet*', '## Unit 2\n- [[Subjects/Science/Sem 1/Unit 2/Cells|Cells]]', '## Unit 3\n*Nothing here yet*'], 'the canvas: every unit a card of its own, as big as any other');
    assert.deepEqual(r.boxes, [['Sem 1', [0, 1]], ['Sem 2', [2]]], 'each semester a box named after it, its units\' cards inside it');
    assert.deepEqual(r.widths, [560], 'all the same size');
    assert.deepEqual(r.canvasTitles, { 'Subjects/Science/Sem 2/Unit 3': 'Space', 'Subjects/Science/Sem 2': 'Physics' }, 'typed on the canvas: a unit\'s card, a semester\'s box');
  } finally {
    await context.close();
  }
});

test('the master page open in editing mode is not written under your cursor (no "modified externally"): it is written once you are no longer editing it', async () => {
  const { page, context } = await openReading({ name: 'editing', cornell: true, blocks: [] }, { theme: 'theme-light', src: SRC });
  try {
    await page.evaluate(FAKES);
    const r = await page.evaluate(async () => {
      const plugin = window.plugin;
      const { vault } = window.makeVault(plugin, { 'Subjects/RS/Unit 1/Abortion.md': '# a' });
      await plugin.writeSubjectContents();
      const p = 'Subjects/Subjects.md';
      let mode = 'source';
      plugin.app.workspace.getLeavesOfType = (t) => (t === 'markdown' ? [{ view: { file: { path: p }, getMode: () => mode } }] : []);
      await vault.create('Subjects/RS/Unit 1/IVF.md', '# b');
      await plugin.writeSubjectContents();
      const out = { editing: /Unit 1 \(2\)/.test(vault.files[p].text), waiting: plugin._pagesWaiting };
      mode = 'preview';
      await plugin.writeSubjectContents();
      out.reading = /Unit 1 \(2\)/.test(vault.files[p].text);
      return out;
    });
    assert.deepEqual(r, { editing: false, waiting: true, reading: true }, 'held back while edited, then written');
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
      // (a card's title drawn before it is on the canvas, with no source: no properties of its own)
      const loose = document.createElement('div'); loose.innerHTML = '<h1>Science</h1>';
      pp.forEach((f) => f(loose, { sourcePath: '', getSectionInfo: () => null }));
      return { note: note.querySelector('h1').textContent, card: card.querySelector('h1').textContent, loose: loose.querySelector('h1').textContent };
    });
    assert.match(r.note, /Lesson.*2026|Lesson.*Dec/, 'a note\'s title: its date');
    assert.equal(r.card, 'English', 'a canvas card\'s title: no date');
    assert.equal(r.loose, 'Science', 'a title without properties of its own: no date (not the last note\'s)');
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
