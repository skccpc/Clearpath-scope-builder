/**
 * FastEstimator.jsx — the Fast Estimator: a click-through estimate for sales
 *
 * Generic: knows nothing about garages, kitchens or baths. Each project type
 * is a settings file in estimators/ that registers itself on
 * window.FAST_ESTIMATORS (see estimators/garage.js for the shape). This file
 * supplies:
 *
 *   buildEstimateScope(type, scope, est)   pure: template scope + answers →
 *                                          { scope, log }
 *   FastEstimator                          the page: pick a type (skipped
 *                                          when only one exists), Client,
 *                                          the type's steps, Review, Create
 *
 * Every answer is saved on the new project as info.fastEstimate
 * ({ type, answers, … }) for the Google Sheet step (Apps Script, not built
 * yet). See GARAGE_ESTIMATOR.md.
 */


// ── Registry ──────────────────────────────────────────────────────────────────

// Types in the order their files loaded. A type with hidden: true is skipped
// (for one that's half-built).
function feTypes() {
  return Object.values(window.FAST_ESTIMATORS || {}).filter(t => !t.hidden);
}


// ── Scope adjustment ──────────────────────────────────────────────────────────

function feFill(text, values) {
  return String(text).replace(/\{(\w+)\}/g, (m, k) => (values[k] !== undefined && values[k] !== null ? values[k] : m));
}

// Finds a section by id, then exact title, then a title that starts with it.
function feFindSection(sections, key) {
  const k = String(key).toLowerCase();
  return sections.find(s => s.id === key)
    || sections.find(s => (s.title || '').toLowerCase() === k)
    || sections.find(s => (s.title || '').toLowerCase().startsWith(k));
}

function feLineMatches(item, match) {
  return match instanceof RegExp ? match.test(item.text || '') : item.id === match;
}

let feIdCounter = 0;
function feNewId() {
  feIdCounter += 1;
  return 'fe_' + Date.now() + '_' + feIdCounter;
}

// Applies a list of edits to sections in place, recording each change in
// `log` as { kind, section, text, warning? } for the Review screen.
function feApplyEdits(sections, edits, values, log) {
  (edits || []).forEach(edit => {
    let sec = feFindSection(sections, edit.section);
    if (!sec) {
      // The template doesn't have this section: add it, titled from the key.
      const title = /^[a-z_]+$/.test(edit.section)
        ? edit.section.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
        : edit.section;
      sec = { id: 'custom_' + feNewId(), title, defaultOpen: false, items: [], custom: true };
      sections.push(sec);
    }
    const items = sec.items || (sec.items = []);
    const text = edit.text !== undefined ? feFill(edit.text, values) : undefined;

    if (edit.op === 'add') {
      items.push({ id: feNewId(), text, included: true, custom: true });
      log.push({ kind: 'added', section: sec.title, text });

    } else if (edit.op === 'set') {
      // Prefer a checked line, so an unchecked alternative isn't reworded.
      const item = items.find(i => i.included && feLineMatches(i, edit.match))
        || items.find(i => feLineMatches(i, edit.match));
      if (item) {
        item.text = text;
        item.included = true;
        log.push({ kind: 'changed', section: sec.title, text });
      } else {
        // The line to reword wasn't found (the template changed). Add the
        // text instead so nothing is lost, and flag it.
        items.push({ id: feNewId(), text, included: true, custom: true });
        log.push({ kind: 'added', section: sec.title, text, warning: 'Expected line not found in template, so it was added as a new line.' });
      }

    } else if (edit.op === 'include') {
      items.filter(i => feLineMatches(i, edit.match)).forEach(i => {
        if (!!i.included !== !!edit.on) {
          i.included = !!edit.on;
          log.push({ kind: edit.on ? 'checked' : 'unchecked', section: sec.title, text: i.text });
        }
      });
    }
  });
}

function feVisible(field, est) {
  return !field.showIf || field.showIf(est);
}

function feChosenOption(field, est) {
  return (field.options || []).find(o => String(o.id) === String(est[field.key]));
}

