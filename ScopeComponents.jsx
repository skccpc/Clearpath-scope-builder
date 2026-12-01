/**
 * ScopeComponents.jsx — Shared UI building blocks for the scope editor
 *
 * Contains all the reusable components that make up the scope builder interface:
 *   - LineItem       — a single scope line with a checkbox, edit, and delete
 *   - SectionAccordion — a collapsible group of scope lines
 *   - ExclusionsPanel  — the standard exclusions section at the bottom
 *   - ProjectInfo      — the left sidebar form for project details
 *   - AllowancesPanel  — editable allowance line items
 *   - RequiredItemsPanel — required items priced outside the estimate
 *   - AddOnsPanel      — optional add-on items shown below the estimate
 *
 * Also defines the color palette (C) and button style helper (btnSmall)
 * used throughout the entire app.
 *
 * These components are exported to window so that index.html can use them
 * without a module bundler.
 */


// ── Color palette ─────────────────────────────────────────────────────────────
// Single source of truth for all colors in the app. Every component references
// these instead of hardcoding hex values, so the visual identity stays consistent.
const C = {
  slate:    '#3F4E5A',   // Primary dark color — nav bars, headings, buttons
  offwhite: '#EFECE8',   // Background and text on dark surfaces
  magnolia: '#83443D',   // Accent color — included items, active states
  gold:     '#C3BDB1',   // Secondary text on dark backgrounds
  goldDark: '#a8a09a',   // Secondary text on light backgrounds
  border:   '#dedad5',   // Dividers and input borders
  bgLight:  '#F5F2EF',   // Page background, alternating row color
};


// ── Icon helper ───────────────────────────────────────────────────────────────
// Renders an SVG icon from a path definition. Using SVG paths instead of an
// icon library keeps the bundle small and avoids an extra network request.
const Icon = ({ d, size = 16, color = 'currentColor', stroke = 1.5 }) =>
  React.createElement('svg',
    { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: stroke, strokeLinecap: 'round', strokeLinejoin: 'round' },
    React.createElement('path', { d })
  );

// A chevron icon that points up (when open=true) or down (when open=false).
// Used as the expand/collapse indicator on every accordion section.
const ChevronDown = ({ open }) =>
  React.createElement(Icon, {
    d: open ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6',
    size: 14,
    color: C.goldDark,
  });


// ── Shared button style helper ────────────────────────────────────────────────
// Returns a style object for a small inline button. Accepts background and text
// color so it can be used across different contexts without duplication.
function btnSmall(bg, color) {
  return {
    background: bg,
    color,
    border: 'none',
    padding: '4px 8px',
    cursor: 'pointer',
    fontSize: 11,
    fontFamily: "'Figtree', sans-serif",
    fontWeight: 500,
  };
}


