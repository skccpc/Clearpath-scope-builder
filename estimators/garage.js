/**
 * estimators/garage.js — Fast Estimator settings for detached garages
 *
 * One file per project type. Each file registers itself on
 * window.FAST_ESTIMATORS; the generic page and engine in FastEstimator.jsx
 * run whichever type is picked. To add a type (kitchen, master bath, …), copy
 * this file, change the steps, options and scope edits, and add a <script>
 * tag for it in index.html. No page code changes needed.
 * See GARAGE_ESTIMATOR.md for the spec.
 *
 * Anything marked TBD is a placeholder that still needs a real value or real
 * wording. Search for "TBD" to find them all.
 *
 * ── Shape of a type ───────────────────────────────────────────────────────────
 *   id, label            'garage', 'Detached Garage'
 *   projectType          Scope Builder project type id given to new projects
 *   templateId/Name      the saved scope template it starts from (by id, then
 *                        by name if the id is gone)
 *   sheet                the Google Sheet estimate template and the name the
 *                        copy gets in the client's Drive folder
 *   defaults             starting answers
 *   values(est)          extra {placeholders} for scope text, worked out from
 *                        the answers (e.g. square footage)
 *   steps                [{ title, fields: [...] }], shown in order between the
 *                        built-in Client step and the built-in Review step
 *   edits                scope edits applied on every estimate (an edit may
 *                        have when: est => true/false)
 *
 * ── Fields ────────────────────────────────────────────────────────────────────
 *   { key, type: 'choice', label?, options: [{ id, label, detail?, set?, edits? }] }
 *       set:   other answers to fill in when this option is picked
 *       edits: scope edits applied when this option is the answer
 *   { key, type: 'toggle', label, no, yes, edits?: { yes: [...], no: [...] } }
 *   { key, type: 'number', label, suffix? }
 *   Any field may have showIf: est => true/false.
 *
 * ── Scope edits ───────────────────────────────────────────────────────────────
 *   { op: 'add',     section, text }          add a new checked line at the end
 *   { op: 'set',     section, match, text }   reword the first matching line
 *   { op: 'include', section, match, on }     check / uncheck every matching line
 *
 *   section  an id ('framing') or a title ('Windows & Doors'); one the template
 *            lacks is created
 *   match    a line id, or a RegExp tested against the line's text
 *   text     may use {placeholders}: any answer key, or a key from values()
 */