// Template scope + answers → { scope, log }. Never modifies `scope`.
// Order: the type's always-on edits, then each visible field's edits for its
// answer, in step order.
function buildEstimateScope(type, scope, est) {
  const out = JSON.parse(JSON.stringify(scope || {}));
  out.sections = out.sections || [];
  const values = { ...est, ...(type.values ? type.values(est) : {}) };
  const log = [];
  const apply = edits => feApplyEdits(out.sections, edits, values, log);

  (type.edits || []).forEach(e => { if (!e.when || e.when(est)) apply([e]); });

  (type.steps || []).forEach(step => (step.fields || []).forEach(field => {
    if (!feVisible(field, est)) return;
    if (field.type === 'choice') {
      const opt = feChosenOption(field, est);
      if (opt) apply(opt.edits);
    } else if (field.type === 'toggle' && field.edits) {
      apply(est[field.key] ? field.edits.yes : field.edits.no);
    }
  }));

  return { scope: out, log };
}

// Plain-words answer for one field, for the Review screen.
function feAnswerText(field, est) {
  const v = est[field.key];
  if (field.type === 'choice') { const o = feChosenOption(field, est); return o ? o.label : '—'; }
  if (field.type === 'toggle') return v ? field.yes : field.no;
  if (field.type === 'number') return (v === '' || v === undefined ? '—' : v) + (field.suffix ? ' ' + field.suffix : '');
  return String(v ?? '—');
}


// ── Page pieces ───────────────────────────────────────────────────────────────

const feLabel = { fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 6, display: 'block' };
const feInput = { width: '100%', boxSizing: 'border-box', fontFamily: "'Figtree', sans-serif", fontSize: 14, border: `1px solid ${C.border}`, padding: '10px 12px', color: C.slate, outline: 'none', background: 'white' };
const feBtn = { fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', padding: '11px 22px', cursor: 'pointer' };

// A large tappable choice.
function FeChoice({ selected, onClick, title, detail, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} style={{
      textAlign: 'left', padding: '16px 18px', cursor: disabled ? 'default' : 'pointer', fontFamily: "'Figtree', sans-serif",
      background: selected ? C.bgLight : 'white', opacity: disabled ? 0.5 : 1,
      border: `1px solid ${selected ? C.magnolia : C.border}`,
      borderLeft: `4px solid ${selected ? C.magnolia : C.border}`,
    }}>
      <div style={{ fontSize: 15, color: C.slate, fontWeight: selected ? 600 : 400 }}>{title}</div>
      {detail && <div style={{ fontSize: 12, color: C.goldDark, marginTop: 4 }}>{detail}</div>}
    </button>
  );
}

function FeChoices({ children }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>{children}</div>;
}

// One field of a type's step, drawn from its settings.
function FeField({ field, est, set }) {
  const label = field.label && <span style={feLabel}>{field.label}</span>;

  if (field.type === 'choice') {
    return (
      <div>
        {label}
        <FeChoices>
          {field.options.map(o => (
            <FeChoice key={String(o.id)} selected={String(est[field.key]) === String(o.id)} title={o.label} detail={o.detail}
              onClick={() => set({ [field.key]: o.id, ...(o.set || {}) })} />
          ))}
        </FeChoices>
      </div>
    );
  }
  if (field.type === 'toggle') {
    return (
      <div>
        {label}
        <FeChoices>
          <FeChoice selected={!est[field.key]} onClick={() => set({ [field.key]: false })} title={field.no} />
          <FeChoice selected={!!est[field.key]} onClick={() => set({ [field.key]: true })} title={field.yes} />
        </FeChoices>
      </div>
    );
  }
  if (field.type === 'number') {
    return (
      <div>
        <label style={feLabel}>{field.label}</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input type="number" min="0" value={est[field.key]} onChange={e => set({ [field.key]: e.target.value })} style={{ ...feInput, width: 110 }} />
          {field.suffix && <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 13, color: C.goldDark }}>{field.suffix}</span>}
        </div>
      </div>
    );
  }
  return null;
}

// A step's fields. Consecutive number fields sit side by side.
function FeStepBody({ step, est, set }) {
  const visible = step.fields.filter(f => feVisible(f, est));
  const groups = [];
  visible.forEach(f => {
    const last = groups[groups.length - 1];
    if (f.type === 'number' && last && last.number) last.fields.push(f);
    else groups.push({ number: f.type === 'number', fields: [f] });
  });
  return (
    <div style={{ display: 'grid', gap: 22 }}>
      {groups.map((g, i) => g.number
        ? <div key={i} style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>{g.fields.map(f => <FeField key={f.key} field={f} est={est} set={set} />)}</div>
        : <FeField key={g.fields[0].key} field={g.fields[0]} est={est} set={set} />)}
    </div>
  );
}


// ── The page ──────────────────────────────────────────────────────────────────