// ── LineItem ──────────────────────────────────────────────────────────────────
// A single scope line within a section. Supports:
//   - Toggling included/excluded via a checkbox
//   - Inline editing (click the text to edit, Enter or Save to confirm)
//   - Deleting the line
//   - "Add to library" button for custom lines (promotes a one-off line to the
//     master library so it shows up in all future projects)
//   - "Save to Library" button in edit mode — saves the edit locally AND
//     updates the master library version of this line for all future projects
//
// Props:
//   text            — the scope line text (the current local value)
//   libraryText     — the original text as it exists in the library (null for
//                     items that aren't from the library yet, e.g. user custom)
//   included        — whether this line is currently checked/included
//   isCustom        — true if the user added this line themselves (vs. from the library)
//   onToggle        — called when the checkbox is clicked
//   onEdit(text)    — called with the new text when the user finishes editing
//   onDelete        — called when the user clicks the remove button
//   onAddToLibrary  — called with the text when the user clicks "+ lib"
//                     (null if the feature is unavailable for this item)
//   onSaveToLibrary — called with the new text when the user clicks "Save to
//                     Library" in edit mode. Updates project AND library.
//                     Null if not allowed (e.g. exclusions).
//   onMoveUp/onMoveDown — reorder this line within its section. Null when the
//                     parent doesn't support reordering (the ↑/↓ arrows are
//                     hidden entirely if no handler is provided).
//   isFirst/isLast  — disables the up/down arrows at the list boundaries.
function LineItem({ text, libraryText, included, review, onToggle, onEdit, onDelete, isCustom, onAddToLibrary, onSaveToLibrary, onMoveUp, onMoveDown, isFirst, isLast }) {
  const [editing, setEditing] = React.useState(false);  // Whether the edit textarea is showing
  const [val, setVal]         = React.useState(text);    // Live value while the user is typing
  const inputRef = React.useRef();

  // Commit the edit — trim whitespace, fall back to the original text if empty
  function saveEdit() {
    onEdit(val.trim() || text);
    setEditing(false);
  }

  // Save the edit locally AND push it to the master library, where it replaces
  // the library's version of this line (or is added if not yet in the library).
  function saveEditAndLibrary() {
    const next = val.trim() || text;
    onEdit(next);
    setEditing(false);
    if (onSaveToLibrary) onSaveToLibrary(next);
  }

  const liStyles = {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    padding: '6px 0',
    borderBottom: `1px solid ${C.border}`,
    opacity: included ? 1 : 0.4,          // Unchecked lines fade out to de-emphasize them
    transition: 'opacity 0.15s',
    // Tracked change awaiting review in Preview — same fills as the preview
    // highlights (REVIEW_STYLES in ScopeDocument.jsx).
    ...(window.REVIEW_STYLES && window.REVIEW_STYLES[review]
      ? { background: window.REVIEW_STYLES[review].bg, paddingLeft: 6, paddingRight: 4 }
      : {}),
  };

  return React.createElement('div', { style: liStyles },

    // ── Checkbox ──
    // A custom-styled button that acts as a checkbox. We use a button instead of
    // <input type="checkbox"> for precise visual control.
    React.createElement('button', {
      onClick: onToggle,
      style: {
        width: 16, height: 16, marginTop: 2, flexShrink: 0,
        border: `1.5px solid ${included ? C.magnolia : C.goldDark}`,
        background: included ? C.magnolia : 'transparent',
        cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.15s',
      },
    },
      // Show a checkmark SVG inside the box only when the item is included
      included && React.createElement('svg', { width: 10, height: 10, viewBox: '0 0 10 10', fill: 'none' },
        React.createElement('polyline', { points: '1.5,5 4,7.5 8.5,2', stroke: 'white', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })
      )
    ),

    // ── Text area — shows either the edit form or the plain text ──
    editing
      ? // Edit mode: a textarea with Save and Cancel buttons
        React.createElement('div', { style: { flex: 1, display: 'flex', gap: 6 } },
          React.createElement('textarea', {
            ref: inputRef,
            value: val,
            onChange: e => setVal(e.target.value),
            onKeyDown: e => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit(); }  // Enter saves
              if (e.key === 'Escape') { setEditing(false); setVal(text); }                // Escape cancels
            },
            style: {
              flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12,
              border: `1px solid ${C.magnolia}`, padding: '4px 6px',
              resize: 'vertical', minHeight: 56, color: C.slate, outline: 'none',
            },
            autoFocus: true,
          }),
          React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
            React.createElement('button', { onClick: saveEdit, style: btnSmall(C.magnolia, 'white') }, 'Save'),
            onSaveToLibrary && React.createElement('button', {
              onClick: saveEditAndLibrary,
              title: 'Save edit and update the master library so this line shows up edited in all future projects',
              style: { ...btnSmall(C.slate, 'white'), whiteSpace: 'nowrap' }
            }, '+ Library'),
            React.createElement('button', { onClick: () => { setEditing(false); setVal(text); }, style: btnSmall('#ccc', C.slate) }, 'Cancel')
          )
        )
      : // Display mode: clicking the text enters edit mode
        React.createElement('span', {
          // Lines marked deleted are struck through — the text only, not the icons.
          style: { flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, lineHeight: 1.6, color: C.slate, cursor: 'pointer', textDecoration: review === 'deleted' ? 'line-through' : 'none' },
          onClick: () => { setEditing(true); setTimeout(() => inputRef.current?.focus(), 50); },
        }, text),

    // ── Action buttons (only shown when not in edit mode) ──
    !editing && React.createElement('div', { style: { display: 'flex', gap: 4, flexShrink: 0, alignItems: 'center' } },
      // Move up/down — reorder this line within its section. Only rendered when
      // the parent passes the handlers; grayed out at the top/bottom of the list.
      onMoveUp && React.createElement('button', {
        onClick: onMoveUp, disabled: isFirst, title: 'Move line up',
        style: { background: 'none', border: 'none', cursor: isFirst ? 'default' : 'pointer', color: isFirst ? C.border : C.goldDark, fontSize: 13, padding: '0 2px' },
      }, '↑'),
      onMoveDown && React.createElement('button', {
        onClick: onMoveDown, disabled: isLast, title: 'Move line down',
        style: { background: 'none', border: 'none', cursor: isLast ? 'default' : 'pointer', color: isLast ? C.border : C.goldDark, fontSize: 13, padding: '0 2px' },
      }, '↓'),
      // "+ lib" button — only visible on lines the user added themselves.
      // Clicking it saves this line to the master library so it appears in
      // all future projects automatically.
      isCustom && onAddToLibrary && React.createElement('button', {
        onClick: () => onAddToLibrary(text),
        title: 'Add to master library',
        style: { background: 'none', border: `1px solid ${C.border}`, cursor: 'pointer', padding: '1px 5px', color: C.goldDark, fontSize: 9, letterSpacing: '0.08em', whiteSpace: 'nowrap' },
      }, '+ lib'),
      // Edit button
      React.createElement('button', {
        onClick: () => setEditing(true),
        title: 'Edit',
        style: { background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', color: C.goldDark, fontSize: 11 },
      }, '✏️'),
      // Remove button
      React.createElement('button', {
        onClick: onDelete,
        title: 'Remove',
        style: { background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', color: C.goldDark, fontSize: 11 },
      }, '✕')
    )
  );
}


