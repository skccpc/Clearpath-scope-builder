// ─── Document Preview Component ─────────────────────────────────────────────
// Renders a branded, print-ready scope of work from the builder state

// ─── Review highlights ───────────────────────────────────────────────────────
// Review marks on a scope or exclusion line:
//   item.review     'new' | 'changed' | 'deleted'
//   item.reviewFrom  the text before the change (for 'changed')
//
// Colors are Excel's conditional-formatting presets (light fill, dark text):
// "Green Fill with Dark Green Text", "Yellow Fill with Dark Yellow Text" and
// "Light Red Fill with Dark Red Text".
const REVIEW_STYLES = {
  new:     { bg:'#C6EFCE', edge:'#006100', tag:'New',     accept:'Keep this line',       undo:'Remove this line' },
  changed: { bg:'#FFEB9C', edge:'#9C5700', tag:'Changed', accept:'Keep the new wording', undo:'Go back to the original wording' },
  deleted: { bg:'#FFC7CE', edge:'#9C0006', tag:'Delete',  accept:'Delete this line',     undo:'Keep this line' },
};
window.REVIEW_STYLES = REVIEW_STYLES;

// Text you can click into and edit in the on-screen preview. Saves on blur;
// Enter also saves unless the field is multiline (where Enter is a new line),
// Escape cancels, and clearing it out puts the old text back. Paste comes in as
// plain text.
//
// React never renders the text as children: once someone has typed into a
// contentEditable, React's idea of the DOM is stale and patching it can crash.
// The text is written in through the ref instead, and only while the field
// isn't being edited, so an autosave re-render never yanks the cursor.
function Editable({ value, onSave, multiline = false, style = {}, accent = '#83443D' }) {
  const ref = React.useRef(null);
  const [focused, setFocused] = React.useState(false);
  const [hover, setHover] = React.useState(false);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.innerText !== value) el.innerText = value;
  }, [value]);
  function commit() {
    const el = ref.current;
    const t = el.innerText.replace(/\u00a0/g, ' ').trim();
    if (!t) { el.innerText = value; return; }
    if (t !== value) onSave(t);
  }
  return React.createElement('span', {
    ref,
    contentEditable: 'plaintext-only',
    suppressContentEditableWarning: true,
    spellCheck: focused,
    title: 'Click to edit',
    onFocus: () => setFocused(true),
    onBlur: () => { setFocused(false); commit(); },
    onMouseEnter: () => setHover(true),
    onMouseLeave: () => setHover(false),
    onKeyDown: e => {
      if (e.key === 'Escape') { e.preventDefault(); ref.current.innerText = value; ref.current.blur(); }
      else if (e.key === 'Enter' && !multiline) { e.preventDefault(); ref.current.blur(); }
    },
    style: {
      cursor: 'text',
      borderRadius: 2,
      transition: 'background 0.1s',
      ...(multiline ? { whiteSpace: 'pre-wrap', display: 'block' } : {}),
      ...style,
      ...(hover && !focused ? { background: 'rgba(131,68,61,0.07)' } : {}),
      ...(focused ? { outline: `2px solid ${accent}`, outlineOffset: 2, background: 'white', color: '#3F4E5A', textDecoration: 'none' } : {}),
    },
  });
}

