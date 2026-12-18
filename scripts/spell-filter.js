/**
 * Client-side spell filtering for the Unified Spellbook view.
 *
 * Filter state is persisted in memory per actor ID so sheet re-renders
 * (e.g. after casting a spell or toggling a slot) automatically reapply
 * the player's current search and active filter pills.
 */

/**
 * @typedef {Object} SpellFilterState
 * @property {boolean}     expanded      - Whether the filter bar is currently expanded.
 * @property {string}      query         - Live search query matched against name and traits.
 * @property {string|null} action        - Active casting time filter ("1"|"2"|"3"|"reaction"|null).
 * @property {string|null} defense       - Active defense filter ("ac"|"fortitude"|"reflex"|"will"|null).
 * @property {number|null} minRange      - Minimum reach in feet (30|60|90|null).
 * @property {boolean}     area          - When true, only show AoE spells.
 * @property {string|null} intent        - Active intent filter ("offensive"|"support"|null).
 * @property {boolean}     availableOnly - When true, hide expended/unavailable spells.
 */

/** @type {Map<string, SpellFilterState>} */
const filterStateByActor = new Map();

/**
 * Returns a fresh default filter state (collapsed by default).
 * @returns {SpellFilterState}
 */
function createDefaultState() {
  return {
    expanded: false,
    query: "",
    action: null,
    defense: null,
    minRange: null,
    area: false,
    intent: null,
    availableOnly: false,
  };
}

/**
 * Retrieves (or initializes) the persisted filter state for an actor.
 * @param {string} actorId
 * @returns {SpellFilterState}
 */
function getFilterState(actorId) {
  if (!filterStateByActor.has(actorId)) {
    filterStateByActor.set(actorId, createDefaultState());
  }
  return filterStateByActor.get(actorId);
}

/**
 * Returns true if any filter criterion is currently active.
 * @param {SpellFilterState} state
 * @returns {boolean}
 */
function isAnyFilterActive(state) {
  return Boolean(
    state.query.trim() ||
      state.action ||
      state.defense ||
      state.minRange ||
      state.area ||
      state.intent ||
      state.availableOnly,
  );
}

/**
 * Synchronizes the filter bar controls with the current state.
 * @param {HTMLElement}      filterBar
 * @param {SpellFilterState} state
 */
function syncFilterControls(filterBar, toggleBtn, state) {
  const activeFilters = isAnyFilterActive(state);
  const searchRow = filterBar.querySelector(".usb-filter-top");
  if (searchRow) {
    searchRow.hidden = !state.expanded;
  }

  if (toggleBtn) {
    toggleBtn.classList.toggle("active", state.expanded);
    toggleBtn.classList.toggle("has-filters", Boolean(state.query.trim()));
    toggleBtn.setAttribute("aria-expanded", String(state.expanded));
  }

  const searchInput = filterBar.querySelector(".usb-search-input");
  if (searchInput && searchInput.value !== state.query) {
    searchInput.value = state.query;
  }

  for (const btn of filterBar.querySelectorAll("[data-filter-action]")) {
    const active = btn.dataset.filterAction === state.action;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }

  for (const btn of filterBar.querySelectorAll("[data-filter-defense]")) {
    const active = btn.dataset.filterDefense === state.defense;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }

  for (const btn of filterBar.querySelectorAll("[data-filter-range]")) {
    const active = Number(btn.dataset.filterRange) === state.minRange;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }

  const areaBtn = filterBar.querySelector("[data-filter-area]");
  if (areaBtn) {
    areaBtn.classList.toggle("active", state.area);
    areaBtn.setAttribute("aria-pressed", String(state.area));
  }

  for (const btn of filterBar.querySelectorAll("[data-filter-intent]")) {
    const active = btn.dataset.filterIntent === state.intent;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }

  const availableBtn = filterBar.querySelector("[data-filter-available]");
  if (availableBtn) {
    availableBtn.classList.toggle("active", state.availableOnly);
    availableBtn.setAttribute("aria-pressed", String(state.availableOnly));
  }

  const clearBtn = filterBar.querySelector("[data-filter-clear]");
  if (clearBtn) {
    clearBtn.hidden = !activeFilters;
  }
}

/**
 * Applies the current filter state directly to the DOM without re-rendering.
 * Hides non-matching spell rows, empty source headers, and empty rank sections.
 *
 * @param {HTMLElement}      filterBar
 * @param {HTMLElement}      listEl
 * @param {SpellFilterState} state
 */