// ── SectionAccordion ──────────────────────────────────────────────────────────
// A collapsible section containing a list of scope lines. Each section
// (e.g. "Framing", "Plumbing") is rendered as one accordion.
//
// Features:
//   - Click the header to expand/collapse
//   - "All / None" toggle to check or uncheck every line at once
//   - Up/down arrows to reorder sections within the list
//   - Drag handle for drag-to-reorder
//   - "Add custom line" input at the bottom of the expanded body
//   - A colored left border that turns accent-colored when any lines are included
//
// Props:
//   section          — the section data object { id, title, items: [...] }
//   onUpdateItems    — called with (sectionId, newItems) when items change
//   onToggleAll      — called with sectionId to toggle all items at once
//   onMoveUp/Down    — called to shift this section up or down in the list
//   onDelete         — called to remove this section entirely
//   isFirst/isLast   — disables the up/down arrows at the list boundaries
//   dragHandleProps  — event handlers passed to the drag handle element
//   onAddToLibrary         — passed through to each LineItem for the "+ lib" feature
//   onSaveToLibrary        — passed through to each LineItem for "Save to Library" edits
//   onSaveSectionToLibrary — called with (sectionId, sectionTitle, items[]) when
//                            the user clicks "Save Section to Library". Only
//                            shown on custom sections (id starting with 'custom_').
function SectionAccordion({ section, onUpdateItems, onToggleAll, onMoveUp, onMoveDown, onDelete, isFirst, isLast, dragHandleProps, onAddToLibrary, onSaveToLibrary, onSaveSectionToLibrary }) {
  const [open, setOpen]       = React.useState(section.defaultOpen || false);
  const [newLine, setNewLine] = React.useState('');  // The text in the "add custom line" input

  // Count how many items are currently included — shown in the header as "3/12"
  const includedCount = section.items.filter(i => i.included).length;

  // Replace one item's data (by index) while leaving the others unchanged
  function updateItem(idx, patch) {
    const items = section.items.map((it, i) => i === idx ? { ...it, ...patch } : it);
    onUpdateItems(section.id, items);
  }

  // Remove one item from the list
  function deleteItem(idx) {
    const items = section.items.filter((_, i) => i !== idx);
    onUpdateItems(section.id, items);
  }

  // While the scope search is filtering, section.match says which lines show.
  // Only the shown lines render, but each keeps its index in the full
  // section.items, and every edit here works on the full list — so a search
  // never drops the lines it hides.
  const shown = section.items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => !section.match || section.match(item));

  // Reorder one line by swapping it with its neighbour among the shown lines
  // (dir = -1 moves it up, +1 moves it down). No-op at the list boundaries.
  function moveItem(idx, dir) {
    const pos = shown.findIndex(s => s.idx === idx);
    const other = shown[pos + dir];
    if (pos < 0 || !other) return;
    const newIdx = other.idx;
    const items = [...section.items];
    [items[idx], items[newIdx]] = [items[newIdx], items[idx]];
    onUpdateItems(section.id, items);
  }

  // Add a new custom scope line to the bottom of this section
  function addItem() {
    if (!newLine.trim()) return;
    const items = [
      ...section.items,
      { id: Date.now(), text: newLine.trim(), included: true, custom: true },
    ];
    onUpdateItems(section.id, items);
    setNewLine('');
  }

  return React.createElement('div', { style: { marginBottom: 2 } },

    // ── Section header ──
    React.createElement('div', {
      style: {
        display: 'flex', alignItems: 'center',
        background: open ? C.bgLight : 'white',
        // Left border turns accent-colored when at least one item is included
        borderLeft: `3px solid ${includedCount > 0 ? C.magnolia : C.border}`,
        transition: 'background 0.15s',
      },
    },
      // Drag handle — the ⠿ grip icon. Uses dragHandleProps from the parent
      // which includes the drag event handlers for reordering sections.
      React.createElement('div', {
        ...dragHandleProps,
        style: { padding: '10px 8px', cursor: 'grab', color: C.goldDark, fontSize: 14, userSelect: 'none', flexShrink: 0 },
        title: 'Drag to reorder',
      }, '⠿'),

      // Clickable area that expands or collapses the section body
      React.createElement('div', {
        style: { display: 'flex', alignItems: 'center', gap: 8, flex: 1, padding: '10px 10px 10px 2px', cursor: 'pointer' },
        onClick: () => setOpen(o => !o),
      },
        React.createElement(ChevronDown, { open }),
        // Section title
        React.createElement('span', {
          style: { flex: 1, fontFamily: "'Figtree', sans-serif", fontWeight: 500, fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: C.slate },
        }, section.title),
        // "3/12" counter — turns accent-colored when any items are included
        React.createElement('span', {
          style: { fontFamily: "'Figtree', sans-serif", fontSize: 11, color: includedCount > 0 ? C.magnolia : C.goldDark, fontWeight: includedCount > 0 ? 500 : 300 },
        }, `${includedCount}/${section.items.length}`),
      ),

      // ── Header controls (All/None, move up/down, delete) ──
      React.createElement('div', { style: { display: 'flex', gap: 0, flexShrink: 0, paddingRight: 6 } },
        // Toggle all — label switches between "All" and "None" based on current state
        React.createElement('button', {
          onClick: e => { e.stopPropagation(); onToggleAll(section.id); },
          title: 'Toggle all',
          style: { ...btnSmall(C.border, C.slate), fontSize: 10, marginRight: 4 },
        }, includedCount === section.items.length ? 'None' : 'All'),
        // Move up — disabled and grayed out when this is already the first section
        React.createElement('button', {
          onClick: onMoveUp, disabled: isFirst, title: 'Move up',
          style: { background: 'none', border: 'none', cursor: isFirst ? 'default' : 'pointer', color: isFirst ? C.border : C.goldDark, fontSize: 14, padding: '0 3px' },
        }, '↑'),
        // Move down — disabled and grayed out when this is already the last section
        React.createElement('button', {
          onClick: onMoveDown, disabled: isLast, title: 'Move down',
          style: { background: 'none', border: 'none', cursor: isLast ? 'default' : 'pointer', color: isLast ? C.border : C.goldDark, fontSize: 14, padding: '0 3px' },
        }, '↓'),
        // Delete section — confirms before removing
        React.createElement('button', {
          onClick: () => { if (window.confirm(`Remove section "${section.title}"?`)) onDelete(); },
          title: 'Delete section',
          style: { background: 'none', border: 'none', cursor: 'pointer', color: C.goldDark, fontSize: 13, padding: '0 3px', opacity: 0.5 },
        }, '✕'),
      )
    ),

    // ── Section body (only rendered when the section is expanded) ──
    open && React.createElement('div', {
      style: { padding: '4px 14px 12px 14px', background: C.bgLight, borderLeft: `3px solid ${C.magnolia}` },
    },
      // Render one LineItem per scope line in this section
      shown.map(({ item, idx }, pos) =>
        React.createElement(LineItem, {
          key:        item.id,
          text:       item.text,
          libraryText: item.libraryText,
          included:   item.included,
          review:     item.review,
          isCustom:   item.custom,
          onToggle: () => updateItem(idx, { included: !item.included }),
          onEdit:   text => updateItem(idx, { text }),
          onDelete: () => deleteItem(idx),
          // Pass the section ID and title along so the library save has the right context
          onAddToLibrary: onAddToLibrary
            ? text => onAddToLibrary(section.id, section.title, text)
            : null,
          onSaveToLibrary: onSaveToLibrary
            ? newText => onSaveToLibrary(section.id, section.title, item.libraryText, newText)
            : null,
          // Line reordering within this section
          onMoveUp:   () => moveItem(idx, -1),
          onMoveDown: () => moveItem(idx, 1),
          isFirst:    pos === 0,
          isLast:     pos === shown.length - 1,
        })
      ),
      // "Add custom scope line" input at the bottom of the expanded body
      React.createElement('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
        React.createElement('input', {
          placeholder: 'Add custom scope line…',
          value: newLine,
          onChange: e => setNewLine(e.target.value),
          onKeyDown: e => e.key === 'Enter' && addItem(),
          style: { flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, padding: '6px 10px', border: `1px solid ${C.border}`, background: 'white', color: C.slate, outline: 'none' },
        }),
        React.createElement('button', { onClick: addItem, style: btnSmall(C.slate, 'white') }, '+ Add')
      ),

      // "Save Section to Library" — pushes a user-created custom section
      // (title + all items) into the master library so it shows up in all
      // future projects. Only shown on sections the user added in this
      // project (id starts with 'custom_') and only when there's at least
      // one line to save.
      section.id.startsWith('custom_') && onSaveSectionToLibrary && section.items.length > 0 &&
        React.createElement('div', { style: { marginTop: 10, paddingTop: 10, borderTop: `1px dashed ${C.border}` } },
          React.createElement('button', {
            onClick: () => {
              const lines = section.items.length;
              if (!window.confirm(`Save section "${section.title}" with ${lines} line${lines === 1 ? '' : 's'} to the master library? It will appear in all future projects.`)) return;
              onSaveSectionToLibrary(section.id, section.title, section.items.map(i => i.text));
            },
            title: 'Add this section to the master library',
            style: { ...btnSmall(C.magnolia, 'white'), width: '100%', padding: '6px 8px', letterSpacing: '0.05em' }
          }, '↑ Save Section to Library')
        )
    )
  );
}


