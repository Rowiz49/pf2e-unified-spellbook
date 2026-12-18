const actionGlyphMap = {
  0: "F",
  free: "F",
  1: "1",
  2: "2",
  3: "3",
  "1 or 2": "1/2",
  "1 to 3": "1 - 3",
  "2 or 3": "2/3",
  "2 rounds": "3,3",
  reaction: "R",
};

/**
 * Returns a character that can be used with the Pathfinder action font
 * to display an icon. If null it returns empty string.
 */
export function getActionGlyph(action) {
  if (!action && action !== 0) return "";

  const value =
    typeof action === "object"
      ? action.type === "action"
        ? action.value
        : action.type
      : action;
  const sanitized = String(value ?? "")
    .toLowerCase()
    .trim();

  return actionGlyphMap[sanitized]?.replace("-", "–") ?? "";
}

/**
 * Returns the ordinal string for a given positive integer.
 *
 * @param {number} n - A positive integer (e.g. 1, 2, 3).
 * @returns {string} The number with its ordinal suffix localized (e.g. "1st", "2nd", "3rd", "4th").
 *
 * @example
 * getOrdinalLabel(1);  // "1st"
 * getOrdinalLabel(11); // "11th"
 * getOrdinalLabel(22); // "22nd"
 */
export function getOrdinalLabel(n) {
  return game.i18n.localize(`pf2e-unified-spellbook.RankOrdinal.${n}`);
}
/**
 * Capitalizes the first character of a string, leaving the rest unchanged.
 *
 * @param {string} str - The input string.
 * @returns {string} The string with its first character uppercased,
 *   or an empty string if the input is falsy.
 *
 * @example
 * capitalize("reflex"); // "Reflex"
 * capitalize("");       // ""
 */
export function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Derives the defense string for a spell.
 *
 * Returns `"AC"` for attack spells with no save, the save's statistic name
 * (capitalized) for non-basic saves, or `"basic <Statistic>"` for basic saves.
 * Returns an empty string when the spell targets neither AC nor a save.
 *
 * @param {Item} spell - A PF2e spell item document.
 * @returns {string} The defense label to display, or `""` if none applies.
 */
const SAVE_ABBREVIATIONS = {
  fortitude: "Fort",
  reflex: "Ref",
  will: "Will",
};

/**
 * Derives normalized action-cost tokens for client-side casting time filtering.
 * Variable action spells (e.g. "1 to 3", "1 or 2", "2 or 3") emit every
 * inclusive action count they can be cast with.
 *
 * @param {string|number|Object|null|undefined} action - `spell.system.time?.value`.
 * @returns {string[]} Array of tokens such as `["1", "2", "3"]` or `["reaction"]`.
 */
export function getActionCostTokens(action) {
  if (!action && action !== 0) return [];

  const value =
    typeof action === "object"
      ? action.type === "action"
        ? action.value
        : action.type
      : action;
  const normalized = String(value ?? "")
    .toLowerCase()
    .trim();

  if (!normalized) return [];
  if (normalized === "reaction") return ["reaction"];
  if (normalized === "free" || normalized === "0") return ["free"];

  const rangeMatch = normalized.match(/^([1-3])\s*(?:to|-|–)\s*([1-3])$/);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    const tokens = [];
    for (let i = Math.min(start, end); i <= Math.max(start, end); i++) {
      tokens.push(String(i));
    }
    return tokens;
  }

  const orMatch = normalized.match(/^([1-3])\s+or\s+([1-3])$/);
  if (orMatch) {
    return [...new Set([orMatch[1], orMatch[2]])].sort();
  }

  const singleMatch = normalized.match(/^([1-3])$/);
  if (singleMatch) {
    return [singleMatch[1]];
  }

  return [];
}

/**
 * Derives all defenses targeted by a spell (supports dual-defense spells such
 * as AC + Fortitude save on Exploding Earth).
 *
 * Labels use Sentence Case and abbreviated save names ("AC", "Fort", "Ref",
 * "Will", "Basic Fort", "Basic Ref", "Basic Will").
 *
 * @param {Item} spell - A PF2e spell item document.
 * @returns {Array<{ key: "ac"|"fortitude"|"reflex"|"will", label: string }>}
 */
export function getDefenses(spell) {
  const defenses = [];

  const isAttack =
    spell.system?.defense?.passive?.statistic === "ac" ||
    spell.system?.traits?.value?.includes("attack");
  if (isAttack) {
    defenses.push({
      key: "ac",
      label: game.i18n.localize("pf2e-unified-spellbook.SpellDefense.AC"),
    });
  }

  const save = spell.system?.defense?.save;
  if (save?.statistic) {
    const stat = String(save.statistic).toLowerCase();
    const abbr = SAVE_ABBREVIATIONS[stat] ?? capitalize(stat);
    const label = save.basic
      ? game.i18n.format("pf2e-unified-spellbook.SpellDefense.Basic", {
          statistic: abbr,
        })
      : abbr;
    defenses.push({ key: stat, label });
  }

  return defenses;
}

/**
 * Derives the display defense string for a spell (slash-separated if multiple).
 *
 * @param {Item} spell - A PF2e spell item document.
 * @returns {string}
 */
export function getDefense(spell) {
  return getDefenses(spell)
    .map((d) => d.label)
    .join(" / ");
}

/**
 * Derives normalized defense keys for client-side filtering (space-separated
 * when a spell targets multiple defenses, e.g. `"ac fortitude"`).
 *
 * @param {Item} spell - A PF2e spell item document.
 * @returns {string}
 */
export function getDefenseTypes(spell) {
  return getDefenses(spell)
    .map((d) => d.key)
    .join(" ");
}