function applyFilters(filterBar, listEl, state) {
  const terms = state.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  let totalVisible = 0;
  let totalSpells = 0;

  const rankContainers = listEl.querySelectorAll(":scope > li.spellcasting-entry");
  for (const rankEl of rankContainers) {
    let rankVisible = 0;
    const spellList = rankEl.querySelector(":scope > ol.spell-list");

    if (spellList) {
      let currentHeader = null;
      let headerVisible = 0;

      for (const child of spellList.children) {
        if (child.classList.contains("header-row")) {
          if (currentHeader) {
            currentHeader.hidden = headerVisible === 0;
          }
          currentHeader = child;
          headerVisible = 0;
          continue;
        }

        if (!child.classList.contains("spell")) continue;

        totalSpells++;

        const spellName = child.dataset.spellName ?? "";
        const spellTraits = child.dataset.spellTraits ?? "";
        const actionTokens = child.dataset.actions
          ? child.dataset.actions.split(" ")
          : [];
        const defenseTokens = child.dataset.defense
          ? child.dataset.defense.split(" ")
          : [];
        const rangeFeet = Number(child.dataset.rangeFeet ?? 0);
        const hasArea = child.dataset.hasArea === "true";
        const intentTokens = child.dataset.intent
          ? child.dataset.intent.split(" ")
          : [];
        const isExpended = child.dataset.expended === "true";

        const matchesQuery =
          terms.length === 0 ||
          terms.every(
            (term) => spellName.includes(term) || spellTraits.includes(term),
          );
        const matchesAction =
          !state.action || actionTokens.includes(state.action);
        const matchesDefense =
          !state.defense || defenseTokens.includes(state.defense);
        const matchesRange = !state.minRange || rangeFeet >= state.minRange;
        const matchesArea = !state.area || hasArea;
        const matchesIntent =
          !state.intent || intentTokens.includes(state.intent);
        const matchesAvailable = !state.availableOnly || !isExpended;

        const show =
          matchesQuery &&
          matchesAction &&
          matchesDefense &&
          matchesRange &&
          matchesArea &&
          matchesIntent &&
          matchesAvailable;

        child.hidden = !show;

        if (show) {
          headerVisible++;
          rankVisible++;
          totalVisible++;
        }
      }

      if (currentHeader) {
        currentHeader.hidden = headerVisible === 0;
      }
    }

    rankEl.hidden = rankVisible === 0;
  }

  const emptyEl = listEl.querySelector(":scope > li.usb-empty-state");
  if (emptyEl) {
    emptyEl.hidden = !(totalVisible === 0 && totalSpells > 0);
  }

  const clearBtn = filterBar.querySelector("[data-filter-clear]");
  if (clearBtn) {
    clearBtn.hidden = !isAnyFilterActive(state);
  }
}

/**
 * Binds filter bar controls and immediately reapplies any persisted filter state
 * for the given actor.
 *
 * @param {Actor}  actor
 * @param {JQuery} html
 */
export function registerFilterListeners(actor, html) {
  const root = html[0];
  if (!root || !actor?.id) return;

  const filterBar = root.querySelector(".usb-filter-bar");
  const listEl = root.querySelector("ol.unified-spell-list");
  const toggleBtn = root.querySelector(".usb-filter-toggle");
  if (!filterBar || !listEl) return;

  const state = getFilterState(actor.id);

  const update = () => {
    syncFilterControls(filterBar, toggleBtn, state);
    applyFilters(filterBar, listEl, state);
  };

  // Toolbar search toggle button
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      state.expanded = !state.expanded;
      syncFilterControls(filterBar, toggleBtn, state);
      if (state.expanded) {
        filterBar.querySelector(".usb-search-input")?.focus();
      }
    });
  }

  // Search input
  const searchInput = filterBar.querySelector(".usb-search-input");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      state.query = searchInput.value;
      if (toggleBtn) {
        toggleBtn.classList.toggle("has-filters", Boolean(state.query.trim()));
      }
      applyFilters(filterBar, listEl, state);
    });

    searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && state.query) {
        event.preventDefault();
        event.stopPropagation();
        state.query = "";
        update();
      }
    });
  }

  // Click delegation for all filter pills and clear button
  filterBar.addEventListener("click", (event) => {
    const actionBtn = event.target.closest("[data-filter-action]");
    if (actionBtn) {
      const value = actionBtn.dataset.filterAction;
      state.action = state.action === value ? null : value;
      update();
      return;
    }

    const defenseBtn = event.target.closest("[data-filter-defense]");
    if (defenseBtn) {
      const value = defenseBtn.dataset.filterDefense;
      state.defense = state.defense === value ? null : value;
      update();
      return;
    }

    const rangeBtn = event.target.closest("[data-filter-range]");
    if (rangeBtn) {
      const value = Number(rangeBtn.dataset.filterRange);
      state.minRange = state.minRange === value ? null : value;
      update();
      return;
    }

    const areaBtn = event.target.closest("[data-filter-area]");
    if (areaBtn) {
      state.area = !state.area;
      update();
      return;
    }

    const intentBtn = event.target.closest("[data-filter-intent]");
    if (intentBtn) {
      const value = intentBtn.dataset.filterIntent;
      state.intent = state.intent === value ? null : value;
      update();
      return;
    }

    const availableBtn = event.target.closest("[data-filter-available]");
    if (availableBtn) {
      state.availableOnly = !state.availableOnly;
      update();
      return;
    }

    const clearBtn = event.target.closest("[data-filter-clear]");
    if (clearBtn) {
      const wasExpanded = state.expanded;
      Object.assign(state, createDefaultState(), { expanded: wasExpanded });
      update();
    }
  });

  // Restore persisted state immediately on render
  update();
}