// ── ExclusionsPanel ───────────────────────────────────────────────────────────
// A special accordion section for "Standard Exclusions" — items that are
// explicitly called out as NOT included in the scope. Styled differently
// from scope sections (uses a warm pink background) to visually distinguish
// exclusions from inclusions.
function ExclusionsPanel({ exclusions, onUpdate }) {
  const [open, setOpen]       = React.useState(false);
  const [newLine, setNewLine] = React.useState('');

  // Toggle one exclusion's included state
  function toggle(idx) {
    onUpdate(exclusions.map((e, i) => i === idx ? { ...e, included: !e.included } : e));
  }

  // Remove one exclusion
  function del(idx) {
    onUpdate(exclusions.filter((_, i) => i !== idx));
  }

  // Reorder one exclusion by swapping with its neighbour (dir = -1 up, +1 down)
  function move(idx, dir) {
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= exclusions.length) return;
    const arr = [...exclusions];
    [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
    onUpdate(arr);
  }

  // Add a new exclusion line
  function add() {
    if (!newLine.trim()) return;
    onUpdate([...exclusions, { id: Date.now(), text: newLine.trim(), included: true }]);
    setNewLine('');
  }

  // How many are currently checked, leaving out lines marked deleted in review
  // (they stay checked until the deletion is accepted).
  const count = exclusions.filter(e => e.included && e.review !== 'deleted').length;
  const allIncluded = exclusions.length > 0 && exclusions.every(e => e.included);

  // Check or uncheck every exclusion at once (the "All / None" header button).
  // Lines marked deleted in review keep their mark — toggling them reads as Undo.
  function toggleAll() {
    onUpdate(exclusions.map(e => e.review === 'deleted' ? e : { ...e, included: !allIncluded }));
  }

  return React.createElement('div', { style: { marginBottom: 2 } },
    // Header
    React.createElement('div', {
      style: {
        display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
        background: open ? '#FFF5F4' : 'white',
        cursor: 'pointer',
        borderLeft: `3px solid ${count > 0 ? C.magnolia : C.border}`,
      },
      onClick: () => setOpen(o => !o),
    },
      React.createElement(ChevronDown, { open }),
      React.createElement('span', {
        style: { flex: 1, fontFamily: "'Figtree', sans-serif", fontWeight: 500, fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: C.magnolia },
      }, 'Standard Exclusions'),
      // Select all / clear all — stopPropagation so it doesn't toggle the accordion
      React.createElement('button', {
        onClick: e => { e.stopPropagation(); toggleAll(); },
        title: 'Toggle all exclusions',
        style: { ...btnSmall(C.border, C.slate), fontSize: 10 },
      }, allIncluded ? 'None' : 'All'),
      React.createElement('span', {
        style: { fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.magnolia },
      }, `${count} included`)
    ),
    // Body
    open && React.createElement('div', {
      style: { padding: '4px 14px 12px 14px', background: '#FFF5F4', borderLeft: `3px solid ${C.magnolia}` },
    },
      exclusions.map((item, idx) =>
        React.createElement(LineItem, {
          key: item.id, text: item.text, included: item.included, review: item.review,
          onToggle: () => toggle(idx),
          onEdit:   t => onUpdate(exclusions.map((e, i) => i === idx ? { ...e, text: t } : e)),
          onDelete: () => del(idx),
          onMoveUp:   () => move(idx, -1),
          onMoveDown: () => move(idx, 1),
          isFirst:    idx === 0,
          isLast:     idx === exclusions.length - 1,
        })
      ),
      React.createElement('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
        React.createElement('input', {
          placeholder: 'Add exclusion line…', value: newLine,
          onChange: e => setNewLine(e.target.value),
          onKeyDown: e => e.key === 'Enter' && add(),
          style: { flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, padding: '6px 10px', border: `1px solid ${C.border}`, background: 'white', color: C.slate, outline: 'none' },
        }),
        React.createElement('button', { onClick: add, style: btnSmall(C.magnolia, 'white') }, '+ Add')
      )
    )
  );
}


// ── Design deposit tiers ──────────────────────────────────────────────────────
// The design deposit is set by the size of the contract, so it can be derived
// from the preliminary estimate instead of typed in by hand:
//   under $100,000          → $ 10,000
//   $100,000 to $250,000    → $ 15,000
//   over $250,000           → $ 20,000
// Returns '' when the estimate isn't a usable dollar amount (blank, "TBD", …).
// Written in the spaced "$ 10,000" form that cpMoneyInput normalizes every
// money field to, so a filled-in tier matches what typing it by hand produces.
const DEPOSIT_TIERS = ['$ 10,000', '$ 15,000', '$ 20,000'];

function depositForEstimate(estimate) {
  const n = parseFloat(String(estimate || '').replace(/[^0-9.]/g, ''));
  if (!isFinite(n) || n <= 0) return '';
  if (n < 100000)  return DEPOSIT_TIERS[0];
  if (n <= 250000) return DEPOSIT_TIERS[1];
  return DEPOSIT_TIERS[2];
}

// Deposit values that the tier logic is allowed to replace: still blank, the
// new-project default, or a tier amount it filled in earlier. Anything else was
// typed by hand, so a later estimate edit leaves it alone.
const AUTO_DEPOSITS = ['', '$5,000', ...DEPOSIT_TIERS];