// A highlighted line. The text is editable in place and saves on blur
// (Enter also commits). Accept and Undo both clear the highlight; what they
// do to the line itself depends on the mark — see settleLine in index.html.
//
// Defined at module level, not inside ScopeDocument, so its identity is stable
// across renders — otherwise an autosave re-render would remount the line and
// drop the cursor out of a line mid-edit.
function ReviewLine({ item, onAction }) {
  const slate = '#3F4E5A', goldDark = '#a8a09a';
  const st = REVIEW_STYLES[item.review];
  const btn = (label, title, color, action) => React.createElement('button', {
    title, onClick: () => onAction(action),
    style:{ fontFamily:"'Figtree', sans-serif", fontSize:9, fontWeight:500, letterSpacing:'0.08em', textTransform:'uppercase', background:'white', color, border:`1px solid ${color}`, padding:'3px 7px', cursor:'pointer', whiteSpace:'nowrap' }
  }, label);
  // Text on top, Accept / Undo underneath, so the line keeps its full width —
  // the exclusions print in two narrow columns.
  return React.createElement('div', {
    style:{ padding:'6px 8px', margin:'3px 0', background:st.bg, borderLeft:`3px solid ${st.edge}`, breakInside:'avoid', fontFamily:"'Figtree', sans-serif", fontWeight:300, fontSize:11, lineHeight:1.6, color:slate }
  },
    React.createElement('div', {},
      React.createElement('span', { style:{ fontSize:8, fontWeight:600, letterSpacing:'0.12em', textTransform:'uppercase', color:st.edge, marginRight:6 } }, st.tag),
      React.createElement(Editable, {
        value: item.text, onSave: t => onAction('edit', t), accent: st.edge,
        style:{ borderBottom:'1px dashed rgba(63,78,90,0.35)', textDecoration: item.review === 'deleted' ? 'line-through' : 'none' }
      }),
      (item.review === 'changed' || item.review === 'deleted') && item.reviewFrom && React.createElement('div', {
        style:{ fontSize:10, fontStyle:'italic', color:goldDark, marginTop:2 }
      }, 'Was: ', React.createElement('span', { style:{ textDecoration:'line-through' } }, item.reviewFrom))
    ),
    React.createElement('div', { style:{ display:'flex', gap:4, marginTop:4 } },
      btn('✓ Accept', st.accept, st.edge, 'accept'),
      btn('↶ Undo',  st.undo,   slate,   'undo')
    )
  );
}