(function () {
  const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

  // Keeps one of several "Option - …" lines checked and unchecks the rest.
  function pickOne(section, choices, chosenId) {
    return choices.map(c => ({ op: 'include', section, match: c.match, on: c.id === chosenId }));
  }

  const EXTERIORS = [
    { id: 'hardie_brick', label: 'Hardie w/ Brick Skirt', match: /^Option - Hardie w\/ Brick Skirt/i },
    { id: 'all_brick',    label: 'All Brick',             match: /^Option - All Brick/i },
    { id: 'all_hardie',   label: 'All Hardie',            match: /^Option - All Hardie/i },
  ];

  const DOOR_MODEL = { standard: 'white insulated steel', premium: 'premium insulated carriage-style' };   // TBD premium model
  const OPENER     = { standard: 'standard opener', upgraded: 'upgraded belt-drive opener' };             // TBD motor
  const OPENER_EXTRA = { standard: '', upgraded: ' with Wi-Fi control' };                                  // TBD motor

  const BONUS_FRAMING = 'Bonus room framed above the garage using attic trusses, with a floor deck and an interior stair to the bonus room.';
  const SERVICE_RUN = 'Water and sewer service run from the existing home to the garage is excluded from this scope but required, to be quoted and added during design.';

  window.FAST_ESTIMATORS = window.FAST_ESTIMATORS || {};
  window.FAST_ESTIMATORS.garage = {
    id: 'garage',
    label: 'Detached Garage',
    labelPlural: 'detached garages',
    description: '2, 3 or 4 car, or a custom size.',
    projectType: 'garage',

    templateId:   '__template_mx7ywp3k_e6srt5',
    templateName: '2-Car Detached Garage',

    sheet: {
      templateId: '1niBZJs95sHvcSRk2NJU7n_KBaRperlsntN-b90cmNS8',   // "2-Car Detached Garage Estimate Template"
      nameSuffix: 'Garage Estimate (Fast Estimator)',
    },

    defaults: {
      sizeId: '2car', cars: 2, width: 24, depth: 24,
      doorCount: 2, doorSize: "9' x 7'", premiumDoors: false, upgradedMotors: false,
      exteriorId: 'hardie_brick',
      floorId: 'none',
      bonusId: 'none',
      bathId: 'none',
      porch: false, porchDepth: 8, porchLength: 24,   // TBD porch defaults
    },

    values(est) {
      const width = Number(est.width) || 0;
      const depth = Number(est.depth) || 0;
      const doors = Number(est.doorCount) || 0;
      const plural = doors === 1 ? '' : 's';
      const motor = est.upgradedMotors ? 'upgraded' : 'standard';
      return {
        sqft: width * depth,
        doorCountWord: NUMBER_WORDS[doors] || String(doors),
        doorPlural: plural,
        doorModel: est.premiumDoors ? DOOR_MODEL.premium : DOOR_MODEL.standard,
        opener: OPENER[motor] + plural + OPENER_EXTRA[motor],
      };
    },

    steps: [
      { title: 'Size', fields: [
        { key: 'sizeId', type: 'choice', options: [
          { id: '2car', label: '2 Car', detail: "24' x 24' · 2 doors", set: { cars: 2, width: 24, depth: 24, doorCount: 2 } },
          { id: '3car', label: '3 Car', detail: "36' x 24' · 3 doors", set: { cars: 3, width: 36, depth: 24, doorCount: 3 } },   // TBD size
          { id: '4car', label: '4 Car', detail: "48' x 24' · 4 doors", set: { cars: 4, width: 48, depth: 24, doorCount: 4 } },   // TBD size
          { id: 'custom', label: 'Custom size', detail: 'Enter width and depth', set: { cars: '' } },
        ] },
        { key: 'width', type: 'number', label: 'Width', suffix: 'ft', showIf: est => est.sizeId === 'custom' },
        { key: 'depth', type: 'number', label: 'Depth', suffix: 'ft', showIf: est => est.sizeId === 'custom' },
      ] },

      { title: 'Doors', fields: [
        { key: 'doorCount', type: 'choice', label: 'How many overhead doors',
          options: [1, 2, 3, 4].map(n => ({ id: n, label: String(n) })) },
        { key: 'doorSize', type: 'choice', label: 'Door size',
          options: ["9' x 7'", "9' x 8'", "10' x 8'", "16' x 7'", "16' x 8'"].map(s => ({ id: s, label: s })) },   // TBD list
        { key: 'premiumDoors', type: 'toggle', label: 'Door grade', no: 'Standard', yes: 'Premium' },
        { key: 'upgradedMotors', type: 'toggle', label: 'Motors', no: 'Standard', yes: 'Upgraded' },
      ] },

      { title: 'Exterior', fields: [
        { key: 'exteriorId', type: 'choice',
          options: EXTERIORS.map(x => ({ id: x.id, label: x.label, edits: pickOne('exterior_finishes', EXTERIORS, x.id) })) },
      ] },

      { title: 'Floor', fields: [
        { key: 'floorId', type: 'choice', options: [
          { id: 'none', label: 'Trowel-finished concrete (standard)' },
          { id: 'flake', label: 'Flake epoxy', edits: [   // TBD wording
            { op: 'add', section: 'Flatwork', text: 'Garage slab to receive a full-broadcast flake epoxy floor coating system with clear topcoat.' } ] },
          { id: 'solid', label: 'Solid color epoxy', edits: [   // TBD wording
            { op: 'add', section: 'Flatwork', text: 'Garage slab to receive a solid color epoxy floor coating in a standard color.' } ] },
          { id: 'metallic', label: 'Metallic epoxy', edits: [   // TBD wording
            { op: 'add', section: 'Flatwork', text: 'Garage slab to receive a metallic epoxy floor coating system.' } ] },
        ] },
      ] },

      { title: 'Bonus Room', fields: [
        { key: 'bonusId', type: 'choice', options: [
          { id: 'none', label: 'None' },
          { id: 'unfinished', label: 'Unfinished', edits: [   // TBD wording
            { op: 'add', section: 'framing', text: BONUS_FRAMING },
            { op: 'add', section: 'framing', text: 'Bonus room left unfinished: framed and sheathed, with no insulation, drywall, flooring, or HVAC.' },
          ] },
          { id: 'finished', label: 'Finished', edits: [   // TBD wording
            { op: 'add', section: 'framing', text: BONUS_FRAMING },
            { op: 'add', section: 'insulation', text: 'Bonus room insulated per code at the walls, knee walls, and roof line.' },
            { op: 'add', section: 'drywall', text: 'Drywall on all bonus room walls and ceiling, finished to Level 4.' },
            { op: 'add', section: 'electrical', text: 'Bonus room lighting, outlets, and switches per code.' },
            { op: 'add', section: 'trim', text: 'Bonus room baseboard, casing, and interior door(s).' },
            { op: 'add', section: 'Flooring', text: 'Bonus room flooring per allowance.' },
            { op: 'set', section: 'hvac', match: /HVAC is excluded/i, text: 'Ductless mini-split system to heat and cool the bonus room. The garage itself remains unconditioned.' },
            { op: 'set', section: 'Assumptions', match: /unconditioned/i, text: 'Garage is unconditioned space. The bonus room above is conditioned.' },
          ] },
        ] },
      ] },

      { title: 'Bath', fields: [
        { key: 'bathId', type: 'choice', options: [
          { id: 'none', label: 'None' },
          { id: 'powder', label: 'Powder bath', edits: [   // TBD wording
            { op: 'set', section: 'plumbing', match: /Plumbing is excluded/i, text: 'Plumbing rough-in and finish for a powder bath (toilet and vanity sink).' },
            { op: 'add', section: 'plumbing', text: SERVICE_RUN },
            { op: 'add', section: 'electrical', text: 'Powder bath lighting, GFCI outlet, and exhaust fan.' },
            { op: 'add', section: 'trim', text: 'Powder bath door, baseboard, and casing.' },
            { op: 'add', section: 'Flooring', text: 'Powder bath floor tile per allowance.' },
          ] },
          { id: 'full', label: 'Full bath', edits: [   // TBD wording
            { op: 'set', section: 'plumbing', match: /Plumbing is excluded/i, text: 'Plumbing rough-in and finish for a full bath (toilet, vanity sink, and shower).' },
            { op: 'add', section: 'plumbing', text: 'Electric water heater for the bath.' },
            { op: 'add', section: 'plumbing', text: SERVICE_RUN },
            { op: 'add', section: 'electrical', text: 'Full bath lighting, GFCI outlets, and exhaust fan.' },
            { op: 'add', section: 'trim', text: 'Full bath door, baseboard, and casing.' },
            { op: 'add', section: 'Tile', text: 'Full bath shower walls and floor tile per allowance.' },
            { op: 'add', section: 'Flooring', text: 'Full bath floor tile per allowance.' },
            // Added, not a rewrite, so it can sit alongside the finished bonus room's line.
            { op: 'add', section: 'Assumptions', text: 'The bathroom is heated to protect plumbing from freezing.' },
          ] },
        ] },
      ] },

      { title: 'Porch', fields: [
        { key: 'porch', type: 'toggle', label: 'Side shed-roof porch', no: 'No porch', yes: 'Add porch', edits: { yes: [   // TBD wording
          { op: 'add', section: 'foundation', text: "Concrete slab for a {porchDepth}' x {porchLength}' side porch." },
          { op: 'add', section: 'framing', text: 'Side porch framed with a shed roof tied into the garage wall, supported on posts.' },
          { op: 'add', section: 'Roofing', text: 'Shingle roofing on the side porch shed roof to match the garage.' },
          { op: 'add', section: 'Paint', text: 'Porch posts and ceiling painted.' },
        ] } },
        { key: 'porchDepth', type: 'number', label: 'Porch depth', suffix: 'ft', showIf: est => est.porch },
        { key: 'porchLength', type: 'number', label: 'Porch length', suffix: 'ft', showIf: est => est.porch },
      ] },
    ],

    // Applied on every garage estimate, before the per-answer edits.
    edits: [
      { op: 'add', section: 'framing', text: "Detached garage footprint approximately {width}' x {depth}' ({sqft} SF)." },
      { op: 'set', section: 'Windows & Doors', match: /garage door/i,
        text: '{doorCountWord} ({doorCount}) Cloplay {doorSize} {doorModel} garage door{doorPlural} with {opener}.' },
    ],
  };
})();
