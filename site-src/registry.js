/* Shared registry: component icon requirements, motion to component wiring and breakpoints.
   One source of truth. The web app, the exported manifest and the Figma plugin payload all read from here. */
const SYSREG = (() => {
  /* Required icon slots per component. size is the icon box in px. aliases are fallback icon names, matched after normalizing. */
  const ICON_REQUIREMENTS = [
    { component: 'Navbar', libraryId: 'top-navigation-bar', core: true, variant: 'Mobile', slots: [
      { slot: 'menu', size: 24, aliases: ['menu', 'bars', 'hamburger', 'align-justify'], use: 'Mobile hamburger trigger' },
      { slot: 'close', size: 24, aliases: ['x', 'close', 'times'], use: 'Mobile close drawer trigger' }] },
    { component: 'Select', libraryId: 'select', core: true, slots: [
      { slot: 'chevron-down', size: 16, aliases: ['chevron-down', 'caret-down', 'angle-down'], use: 'Dropdown chevron' }] },
    { component: 'Checkbox', libraryId: 'checkbox', core: true, slots: [
      { slot: 'check', size: 16, aliases: ['check', 'checkmark'], use: 'Checked mark' }] },
    { component: 'Dialog', libraryId: 'modal-dialog', core: true, slots: [
      { slot: 'close', size: 20, aliases: ['x', 'close'], use: 'Dismiss button' }] },
    { component: 'Alert', libraryId: 'inline-alert', core: true, slots: [
      { slot: 'info', size: 20, aliases: ['info', 'alert-circle', 'information'], use: 'Info and success status' },
      { slot: 'alert', size: 20, aliases: ['alert', 'alert-triangle', 'warning'], use: 'Warning and danger status' }] },
    { component: 'Toast', libraryId: 'toast', core: false, slots: [
      { slot: 'close', size: 20, aliases: ['x', 'close'], use: 'Dismiss button' },
      { slot: 'info', size: 20, aliases: ['info', 'alert-circle', 'information'], use: 'Status icon' }] },
    { component: 'Banner', libraryId: 'banner', core: false, slots: [
      { slot: 'close', size: 20, aliases: ['x', 'close'], use: 'Dismiss button' },
      { slot: 'info', size: 20, aliases: ['info', 'alert-circle', 'information'], use: 'Status icon' }] },
    { component: 'Drawer', libraryId: 'drawer', core: false, slots: [
      { slot: 'close', size: 20, aliases: ['x', 'close'], use: 'Dismiss button' }] },
    { component: 'Accordion', libraryId: 'accordion', core: false, slots: [
      { slot: 'chevron-down', size: 20, aliases: ['chevron-down', 'caret-down', 'angle-down'], use: 'Expand chevron' }] }
  ];

  /* Smart Animate wiring: which motion preset drives which component set. Preset ids come from MOTION_LIB.PRESETS. */
  const MOTION_MAP = {
    Button: { preset: 'button-press', note: 'Default and Hover, Hover and Active' },
    Tabs: { role: 'interactive', note: 'Default and Hover, click to Selected' },
    Checkbox: { preset: 'toggle-slide', note: 'click toggles Checked' },
    Select: { preset: 'popover-scale-fade', note: 'click toggles Closed and Open' },
    Card: { preset: 'card-hover-lift', note: 'Default and Hover when a Hover variant exists' },
    Dialog: { preset: 'modal-enter-exit', note: 'overlay open and close in the Motion preview' },
    Navbar: { preset: 'drawer-slide', note: 'mobile menu Closed and Open' },
    Accordion: { preset: 'accordion-expand', note: 'Collapsed and Expanded when present' }
  };

  /* Breakpoint modes for the Figma Breakpoint collection. Widths are px. */
  const BREAKPOINTS = {
    modes: ['Mobile', 'Tablet', 'Desktop'],
    strings: { 'breakpoint/name': ['Mobile', 'Tablet', 'Desktop'] },
    floats: {
      'breakpoint/width': { values: [390, 768, 1440], scope: 'WIDTH_HEIGHT' },
      'breakpoint/padding-x': { values: [16, 24, 32], scope: 'GAP' },
      'breakpoint/gap': { values: [12, 16, 24], scope: 'GAP' },
      'breakpoint/nav-height': { values: [56, 64, 72], scope: 'WIDTH_HEIGHT' }
    },
    booleans: {
      'breakpoint/is-mobile': [true, false, false], 'breakpoint/is-tablet': [false, true, false], 'breakpoint/is-desktop': [false, false, true],
      'breakpoint/show-mobile-nav': [true, false, false], 'breakpoint/show-desktop-nav': [false, true, true]
    }
  };

  /* "Chevron Down", "chevron_down", "icon-chevron-down" and "ChevronDown" all become chevrondown. */
  const key = n => String(n || '').toLowerCase().replace(/^(icon|ic)[-_ ]+/, '').replace(/[^a-z0-9]/g, '');
  const matches = (slot, name) => [slot.slot].concat(slot.aliases || []).some(a => key(a) === key(name));
  const findIcon = (slot, icons) => {
    const list = icons || [];
    return list.find(i => key(i.name) === key(slot.slot)) || list.find(i => matches(slot, i.name)) || null;
  };

  /* Entries that apply to a system: the core sets are always exported, library components only when the system added them. */
  function active(s) { const ids = new Set(((s && s.components) || []).map(c => c.id)); return ICON_REQUIREMENTS.filter(r => r.core || ids.has(r.libraryId)) }
  function missing(s) {
    const icons = (s && s.icons) || [];
    return active(s).map(r => ({ component: r.component, slots: r.slots.filter(sl => !findIcon(sl, icons)) })).filter(x => x.slots.length);
  }
  const missingText = list => list.map(x => `${x.component} needs: ${[...new Set(x.slots.map(sl => sl.slot))].join(', ')}.`).join(' ');

  /* Bulk add one icon set. Matching is by stable icon id, so it never duplicates and it restores icons the user removed. */
  function addSet(s, setId, catalog) {
    const items = (catalog || []).filter(e => e.type === 'icon' && e.setId === setId);
    s.icons = s.icons || []; s.iconsRemoved = s.iconsRemoved || [];
    const have = new Set(s.icons.map(i => i.id)), gone = new Set(s.iconsRemoved);
    let added = 0, restored = 0;
    items.forEach(e => {
      if (have.has(e.id)) return;
      s.icons.push({ id: e.id, name: e.name, setId: e.setId, set: e.category, style: e.style, svg: e.svg }); have.add(e.id); added++;
      if (gone.has(e.id)) restored++;
    });
    s.iconsRemoved = s.iconsRemoved.filter(id => !items.some(e => e.id === id));
    return { total: items.length, added, restored, present: items.length - added };
  }
  const addMessage = (r, setName) => r.total === 0 ? `No icons found for ${setName}.` : r.added === 0 ? `All ${r.total} icons from ${setName} are already in your design system.` : `Added ${r.added} missing icon${r.added === 1 ? '' : 's'} from ${setName}${r.restored ? ` (${r.restored} restored)` : ''}${r.present ? ` (${r.present} already in your system)` : ''}.`;

  /* The part of the registry the Figma plugin needs. */
  const manifestPart = s => ({
    iconRequirements: active(s).map(r => ({ component: r.component, variant: r.variant || null, slots: r.slots.map(sl => ({ slot: sl.slot, size: sl.size, aliases: sl.aliases.slice(), use: sl.use })) })),
    breakpoints: JSON.parse(JSON.stringify(BREAKPOINTS)),
    motionMap: JSON.parse(JSON.stringify(MOTION_MAP))
  });
  return { ICON_REQUIREMENTS, MOTION_MAP, BREAKPOINTS, key, matches, findIcon, active, missing, missingText, addSet, addMessage, manifestPart };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SYSREG;
