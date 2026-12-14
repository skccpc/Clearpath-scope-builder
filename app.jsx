/**
 * app.jsx — Authentication shell, project management, and top-level routing
 *
 * This file is the entry point for the logged-in experience. It handles:
 *   1. Reading the user's session from the browser on page load
 *   2. Verifying the user is on the approved access list (in the background)
 *   3. Routing between the project list and the project editor
 *   4. Auto-saving project changes to the database as the user works
 *
 * It relies on:
 *   - window.cp* functions from supabase.js (database + auth helpers)
 *   - The App component from index.html (the actual scope builder UI)
 *   - UI components from ScopeComponents.jsx (C color palette, etc.)
 *
 * Loaded and transpiled by Babel directly in the browser — no build step.
 */


// Only these emails are allowed to delete projects. Compared case-insensitively.
// To grant another user delete access, add their email to this list.
const ADMIN_EMAILS = ['david@stewartknowles.com'];
function isAdmin(email) {
  return !!email && ADMIN_EMAILS.includes(email.toLowerCase());
}


// ─────────────────────────────────────────────────────────────────────────────
// FULL-SCREEN STATE SCREENS
// These are simple screens shown during auth transitions.
// ─────────────────────────────────────────────────────────────────────────────

// Shown for a fraction of a second while we read the session from localStorage.
// In practice the user should barely see this.
function Loading() {
  return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.slate }}>
      <div style={{ fontFamily: "'Figtree', sans-serif", color: C.gold, fontSize: 12, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
        Loading…
      </div>
    </div>
  );
}

// Shown when no active session exists — the user needs to sign in.
function SignIn() {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: C.slate, gap: 48 }}>
      <img src="assets/ClearPath-Wordmark-Limestone.png" alt="ClearPath" style={{ height: 36 }} />
      <button
        onClick={cpSignInGoogle}
        style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', fontWeight: 500, background: C.offwhite, color: C.slate, border: 'none', padding: '14px 32px', cursor: 'pointer' }}
      >
        Sign in with Google
      </button>
    </div>
  );
}

// Shown when a user has a valid Google account but their email is not on the
// approved list. They can sign out and try a different account.
function NotAllowed({ email }) {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: C.slate, gap: 12 }}>
      <img src="assets/ClearPath-Wordmark-Limestone.png" alt="ClearPath" style={{ height: 36, marginBottom: 20 }} />
      <div style={{ fontFamily: "'Figtree', sans-serif", color: C.gold, fontSize: 13 }}>
        Access pending for <strong>{email}</strong>
      </div>
      <div style={{ fontFamily: "'Figtree', sans-serif", color: 'rgba(195,189,177,0.6)', fontSize: 12 }}>
        Contact david@stewartknowles.com to request access.
      </div>
      <button
        onClick={cpSignOut}
        style={{ marginTop: 24, fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', background: 'none', color: C.gold, border: '1px solid rgba(195,189,177,0.35)', padding: '8px 18px', cursor: 'pointer' }}
      >
        Sign Out
      </button>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// PROJECT LIST
// The main dashboard — shows all saved projects with search and sort controls.
// ─────────────────────────────────────────────────────────────────────────────

// A single row in the project list table.
// Clicking the row opens the project. Deleting requires two clicks to confirm,
// preventing accidental deletions.
function ProjectRow({ project: p, onOpen, onDeleted, canDelete }) {
  // 'confirming' tracks whether the user has clicked Delete once already.
  // The second click triggers the actual deletion.
  const [confirming, setConfirming] = React.useState(false);

  async function handleDelete(e) {
    // Stop the row's onClick from firing (which would open the project)
    e.stopPropagation();
    if (!confirming) {
      // First click — switch to confirmation mode
      setConfirming(true);
      return;
    }
    // Second click — confirmed, delete it
    await cpDeleteProject(p.id);
    onDeleted();
  }

  // Format the date as "May 7, 2026" for display
  const updatedLabel = new Date(p.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <div
      onClick={() => onOpen(p.id)}
      style={{ display: 'grid', gridTemplateColumns: canDelete ? '2fr 1.5fr 2fr 120px 80px' : '2fr 1.5fr 2fr 120px', background: 'white', padding: '13px 20px', cursor: 'pointer', alignItems: 'center', borderBottom: `1px solid ${C.border}` }}
      onMouseEnter={e => e.currentTarget.style.background = C.bgLight}
      onMouseLeave={e => e.currentTarget.style.background = 'white'}
    >
      <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 13, color: C.slate, fontWeight: 500 }}>{p.name || '(Untitled)'}</div>
      <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 12, color: C.goldDark }}>{p.client_name || '—'}</div>
      <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 12, color: C.goldDark }}>{p.address || '—'}</div>
      <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.gold, textTransform: 'capitalize' }}>{updatedLabel}</div>
      {/* Delete button is only rendered for admin users (see ADMIN_EMAILS). */}
      {/* Stop click propagation here so clicking the delete button doesn't open the project */}
      {canDelete && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }} onClick={e => e.stopPropagation()}>
          <button
            onClick={handleDelete}
            onBlur={() => setConfirming(false)} // Cancel confirmation if focus leaves the button
            style={{ fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', background: confirming ? C.magnolia : 'none', color: confirming ? C.offwhite : C.gold, border: `1px solid ${confirming ? C.magnolia : C.border}`, padding: '4px 8px', cursor: 'pointer' }}
          >
            {confirming ? 'Confirm' : 'Delete'}
          </button>
        </div>
      )}
    </div>
  );
}

// Human label for a project type id. Falls back to de-slugging the raw value,
// so projects saved under the older type list still read sensibly.
function typeLabelOf(typeId) {
  if (!typeId) return '—';
  return projectTypeLabel(typeId) || String(typeId).replace(/_/g, ' ');
}

function shortDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Picker for "Copy from a past project". Past projects used to be individual
// rows in the Start From dropdown, which doesn't survive having more than a
// handful of them — this searches by client and project name, filters by type,
// and shows the date so the right one is identifiable at a glance.
//
// projects is the list already loaded by ProjectList, so opening this costs no
// extra network call.
function PastProjectPicker({ projects = [], onPick, onClose }) {
  const [search, setSearch] = React.useState('');
  const [type, setType] = React.useState('');

  // Only offer types that actually occur in the list — a filter that can return
  // nothing is just a trap.
  const types = [...new Set(projects.map(p => p.project_type).filter(Boolean))]
    .sort((a, b) => typeLabelOf(a).localeCompare(typeLabelOf(b)));

  const q = search.trim().toLowerCase();
  const shown = projects
    .filter(p => !type || p.project_type === type)
    .filter(p => !q || [p.name, p.client_name].some(f => (f || '').toLowerCase().includes(q)))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));   // most recent first

  const inputStyle = { fontFamily: "'Figtree', sans-serif", fontSize: 13, border: `1px solid ${C.border}`, padding: '8px 12px', color: C.slate, outline: 'none', background: 'white' };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(63,78,90,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120 }}>
      <div style={{ background: 'white', width: 640, maxWidth: '92vw', maxHeight: '82vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '24px 28px 0' }}>
          <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 21, color: C.slate }}>Copy from a past project</div>
          <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.goldDark, marginTop: 6, marginBottom: 16 }}>
            The scope is copied in as a starting point. The project you pick is not changed.
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <input
              autoFocus
              placeholder="Search by client or project name…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ ...inputStyle, flex: 1 }}
            />
            <select value={type} onChange={e => setType(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
              <option value="">All types</option>
              {types.map(t => <option key={t} value={t}>{typeLabelOf(t)}</option>)}
            </select>
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', borderTop: `1px solid ${C.border}` }}>
          {shown.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', fontFamily: "'Figtree', sans-serif", fontSize: 12, color: C.goldDark }}>
              No matching projects.
            </div>
          ) : shown.map(p => (
            <div
              key={p.id}
              onClick={() => onPick(p)}
              style={{ display: 'grid', gridTemplateColumns: '1fr 130px 110px', gap: 10, alignItems: 'center', padding: '11px 28px', cursor: 'pointer', borderBottom: `1px solid ${C.border}` }}
              onMouseEnter={e => e.currentTarget.style.background = C.bgLight}
              onMouseLeave={e => e.currentTarget.style.background = 'white'}
            >
              <div>
                <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 13, color: C.slate, fontWeight: 500 }}>{p.name || '(Untitled)'}</div>
                <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.goldDark }}>{p.client_name || '—'}</div>
              </div>
              <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.goldDark, textTransform: 'capitalize' }}>{typeLabelOf(p.project_type)}</div>
              <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.gold, textAlign: 'right' }}>{shortDate(p.updated_at)}</div>
            </div>
          ))}
        </div>

        <div style={{ padding: '14px 28px', display: 'flex', justifyContent: 'flex-end', borderTop: `1px solid ${C.border}` }}>
          <button onClick={onClose} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', background: 'none', color: C.goldDark, border: `1px solid ${C.border}`, padding: '9px 18px', cursor: 'pointer' }}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