// Compared by amount rather than by string, so a deposit that predates the
// spaced format ("$10,000") is still recognised as tier-filled.
function isAutoDeposit(deposit) {
  return AUTO_DEPOSITS.some(d => window.cpSameMoney(d, deposit));
}


// ── ProjectInfo ───────────────────────────────────────────────────────────────
// The left sidebar form where the user fills in project details — name, client,
// address, dates, description, estimate, and deposit info. All fields feed into
// the printed scope document via the ScopeDocument component.
function ProjectInfo({ info, onChange, onChangeType }) {
  // Returns a rendered text input field with a label above it. Pass onInput to
  // override what a keystroke does (the Total Estimate field uses this to fill
  // in the deposit at the same time), and onBlur to reformat on the way out
  // (the money fields use this to normalize "10000" to "$ 10,000").
  const field = (label, key, placeholder, type = 'text', onInput = null, onBlur = null) =>
    React.createElement('div', { style: { marginBottom: 14 } },
      React.createElement('label', {
        style: { display: 'block', fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 4, fontWeight: 500 },
      }, label),
      React.createElement('input', {
        type, value: info[key] || '', placeholder,
        onChange: onInput || (e => onChange({ ...info, [key]: e.target.value })),
        onBlur: onBlur || undefined,
        style: { width: '100%', fontFamily: "'Figtree', sans-serif", fontSize: 14, color: C.slate, border: 'none', borderBottom: `1px solid ${C.border}`, padding: '8px 0', background: 'transparent', outline: 'none' },
      })
    );

  // Typing a Total Estimate also sets the Design Deposit from the tier table,
  // unless the deposit was entered by hand.
  const onEstimateChange = e => {
    const estimate = e.target.value;
    const next = { ...info, estimate };
    const tier = depositForEstimate(estimate);
    if (tier && isAutoDeposit(info.deposit || '')) next.deposit = tier;
    onChange(next);
  };

  // Leaving the Price field formats it — and re-runs the tier, so the deposit
  // ends up formatted too rather than keeping whatever the last keystroke set.
  const onEstimateBlur = e => {
    const estimate = window.cpMoneyInput(e.target.value);
    if (estimate === (info.estimate || '')) return;
    const next = { ...info, estimate };
    const tier = depositForEstimate(estimate);
    if (tier && isAutoDeposit(info.deposit || '')) next.deposit = tier;
    onChange(next);
  };

  // Leaving any other money field just formats that one field.
  const onMoneyBlur = key => e => {
    const val = window.cpMoneyInput(e.target.value);
    if (val === (info[key] || '')) return;
    onChange({ ...info, [key]: val });
  };

  // Returns a rendered multi-line textarea with a label above it
  const textarea = (label, key, placeholder, rows = 4) =>
    React.createElement('div', { style: { marginBottom: 14 } },
      React.createElement('label', {
        style: { display: 'block', fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 4, fontWeight: 500 },
      }, label),
      React.createElement('textarea', {
        value: info[key] || '', placeholder, rows,
        onChange: e => onChange({ ...info, [key]: e.target.value }),
        style: { width: '100%', fontFamily: "'Figtree', sans-serif", fontSize: 14, color: C.slate, border: `1px solid ${C.border}`, padding: '10px 12px', background: 'white', outline: 'none', resize: 'vertical', lineHeight: 1.5 },
      })
    );

  // Small note under a field — used to show what the document will actually
  // print for the derived values (price range, schedule dates).
  const note = (text, italic = true) =>
    React.createElement('div', {
      style: { fontFamily: "'Figtree', sans-serif", fontSize: 10, lineHeight: 1.5, color: C.goldDark, marginTop: -8, marginBottom: 14, fontStyle: italic ? 'italic' : 'normal' },
    }, text);

  // Design start picker. Blank means "derive it" — the next Monday at least a
  // week out, recomputed every render — so the field starts empty and the note
  // underneath says what the document will actually print. Picking a date pins
  // it, and Use next Monday clears the field to go back to deriving.
  const designStartField = () => {
    const pinned = !!info.designStartDate;
    return React.createElement('div', { style: { marginBottom: 14 } },
      React.createElement('label', {
        style: { display: 'block', fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 4, fontWeight: 500 },
      }, 'Design Start'),
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
        React.createElement('input', {
          type: 'date',
          value: info.designStartDate || window.cpToDateInput(sched.designStart),
          onChange: e => onChange({ ...info, designStartDate: e.target.value }),
          style: { fontFamily: "'Figtree', sans-serif", fontSize: 14, color: C.slate, border: 'none', borderBottom: `1px solid ${C.border}`, padding: '8px 0', background: 'transparent', outline: 'none' },
        }),
        pinned && React.createElement('button', {
          onClick: () => onChange({ ...info, designStartDate: '' }),
          style: { background: 'none', border: `1px solid ${C.border}`, cursor: 'pointer', padding: '3px 7px', color: C.goldDark, fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.08em', textTransform: 'uppercase', whiteSpace: 'nowrap' },
        }, 'Use next Monday')
      ),
      note(pinned
        ? 'Fixed date — the schedule below is counted from it and will not shift.'
        : `Not set, so it follows the next Monday at least a week out — ${window.cpFormatDate(sched.designStart)} today. Pick a date to pin it.`)
    );
  };

  // Whole-week duration input. Blank falls back to the default at render time
  // (see cpWeeks), so clearing the box doesn't produce a broken schedule.
  const weeksField = (label, key, fallback, unit = 'weeks') =>
    React.createElement('div', { style: { marginBottom: 14 } },
      React.createElement('label', {
        style: { display: 'block', fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 4, fontWeight: 500 },
      }, label),
      React.createElement('div', { style: { display: 'flex', alignItems: 'baseline', gap: 8 } },
        React.createElement('input', {
          type: 'number', min: 1, step: 1,
          value: info[key] === undefined || info[key] === null ? fallback : info[key],
          onChange: e => onChange({ ...info, [key]: e.target.value }),
          style: { width: 72, fontFamily: "'Figtree', sans-serif", fontSize: 14, color: C.slate, border: 'none', borderBottom: `1px solid ${C.border}`, padding: '8px 0', background: 'transparent', outline: 'none' },
        }),
        React.createElement('span', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.goldDark } }, unit)
      )
    );

  // Returns a small uppercase section label (used as a visual divider within the form)
  const sectionHeader = text =>
    React.createElement('div', {
      style: { fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 12, marginTop: 20, fontWeight: 500 },
    }, text);

  // What the document will print. Both are derived, not typed — the price is
  // shown as a ±10% range and the schedule is counted forward from today.
  const range = window.cpPriceRange(info.estimate);
  const sched = window.cpComputeSchedule(info);
  const holidays = [...new Set([...(sched.designHolidays || []), ...(sched.preconHolidays || []), ...(sched.constructionHolidays || [])])];

  return React.createElement('div', { style: { padding: 16 } },
    field('Project Name',    'projectName', 'e.g. Walter Addition'),
    field('Client Name',     'clientName',  'e.g. Walter Family'),
    field('Project Address', 'address',     'e.g. 123 Main St, Nashville, TN'),
    field('Prepared Date',   'date',        'e.g. April 2026'),
    field('Prepared By',     'preparedBy',  'e.g. ClearPath Construction'),

    // Project type — switching it reloads the scope template, so this goes
    // through onChangeType (which confirms first) rather than plain onChange.
    React.createElement('div', { style: { marginBottom: 14 } },
      React.createElement('label', {
        style: { display: 'block', fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 4, fontWeight: 500 },
      }, 'Project Type'),
      React.createElement('select', {
        value: info.projectType || '',
        onChange: e => (onChangeType ? onChangeType(e.target.value) : onChange({ ...info, projectType: e.target.value })),
        style: { width: '100%', fontFamily: "'Figtree', sans-serif", fontSize: 14, color: C.slate, border: 'none', borderBottom: `1px solid ${C.border}`, padding: '8px 0', background: 'transparent', outline: 'none', cursor: 'pointer' },
      },
        React.createElement('option', { value: '' }, '— No template —'),
        ...(window.PROJECT_TEMPLATES || []).map(t =>
          React.createElement('option', { key: t.id, value: t.id }, t.label)
        )
      ),
      note('Changing this reloads the scope template and replaces which lines are checked.')
    ),

    React.createElement('div', { style: { marginTop: 20, paddingTop: 16, borderTop: `1px solid ${C.border}` } },
      sectionHeader('Project Description'),
      textarea('Description', 'description', "A brief overview of the project — what we're building, key features, and goals…", 15),

      sectionHeader('Preliminary Price'),
      field('Price', 'estimate', '$ 997,972', 'text', onEstimateChange, onEstimateBlur),
      note(range
        ? `Prints as the total, with a note beneath it: budgetary range ${range.rangeLabel}.`
        : 'Prints as the total, with a ±10% budgetary range noted beneath it.'),
      weeksField('Scope Valid For', 'scopeValidDays', CP_DEFAULT_SCOPE_VALID_DAYS, 'days'),

      sectionHeader('Design Deposit'),
      React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.goldDark, marginTop: -6, marginBottom: 12, fontStyle: 'italic' } },
        'Set from the price — type over it to use a different amount'),
      field('Deposit Amount', 'deposit',     '$ 15,000', 'text', null, onMoneyBlur('deposit')),
      field('Deposit Memo',   'depositMemo', 'e.g. Walter Addition Design Fee'),

      sectionHeader('Potential Schedule'),
      designStartField(),
      weeksField('Design Duration',       'designWeeks',       CP_DEFAULT_DESIGN_WEEKS),
      note(`Pre-Construction is a fixed ${CP_PRECONSTRUCTION_WEEKS} weeks between design and construction.`),
      weeksField('Construction Duration', 'constructionWeeks', CP_DEFAULT_CONSTRUCTION_WEEKS),
      // Read-only preview of the dates the document will print. Recomputed on
      // every render, so it always matches what an export made right now says.
      React.createElement('div', { style: { background: C.bgLight, borderLeft: `3px solid ${C.magnolia}`, padding: '10px 12px', marginBottom: 14 } },
        ...[
          ['Design Start',          window.cpFormatDate(sched.designStart)],
          ['Design Complete',       window.cpFormatDate(sched.designComplete)],
          ['Pre-Con Start',         window.cpFormatDate(sched.preconStart)],
          ['Pre-Con Complete',      window.cpFormatDate(sched.preconComplete)],
          ['Construction Start',    window.cpFormatDate(sched.constructionStart)],
          ['Construction Complete', window.cpFormatDate(sched.constructionComplete)],
        ].map(([label, value]) =>
          React.createElement('div', { key: label, style: { display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 4 } },
            React.createElement('span', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.goldDark } }, label),
            React.createElement('span', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.slate, fontWeight: 500 } }, value)
          )
        ),
        React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 9, lineHeight: 1.5, color: C.goldDark, marginTop: 8, fontStyle: 'italic' } },
          [
            sched.designStartPinned
              ? 'Counted from the design start above.'
              : 'Counted from the next Monday a week out — exporting on a later date shifts these dates.',
            holidays.length ? `Includes an extra week for ${window.cpJoinNames(holidays)}.` : '',
          ].filter(Boolean).join(' '))
      ),
      textarea('Schedule Notes',    'scheduleNotes',  'Optional notes on phasing, milestones, or scheduling considerations…', 3),
    )
  );
}


