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
    assert.equal(r.expanded, 0);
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
    assert.deepEqual(r.rs, ['', '# RS', '## Beginning of Life\n- [[Subjects/RS/Beginning of Life/Abortion|Abortion]]\n- [[Subjects/RS/Beginning of Life/IVF|IVF]]', '## End of Life\n- [[Subjects/RS/End of Life/Euthanasia|Euthanasia]]', '## Other notes\n- [[Subjects/RS/Plan|Plan]]']);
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