// Modal dialog for creating a new project.
// Only the project name is required. After creation, opens the editor immediately.
//
// "Start From" decides where the new project's scope comes from:
//   Master              — the master library, nothing checked (the default)
//   a named template    — a one-time copy of that template's scope
//   a past project      — a one-time copy of that project's scope, chosen
//                         through PastProjectPicker
// Copies are snapshots: editing the template or the source project later does
// not reach into this new project, and vice versa.
//
// existingProjects is the already-loaded list from ProjectList, so opening the
// modal costs no extra network call.
function NewProjectModal({ onClose, onCreate, existingProjects = [] }) {
  const [fields, setFields] = React.useState({ name: '', client_name: '', address: '', project_type: '' });
  // Two independent, mutually exclusive choices. Neither set = start from
  // master, which is the default and so needs no row of its own.
  const [templateId, setTemplateId] = React.useState('');
  const [pickedProject, setPickedProject] = React.useState(null);
  const [showPicker, setShowPicker] = React.useState(false);
  const [templates, setTemplates] = React.useState([]);
  const [saving, setSaving] = React.useState(false);

  // Templates are listed by name only — the scope blob is fetched on submit.
  React.useEffect(() => {
    let cancelled = false;
    function tryLoad() {
      if (typeof window.cpListTemplates !== 'function') { setTimeout(tryLoad, 100); return; }
      cpListTemplates()
        .then(({ data }) => { if (!cancelled) setTemplates(data || []); })
        .catch(() => { if (!cancelled) setTemplates([]); });
    }
    tryLoad();
    return () => { cancelled = true; };
  }, []);

  // A template and a past project are two answers to the same question, so
  // choosing one clears the other.
  function chooseTemplate(id) {
    setTemplateId(id);
    if (id) setPickedProject(null);
  }
  function chooseProject(p) {
    setPickedProject(p);
    setTemplateId('');
    setShowPicker(false);
  }

  // Nothing chosen at all — the new project is built from the master library.
  const fromMaster = !templateId && !pickedProject;

  // Helper that returns an onChange handler for a given field name
  function set(key) {
    return e => setFields(f => ({ ...f, [key]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!fields.name.trim()) return;
    setSaving(true);

    // The identifying fields every route stamps onto the new project, so the
    // Project tab is pre-filled from what was typed here.
    const identity = {
      projectName: fields.name,
      clientName:  fields.client_name,
      address:     fields.address,
      // Prepared date defaults to the current month + year (e.g. "June 2026").
      // Editable later in the Project tab; frozen at creation so it doesn't drift.
      date:        new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    };

    let result;

    if (pickedProject) {
      // cpCopyProject pulls the source's full scope data and re-stamps the
      // identifying fields. The type comes with the scope, so project_type is
      // left out of the payload and cpCopyProject falls back to the source's.
      result = await cpCopyProject(pickedProject.id, {
        name: fields.name, client_name: fields.client_name, address: fields.address,
      });

    } else if (templateId) {
      // A template is a one-time copy: fetch its snapshot, deep-copy it into
      // this project's own data (stateFromScope), and stamp the identity on top.
      const { data: tmpl, error: readErr } = await cpGetTemplate(templateId);
      if (readErr || !tmpl) {
        setSaving(false);
        alert('Could not read that template: ' + ((readErr && readErr.message) || 'not found'));
        return;
      }
      const state = stateFromScope(tmpl.scope, identity);
      result = await cpCreateProject({
        name:         fields.name,
        client_name:  fields.client_name,
        address:      fields.address,
        project_type: (tmpl.scope && tmpl.scope.info && tmpl.scope.info.projectType) || '',
        data:         state,
      });

    } else {
      // Master: no scope data seeded, so the editor builds it from the library
      // on first open — the project type decides what starts checked.
      result = await cpCreateProject({
        ...fields,
        data: {
          info: {
            ...identity,
            // The type drives which scope template the editor loads on first
            // open (see initSections), so it has to live in the data blob too,
            // not just in the project_type column.
            projectType: fields.project_type,
          },
        },
      });
    }

    const { data, error } = result;
    if (error) { setSaving(false); alert('Error: ' + error.message); return; }
    // Pass the new project's ID up so the parent can navigate to the editor
    onCreate(data.id);
  }

  const inputStyle = { width: '100%', fontFamily: "'Figtree', sans-serif", fontSize: 13, border: `1px solid ${C.border}`, padding: '9px 12px', color: C.slate, outline: 'none', background: 'white' };
  const labelStyle = { fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 6, display: 'block' };

  return (
    // Full-screen overlay
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(63,78,90,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: 'white', padding: 36, width: 480, maxWidth: '90vw' }}>
        <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 22, color: C.slate, marginBottom: 28 }}>New Project</div>
        <form onSubmit={handleSubmit}>
          {/* Where the new project's scope comes from.
              Master is the default, so it isn't a row in here — leaving the
              dropdown alone is how you get it. The dropdown is nothing but the
              templates that exist, and disappears entirely when there are none.
              Copying a past project is a separate action, since it needs a
              searchable picker rather than a list of every job ever done. */}
          <div style={{ marginBottom: 18, paddingBottom: 18, borderBottom: `1px solid ${C.border}` }}>
            <label style={labelStyle}>Start From</label>

            {templates.length > 0 && (
              <select value={templateId} onChange={e => chooseTemplate(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
                {/* Blank, not "Master" — an empty selection IS master. */}
                <option value="">—</option>
                {templates.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            )}

            {/* What you'll actually get, spelled out, since the default is a
                blank dropdown rather than a labelled row. */}
            <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, lineHeight: 1.5, color: C.goldDark, marginTop: 8 }}>
              {pickedProject
                ? "Copies that project's sections, allowances, add-ons, exclusions, estimate and schedule. The name, client and address below replace the originals, and the prepared date resets to this month. The original project is not changed."
                : templateId
                ? "Copies that template's scope in as a starting point. It's a one-time copy — later edits to the template won't change this project."
                : templates.length > 0
                ? 'Leave this blank to start from the master library.'
                : 'Starts from the master library.'}
            </div>

            {pickedProject && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, background: C.bgLight, borderLeft: `3px solid ${C.magnolia}`, padding: '9px 12px' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 12, color: C.slate, fontWeight: 500 }}>Copy of: {pickedProject.name || '(Untitled)'}</div>
                  {pickedProject.client_name && (
                    <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.goldDark }}>{pickedProject.client_name}</div>
                  )}
                </div>
                <button type="button" onClick={() => setShowPicker(true)} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', background: 'none', color: C.goldDark, border: `1px solid ${C.border}`, padding: '4px 8px', cursor: 'pointer' }}>Change</button>
                <button type="button" onClick={() => setPickedProject(null)} title="Start from master instead" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.goldDark, fontSize: 13, padding: '0 2px' }}>✕</button>
              </div>
            )}

            {!pickedProject && existingProjects.length > 0 && (
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, background: 'none', border: 'none', padding: 0, marginTop: 10, color: C.magnolia, cursor: 'pointer', textDecoration: 'underline' }}
              >
                Copy from a past project…
              </button>
            )}
          </div>
          <div style={{ marginBottom: 18 }}>
            <label style={labelStyle}>Project Name *</label>
            <input required value={fields.name} onChange={set('name')} style={inputStyle} autoFocus />
          </div>
          <div style={{ marginBottom: 18 }}>
            <label style={labelStyle}>Client Name</label>
            <input value={fields.client_name} onChange={set('client_name')} style={inputStyle} />
          </div>
          <div style={{ marginBottom: 18 }}>
            <label style={labelStyle}>Address</label>
            <input value={fields.address} onChange={set('address')} style={inputStyle} />
          </div>
          {/* Project type selects the scope template the new project starts
              from (PROJECT_TEMPLATES in ScopeLibrary.jsx) — the sections it
              lists start with their lines checked. Only relevant when starting
              from Master; a template or a past project brings its own scope and
              its own type. */}
          {fromMaster && (
            <div style={{ marginBottom: 28 }}>
              <label style={labelStyle}>Project Type</label>
              <select value={fields.project_type} onChange={set('project_type')} style={{ ...inputStyle, cursor: 'pointer' }}>
                <option value="">— No template (start blank) —</option>
                {(window.PROJECT_TEMPLATES || []).map(t => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
              <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, lineHeight: 1.5, color: C.goldDark, marginTop: 8 }}>
                Loads that type's scope template. You can change it later, which reloads the template.
              </div>
            </div>
          )}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <button type="button" onClick={onClose} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', background: 'none', color: C.goldDark, border: `1px solid ${C.border}`, padding: '9px 18px', cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={saving} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', background: C.slate, color: C.offwhite, border: 'none', padding: '9px 20px', cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
              {saving ? (pickedProject ? 'Copying…' : 'Creating…') : (pickedProject ? 'Create Copy' : 'Create Project')}
            </button>
          </div>
        </form>
      </div>
      {/* Sits above the New Project dialog until a project is picked or cancelled */}
      {showPicker && (
        <PastProjectPicker
          projects={existingProjects}
          onPick={chooseProject}
          onClose={() => setShowPicker(false)}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// HOME
// The landing screen. Each tool is a card that branches to its own screen;
// add new tools to HOME_TOOLS. Recent projects sit below for quick access.
// ─────────────────────────────────────────────────────────────────────────────

// view: the route name navigate() takes. adminOnly hides the card from others.
const HOME_TOOLS = [
  { view: 'projects',  title: 'Scope Projects',            detail: 'Open, search, and create scope of work projects.' },
  { view: 'estimator', title: 'Fast Estimator',  detail: 'Click through a quick estimate and create its project. Detached garages only for now.' },
  { view: 'templates', title: 'Templates',                 detail: 'The master scope library and reusable templates.' },
];

function Home({ onNavigate, onOpen, currentEmail }) {
  const [recent, setRecent] = React.useState(null);

  React.useEffect(() => {
    let cancelled = false;
    function tryLoad() {
      if (typeof window.cpListProjects !== 'function') { setTimeout(tryLoad, 100); return; }
      cpListProjects()
        .then(({ data }) => { if (!cancelled) setRecent((data || []).slice(0, 5)); })
        .catch(() => { if (!cancelled) setRecent([]); });
    }
    tryLoad();
    return () => { cancelled = true; };
  }, []);

  const tools = HOME_TOOLS.filter(t => !t.adminOnly || isAdmin(currentEmail));
  const eyebrow = { fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 12 };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: C.bgLight }}>
      <div style={{ background: C.slate, height: 52, display: 'flex', alignItems: 'center', padding: '0 24px', gap: 16, flexShrink: 0 }}>
        <img src={(document.getElementById('__logo_icon') || {}).src || 'assets/ClearPath-Icon-Limestone.png'} alt="ClearPath" style={{ height: 32 }} />
        <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.28em', textTransform: 'uppercase', color: C.gold }}>Scope Builder</div>
        <div style={{ flex: 1 }} />
        <button onClick={cpSignOut} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 400, background: 'none', color: 'rgba(239,236,232,0.5)', border: '1px solid rgba(239,236,232,0.2)', padding: '6px 12px', cursor: 'pointer' }}>
          Sign Out
        </button>
      </div>

      <div style={{ maxWidth: 1106, width: '100%', boxSizing: 'border-box', margin: '0 auto', padding: '40px 24px 56px' }}>
        <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 32, color: C.slate, marginBottom: 28 }}>What are you working on?</div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16, marginBottom: 44 }}>
          {tools.map(t => (
            <button key={t.view} onClick={() => onNavigate(t.view)} style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', background: 'white', border: `1px solid ${C.border}`, borderTop: `3px solid ${C.magnolia}`, padding: '22px 22px 24px', cursor: 'pointer' }}
              onMouseEnter={e => e.currentTarget.style.background = C.offwhite}
              onMouseLeave={e => e.currentTarget.style.background = 'white'}>
              <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 22, color: C.slate, marginBottom: 8 }}>{t.title}</div>
              <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 12, lineHeight: 1.5, color: C.goldDark }}>{t.detail}</div>
            </button>
          ))}
        </div>

        <div style={eyebrow}>Recent projects</div>
        {recent === null ? (
          <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 13, color: C.goldDark }}>Loading…</div>
        ) : recent.length === 0 ? (
          <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 13, color: C.goldDark }}>No projects yet.</div>
        ) : (
          <div style={{ border: `1px solid ${C.border}` }}>
            {recent.map(p => (
              <div key={p.id} onClick={() => onOpen(p.id)}
                style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 120px', padding: '12px 18px', background: 'white', borderBottom: `1px solid ${C.border}`, cursor: 'pointer', alignItems: 'center' }}
                onMouseEnter={e => e.currentTarget.style.background = C.bgLight}
                onMouseLeave={e => e.currentTarget.style.background = 'white'}>
                <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 13, color: C.slate, fontWeight: 500 }}>{p.name || '(Untitled)'}</div>
                <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 12, color: C.goldDark }}>{p.client_name || '—'}</div>
                <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.gold }}>{shortDate(p.updated_at)}</div>
              </div>
            ))}
            <div onClick={() => onNavigate('projects')} style={{ padding: '10px 18px', background: C.bgLight, fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.magnolia, cursor: 'pointer' }}>
              All projects →
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