// ── PricedItemsPanel ──────────────────────────────────────────────────────────
// A list of title / dollar amount / description items. Backs two panels:
//   AddOnsPanel        — optional extras, e.g. "Pool & Spa — $120,000"
//   RequiredItemsPanel — needed but priced outside the total, e.g. "Utility
//                        hookup to main house — $18,000", worked out in design
// Both print beneath the preliminary price.
function PricedItemsPanel({ items, onChange, heading, caption, titlePlaceholder, descPlaceholder, addLabel, accent }) {
  return React.createElement('div', { style: { padding: 16, borderTop: `1px solid ${C.border}` } },
    React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 4, fontWeight: 500 } }, heading),
    React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.goldDark, marginBottom: 14, fontStyle: 'italic' } }, caption),
    items.map((a, i) =>
      React.createElement('div', { key: i, style: { background: C.bgLight, padding: 12, marginBottom: 10, borderLeft: `3px solid ${accent}` } },
        // Title and price on one row, with an X to remove the item
        React.createElement('div', { style: { display: 'flex', gap: 8, marginBottom: 8 } },
          React.createElement('input', {
            value: a.title || '', placeholder: titlePlaceholder,
            onChange: e => { const n = [...items]; n[i] = { ...n[i], title: e.target.value }; onChange(n); },
            style: { flex: 2, fontFamily: "'Figtree', sans-serif", fontSize: 11, border: 'none', borderBottom: `1px solid ${C.border}`, padding: '4px 0', background: 'transparent', outline: 'none', color: C.slate, fontWeight: 500 },
          }),
          React.createElement('input', {
            value: a.amount || '', placeholder: '$ 0',
            onChange: e => { const n = [...items]; n[i] = { ...n[i], amount: e.target.value }; onChange(n); },
            onBlur: e => { const v = window.cpMoneyInput(e.target.value); if (v === (a.amount || '')) return; const n = [...items]; n[i] = { ...n[i], amount: v }; onChange(n); },
            style: { flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 11, border: 'none', borderBottom: `1px solid ${C.border}`, padding: '4px 0', background: 'transparent', outline: 'none', color: C.magnolia, fontWeight: 500, textAlign: 'right' },
          }),
          React.createElement('button', {
            onClick: () => onChange(items.filter((_, j) => j !== i)),
            style: { background: 'none', border: 'none', cursor: 'pointer', color: C.goldDark, fontSize: 13, padding: '0 2px' },
          }, '✕')
        ),
        // Description text area
        React.createElement('textarea', {
          value: a.desc || '', placeholder: descPlaceholder,
          rows: 3,
          onChange: e => { const n = [...items]; n[i] = { ...n[i], desc: e.target.value }; onChange(n); },
          style: { width: '100%', fontFamily: "'Figtree', sans-serif", fontSize: 11, lineHeight: 1.5, color: C.slate, border: `1px solid ${C.border}`, padding: '6px 8px', background: 'white', outline: 'none', resize: 'vertical' },
        })
      )
    ),
    React.createElement('button', {
      onClick: () => onChange([...items, { id: Date.now(), title: '', amount: '', desc: '' }]),
      style: { ...btnSmall(C.bgLight, C.slate), marginTop: 4, width: '100%', textAlign: 'center' },
    }, addLabel)
  );
}