/**
 * Parses a spell's effective reach in feet for minimum-range filtering.
 * Falls back to `system.area.value` for caster-originated areas (cones, lines,
 * emanations) that leave `system.range.value` empty.
 *
 * @param {Item} spell - A PF2e spell item document.
 * @returns {number} Effective reach in feet (`0` for touch/self/unknown).
 */
export function getSpellRangeFeet(spell) {
  const raw = String(spell.system?.range?.value ?? "")
    .trim()
    .toLowerCase();

  if (raw) {
    if (/\b(planetary|unlimited|interplanar)\b/.test(raw)) {
      return 999999;
    }

    const mileMatch = raw.match(/(\d+(?:,\d{3})*(?:\.\d+)?)\s*miles?\b/);
    if (mileMatch) {
      return Number(mileMatch[1].replaceAll(",", "")) * 5280;
    }

    const feetMatch = raw.match(
      /(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:feet|foot|ft\.?)\b/,
    );
    if (feetMatch) {
      return Number(feetMatch[1].replaceAll(",", ""));
    }
  }

  const areaVal = Number(spell.system?.area?.value);
  if (Number.isFinite(areaVal) && areaVal > 0) {
    return areaVal;
  }

  return 0;
}

/**
 * Extracts structured area display metadata for a spell (template type,
 * compact `"20 ft."` text for icon display, and full label for tooltips).
 *
 * @param {Object|string|null|undefined} area - `spell.system.area` value.
 * @returns {{ type: string, label: string, shortLabel: string }}
 */
export function getSpellAreaInfo(area) {
  const label = formatSpellArea(area);
  if (!label) return { type: "", label: "", shortLabel: "" };

  const knownTypes = new Set([
    "emanation",
    "burst",
    "cone",
    "line",
    "cube",
    "square",
    "cylinder",
  ]);

  let type = "";
  let value = null;

  if (typeof area === "object" && area !== null) {
    const rawType = String(area.type ?? "").toLowerCase().trim();
    if (knownTypes.has(rawType)) type = rawType;
    if (area.value != null && String(area.value).trim() !== "") {
      value = area.value;
    }
  }

  if (!type) {
    const match = label
      .toLowerCase()
      .match(/(\d+)\s*-?\s*ft\.?\s+(emanation|burst|cone|line|cube|square|cylinder)\b/);
    if (match) {
      value = value ?? match[1];
      type = match[2];
    }
  }

  const shortLabel = type && value != null ? `${value} ft.` : label;
  return { type, label, shortLabel };
}

/**
 * Formats a PF2e spell area object or string concisely (e.g. "15-ft Cone", "20-ft Burst").
 *
 * @param {Object|string|null|undefined} area - `spell.system.area` value.
 * @returns {string} Formatted area label, or `""` if the spell has no area.
 */
export function formatSpellArea(area) {
  if (!area) return "";
  if (typeof area === "string") {
    return area
      .trim()
      .replace(/-?feet\b/gi, "-ft")
      .replace(/-?foot\b/gi, "-ft");
  }
  if (area.value && area.type) {
    const typeLabel = capitalize(String(area.type));
    return `${area.value}-ft ${typeLabel}`;
  }
  if (area.label) {
    return String(area.label)
      .trim()
      .replace(/-?feet\b/gi, "-ft")
      .replace(/-?foot\b/gi, "-ft");
  }
  return "";
}

/**
 * Heuristically derives spell intent tokens ("offensive", "support", or both)
 * from PF2e spell system data for client-side filtering.
 *
 * @param {Item} spell - A PF2e spell item document.
 * @returns {string} Space-separated intent tokens.
 */
export function getSpellIntent(spell) {
  const traits = (spell.system?.traits?.value ?? []).map((t) =>
    String(t).toLowerCase(),
  );
  const defenseTypes = getDefenseTypes(spell);
  const hasDefense = Boolean(defenseTypes);

  const damageEntries = Object.values(spell.system?.damage ?? {});
  const hasDamage = damageEntries.some((entry) => {
    if (!entry?.formula || !String(entry.formula).trim()) return false;
    const kinds =
      entry.kinds instanceof Set
        ? [...entry.kinds]
        : Array.isArray(entry.kinds)
          ? entry.kinds
          : null;
    if (kinds && kinds.length > 0) return kinds.includes("damage");
    return !traits.includes("healing");
  });

  const hasHealing =
    traits.includes("healing") ||
    damageEntries.some((entry) => {
      if (!entry?.formula || !String(entry.formula).trim()) return false;
      const kinds =
        entry.kinds instanceof Set
          ? [...entry.kinds]
          : Array.isArray(entry.kinds)
            ? entry.kinds
            : null;
      return kinds ? kinds.includes("healing") : false;
    });

  const targetStr = String(spell.system?.target?.value ?? "").toLowerCase();
  const rangeStr = String(spell.system?.range?.value ?? "").toLowerCase();
  const targetsAllyOrSelf =
    /\b(willing|ally|allies|self|you)\b/.test(targetStr) || rangeStr === "self";

  const isOffensive = hasDefense || hasDamage;
  const isSupport = hasHealing || targetsAllyOrSelf || (!hasDefense && !hasDamage);

  const intents = [];
  if (isOffensive) intents.push("offensive");
  if (isSupport) intents.push("support");
  return intents.join(" ");
}
/**
 * Gets parent item for item spells
 * @param {Actor} actor
 * @param {string} entryKey
 * @returns Item
 */
export function getParentItem(actor, entryKey) {
  const itemId = entryKey.split("-casting")[0];
  return actor.items.get(itemId);
}

/**
 * Gets the dailies data from the actor's flags.
 * @param {Actor} actor
 * @returns {Object|null} The dailies object or null if not found.
 */
export function getDailies(actor) {
  return actor.flags?.["pf2e-dailies"]?.extra?.dailies;
}