// The main project dashboard. Shows all projects with search and sort.
// Polls for supabase.js to finish loading before making the first DB call,
// then fetches projects. Search filters client-side since totals are small.
function ProjectList({ onOpen, onOpenTemplates, onHome, currentEmail }) {
  const canDelete = isAdmin(currentEmail);
  // null = still loading; [] = loaded but empty; [...] = loaded with projects
  const [projects, setProjects] = React.useState(null);
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('updated_at');
  const [showNew, setShowNew] = React.useState(false);

  // Called after a deletion to refresh the list. By this point supabase.js
  // is definitely loaded, so no retry logic needed.
  function reload() {
    cpListProjects()
      .then(({ data }) => setProjects(data || []))
      .catch(() => setProjects([]));
  }

  // On mount: poll until cpListProjects is available (supabase.js may still be
  // loading), then fetch. The cancelled flag prevents stale state updates if
  // the component unmounts while the request is in flight.
  React.useEffect(() => {
    let cancelled = false;
    function tryLoad() {
      if (typeof window.cpListProjects !== 'function') {
        setTimeout(tryLoad, 100);
        return;
      }
      cpListProjects()
        .then(({ data }) => { if (!cancelled) setProjects(data || []); })
        .catch(() => { if (!cancelled) setProjects([]); });
    }
    tryLoad();
    return () => { cancelled = true; };
  }, []);

  // Apply search filter and sort in one pass. No network calls — all client-side.
  const filtered = (projects || [])
    // project_type holds a template id ('bath_master'); search against its
    // human label too, so typing "Bath" finds it.
    .filter(p => !search || [p.name, p.client_name, p.address, p.project_type, projectTypeLabel(p.project_type)]
      .some(f => f?.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => {
      if (sort === 'updated_at') return new Date(b.updated_at) - new Date(a.updated_at);
      return (a[sort] || '').localeCompare(b[sort] || '');
    });

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bgLight }}>

      {/* ── Top navigation bar ── */}
      <div style={{ background: C.slate, height: 52, display: 'flex', alignItems: 'center', padding: '0 24px', gap: 16, flexShrink: 0 }}>
        <button onClick={onHome} title="Home" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex' }}><img src={(document.getElementById('__logo_icon') || {}).src || 'assets/ClearPath-Icon-Limestone.png'} alt="ClearPath" style={{ height: 32 }} /></button>
        <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.28em', textTransform: 'uppercase', color: C.gold }}>Scope Builder</div>
        <button onClick={onHome} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 400, background: 'none', color: C.gold, border: '1px solid rgba(195,189,177,0.5)', padding: '6px 12px', cursor: 'pointer' }}>
          ← Home
        </button>
        <div style={{ flex: 1 }} />
        {/* One entry point for every scope that isn't a project. Master lives
            at the top of that screen, named templates below it — so the
            homepage doesn't need a second button for it. */}
        <button onClick={onOpenTemplates} title="Master scope library and reusable templates" style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 400, background: 'none', color: C.gold, border: '1px solid rgba(195,189,177,0.5)', padding: '6px 14px', cursor: 'pointer' }}>
          Templates
        </button>
        <button onClick={() => setShowNew(true)} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 500, background: C.offwhite, color: C.slate, border: 'none', padding: '7px 16px', cursor: 'pointer' }}>
          + New Project
        </button>
        <button onClick={cpSignOut} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 400, background: 'none', color: 'rgba(239,236,232,0.5)', border: '1px solid rgba(239,236,232,0.2)', padding: '6px 12px', cursor: 'pointer' }}>
          Sign Out
        </button>
      </div>

      {/* ── Search and sort controls ── */}
      {/* Full-width white bar, but its contents are centered to the same
          document width (1106) as the project editor so the page doesn't
          stretch edge-to-edge on wide screens. */}
      <div style={{ background: 'white', borderBottom: `1px solid ${C.border}` }}>
      <div style={{ maxWidth: 1106, margin: '0 auto', padding: '14px 24px', display: 'flex', gap: 12 }}>
        <input
          placeholder="Search by name, client, address…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 13, border: `1px solid ${C.border}`, padding: '8px 12px', color: C.slate, outline: 'none' }}
        />
        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
          style={{ fontFamily: "'Figtree', sans-serif", fontSize: 12, border: `1px solid ${C.border}`, padding: '8px 12px', color: C.slate, background: 'white', cursor: 'pointer' }}
        >
          <option value="updated_at">Last Updated</option>
          <option value="name">Project Name</option>
          <option value="client_name">Client</option>
          <option value="address">Address</option>
        </select>
      </div>
      </div>

      {/* ── Project list (or empty/loading states) ── */}
      {/* Inner wrapper centers the list at document width to match the editor. */}
      <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ maxWidth: 1106, margin: '0 auto' }}>
        {projects === null ? (
          // Still waiting on the database response
          <div style={{ textAlign: 'center', color: C.goldDark, padding: 64, fontFamily: "'Figtree', sans-serif", fontSize: 13 }}>Loading…</div>
        ) : filtered.length === 0 ? (
          // Either no projects exist at all, or the search returned nothing
          <div style={{ textAlign: 'center', padding: 64 }}>
            <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 20, color: C.slate, marginBottom: 12 }}>
              {search ? 'No matching projects.' : 'No projects yet.'}
            </div>
            {!search && (
              <button onClick={() => setShowNew(true)} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', background: C.slate, color: C.offwhite, border: 'none', padding: '10px 20px', cursor: 'pointer' }}>
                Create Your First Project
              </button>
            )}
          </div>
        ) : (
          <div>
            {/* Column header row */}
            <div style={{ display: 'grid', gridTemplateColumns: canDelete ? '2fr 1.5fr 2fr 120px 80px' : '2fr 1.5fr 2fr 120px', padding: '8px 20px', borderBottom: `1px solid ${C.border}`, background: C.bgLight }}>
              {(canDelete ? ['Project Name', 'Client', 'Address', 'Updated', ''] : ['Project Name', 'Client', 'Address', 'Updated']).map(h => (
                <div key={h} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, fontWeight: 500 }}>{h}</div>
              ))}
            </div>
            {/* One row per project */}
            {filtered.map(p => <ProjectRow key={p.id} project={p} onOpen={onOpen} onDeleted={reload} canDelete={canDelete} />)}
          </div>
        )}
      </div>
      </div>

      {/* New project modal — rendered on top of everything when active */}
      {showNew && (
        <NewProjectModal
          onClose={() => setShowNew(false)}
          onCreate={(id) => { setShowNew(false); onOpen(id); }}
          existingProjects={projects || []}
        />
      )}
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// PROJECT EDITOR
// Loads a single project from the database and renders the scope builder UI.
// Handles auto-saving as the user makes changes.
// ─────────────────────────────────────────────────────────────────────────────