function RequiredItemsPanel({ requiredItems, onChange }) {
  return React.createElement(PricedItemsPanel, {
    items: requiredItems, onChange, accent: C.magnolia,
    heading: 'Required — Not Included',
    caption: 'Shown after the preliminary price, priced separately from the total',
    titlePlaceholder: 'Item title (e.g. Utility hookup to main house)',
    descPlaceholder: 'What this covers and how it will be worked out in design…',
    addLabel: '+ Add Required Item',
  });
}

function AddOnsPanel({ addOns, onChange }) {
  return React.createElement(PricedItemsPanel, {
    items: addOns, onChange, accent: C.gold,
    heading: 'Optional Add-Ons',
    caption: 'Shown beneath the preliminary price',
    titlePlaceholder: 'Add-on title (e.g. Pool & Spa)',
    descPlaceholder: "Description of this add-on, what's included, and any caveats…",
    addLabel: '+ Add Optional Add-On',
  });
}


// ── AllowancesPanel ───────────────────────────────────────────────────
// The allowance checklist. Categories come from the master list — managed in
// the Master Template screen's "Allowance Defaults" card, seeded by
// ALLOWANCE_CATEGORIES in ScopeLibrary.jsx — rather than being typed in per
// project, so the same wording appears on every scope and nothing gets left off
// by accident.
//
// Checked   → included in the scope and printed under "Included Allowances"
//             with its dollar amount.
// Unchecked → left off the scope document entirely. The fixed list keeps the
//             checklist consistent in the editor; it does not print anything
//             for the allowances that weren't selected.
//
// Amounts start from the defaults (admin-set in the Master Template screen, or
// the hardcoded fallback) and are editable per project.
//
// Rows that aren't one of the fixed categories are allowances typed by hand in
// an older version of the app. They still render, and they keep a remove
// button, so no existing quote loses a number.
function AllowancesPanel({ allowances, onChange }) {
  const patch = (i, next) => onChange(allowances.map((a, j) => j === i ? { ...a, ...next } : a));

  const includedCount = allowances.filter(a => a.included !== false).length;

  // Same 16px square as the scope-line checkbox in LineItem, so a check means
  // the same thing everywhere in the editor.
  const checkbox = (on, onClick) =>
    React.createElement('button', {
      onClick,
      title: on ? 'Included — click to exclude' : 'Excluded — click to include',
      style: {
        width: 16, height: 16, flexShrink: 0,
        border: `1.5px solid ${on ? C.magnolia : C.goldDark}`,
        background: on ? C.magnolia : 'transparent',
        cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.15s',
      },
    },
      on && React.createElement('svg', { width: 10, height: 10, viewBox: '0 0 10 10', fill: 'none' },
        React.createElement('polyline', { points: '1.5,5 4,7.5 8.5,2', stroke: 'white', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })
      )
    );

  return React.createElement('div', { style: { padding: 16, borderTop: `1px solid ${C.border}` } },
    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 } },
      React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, fontWeight: 500 } }, 'Allowances'),
      React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.magnolia, fontWeight: 500 } }, `${includedCount}/${allowances.length}`)
    ),
    React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 10, lineHeight: 1.5, color: C.goldDark, marginBottom: 12, fontStyle: 'italic' } },
      'Unchecked categories print as excluded, not omitted'),

    allowances.map((a, i) => {
      const on = a.included !== false;
      // Set by mergeAllowances: a row that isn't part of the current master
      // category list (hand-typed in an older version, or a category the admin
      // has since deleted). Those can be removed outright; real categories are
      // excluded by unchecking them.
      const isLegacy = !!a.custom;
      return React.createElement('div', {
        key: a.id || i,
        style: { display: 'flex', gap: 8, marginBottom: 10, alignItems: 'center', opacity: on ? 1 : 0.45, transition: 'opacity 0.15s' },
      },
        checkbox(on, () => patch(i, { included: !on })),
        // The label is fixed for a category — plain text, not an input.
        React.createElement('span', {
          style: { flex: 2, fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.slate, cursor: 'pointer' },
          onClick: () => patch(i, { included: !on }),
        }, a.label),
        React.createElement('input', {
          value: a.amount || '',
          placeholder: '$ 0',
          onChange: e => patch(i, { amount: e.target.value }),
          onBlur: e => { const v = window.cpMoneyInput(e.target.value); if (v !== (a.amount || '')) patch(i, { amount: v }); },
          style: { flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 11, border: 'none', borderBottom: `1px solid ${C.border}`, padding: '4px 0', background: 'transparent', outline: 'none', color: C.magnolia, fontWeight: 500, textAlign: 'right' },
        }),
        // Fixed categories can't be removed — unchecking is how you exclude one.
        // Hand-typed rows from older projects can still be deleted.
        isLegacy
          ? React.createElement('button', {
              onClick: () => onChange(allowances.filter((_, j) => j !== i)),
              title: 'Remove this one-off allowance',
              style: { background: 'none', border: 'none', cursor: 'pointer', color: C.goldDark, fontSize: 13, padding: '0 2px' },
            }, '✕')
          : React.createElement('span', { style: { width: 13, flexShrink: 0 } })
      );
    })
  );
}