function FastEstimator({ onBack, onCreated }) {
  const types = feTypes();
  // With one type there's nothing to pick, so start in it.
  const [typeId, setTypeId] = React.useState(types.length === 1 ? types[0].id : null);
  const type = typeId ? window.FAST_ESTIMATORS[typeId] : null;

  return type
    ? <FeWizard key={type.id} type={type} onBack={types.length > 1 ? () => setTypeId(null) : onBack} onHome={onBack} onCreated={onCreated} />
    : <FeShell onHome={onBack}>
        <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 28, color: C.slate, marginBottom: 24 }}>What are you estimating?</div>
        <FeChoices>
          {types.map(t => <FeChoice key={t.id} title={t.label} detail={t.description} onClick={() => setTypeId(t.id)} />)}
        </FeChoices>
      </FeShell>;
}

// Top bar and centered column shared by every screen.
function FeShell({ onHome, stepBar, children }) {
  const only = feTypes();
  return (
    <div style={{ minHeight: '100vh', background: C.bgLight, display: 'flex', flexDirection: 'column' }}>
      <div style={{ background: C.slate, height: 52, display: 'flex', alignItems: 'center', padding: '0 24px', gap: 16, flexShrink: 0 }}>
        <button onClick={onHome} style={{ ...feBtn, padding: '6px 12px', background: 'none', color: C.gold, border: '1px solid rgba(195,189,177,0.5)' }}>← Home</button>
        <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.28em', textTransform: 'uppercase', color: C.gold }}>Fast Estimator</div>
      </div>
      {stepBar}
      <div style={{ flex: 1, overflow: 'auto' }}>
        <div style={{ maxWidth: 820, margin: '0 auto', padding: '32px 24px 48px' }}>
          {/* While only one type exists, say so. Goes away by itself once a
              second type's file is added. */}
          {only.length === 1 && (
            <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 12, color: C.slate, background: '#FFEB9C', borderLeft: '3px solid #9C5700', padding: '9px 14px', marginBottom: 24 }}>
              The Fast Estimator covers <strong>{only[0].labelPlural || only[0].label} only</strong> for now.
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

function FeWizard({ type, onBack, onHome, onCreated }) {
  const steps = [{ title: 'Client', client: true }, ...type.steps, { title: 'Review', review: true }];
  const [stepIndex, setStepIndex] = React.useState(0);
  const [est, setEst] = React.useState(() => ({ name: '', client: '', address: '', ...JSON.parse(JSON.stringify(type.defaults || {})) }));
  const [template, setTemplate] = React.useState(null);   // { id, name, scope }
  const [loadError, setLoadError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const step = steps[stepIndex];

  // Load the type's scope template: by id, then by name if the id is gone.
  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      while (typeof window.cpGetTemplate !== 'function') await new Promise(r => setTimeout(r, 100));
      let { data, error } = await cpGetTemplate(type.templateId);
      if (!data && type.templateName) {
        const { data: list } = await cpListTemplates();
        const hit = (list || []).find(t => (t.title || '').toLowerCase() === type.templateName.toLowerCase());
        if (hit) ({ data, error } = await cpGetTemplate(hit.id));
      }
      if (cancelled) return;
      if (data) setTemplate(data);
      else setLoadError('Could not load the "' + (type.templateName || type.templateId) + '" template' + (error ? ': ' + error.message : '.'));
    }
    load();
    return () => { cancelled = true; };
  }, [type.id]);

  const set = (patch) => setEst(e => ({ ...e, ...patch }));
  const built = React.useMemo(() => (template ? buildEstimateScope(type, template.scope, est) : null), [template, est]);
  const hasName = !!est.name.trim();

  async function create() {
    if (!built) return;
    setSaving(true);
    const { name, client, address, ...answers } = est;
    const projectType = type.projectType || (built.scope.info && built.scope.info.projectType) || '';
    const identity = {
      projectName: name.trim(),
      clientName: client,
      address,
      date: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      projectType,
      // The answers, kept for the Google Sheet estimate (not wired up yet).
      fastEstimate: { type: type.id, answers, templateId: template.id, createdAt: new Date().toISOString() },
    };
    const state = stateFromScope(built.scope, identity);
    const { data, error } = await cpCreateProject({ name: identity.projectName, client_name: client, address, project_type: projectType, data: state });
    if (error) { setSaving(false); alert('Error: ' + error.message); return; }
    onCreated(data.id);
  }

  const stepBar = (
    <div style={{ background: 'white', borderBottom: `1px solid ${C.border}` }}>
      <div style={{ maxWidth: 820, margin: '0 auto', padding: '12px 24px', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {steps.map((s, i) => (
          <button key={s.title} type="button" disabled={i > stepIndex && !hasName} onClick={() => setStepIndex(i)} style={{
            fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase',
            padding: '5px 10px', cursor: 'pointer', border: 'none',
            background: i === stepIndex ? C.slate : 'transparent', color: i === stepIndex ? C.offwhite : i < stepIndex ? C.slate : C.goldDark,
          }}>{i + 1}. {s.title}</button>
        ))}
      </div>
    </div>
  );

  function body() {
    if (step.client) {
      return (
        <div style={{ display: 'grid', gap: 18 }}>
          <div><label style={feLabel}>Project name *</label>
            <input autoFocus value={est.name} onChange={e => set({ name: e.target.value })} placeholder={`e.g. Smith ${type.label}`} style={feInput} /></div>
          <div><label style={feLabel}>Client name</label>
            <input value={est.client} onChange={e => set({ client: e.target.value })} style={feInput} /></div>
          <div><label style={feLabel}>Address</label>
            <input value={est.address} onChange={e => set({ address: e.target.value })} style={feInput} /></div>
        </div>
      );
    }
    if (step.review) {
      const rows = [['Client', [est.client, est.address].filter(Boolean).join(', ') || '—']];
      type.steps.forEach(s => s.fields.filter(f => feVisible(f, est)).forEach(f => rows.push([f.label || s.title, feAnswerText(f, est)])));
      return (
        <>
          <div style={{ border: `1px solid ${C.border}`, marginBottom: 24 }}>
            {rows.map(([k, v], i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '200px 1fr', padding: '10px 16px', background: i % 2 ? C.bgLight : 'white', fontFamily: "'Figtree', sans-serif", fontSize: 13 }}>
                <div style={{ color: C.goldDark }}>{k}</div><div style={{ color: C.slate }}>{v}</div>
              </div>
            ))}
          </div>
          <span style={feLabel}>Scope changes from the template ({built ? built.log.length : 0})</span>
          <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 12, color: C.slate, lineHeight: 1.5 }}>
            {built && built.log.map((c, i) => (
              <div key={i} style={{ padding: '6px 0', borderBottom: `1px solid ${C.border}` }}>
                <span style={{ color: C.magnolia, textTransform: 'uppercase', fontSize: 9, letterSpacing: '0.1em', marginRight: 8 }}>{c.kind}</span>
                <span style={{ color: C.goldDark, marginRight: 8 }}>{c.section}</span>
                {c.text}
                {c.warning && <div style={{ color: '#9C5700', fontSize: 11 }}>{c.warning}</div>}
              </div>
            ))}
          </div>
          <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.goldDark, marginTop: 16 }}>
            The Google Sheet estimate isn't connected yet. Your answers are saved on the project so it can be filled in later.
          </div>
        </>
      );
    }
    return <FeStepBody step={step} est={est} set={set} />;
  }

  const last = stepIndex === steps.length - 1;
  const canNext = stepIndex !== 0 || hasName;

  return (
    <FeShell onHome={onHome} stepBar={stepBar}>
      <span style={feLabel}>{type.label}</span>
      <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 28, color: C.slate, marginBottom: 24 }}>{step.title}</div>
      {loadError
        ? <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 13, color: '#9C0006' }}>{loadError}</div>
        : body()}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 36 }}>
        <button type="button" onClick={() => (stepIndex ? setStepIndex(stepIndex - 1) : onBack())} style={{ ...feBtn, background: 'none', color: C.goldDark, border: `1px solid ${C.border}` }}>
          {stepIndex ? 'Back' : 'Cancel'}
        </button>
        {!last ? (
          <button type="button" disabled={!canNext} onClick={() => setStepIndex(stepIndex + 1)} style={{ ...feBtn, background: C.slate, color: C.offwhite, border: 'none', opacity: canNext ? 1 : 0.4 }}>Next</button>
        ) : (
          <button type="button" disabled={saving || !built} onClick={create} style={{ ...feBtn, background: C.magnolia, color: C.offwhite, border: 'none', opacity: saving || !built ? 0.5 : 1 }}>
            {saving ? 'Creating…' : !built ? 'Loading template…' : 'Create Project'}
          </button>
        )}
      </div>
    </FeShell>
  );
}

Object.assign(window, { FastEstimator, buildEstimateScope });