// Wraps the scope builder (the App component from index.html) with database
// connectivity. Responsible for loading data and auto-saving changes.
function ProjectEditor({ projectId, onBack }) {
  // project = the full project record from the database (null while loading)
  const [project, setProject] = React.useState(null);
  // library = the master scope line library from the database (null while loading)
  const [library, setLibrary] = React.useState(null);
  // saveStatus drives the "Saved / Saving… / Unsaved" indicator in the top bar
  const [saveStatus, setSaveStatus] = React.useState('saved');

  // debounceRef holds the timer ID for the delayed save. We clear and reset it
  // on every change so that rapid edits only trigger one save when the user pauses.
  const debounceRef = React.useRef(null);
  // pendingRef holds the most recent unsaved state. If the user closes the tab
  // before the debounce fires, we use this to do an immediate final save.
  const pendingRef = React.useRef(null);

  // On mount: poll until the DB helpers are available (supabase.js may still be
  // loading), then fetch the project and library in parallel. The cancelled flag
  // prevents stale state updates if the component unmounts mid-flight.
  React.useEffect(() => {
    let cancelled = false;
    function tryLoad() {
      if (typeof window.cpGetProject !== 'function') {
        setTimeout(tryLoad, 100);
        return;
      }
      Promise.all([
        cpGetProject(projectId),
        cpListLibrary(),
      ]).then(([{ data: proj }, lib]) => {
        if (!cancelled) {
          setProject(proj);
          setLibrary(lib);
        }
      }).catch(err => {
        console.error('Failed to load project:', err);
      });
    }
    tryLoad();
    return () => { cancelled = true; };
  }, [projectId]);

  // Register a "flush on exit" handler so unsaved changes aren't lost if the
  // user closes the tab or navigates away mid-debounce.
  React.useEffect(() => {
    // Named function so we can remove the exact same reference on cleanup
    function flush() {
      if (pendingRef.current) cpUpdateProject(projectId, pendingRef.current);
    }
    function onVisibilityChange() { if (document.hidden) flush(); }

    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibilityChange);
    // Remove both listeners when the component unmounts (fixes listener leak)
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [projectId]);

  // Called by the App component every time the user changes anything.
  // We don't save on every keystroke — we wait 1.5 seconds after the last change.
  function handleChange(state) {
    // Build the database payload from the current state
    const fields = {
      data: state,                                         // Full scope state (JSON)
      name: state.info?.projectName || project.name,      // Keep the list view in sync
      client_name: state.info?.clientName || null,
      address: state.info?.address || null,
      // Mirrors info.projectType so the project list can show and filter by it
      project_type: state.info?.projectType || null,
    };
    pendingRef.current = fields;   // Store in case the tab closes before the timer fires
    setSaveStatus('pending');
    clearTimeout(debounceRef.current);
    // After 1.5 seconds of inactivity, write to the database
    debounceRef.current = setTimeout(async () => {
      setSaveStatus('saving');
      const { error } = await cpUpdateProject(projectId, fields);
      pendingRef.current = null;
      setSaveStatus(error ? 'error' : 'saved');
    }, 1500);
  }

  // While the project data is being fetched, show a simple loading state.
  // This is expected to be brief (one database round-trip).
  if (!project || !library) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.bgLight }}>
        <div style={{ fontFamily: "'Figtree', sans-serif", color: C.goldDark, fontSize: 13 }}>Loading project…</div>
      </div>
    );
  }

  // "Save as Template" — turns the scope currently in the editor into a named
  // template. A one-time copy: the project keeps working exactly as before, and
  // later edits to either side don't cross over.
  async function saveAsTemplate(scope) {
    const suggested = project.name ? project.name + ' Template' : '';
    const name = window.prompt('Name this template:', suggested);
    if (name === null) return;
    if (!name.trim()) { alert('A template needs a name.'); return; }
    const { error } = await cpCreateTemplate(name.trim(), scope);
    if (error) { alert('Could not save the template: ' + error.message); return; }
    alert('Template "' + name.trim() + '" saved. It will show up under Start From on new projects.');
  }

  // Render the full scope builder UI (App is defined in index.html).
  // We pass the saved state as initialState and wire up onChange for auto-save.
  return React.createElement(App, {
    initialState: project.data,
    onChange: handleChange,
    libraryData: library,
    saveStatus,
    onBack,
    onSaveAsTemplate: saveAsTemplate,
  });
}


// ─────────────────────────────────────────────────────────────────────────────
// MASTER TEMPLATE EDITOR (admin only)
// A dedicated screen for editing the shared scope library directly — the
// baseline that every NEW project starts from. Edits here do not touch any
// existing project (projects keep their own saved copy of the scope).
//
// What it edits:
//   - Scope sections and their lines (add / edit / delete / reorder lines,
//     rename sections, add custom sections, delete/reset sections)
//   - Standard exclusions (add / edit / delete / reorder)
//
// Persistence maps onto the existing library model:
//   - Saving a section upserts a library_sections row (cpSaveSectionToLibrary).
//     For built-in sections this overrides the hardcoded defaults; for custom
//     sections it creates/updates the row.
//   - Deleting a built-in section removes its override (reverting to hardcoded);
//     deleting a custom section removes it entirely (cpDeleteLibrarySection).
//   - Saving exclusions replaces the whole list (cpReplaceExclusions).
// ─────────────────────────────────────────────────────────────────────────────

// Builds the editable template view by merging the hardcoded SCOPE_LIBRARY /
// EXCLUSION_LIBRARY (from ScopeLibrary.jsx, on window) with the database
// library. Mirrors the merge rule in index.html's initSections, but without the
// per-project "included" flag — here we only care about content and order.
function buildTemplateView(libraryData) {
  // Rows whose id starts with '__' are settings rows sharing the
  // library_sections table (currently just the allowance defaults). They are
  // not scope sections, so they must not become editable section cards — and
  // must not be swept into cpReorderSections' payload either.
  const dbSections = (libraryData?.sections || []).filter(s => !String(s.id).startsWith('__'));
  const dbById = {};
  dbSections.forEach(s => { dbById[s.id] = s; });

  const builtInIds = new Set((window.SCOPE_LIBRARY || []).map(s => s.id));

  // Each line becomes { text, included } — included reflects whether the master
  // template pre-selects it for new projects (from the row's included_items).
  const toItems = (rawItems, includedArr) => {
    const inc = new Set(includedArr || []);
    return (rawItems || []).map(t => { const str = String(t); return { text: str, included: inc.has(str) }; });
  };

  // Built-in sections first (DB row overrides items/title when present)
  const builtIn = (window.SCOPE_LIBRARY || []).map(s => {
    const db = dbById[s.id];
    return {
      id: s.id,
      title: db?.title || s.title,
      items: toItems(db ? db.items : s.items, db?.included_items),
      isBuiltIn: true,
      hasOverride: !!db,   // true if a DB row currently overrides the hardcoded default
    };
  });

  // Custom (DB-only) sections
  const custom = dbSections
    .filter(s => !builtInIds.has(s.id))
    .map(s => ({ id: s.id, title: s.title, items: toItems(s.items, s.included_items), isBuiltIn: false, hasOverride: true }));

  // Ordering. Once every built-in section has its own DB row, a full custom
  // order has been established (the reorder control writes a sequential
  // sort_order to ALL sections), so the whole list sorts by sort_order.
  // Until then, keep the default: built-ins in their hardcoded order, then
  // custom sections after them by sort_order. This is safe against older data
  // where a built-in row might carry a stale sort_order.
  const masterOrder = (window.SCOPE_LIBRARY || []).every(s => dbById[s.id]);
  const orderOf = id => (dbById[id]?.sort_order ?? 999);
  let sections;
  if (masterOrder) {
    sections = [...builtIn, ...custom].sort((a, b) => orderOf(a.id) - orderOf(b.id));
  } else {
    const customSorted = custom.slice().sort((a, b) => orderOf(a.id) - orderOf(b.id));
    sections = [...builtIn, ...customSorted];
  }

  // Exclusions: DB list if any, else hardcoded defaults
  const exclusions = (libraryData?.exclusions?.length)
    ? libraryData.exclusions.map(e => e.text)
    : [...(window.EXCLUSION_LIBRARY || [])];

  // Allowance defaults: the admin-set amounts from the library, laid over the
  // hardcoded ALLOWANCE_CATEGORIES so the card always shows every category in
  // its canonical order even if the saved row is missing one.
  const saved = typeof window.cpParseAllowanceDefaults === 'function'
    ? window.cpParseAllowanceDefaults(libraryData)
    : null;
  // The saved list replaces the ALLOWANCE_CATEGORIES seed wholesale rather than
  // being layered over it — matching initAllowances in index.html. Layering
  // would resurrect a category deleted here, and would hide one added here.
  const allowanceDefaults = (saved || (window.ALLOWANCE_CATEGORIES || [])).map(c => ({
    id:       c.id || '',
    label:    c.label,
    amount:   c.amount || '$ 0',
    included: !!c.included,
  }));

  return { sections, exclusions, allowanceDefaults, hasAllowanceOverride: !!saved };
}