// ── DesignDrawingsPanel ─────────────────────────────────────────────────────────
// Upload screenshots of floor plans / design drawings. Images are resized and
// re-encoded to JPEG on upload so they can live inline (as base64 data URLs) in
// the project's saved JSON without bloating it. Usually 1–3 squarish images.
const DD_MAX_DIM = 1600;   // longest side, px — keeps each image ~150–400 KB
const DD_MAX_COUNT = 3;    // soft cap; matches typical usage

// Load a File into a canvas, scale so the longest side ≤ DD_MAX_DIM, flatten on
// white (JPEG has no alpha), and return { dataUrl, w, h }.
function fileToResizedDataUrl(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let w = img.naturalWidth, h = img.naturalHeight;
      const scale = Math.min(1, DD_MAX_DIM / Math.max(w, h));
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.82), w, h });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image: ' + file.name)); };
    img.src = url;
  });
}

function DesignDrawingsPanel({ drawings = [], onChange }) {
  const [busy, setBusy] = React.useState(false);
  const fileRef = React.useRef(null);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
    if (!files.length) return;
    const room = DD_MAX_COUNT - drawings.length;
    const toAdd = files.slice(0, Math.max(0, room));
    if (!toAdd.length) return;
    setBusy(true);
    try {
      const added = [];
      for (const f of toAdd) {
        try {
          const { dataUrl, w, h } = await fileToResizedDataUrl(f);
          added.push({ id: 'dd_' + Date.now() + '_' + added.length, name: f.name, dataUrl, w, h });
        } catch (e) { console.error(e); }
      }
      if (added.length) onChange([...drawings, ...added]);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= drawings.length) return;
    const n = [...drawings];
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };

  const atCap = drawings.length >= DD_MAX_COUNT;

  return React.createElement('div', { style: { padding: 16, borderTop: `1px solid ${C.border}` } },
    React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 4, fontWeight: 500 } }, 'Design Drawing'),
    React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.goldDark, marginBottom: 14, fontStyle: 'italic' } }, 'Floor plans / sketches shown before Next Steps'),
    drawings.map((d, i) =>
      React.createElement('div', { key: d.id || i, style: { background: C.bgLight, padding: 8, marginBottom: 10, borderLeft: `3px solid ${C.gold}`, display: 'flex', gap: 8, alignItems: 'center' } },
        React.createElement('img', { src: d.dataUrl, alt: d.name || 'drawing', style: { width: 56, height: 56, objectFit: 'cover', flexShrink: 0, border: `1px solid ${C.border}`, background: '#fff' } }),
        React.createElement('div', { style: { flex: 1, minWidth: 0 } },
          React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.slate, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, d.name || 'Drawing ' + (i + 1)),
          React.createElement('div', { style: { fontFamily: "'Figtree', sans-serif", fontSize: 9, color: C.goldDark } }, (d.w && d.h) ? d.w + ' × ' + d.h : '')
        ),
        React.createElement('button', { onClick: () => move(i, -1), disabled: i === 0, title: 'Move up', style: { background: 'none', border: 'none', cursor: i === 0 ? 'default' : 'pointer', color: C.goldDark, fontSize: 12, padding: '0 2px', opacity: i === 0 ? 0.3 : 1 } }, '↑'),
        React.createElement('button', { onClick: () => move(i, 1), disabled: i === drawings.length - 1, title: 'Move down', style: { background: 'none', border: 'none', cursor: i === drawings.length - 1 ? 'default' : 'pointer', color: C.goldDark, fontSize: 12, padding: '0 2px', opacity: i === drawings.length - 1 ? 0.3 : 1 } }, '↓'),
        React.createElement('button', { onClick: () => onChange(drawings.filter((_, j) => j !== i)), title: 'Remove', style: { background: 'none', border: 'none', cursor: 'pointer', color: C.goldDark, fontSize: 13, padding: '0 2px' } }, '✕')
      )
    ),
    React.createElement('input', {
      ref: fileRef, type: 'file', accept: 'image/*', multiple: true,
      onChange: e => handleFiles(e.target.files),
      style: { display: 'none' },
    }),
    React.createElement('button', {
      onClick: () => fileRef.current && fileRef.current.click(),
      disabled: busy || atCap,
      style: { ...btnSmall(C.bgLight, C.slate), marginTop: 4, width: '100%', textAlign: 'center', cursor: (busy || atCap) ? 'default' : 'pointer', opacity: (busy || atCap) ? 0.5 : 1 },
    }, busy ? 'Processing…' : atCap ? `Maximum ${DD_MAX_COUNT} drawings` : '+ Upload Drawing')
  );
}


// ── Exports ───────────────────────────────────────────────────────────────────
// Make everything available to index.html and app.jsx via the window object.
// This is the browser-compatible equivalent of ES module exports.
Object.assign(window, { SectionAccordion, ExclusionsPanel, ProjectInfo, AllowancesPanel, RequiredItemsPanel, AddOnsPanel, DesignDrawingsPanel, C, btnSmall });