// `review` is only passed by the on-screen preview. When it is, the document is
// live: scope lines, exclusions and the project's own text (name, address,
// overview, schedule notes, deposit memo, required items and add-ons) can be
// clicked and edited in place, and lines carrying a review mark (see
// REVIEW_STYLES) render highlighted with Accept / Undo buttons.
//   review.onLine(kind, sectionId, idx, action, text)  a scope / exclusion line
//   review.onInfo(key, text)                            an info field
//   review.onBox(kind, idx, key, text)                  'required' | 'addOn'
// Every export renders without it, so neither editing nor highlights ever
// reach a PDF, a print or the .docx.
function ScopeDocument({ info, sections, exclusions, allowances, addOns = [], requiredItems = [], designDrawings = [], review = null }) {
  const slate = '#3F4E5A', offwhite = '#EFECE8', magnolia = '#83443D', gold = '#C3BDB1', goldDark = '#a8a09a', border = '#ece8e3';

  const includedSections = sections.filter(s => s.items.some(i => i.included));
  const includedExclusions = exclusions.filter(e => e.included);

  // Allowances are a fixed checkbox list: { id, label, amount, included }.
  // Scopes saved by an earlier version of the app have no `included` field at
  // all, so "missing" has to read as included — only an explicit false keeps an
  // allowance off the document entirely.
  const includedAllowances = allowances.filter(a => a.included !== false);

  // Price and schedule are derived rather than typed. One price is entered and
  // printed only as a ±10% band; the four schedule dates come from today plus
  // the two phase durations. All of that logic lives in ScopeSchedule.js, which
  // the script tags load before this file.
  const range = window.cpPriceRange(info.estimate);

  // Every dollar amount prints through the same normalizer the editor's money
  // fields use on blur, so projects saved before that existed still read as
  // "$ 10,000". Non-amounts ("TBD", a hand-typed range) pass through unchanged.
  const money = window.cpMoneyInput;
  const sched = window.cpComputeSchedule(info);

  // Styles
  const docStyle = { fontFamily: "'Figtree', sans-serif", fontWeight: 300, fontSize: 11, color: slate, background: '#fff', width: '100%' };

  function SecTitle({ text }) {
    return React.createElement('div', {
      style: { display:'flex', alignItems:'stretch', gap:0, margin:'32px 0 14px' }
    },
      React.createElement('div', { style: { width:3, background:magnolia, flexShrink:0 } }),
      React.createElement('div', {
        style: { fontFamily:"'Cormorant Garamond', Georgia, serif", fontWeight:500, fontSize:20, color:slate, paddingLeft:14, lineHeight:1.1, letterSpacing:'-0.01em' }
      }, text)
    );
  }

  function SubTitle({ text }) {
    return React.createElement('div', {
      style: { display:'flex', alignItems:'stretch', gap:0, margin:'16px 0 8px' }
    },
      React.createElement('div', { style:{ width:2, background:gold, flexShrink:0 } }),
      React.createElement('div', {
        style:{ fontFamily:"'Figtree', sans-serif", fontWeight:500, fontSize:9, letterSpacing:'0.18em', textTransform:'uppercase', color:slate, paddingLeft:12, paddingTop:2 }
      }, text)
    );
  }

  // Text that's editable in the live preview and plain everywhere else.
  // Called as a function, not rendered as a component defined in here: a
  // component defined inside ScopeDocument is a new type on every render, so
  // React would remount it and drop the cursor out of a field mid-edit.
  const txt = (value, onSave, multiline = false) =>
    review ? React.createElement(Editable, { value: value || '', onSave, multiline }) : value;

  // A scope or exclusion line: highlighted when it carries a review mark,
  // a plain bullet otherwise (editable in the live preview).
  const line = (item, key, onAction) =>
    review && REVIEW_STYLES[item.review]
      ? React.createElement(ReviewLine, { key, item, onAction })
      : React.createElement('div', {
          key,
          style: { display:'flex', alignItems:'flex-start', gap:10, padding:'4px 0', fontFamily:"'Figtree', sans-serif", fontWeight:300, fontSize:11, lineHeight:1.6, color:slate, breakInside:'avoid' }
        },
          React.createElement('span', { style:{ color:gold, flexShrink:0 } }, '—'),
          React.createElement('span', { style:{ flex:1, minWidth:0 } }, txt(item.text, t => onAction('edit', t)))
        );

  function Rule() {
    return React.createElement('div', { style:{ height:1, background:border, margin:'24px 0' } });
  }

  function AllowanceBox({ amount, label, desc }) {
    return React.createElement('div', {
      style: { display:'flex', alignItems:'center', gap:20, background:'#F5F2EF', borderLeft:`3px solid ${magnolia}`, padding:'12px 16px', margin:'10px 0' }
    },
      React.createElement('div', {
        style: { fontFamily:"'Cormorant Garamond', Georgia, serif", fontWeight:500, fontSize:26, color:magnolia, lineHeight:1, whiteSpace:'nowrap' }
      }, money(amount)),
      React.createElement('div', {},
        React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontWeight:500, fontSize:9, letterSpacing:'0.12em', textTransform:'uppercase', color:slate, marginBottom:3 } }, label),
        desc && React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontWeight:300, fontSize:10, lineHeight:1.5, color:slate, opacity:0.8 } }, desc)
      )
    );
  }

  // Title + price box with an optional description. Shared by the
  // Required-Not-Included items and the Optional Add-Ons; only the accent and
  // the fallback title differ.
  // A plain function rather than a component, for the same reason as txt().
  // kind and idx say where an in-place edit is saved.
  function pricedBox(key, item, accent, fallback, kind, idx) {
    const save = field => t => review.onBox(kind, idx, field, t);
    return React.createElement('div', {
      key,
      style: { background:'#F5F2EF', borderLeft:`3px solid ${accent}`, padding:'18px 22px', marginBottom:12 }
    },
      React.createElement('div', { style:{ display:'flex', alignItems:'baseline', justifyContent:'space-between', gap:20, marginBottom: item.desc ? 10 : 0 } },
        React.createElement('div', {
          style:{ fontFamily:"'Cormorant Garamond', Georgia, serif", fontWeight:500, fontSize:20, color:slate, lineHeight:1.2 }
        }, txt(item.title || fallback, save('title'))),
        item.amount && React.createElement('div', {
          style:{ fontFamily:"'Cormorant Garamond', Georgia, serif", fontWeight:500, fontSize:22, color:magnolia, whiteSpace:'nowrap' }
        }, money(item.amount))
      ),
      item.desc && React.createElement('p', {
        style:{ fontFamily:"'Figtree', sans-serif", fontWeight:300, fontSize:11, lineHeight:1.65, color:slate, whiteSpace:'pre-wrap' }
      }, txt(item.desc, save('desc'), true))
    );
  }

  const realRequired = requiredItems.filter(a => a.title || a.amount || a.desc);
  const realAddOns = addOns.filter(a => a.title || a.amount || a.desc);

  return React.createElement('div', { id: review ? 'scope-document-review' : 'scope-document', style:docStyle },

    // Header — logo only, centered in blue band
    React.createElement('div', { style:{ background:slate, padding:'40px 64px', display:'flex', alignItems:'center', justifyContent:'center' } },
      React.createElement('img', {
        src: (typeof document!=='undefined' && (document.getElementById('__logo_wordmark')||{}).src) || 'assets/ClearPath-Wordmark-Limestone.png',
        alt: 'ClearPath Construction',
        style: { height: 80, width: 'auto', display: 'block' }
      })
    ),

    // Body
    React.createElement('div', { style:{ padding:'48px 64px' } },

      // Title block — project name + prepared date, sits above the first section
      React.createElement('div', { style:{ marginBottom: 36 } },
        React.createElement('div', {
          style:{ fontFamily:"'Cormorant Garamond', Georgia, serif", fontWeight:500, fontSize:36, color:slate, lineHeight:1.1, letterSpacing:'-0.01em' }
        }, txt(info.projectName || 'Project Name', t => review.onInfo('projectName', t))),
        // Project address, directly under the name
        info.address && React.createElement('div', {
          style:{ fontFamily:"'Figtree', sans-serif", fontWeight:300, fontSize:13, color:slate, marginTop:8, letterSpacing:'0.02em' }
        }, txt(info.address, t => review.onInfo('address', t))),
        React.createElement('div', {
          style:{ fontFamily:"'Figtree', sans-serif", fontSize:11, color:goldDark, marginTop:6, letterSpacing:'0.04em' }
        }, `Prepared ${info.date || 'Date'} · Preliminary`)
      ),

      // Project Description
      info.description && React.createElement('div', { style:{ marginBottom:8 } },
        React.createElement(SecTitle, { text:'Project Overview' }),
        React.createElement('p', {
          style:{ fontFamily:"'Figtree', sans-serif", fontWeight:300, fontSize:12, lineHeight:1.7, color:slate, whiteSpace:'pre-wrap' }
        }, txt(info.description, t => review.onInfo('description', t), true))
      ),

      info.description && React.createElement(Rule),

      // Inclusions
      includedSections.length > 0 && React.createElement('div', {},
        React.createElement(SecTitle, { text:'Inclusions' }),
        includedSections.map(section => {
          const activeItems = section.items.filter(i => i.included);
          if (!activeItems.length) return null;
          return React.createElement('div', { key:section.id, style:{ marginBottom:4 } },
            React.createElement(SubTitle, { text:section.title }),
            activeItems.map((item, i) =>
              line(item, i, (action, text) => review.onLine('section', section.id, section.items.indexOf(item), action, text))
            )
          );
        })
      ),

      // Allowances — deliberately outside the Inclusions guard above. The
      // allowance figures are contractual either way, so they still have to
      // print on a scope where no line item happens to be checked.
      //
      // An unchecked allowance simply doesn't print: it is not listed anywhere
      // on the document.
      includedAllowances.length > 0 && React.createElement('div', { style:{ marginTop:20 } },
        React.createElement(SubTitle, { text:'Included Allowances' }),
        includedAllowances.map((a, i) =>
          // Keyed on id where present: filtering shifts array indices, so the
          // index alone is not a stable identity across renders.
          React.createElement(AllowanceBox, { key:a.id || i, amount:a.amount, label:a.label, desc:a.desc || '' })
        )
      ),

      React.createElement(Rule),

      // Exclusions
      includedExclusions.length > 0 && React.createElement('div', {},
        React.createElement(SecTitle, { text:'Standard Exclusions' }),
        React.createElement('p', { style:{ fontFamily:"'Figtree', sans-serif", fontWeight:300, fontSize:11, lineHeight:1.75, marginBottom:14, opacity:0.8 } },
          'The following items are excluded from this scope of work unless specifically noted. Any excluded item encountered will be addressed via written change order prior to proceeding.'
        ),
        React.createElement('div', { style:{ columns:2, columnGap:32 } },
          includedExclusions.map((e, i) =>
            line(e, i, (action, text) => review.onLine('exclusion', null, exclusions.indexOf(e), action, text))
          )
        )
      ),

      React.createElement(Rule),

      // Preliminary price. The figure that was entered is the headline: if the
      // scope and selections hold, that is what the job costs. The ±10% band
      // sits under it as a note — the room the price could still move in, not
      // the quote itself.
      //
      // The box shows for any non-empty price (so "TBD" still prints), while
      // the range note needs a figure that parses — hence the separate `range`
      // check inside.
      info.estimate && React.createElement('div', {},
        React.createElement('div', {
          style:{ background:slate, padding:'24px 32px', display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:24 }
        },
          React.createElement('div', {},
            React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontSize:9, letterSpacing:'0.2em', textTransform:'uppercase', color:gold, marginBottom:8 } }, 'Preliminary Estimated Total'),
            React.createElement('div', { style:{ fontFamily:"'Cormorant Garamond', Georgia, serif", fontWeight:500, fontSize:42, color:offwhite, lineHeight:1 } }, money(info.estimate)),
            range && React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontSize:11, color:'rgba(239,236,232,0.65)', marginTop:8 } },
              `Budgetary range: ${range.rangeLabel}`
            ),
            range && React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontSize:10, color:'rgba(239,236,232,0.4)', marginTop:4 } },
              window.CP_RANGE_DISCLAIMER
            ),
            React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontSize:11, fontWeight:500, color:gold, marginTop:12 } },
              window.cpScopeValidNote(info)
            )
          )
        )
      ),

      // Required — Not Included. Work the project needs (e.g. a utility
      // hookup for a detached building) but that is priced on its own, so it
      // sits right after the total with a line saying it isn't in it.
      realRequired.length > 0 && React.createElement('div', {},
        React.createElement(SecTitle, { text:'Required — Not Included' }),
        React.createElement('div', {
          style:{ fontFamily:"'Figtree', sans-serif", fontSize:10, fontStyle:'italic', color:goldDark, marginBottom:12 }
        }, 'Required for this project but not included in the estimated total above. Prices are estimates and will be finalized during design.'),
        realRequired.map((a, i) => pricedBox(a.id || i, a, magnolia, 'Required Item', 'required', requiredItems.indexOf(a))),
        React.createElement(Rule)
      ),

      // Optional Add-Ons — boxes only, no header / description
      realAddOns.length > 0 && React.createElement('div', { style:{ marginTop: 12 } },
        realAddOns.map((a, i) => pricedBox(a.id || i, a, gold, 'Add-On', 'addOn', addOns.indexOf(a))),
        React.createElement(Rule)
      ),

      // Schedule — six dates derived from the design start, the two phase
      // durations and the fixed pre-construction phase between them. The section is unconditional: cpComputeSchedule always
      // returns a full schedule, defaults and a derived start included.
      React.createElement('div', {},
        React.createElement(SecTitle, { text:'Potential Schedule' }),
        React.createElement('div', {
          style:{ display:'grid', gridTemplateColumns:'repeat(2, 1fr)', gap:16, marginBottom:14 }
        },
          [
            ['Design Start',          window.cpFormatDate(sched.designStart)],
            ['Design Complete',       window.cpFormatDate(sched.designComplete)],
            ['Pre-Construction Start',    window.cpFormatDate(sched.preconStart)],
            ['Pre-Construction Complete', window.cpFormatDate(sched.preconComplete)],
            ['Construction Start',    window.cpFormatDate(sched.constructionStart)],
            ['Construction Complete', window.cpFormatDate(sched.constructionComplete)]
          ].map(([label, value], i) =>
            React.createElement('div', {
              key:i,
              style:{ background:'#F5F2EF', borderLeft:`3px solid ${magnolia}`, padding:'14px 18px' }
            },
              React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontSize:9, letterSpacing:'0.18em', textTransform:'uppercase', color:goldDark, marginBottom:6, fontWeight:500 } }, label),
              React.createElement('div', { style:{ fontFamily:"'Cormorant Garamond', Georgia, serif", fontWeight:500, fontSize:18, color:slate, lineHeight:1.2 } }, value)
            )
          )
        ),
        info.scheduleNotes && React.createElement('p', {
          style:{ fontFamily:"'Figtree', sans-serif", fontWeight:300, fontSize:11, lineHeight:1.7, color:slate, whiteSpace:'pre-wrap', marginTop:6 }
        }, txt(info.scheduleNotes, t => review.onInfo('scheduleNotes', t), true)),
        React.createElement(Rule)
      ),

      // Design Drawing — uploaded floor plans / sketches, stacked full-width
      designDrawings.length > 0 && React.createElement('div', {},
        React.createElement(SecTitle, { text:'Design Drawing' }),
        designDrawings.map((d, i) =>
          React.createElement('div', {
            key:d.id || i,
            style:{ pageBreakInside:'avoid', breakInside:'avoid', textAlign:'center', marginBottom:16 }
          },
            React.createElement('img', {
              src:d.dataUrl,
              alt:d.name || ('Design drawing ' + (i + 1)),
              style:{ maxWidth:'100%', height:'auto', border:`1px solid ${border}` }
            })
          )
        ),
        React.createElement(Rule)
      ),

      // Next Steps
      info.deposit && React.createElement('div', {},
        React.createElement(SecTitle, { text:'Next Steps' }),
        React.createElement('div', { style:{ marginBottom:24 } },
          [
            `Review and approve this scope of work.`,
            `Sign the Design Agreement via DocuSign.`,
            `Submit the Design Deposit of ${money(info.deposit)} via USPS Certified Mail.`,
            `We'll schedule your design selections session with our professional designer.`
          ].map((text, i) =>
            React.createElement('div', {
              key:i,
              style:{ display:'flex', alignItems:'flex-start', gap:14, padding:'12px 0', borderBottom:`1px solid ${border}` }
            },
              React.createElement('span', { style:{ fontFamily:"'Cormorant Garamond', Georgia, serif", fontSize:22, fontWeight:500, color:magnolia, flexShrink:0, width:24, textAlign:'center' } }, i+1),
              React.createElement('span', { style:{ fontFamily:"'Figtree', sans-serif", fontWeight:300, fontSize:11, lineHeight:1.6, paddingTop:3 } }, text)
            )
          )
        ),
        info.depositMemo && React.createElement('div', {
          style:{ background:'#F5F2EF', borderLeft:`3px solid ${magnolia}`, padding:'16px 20px', marginTop:8 }
        },
          React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontSize:9, letterSpacing:'0.2em', textTransform:'uppercase', color:goldDark, marginBottom:10, fontWeight:500 } }, 'Design Deposit — Payment Details'),
          [['Make Check Payable To','ClearPath Construction'],['Amount',money(info.deposit)],['Memo',txt(info.depositMemo, t => review.onInfo('depositMemo', t))],['Mail To','ClearPath Construction  ·  416 W Main St., Lebanon, TN 37087  ·  Via USPS Certified Mail']].map(([l,v],i)=>
            React.createElement('div', { key:i, style:{ display:'flex', gap:20, marginBottom:6, alignItems:'center' } },
              React.createElement('span', { style:{ fontFamily:"'Figtree', sans-serif", fontWeight:500, fontSize:10, width:160, flexShrink:0 } }, l),
              React.createElement('span', { style:{ fontFamily:l==='Amount'?"'Cormorant Garamond',Georgia,serif":"'Figtree',sans-serif", fontSize:l==='Amount'?16:10, fontWeight:300, color:l==='Amount'?magnolia:slate } }, v)
            )
          )
        ),

        // Signature
        React.createElement('div', { style:{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:40, marginTop:48 } },
          ['Client Signature', 'ClearPath Construction'].map(label =>
            React.createElement('div', { key:label },
              React.createElement('div', { style:{ borderBottom:`1px solid ${slate}`, height:36, marginBottom:6 } }),
              React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontSize:9, letterSpacing:'0.12em', textTransform:'uppercase', color:goldDark } }, label),
              React.createElement('div', { style:{ fontFamily:"'Figtree', sans-serif", fontSize:9, color:goldDark, marginTop:2, fontWeight:300 } }, 'Date: _______________')
            )
          )
        )
      ),

      // Footer
      React.createElement('div', { style:{ borderTop:`1px solid ${border}`, paddingTop:12, marginTop:40, textAlign:'center', fontFamily:"'Figtree', sans-serif", fontSize:8, color:goldDark, letterSpacing:'0.04em' } },
        'ClearPath Construction  ·  416 W Main St., Lebanon, TN 37087  ·  hello@clearpathcustom.com  ·  629-263-0659'
      )
    )
  );
}

Object.assign(window, { ScopeDocument });