// One editable section card. Holds its own draft state so typing doesn't
// re-render the whole list; "Save" pushes the draft to the library.
function TemplateSectionCard({ section, onSaved, onDeleted, onMoveUp, onMoveDown, canMoveUp, canMoveDown }) {
  const [title, setTitle] = React.useState(section.title);
  const [items, setItems] = React.useState(section.items);
  const [newLine, setNewLine] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);   // brief "Saved ✓" confirmation
  const [open, setOpen] = React.useState(false);

  // Any local change clears the "saved" confirmation so the button reflects
  // that there are unsaved edits again.
  function touched() { setSaved(false); }

  // Lines are { text, included } — included = pre-selected by default in new projects.
  function editLine(i, text)    { setItems(arr => arr.map((it, j) => j === i ? { ...it, text } : it)); touched(); }
  function toggleIncluded(i)    { setItems(arr => arr.map((it, j) => j === i ? { ...it, included: !it.included } : it)); touched(); }
  function deleteLine(i)        { setItems(arr => arr.filter((_, j) => j !== i)); touched(); }
  function moveLine(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    setItems(arr => { const next = [...arr]; [next[i], next[j]] = [next[j], next[i]]; return next; });
    touched();
  }
  function addLine() {
    if (!newLine.trim()) return;
    setItems(arr => [...arr, { text: newLine.trim(), included: false }]);
    setNewLine('');
    touched();
  }
  // Pre-select all / clear all defaults for this section
  const allIncluded = items.length > 0 && items.every(it => it.included);
  function toggleAllIncluded() {
    setItems(arr => arr.map(it => ({ ...it, included: !allIncluded })));
    touched();
  }

  async function save() {
    setSaving(true);
    const clean = items.map(it => ({ text: it.text.trim(), included: it.included })).filter(it => it.text);
    const texts = clean.map(it => it.text);
    const included = clean.filter(it => it.included).map(it => it.text);  // subset pre-selected by default
    const { error } = await cpSaveSectionToLibrary(section.id, title.trim() || section.title, texts, included);
    setSaving(false);
    if (error) { alert('Failed to save section: ' + error.message); return; }
    setSaved(true);
    if (onSaved) onSaved(section.id, { title: title.trim() || section.title, items: texts });
  }

  async function remove() {
    const msg = section.isBuiltIn
      ? `Reset built-in section "${section.title}" to its default lines? Any customizations to this section will be removed.`
      : `Delete custom section "${section.title}" from the master library? It will no longer appear in new projects.`;
    if (!window.confirm(msg)) return;
    const { error } = await cpDeleteLibrarySection(section.id);
    if (error) { alert('Failed to delete section: ' + error.message); return; }
    if (onDeleted) onDeleted(section.id);
  }

  const lineInput = { flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, lineHeight: 1.5, border: `1px solid ${C.border}`, padding: '5px 8px', color: C.slate, outline: 'none', background: 'white', resize: 'vertical' };
  const arrowBtn = (disabled) => ({ background: 'none', border: 'none', cursor: disabled ? 'default' : 'pointer', color: disabled ? C.border : C.goldDark, fontSize: 13, padding: '0 2px' });
  // Square checkbox marking a line as pre-selected ("included") by default
  const checkboxStyle = (on) => ({ width: 16, height: 16, marginTop: 4, flexShrink: 0, border: `1.5px solid ${on ? C.magnolia : C.goldDark}`, background: on ? C.magnolia : 'transparent', color: 'white', cursor: 'pointer', fontSize: 11, lineHeight: '13px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' });

  return (
    <div style={{ background: 'white', border: `1px solid ${C.border}`, borderLeft: `3px solid ${section.isBuiltIn ? C.gold : C.magnolia}`, marginBottom: 8 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', cursor: 'pointer', background: open ? C.bgLight : 'white' }} onClick={() => setOpen(o => !o)}>
        <span style={{ color: C.goldDark, fontSize: 12, width: 12 }}>{open ? '▾' : '▸'}</span>
        <span style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontWeight: 500, fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase', color: C.slate }}>{title || '(untitled)'}</span>
        <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.goldDark }}>{items.length} line{items.length === 1 ? '' : 's'}</span>
        {section.isBuiltIn
          ? <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: section.hasOverride ? C.magnolia : C.gold }}>{section.hasOverride ? 'Customized' : 'Built-in'}</span>
          : <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.magnolia }}>Custom</span>}
        {!saved && <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.goldDark, fontStyle: 'italic' }}>unsaved</span>}
        {/* Reorder this section within the master template. stopPropagation so
            clicking an arrow moves the card without also toggling it open. */}
        <button onClick={e => { e.stopPropagation(); onMoveUp && onMoveUp(); }} disabled={!canMoveUp} title="Move section up" style={arrowBtn(!canMoveUp)}>↑</button>
        <button onClick={e => { e.stopPropagation(); onMoveDown && onMoveDown(); }} disabled={!canMoveDown} title="Move section down" style={arrowBtn(!canMoveDown)}>↓</button>
      </div>

      {/* Body */}
      {open && (
        <div style={{ padding: '8px 12px 12px', borderTop: `1px solid ${C.border}` }} onClick={e => e.stopPropagation()}>
          {/* Title */}
          <label style={{ display: 'block', fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, marginBottom: 4 }}>Section Title</label>
          <input value={title} onChange={e => { setTitle(e.target.value); touched(); }} style={{ width: '100%', fontFamily: "'Figtree', sans-serif", fontSize: 12, border: `1px solid ${C.border}`, padding: '6px 8px', color: C.slate, outline: 'none', marginBottom: 12 }} />

          {/* Pre-select legend + select-all. A checked box means the line starts
              "included" in every new project built from this template. */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 9, color: C.goldDark, fontStyle: 'italic' }}>Check a line to pre-select it in new projects</span>
            {items.length > 0 && (
              <button onClick={toggleAllIncluded} style={{ ...btnSmall(C.border, C.slate), fontSize: 9 }}>{allIncluded ? 'Clear all' : 'Select all'}</button>
            )}
          </div>

          {/* Lines */}
          {items.map((it, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 4, marginBottom: 6 }}>
              <button onClick={() => toggleIncluded(i)} title={it.included ? 'Pre-selected by default — click to unselect' : 'Click to pre-select in new projects'} style={checkboxStyle(it.included)}>{it.included ? '✓' : ''}</button>
              <textarea value={it.text} rows={1} onChange={e => editLine(i, e.target.value)} style={lineInput} />
              <button onClick={() => moveLine(i, -1)} disabled={i === 0} title="Move up" style={arrowBtn(i === 0)}>↑</button>
              <button onClick={() => moveLine(i, 1)} disabled={i === items.length - 1} title="Move down" style={arrowBtn(i === items.length - 1)}>↓</button>
              <button onClick={() => deleteLine(i)} title="Remove line" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.goldDark, fontSize: 12, padding: '2px 4px' }}>✕</button>
            </div>
          ))}

          {/* Add line */}
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <input placeholder="Add a line…" value={newLine} onChange={e => setNewLine(e.target.value)} onKeyDown={e => e.key === 'Enter' && addLine()} style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, border: `1px solid ${C.border}`, padding: '6px 8px', color: C.slate, outline: 'none', background: 'white' }} />
            <button onClick={addLine} style={btnSmall(C.slate, 'white')}>+ Line</button>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTop: `1px dashed ${C.border}` }}>
            <button onClick={remove} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', background: 'none', color: C.goldDark, border: `1px solid ${C.border}`, padding: '6px 10px', cursor: 'pointer' }}>
              {section.isBuiltIn ? 'Reset to default' : 'Delete section'}
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {saved && <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.magnolia }}>Saved ✓</span>}
              <button onClick={save} disabled={saving} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 500, background: C.magnolia, color: 'white', border: 'none', padding: '7px 16px', cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
                {saving ? 'Saving…' : 'Save to Library'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Editable exclusions list with a single "Save Exclusions" action that replaces
// the whole list in the library.
function TemplateExclusions({ initial }) {
  const [items, setItems] = React.useState(initial);
  const [newLine, setNewLine] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  function touched() { setSaved(false); }
  function editLine(i, text) { setItems(a => a.map((t, j) => j === i ? text : t)); touched(); }
  function deleteLine(i)     { setItems(a => a.filter((_, j) => j !== i)); touched(); }
  function moveLine(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    setItems(a => { const n = [...a]; [n[i], n[j]] = [n[j], n[i]]; return n; });
    touched();
  }
  function addLine() {
    if (!newLine.trim()) return;
    setItems(a => [...a, newLine.trim()]); setNewLine(''); touched();
  }

  async function save() {
    setSaving(true);
    const { error } = await cpReplaceExclusions(items.map(t => t.trim()).filter(Boolean));
    setSaving(false);
    if (error) { alert('Failed to save exclusions: ' + error.message); return; }
    setSaved(true);
  }

  const lineInput = { flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, lineHeight: 1.5, border: `1px solid ${C.border}`, padding: '5px 8px', color: C.slate, outline: 'none', background: 'white', resize: 'vertical' };
  const arrowBtn = (disabled) => ({ background: 'none', border: 'none', cursor: disabled ? 'default' : 'pointer', color: disabled ? C.border : C.goldDark, fontSize: 13, padding: '0 2px' });

  return (
    <div style={{ background: 'white', border: `1px solid ${C.border}`, borderLeft: `3px solid ${C.magnolia}`, marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', cursor: 'pointer', background: open ? '#FFF5F4' : 'white' }} onClick={() => setOpen(o => !o)}>
        <span style={{ color: C.goldDark, fontSize: 12, width: 12 }}>{open ? '▾' : '▸'}</span>
        <span style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontWeight: 500, fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase', color: C.magnolia }}>Standard Exclusions</span>
        <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.goldDark }}>{items.length} line{items.length === 1 ? '' : 's'}</span>
        {!saved && <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.goldDark, fontStyle: 'italic' }}>unsaved</span>}
      </div>
      {open && (
        <div style={{ padding: '8px 12px 12px', borderTop: `1px solid ${C.border}` }} onClick={e => e.stopPropagation()}>
          {items.map((text, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 4, marginBottom: 6 }}>
              <textarea value={text} rows={1} onChange={e => editLine(i, e.target.value)} style={lineInput} />
              <button onClick={() => moveLine(i, -1)} disabled={i === 0} title="Move up" style={arrowBtn(i === 0)}>↑</button>
              <button onClick={() => moveLine(i, 1)} disabled={i === items.length - 1} title="Move down" style={arrowBtn(i === items.length - 1)}>↓</button>
              <button onClick={() => deleteLine(i)} title="Remove" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.goldDark, fontSize: 12, padding: '2px 4px' }}>✕</button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <input placeholder="Add an exclusion…" value={newLine} onChange={e => setNewLine(e.target.value)} onKeyDown={e => e.key === 'Enter' && addLine()} style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, border: `1px solid ${C.border}`, padding: '6px 8px', color: C.slate, outline: 'none', background: 'white' }} />
            <button onClick={addLine} style={btnSmall(C.magnolia, 'white')}>+ Line</button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, marginTop: 14, paddingTop: 10, borderTop: `1px dashed ${C.border}` }}>
            {saved && <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.magnolia }}>Saved ✓</span>}
            <button onClick={save} disabled={saving} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 500, background: C.magnolia, color: 'white', border: 'none', padding: '7px 16px', cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
              {saving ? 'Saving…' : 'Save Exclusions'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// The one place the allowance checklist is configured: which categories exist,
// what each one starts at, and which ones a new project starts with checked.
//
// Editing here changes NEW projects only. Projects that already exist keep the
// categories and amounts saved in their own data, so a quote that's out with a
// client never moves — and a category deleted here stays on the older projects
// that quoted it.
//
// Saving writes the whole list, which is what makes a deletion stick: the saved
// list replaces the ALLOWANCE_CATEGORIES seed rather than layering over it.
function TemplateAllowanceDefaults({ initial, hasOverride }) {
  const [rows, setRows] = React.useState(initial);
  const [newLabel, setNewLabel] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  // Any edit clears the "Saved ✓" confirmation so the button reflects that
  // there are unsaved changes again.
  function touched() { setSaved(false); }

  function setField(i, next) {
    setRows(a => a.map((r, j) => j === i ? { ...r, ...next } : r));
    touched();
  }

  function remove(i) {
    const r = rows[i];
    if (!window.confirm(`Delete the "${r.label}" allowance category?\n\nIt will stop appearing on new projects. Projects that already include it keep it.`)) return;
    setRows(a => a.filter((_, j) => j !== i));
    touched();
  }

  // Order here is the order the categories appear in the editor and on the
  // printed document, so it's worth being able to arrange them.
  function move(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= rows.length) return;
    setRows(a => { const n = [...a]; [n[i], n[j]] = [n[j], n[i]]; return n; });
    touched();
  }

  function add() {
    const label = newLabel.trim();
    if (!label) return;
    if (rows.some(r => (r.label || '').trim().toLowerCase() === label.toLowerCase())) {
      alert('There is already a category with that name.');
      return;
    }
    // Slug plus a short timestamp: readable in the stored JSON, and unique even
    // if a category is deleted and a similarly named one added later. The id is
    // what existing projects match on, so it must not be reused.
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'category';
    setRows(a => [...a, { id: 'alw_' + slug + '_' + Date.now().toString(36), label, amount: '$ 0', included: false }]);
    setNewLabel('');
    touched();
  }

  async function save() {
    const clean = rows.map(r => ({ ...r, label: (r.label || '').trim() })).filter(r => r.label);
    setSaving(true);
    const { error } = await cpSaveAllowanceDefaults(clean);
    setSaving(false);
    if (error) { alert('Failed to save allowance defaults: ' + error.message); return; }
    setRows(clean);
    setSaved(true);
  }

  const defaultOnCount = rows.filter(r => r.included).length;
  const arrowBtn = (disabled) => ({ background: 'none', border: 'none', cursor: disabled ? 'default' : 'pointer', color: disabled ? C.border : C.goldDark, fontSize: 13, padding: '0 2px' });

  // Same 16px square as the scope-line and project allowance checkboxes, so a
  // check reads the same everywhere in the app.
  const checkbox = (on, onClick, title) => (
    <button
      onClick={onClick}
      title={title}
      style={{
        width: 16, height: 16, flexShrink: 0,
        border: `1.5px solid ${on ? C.magnolia : C.goldDark}`,
        background: on ? C.magnolia : 'transparent',
        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      {on && (
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <polyline points="1.5,5 4,7.5 8.5,2" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );

  return (
    <div style={{ background: 'white', border: `1px solid ${C.border}`, borderLeft: `3px solid ${C.gold}`, marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', cursor: 'pointer', background: open ? C.bgLight : 'white' }} onClick={() => setOpen(o => !o)}>
        <span style={{ color: C.goldDark, fontSize: 12, width: 12 }}>{open ? '▾' : '▸'}</span>
        <span style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontWeight: 500, fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase', color: C.slate }}>Allowance Defaults</span>
        <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.goldDark }}>{rows.length} categories · {defaultOnCount} pre-selected</span>
        {!saved && <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.goldDark, fontStyle: 'italic' }}>unsaved</span>}
        <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: hasOverride ? C.magnolia : C.gold }}>
          {hasOverride ? 'Customized' : 'Built-in'}
        </span>
      </div>
      {open && (
        <div style={{ padding: '8px 12px 12px', borderTop: `1px solid ${C.border}` }} onClick={e => e.stopPropagation()}>
          <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, lineHeight: 1.6, color: C.goldDark, marginBottom: 10, fontStyle: 'italic' }}>
            The allowance checklist new projects start from. Check a category to have it start included; leave it unchecked and a new project prints it as excluded until someone checks it. Amounts stay editable per project.
          </div>

          {/* Column legend — the checkbox column needs explaining, the rest don't */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span style={{ width: 16, flexShrink: 0, fontFamily: "'Figtree', sans-serif", fontSize: 8, color: C.goldDark, textAlign: 'center' }}>✓</span>
            <span style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.goldDark }}>Category</span>
            <span style={{ width: 110, fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.goldDark, textAlign: 'right' }}>Default Amount</span>
            <span style={{ width: 58, flexShrink: 0 }} />
          </div>

          {rows.map((r, i) => (
            <div key={r.id || i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, opacity: r.included ? 1 : 0.75 }}>
              {checkbox(!!r.included, () => setField(i, { included: !r.included }), r.included ? 'Starts checked on new projects' : 'Starts unchecked — prints as excluded')}
              <input
                value={r.label || ''}
                onChange={e => setField(i, { label: e.target.value })}
                style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, border: 'none', borderBottom: `1px solid ${C.border}`, padding: '4px 0', color: C.slate, outline: 'none', background: 'transparent' }}
              />
              <input
                value={r.amount || ''}
                placeholder="$ 0"
                onChange={e => setField(i, { amount: e.target.value })}
                onBlur={e => { const v = window.cpMoneyInput(e.target.value); if (v !== (r.amount || '')) setField(i, { amount: v }); }}
                style={{ width: 110, fontFamily: "'Figtree', sans-serif", fontSize: 12, border: `1px solid ${C.border}`, padding: '5px 8px', color: C.magnolia, fontWeight: 500, textAlign: 'right', outline: 'none', background: 'white' }}
              />
              <button onClick={() => move(i, -1)} disabled={i === 0} title="Move up" style={arrowBtn(i === 0)}>↑</button>
              <button onClick={() => move(i, 1)} disabled={i === rows.length - 1} title="Move down" style={arrowBtn(i === rows.length - 1)}>↓</button>
              <button onClick={() => remove(i)} title="Delete category" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.goldDark, fontSize: 12, padding: '2px 4px' }}>✕</button>
            </div>
          ))}

          {/* Add a category */}
          <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
            <input
              placeholder="Add a category…"
              value={newLabel}
              onChange={e => setNewLabel(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && add()}
              style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, border: `1px solid ${C.border}`, padding: '6px 8px', color: C.slate, outline: 'none', background: 'white' }}
            />
            <button onClick={add} style={btnSmall(C.slate, 'white')}>+ Category</button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, marginTop: 14, paddingTop: 10, borderTop: `1px dashed ${C.border}` }}>
            {saved && <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.magnolia }}>Saved ✓</span>}
            <button onClick={save} disabled={saving} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 500, background: C.magnolia, color: 'white', border: 'none', padding: '7px 16px', cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
              {saving ? 'Saving…' : 'Save Defaults'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// The Master Template editor screen. Loads the library, builds the editable
// template view, and renders a card per section plus the exclusions editor.
function LibraryEditor({ onBack }) {
  const [template, setTemplate] = React.useState(null);   // null while loading
  const [newSection, setNewSection] = React.useState('');

  React.useEffect(() => {
    let cancelled = false;
    function tryLoad() {
      if (typeof window.cpListLibrary !== 'function') { setTimeout(tryLoad, 100); return; }
      cpListLibrary()
        .then(lib => { if (!cancelled) setTemplate(buildTemplateView(lib)); })
        .catch(() => { if (!cancelled) setTemplate(buildTemplateView(null)); });
    }
    tryLoad();
    return () => { cancelled = true; };
  }, []);

  // Add a brand-new custom section locally. It isn't persisted until the user
  // adds lines and clicks "Save to Library" on its card.
  function addSection() {
    const title = newSection.trim();
    if (!title) return;
    const id = 'custom_' + Date.now();
    setTemplate(t => ({ ...t, sections: [...t.sections, { id, title, items: [], isBuiltIn: false, hasOverride: false }] }));
    setNewSection('');
  }

  // Move a section up (dir = -1) or down (dir = +1) in the master order.
  // Updates the local list immediately (optimistic) and persists the new order
  // to the library. Section cards are keyed by id, so their in-progress unsaved
  // edits survive the reorder — only their position changes.
  function moveSection(index, dir) {
    const j = index + dir;
    if (!template || j < 0 || j >= template.sections.length) return;
    const next = [...template.sections];
    [next[index], next[j]] = [next[j], next[index]];
    setTemplate(t => ({ ...t, sections: next }));
    persistOrder(next);
  }

  // Write the given section order to the library. Sends each section's current
  // content too, so a built-in that has no row yet can be snapshotted (see
  // cpReorderSections). Order and content save independently — this does not
  // touch a card's unsaved title/line edits.
  async function persistOrder(sections) {
    const payload = sections.map(s => ({
      id: s.id,
      title: s.title,
      items: s.items.map(it => it.text),
      included_items: s.items.filter(it => it.included).map(it => it.text),
    }));
    const { error } = await cpReorderSections(payload);
    if (error) alert('Failed to save the new section order: ' + error.message + '\nRefresh the page to resync.');
  }

  // After a delete: drop custom sections from the list; for built-in sections,
  // reload so the card re-renders with the restored hardcoded defaults.
  function handleDeleted(sectionId) {
    const sec = template.sections.find(s => s.id === sectionId);
    if (sec && sec.isBuiltIn) {
      cpListLibrary().then(lib => setTemplate(buildTemplateView(lib)));
    } else {
      setTemplate(t => ({ ...t, sections: t.sections.filter(s => s.id !== sectionId) }));
    }
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bgLight }}>
      {/* Top bar */}
      <div style={{ background: C.slate, height: 52, display: 'flex', alignItems: 'center', padding: '0 24px', gap: 16, flexShrink: 0 }}>
        <button onClick={onBack} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(239,236,232,0.55)', padding: '0 8px 0 0' }}>← Templates</button>
        <div style={{ width: 1, height: 20, background: 'rgba(239,236,232,0.15)' }} />
        <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.22em', textTransform: 'uppercase', color: C.gold, fontWeight: 500 }}>Master</div>
        <div style={{ flex: 1 }} />
        <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, color: 'rgba(239,236,232,0.6)', fontStyle: 'italic' }}>Edits apply to new projects only</div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflow: 'auto', padding: '24px' }}>
        <div style={{ maxWidth: 860, margin: '0 auto' }}>
          {template === null ? (
            <div style={{ textAlign: 'center', color: C.goldDark, padding: 64, fontFamily: "'Figtree', sans-serif", fontSize: 13 }}>Loading template…</div>
          ) : (
            <>
              <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.goldDark, lineHeight: 1.6, marginBottom: 20 }}>
                Edit the master scope library — the baseline every new project starts from. Changes here do <strong>not</strong> affect existing projects. Each section saves independently.
              </div>

              {template.sections.map((s, i) => (
                <TemplateSectionCard
                  key={s.id}
                  section={s}
                  onDeleted={handleDeleted}
                  onMoveUp={() => moveSection(i, -1)}
                  onMoveDown={() => moveSection(i, 1)}
                  canMoveUp={i > 0}
                  canMoveDown={i < template.sections.length - 1}
                />
              ))}

              <TemplateExclusions initial={template.exclusions} />

              <TemplateAllowanceDefaults initial={template.allowanceDefaults} hasOverride={template.hasAllowanceOverride} />

              {/* Add new section */}
              <div style={{ display: 'flex', gap: 8, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${C.border}` }}>
                <input placeholder="New section name…" value={newSection} onChange={e => setNewSection(e.target.value)} onKeyDown={e => e.key === 'Enter' && addSection()} style={{ flex: 1, fontFamily: "'Figtree', sans-serif", fontSize: 12, border: `1px solid ${C.border}`, padding: '8px 10px', color: C.slate, outline: 'none', background: 'white' }} />
                <button onClick={addSection} style={btnSmall(C.slate, 'white')}>+ Section</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// TEMPLATES
//
// A template is a named, reusable scope snapshot — the sections and which of
// their lines are checked, the exclusions, the allowances and the add-ons.
//
// Templates are separate from the Master Template screen. Master is the
// library every project and every new template is built from; a template is one
// saved arrangement of it. Editing a template touches neither master nor any
// project already created from it, because every copy is a one-time snapshot.
//
// The app ships with no templates. The list is empty until someone creates one,
// either here or with "Save as Template" in a project.
//
// Storage is one library_sections row per template — see the "Scope templates"
// section of supabase.js.
// ─────────────────────────────────────────────────────────────────────────────

// The Templates screen. Master sits at the top as the primary entry — it's the
// library everything else is built from — with the named templates below it.
// Editing master is admin-only (canEditMaster); everyone else sees it as
// context for where a new template's contents come from.
function TemplatesList({ onBack, onOpen, onOpenMaster, canEditMaster }) {
  const [templates, setTemplates] = React.useState(null);   // null = loading
  const [library, setLibrary] = React.useState(null);       // needed to seed a new template from master
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    function tryLoad() {
      if (typeof window.cpListTemplates !== 'function') { setTimeout(tryLoad, 100); return; }
      Promise.all([cpListTemplates(), cpListLibrary()])
        .then(([{ data }, lib]) => { if (!cancelled) { setTemplates(data || []); setLibrary(lib); } })
        .catch(() => { if (!cancelled) { setTemplates([]); setLibrary({ sections: [], exclusions: [] }); } });
    }
    tryLoad();
    return () => { cancelled = true; };
  }, []);

  function reload() {
    cpListTemplates().then(({ data }) => setTemplates(data || [])).catch(() => {});
  }

  // A new template starts as a copy of master — every library section present
  // with nothing checked — then gets named and edited.
  async function create() {
    const name = window.prompt('Name this template:', '');
    if (name === null) return;                  // cancelled
    if (!name.trim()) { alert('A template needs a name.'); return; }
    setBusy(true);
    const { data, error } = await cpCreateTemplate(name.trim(), masterScope(library));
    setBusy(false);
    if (error) { alert('Could not create the template: ' + error.message); return; }
    onOpen(data.id);                            // straight into editing it
  }

  async function rename(t) {
    const name = window.prompt('Rename template:', t.title);
    if (name === null || name.trim() === t.title) return;
    const { error } = await cpRenameTemplate(t.id, name);
    if (error) { alert('Could not rename: ' + error.message); return; }
    reload();
  }

  async function remove(t) {
    if (!window.confirm(`Delete the template "${t.title}"?\n\nProjects already created from it are not affected — they hold their own copy of the scope.`)) return;
    const { error } = await cpDeleteTemplate(t.id);
    if (error) { alert('Could not delete: ' + error.message); return; }
    reload();
  }

  const actionBtn = { fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', background: 'none', color: C.goldDark, border: `1px solid ${C.border}`, padding: '5px 10px', cursor: 'pointer' };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: C.bgLight }}>
      {/* Top bar */}
      <div style={{ background: C.slate, height: 52, display: 'flex', alignItems: 'center', padding: '0 24px', gap: 16, flexShrink: 0 }}>
        <button onClick={onBack} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(239,236,232,0.55)', padding: '0 8px 0 0' }}>← Home</button>
        <div style={{ width: 1, height: 20, background: 'rgba(239,236,232,0.15)' }} />
        <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.22em', textTransform: 'uppercase', color: C.gold, fontWeight: 500 }}>Templates</div>
        <div style={{ flex: 1 }} />
        <button onClick={create} disabled={busy || library === null} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 500, background: C.offwhite, color: C.slate, border: 'none', padding: '7px 16px', cursor: (busy || library === null) ? 'default' : 'pointer', opacity: (busy || library === null) ? 0.6 : 1 }}>
          {busy ? 'Creating…' : '+ New Template'}
        </button>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflow: 'auto', padding: 24 }}>
        <div style={{ maxWidth: 860, margin: '0 auto' }}>
          <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, color: C.goldDark, lineHeight: 1.6, marginBottom: 20 }}>
            Reusable scopes to start a project from. A new template begins as a copy of the master library, which you then edit. Editing a template does <strong>not</strong> change master, and does not change any project already created from it.
          </div>

          {/* Master — the one every project and every new template is built
              from, so it leads the list rather than sitting in it. */}
          <div style={{ background: 'white', border: `1px solid ${C.border}`, borderLeft: `3px solid ${C.magnolia}`, padding: '16px 18px', marginBottom: 18, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 19, color: C.slate }}>Master</span>
                <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 8, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.magnolia, fontWeight: 500 }}>Default for new projects</span>
              </div>
              <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 11, lineHeight: 1.6, color: C.goldDark, marginTop: 5 }}>
                The scope library every project and every new template is built from — sections, standard exclusions and allowance defaults.
              </div>
            </div>
            {canEditMaster
              ? <button onClick={onOpenMaster} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 500, background: C.slate, color: C.offwhite, border: 'none', padding: '9px 18px', cursor: 'pointer' }}>Edit Master</button>
              : <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, color: C.goldDark, fontStyle: 'italic' }}>Admin only</span>}
          </div>

          <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.goldDark, fontWeight: 500, marginBottom: 8 }}>
            Templates
          </div>

          {templates === null ? (
            <div style={{ textAlign: 'center', color: C.goldDark, padding: 64, fontFamily: "'Figtree', sans-serif", fontSize: 13 }}>Loading templates…</div>
          ) : templates.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 64 }}>
              <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 20, color: C.slate, marginBottom: 8 }}>No templates yet.</div>
              <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 12, color: C.goldDark, marginBottom: 20 }}>
                Create one here, or open a project and use “Save as Template”.
              </div>
              <button onClick={create} disabled={library === null} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', background: C.slate, color: C.offwhite, border: 'none', padding: '10px 20px', cursor: 'pointer' }}>
                Create Your First Template
              </button>
            </div>
          ) : (
            <div style={{ background: 'white', border: `1px solid ${C.border}` }}>
              {templates.map((t, i) => (
                <div
                  key={t.id}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '13px 18px', borderTop: i === 0 ? 'none' : `1px solid ${C.border}`, borderLeft: `3px solid ${C.gold}` }}
                >
                  <div onClick={() => onOpen(t.id)} style={{ flex: 1, cursor: 'pointer', fontFamily: "'Figtree', sans-serif", fontSize: 13, color: C.slate, fontWeight: 500 }}>
                    {t.title}
                  </div>
                  <button onClick={() => onOpen(t.id)} style={actionBtn}>Edit</button>
                  <button onClick={() => rename(t)} style={actionBtn}>Rename</button>
                  <button onClick={() => remove(t)} style={{ ...actionBtn, color: C.magnolia }}>Delete</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Editing one template's scope. Deliberately the same editor a project uses —
// App in templateMode — so the sections, exclusions and allowances behave
// identically to what the estimator already knows. The project-only chrome
// (identity fields, price, schedule, exports, design drawings) is hidden.
//
// Auto-saves on the same debounce as a project, writing only the scope back to
// the template row.
function TemplateEditor({ templateId, onBack }) {
  const [template, setTemplate] = React.useState(null);   // { id, name, scope }
  const [library, setLibrary] = React.useState(null);
  const [saveStatus, setSaveStatus] = React.useState('saved');
  const [loadError, setLoadError] = React.useState(null);

  const debounceRef = React.useRef(null);
  const pendingRef = React.useRef(null);

  React.useEffect(() => {
    let cancelled = false;
    function tryLoad() {
      if (typeof window.cpGetTemplate !== 'function') { setTimeout(tryLoad, 100); return; }
      Promise.all([cpGetTemplate(templateId), cpListLibrary()])
        .then(([{ data, error }, lib]) => {
          if (cancelled) return;
          if (error || !data) { setLoadError((error && error.message) || 'Template not found.'); return; }
          setTemplate(data);
          setLibrary(lib);
        })
        .catch(err => { if (!cancelled) setLoadError(err.message); });
    }
    tryLoad();
    return () => { cancelled = true; };
  }, [templateId]);

  // Flush a pending save if the tab is closed or hidden mid-debounce.
  React.useEffect(() => {
    function flush() {
      if (pendingRef.current) cpSaveTemplateScope(templateId, pendingRef.current);
    }
    function onVisibilityChange() { if (document.hidden) flush(); }
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [templateId]);

  function handleChange(state) {
    // Only the scope is stored — scopeFromState drops the project-only fields.
    const scope = scopeFromState(state);
    pendingRef.current = scope;
    setSaveStatus('pending');
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSaveStatus('saving');
      const { error } = await cpSaveTemplateScope(templateId, scope);
      pendingRef.current = null;
      setSaveStatus(error ? 'error' : 'saved');
    }, 1500);
  }

  async function rename() {
    const name = window.prompt('Rename template:', template.name);
    if (name === null || !name.trim() || name.trim() === template.name) return;
    const { error } = await cpRenameTemplate(templateId, name);
    if (error) { alert('Could not rename: ' + error.message); return; }
    setTemplate(t => ({ ...t, name: name.trim() }));
  }

  if (loadError) {
    return (
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: C.bgLight, gap: 14 }}>
        <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 13, color: C.magnolia }}>{loadError}</div>
        <button onClick={onBack} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', background: C.slate, color: C.offwhite, border: 'none', padding: '9px 18px', cursor: 'pointer' }}>← Templates</button>
      </div>
    );
  }

  if (!template || !library) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.bgLight }}>
        <div style={{ fontFamily: "'Figtree', sans-serif", color: C.goldDark, fontSize: 13 }}>Loading template…</div>
      </div>
    );
  }

  return React.createElement(App, {
    initialState: stateFromScope(template.scope),
    onChange: handleChange,
    libraryData: library,
    saveStatus,
    onBack,
    templateMode: { name: template.name, onRename: rename },
  });
}


// ─────────────────────────────────────────────────────────────────────────────
// MIGRATION MODAL
// One-time helper for users who have scope data saved in localStorage from
// a previous version of the app (before database storage was added).
// ─────────────────────────────────────────────────────────────────────────────

function MigrationModal({ onDone, onOpen }) {
  const [importing, setImporting] = React.useState(false);

  // Read the legacy localStorage data, create a real database project from it,
  // then clean up the localStorage entry so this modal never appears again.
  async function handleImport() {
    setImporting(true);
    try {
      const raw = localStorage.getItem('cp_scope_builder');
      const state = JSON.parse(raw);
      const name = state.info?.projectName || state.info?.clientName || 'Imported Scope';
      const { data, error } = await cpCreateProject({
        name,
        client_name: state.info?.clientName || null,
        address:     state.info?.address    || null,
        project_type: null,
        data: state,
      });
      if (error) throw error;
      // Keep a backup copy in localStorage just in case, then remove the original
      localStorage.setItem('cp_scope_builder_imported_' + Date.now(), raw);
      localStorage.removeItem('cp_scope_builder');
      // Open the newly created project immediately
      onOpen(data.id);
    } catch (e) {
      alert('Import failed: ' + e.message);
      setImporting(false);
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(63,78,90,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
      <div style={{ background: 'white', padding: 36, width: 440, maxWidth: '90vw' }}>
        <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 20, color: C.slate, marginBottom: 12 }}>Import existing scope?</div>
        <div style={{ fontFamily: "'Figtree', sans-serif", fontSize: 13, color: C.goldDark, lineHeight: 1.65, marginBottom: 28 }}>
          We found an unsaved scope on this device. Import it as a project so it's backed up to your account?
        </div>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button onClick={onDone} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', background: 'none', color: C.goldDark, border: `1px solid ${C.border}`, padding: '9px 18px', cursor: 'pointer' }}>Skip</button>
          <button onClick={handleImport} disabled={importing} style={{ fontFamily: "'Figtree', sans-serif", fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', background: C.slate, color: C.offwhite, border: 'none', padding: '9px 20px', cursor: 'pointer', opacity: importing ? 0.6 : 1 }}>
            {importing ? 'Importing…' : 'Import'}
          </button>
        </div>
      </div>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// ROOT — TOP-LEVEL AUTH AND ROUTING
//
// This is the component React renders first. It owns two concerns:
//
//   AUTH: Manages the authentication lifecycle. The flow is:
//     1. Read Supabase's localStorage key synchronously on mount — zero network,
//        zero waiting. We know immediately whether the user is signed in.
//     2. Show the app or sign-in screen right away based on that.
//     3. Once supabase.js finishes loading, confirm the session is still valid
//        and run the allow-list check in the background.
//     4. Subscribe to auth events for future sign-ins and sign-outs.
//
//   ROUTING: The current view is stored in the URL (?view=projects or
//     ?view=editor&id=<uuid>). This means the browser back button works and
//     URLs can be bookmarked or shared.
// ─────────────────────────────────────────────────────────────────────────────

// Reads Supabase's session from localStorage synchronously — no async, no network.
// Supabase v2 always stores the session under this key after sign-in.
// Returns 'ready' if a session token exists, 'signed_out' if not,
// or 'loading' as a fallback if localStorage is unavailable (e.g. private browsing).
function getInitialAuthState() {
  try {
    const raw = localStorage.getItem('sb-ircpwesvzhipusfzytfn-auth-token');
    if (!raw) return 'signed_out';
    const data = JSON.parse(raw);
    // If a token exists, treat the user as signed in. Supabase will handle
    // token refresh automatically — we don't need to validate the expiry here.
    return data?.access_token ? 'ready' : 'signed_out';
  } catch {
    // localStorage blocked (e.g. some private browsing modes) — fall back to
    // the loading state and let the async bootstrap resolve it normally.
    return 'loading';
  }
}

function Root() {
  // authState drives what the user sees:
  //   'loading'    → only if localStorage is unavailable (rare)
  //   'checking'   → only on fresh sign-in, while we verify the allow-list
  //   'ready'      → authenticated — show the app
  //   'signed_out' → no session — show the sign-in screen
  //   'not_allowed'→ valid Google account but email not on the approved list
  //
  // getInitialAuthState() runs synchronously before the first render, so
  // returning users see the app immediately with zero loading screen.
  const [authState, setAuthState] = React.useState(getInitialAuthState);
  const [session, setSession]     = React.useState(null);
  const [showMigration, setShowMigration] = React.useState(false);

  // Read the current view from the URL on first render.
  // This allows the page to restore the correct view after a reload.
  const [view, setView] = React.useState(() => {
    const params = new URLSearchParams(window.location.search);
    return { name: params.get('view') || 'home', id: params.get('id') };
  });

  // ── Auth bootstrap ──
  // Runs once when the app first loads. Reads the session, shows the app
  // immediately if authenticated, then does background verification.
  React.useEffect(() => {
    let subscription = null;
    // Once bootstrap verifies the session, this flag prevents the SIGNED_IN
    // subscription event from triggering a redundant re-check. After an OAuth
    // redirect, Supabase fires SIGNED_IN while processing the callback — but
    // bootstrap already handled it, so we skip the subscription handler.
    let bootstrapVerified = false;

    async function bootstrap() {
      // Step 1: Wait for supabase.js to finish loading.
      // supabase.js is a JavaScript module (type="module") which loads
      // asynchronously. We poll until its exported functions are available.
      while (typeof window.cpGetSession !== 'function') {
        await new Promise(resolve => setTimeout(resolve, 50));
      }

      // Step 2: Read the session from the browser's localStorage.
      // Supabase stores the user's session (a JWT token) in localStorage after
      // sign-in. Reading it requires no network request — it's instant.
      // If the access token is expired but the refresh token is still valid,
      // Supabase will silently exchange it for a new one in the background.
      const session = await cpGetSession();

      if (!session) {
        // No session in storage — user has never signed in, or signed out explicitly.
        setAuthState('signed_out');
      } else {
        // We have a valid, verified session. Show the app right away.
        // The JWT is signed by Supabase's servers — we can trust it without
        // making an additional database call.
        setSession(session);
        setAuthState('ready');
        bootstrapVerified = true;

        // Step 3: Verify the allow-list in the background.
        // This is a secondary access control layer (only specific emails can use
        // the app). We run it after showing the UI — the delay is invisible.
        // If verification fails, we switch to the "not allowed" screen.
        cpIsAllowed(session.user.email)
          .then(ok => { if (!ok) setAuthState('not_allowed'); })
          .catch(err => {
            // If the check errors out (network issue, etc.), fail safely by
            // signing the user out rather than leaving them in a broken state.
            console.error('Allow-list check failed:', err);
            setAuthState('signed_out');
          });

        // Step 4: Check for legacy localStorage data from the old app version.
        // If we find any and the user has no projects yet, offer to import it.
        const legacyData = localStorage.getItem('cp_scope_builder');
        if (legacyData) {
          cpProjectCount().then(count => {
            if (count === 0) setShowMigration(true);
          });
        }
      }

      // Step 5: Subscribe to future auth events.
      // We only care about SIGNED_IN (user just logged in) and SIGNED_OUT
      // (user clicked sign out). We intentionally ignore TOKEN_REFRESHED —
      // a token refresh means the session is still valid, so no action needed.
      const { data } = cpOnAuthChange(async (event, s) => {
        if (event === 'SIGNED_OUT') {
          setSession(null);
          setAuthState('signed_out');
          return;
        }
        if (event === 'SIGNED_IN') {
          // If bootstrap already verified this session (which happens on every
          // OAuth redirect), skip the re-check — it would cause an unnecessary
          // loading screen. The allow-list was already confirmed above.
          if (bootstrapVerified) { setSession(s); return; }

          // Only reaches here if a sign-in happens while the app is already
          // mounted (rare — sign-in normally causes a full page reload).
          setSession(s);
          setAuthState('checking');
          try {
            const ok = await cpIsAllowed(s.user.email);
            setAuthState(ok ? 'ready' : 'not_allowed');
          } catch (err) {
            console.error('Allow-list check failed on sign-in:', err);
            setAuthState('signed_out');
          }
        }
        // All other events (TOKEN_REFRESHED, USER_UPDATED, etc.) are ignored.
        // The session remains valid — no UI change needed.
      });

      subscription = data.subscription;
    }

    bootstrap();

    // Cleanup: when this component unmounts, stop listening for auth events.
    // Without this, the listener would persist and potentially cause memory leaks.
    return () => { if (subscription) subscription.unsubscribe(); };
  }, []);

  // ── URL-based navigation ──
  // Updates both the browser's URL bar and the React state in one step.
  // Using pushState keeps the back button working without a full page reload.
  function navigate(name, id) {
    const url = new URL(window.location.href);
    url.searchParams.set('view', name);
    if (id) url.searchParams.set('id', id);
    else url.searchParams.delete('id');
    window.history.pushState({}, '', url);
    setView({ name, id });
  }

  // ── Render based on auth state ──
  if (authState === 'loading' || authState === 'checking') return <Loading />;
  if (authState === 'signed_out')  return <SignIn />;
  if (authState === 'not_allowed') return <NotAllowed email={session?.user?.email} />;

  // Auth is confirmed — render the app
  return (
    <>
      {/* Migration modal sits on top of everything if legacy data is found */}
      {showMigration && (
        <MigrationModal
          onDone={() => setShowMigration(false)}
          onOpen={(id) => { setShowMigration(false); navigate('editor', id); }}
        />
      )}
      {/* Route based on URL. The Master Template editor is admin-only — a
          non-admin who lands on ?view=library falls through to the project list. */}
      {view.name === 'editor' && view.id
        ? <ProjectEditor projectId={view.id} onBack={() => navigate('projects')} />
        : view.name === 'template' && view.id
        ? <TemplateEditor templateId={view.id} onBack={() => navigate('templates')} />
        : view.name === 'templates'
        ? <TemplatesList
            onBack={() => navigate('home')}
            onOpen={(id) => navigate('template', id)}
            onOpenMaster={() => navigate('library')}
            canEditMaster={isAdmin(session?.user?.email)}
          />
        : view.name === 'estimator'
        ? <FastEstimator
            onBack={() => navigate('home')}
            onCreated={(id) => navigate('editor', id)}
          />
        : view.name === 'library' && isAdmin(session?.user?.email)
        ? <LibraryEditor onBack={() => navigate('templates')} />
        : view.name === 'projects'
        ? <ProjectList
            onOpen={(id) => navigate('editor', id)}
            onOpenTemplates={() => navigate('templates')}
            onHome={() => navigate('home')}
            currentEmail={session?.user?.email}
          />
        : <Home
            onNavigate={(name) => navigate(name)}
            onOpen={(id) => navigate('editor', id)}
            currentEmail={session?.user?.email}
          />
      }
    </>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// ENTRY POINT
// Mount the Root component into the #root div in index.html.
// Everything above this line is a definition — this line is what starts the app.
// ─────────────────────────────────────────────────────────────────────────────
ReactDOM.createRoot(document.getElementById('root')).render(<Root />);
