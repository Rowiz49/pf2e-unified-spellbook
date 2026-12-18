export const DEFENSE_BADGE_STYLES = {
  SYSTEM: "system",
  COLORED: "colored",
  COLORBLIND: "colorblind",
};

export function applyDefenseBadgeStyleClass(style) {
  const body = document.body;
  if (!body) return;
  body.classList.toggle(
    "usb-defense-colored",
    style === DEFENSE_BADGE_STYLES.COLORED,
  );
  body.classList.toggle(
    "usb-defense-colorblind",
    style === DEFENSE_BADGE_STYLES.COLORBLIND,
  );
}

export function applyShowAreaColumnClass(show) {
  document.body?.classList.toggle("usb-hide-area-column", !show);
}

/**
 * Opens a compact quick-settings dialog for choosing the defense badge style
 * and toggling the Area column. Persists directly to client settings.
 *
 * @param {string} moduleId
 */
export async function openQuickSettingsDialog(moduleId) {
  const currentStyle = game.settings.get(moduleId, "defenseBadgeStyle");
  const showArea = game.settings.get(moduleId, "showAreaColumn");
  const options = [
    {
      value: DEFENSE_BADGE_STYLES.SYSTEM,
      label: game.i18n.localize(
        "pf2e-unified-spellbook.DefenseBadgeStyleChoices.System",
      ),
    },
    {
      value: DEFENSE_BADGE_STYLES.COLORED,
      label: game.i18n.localize(
        "pf2e-unified-spellbook.DefenseBadgeStyleChoices.Colored",
      ),
    },
    {
      value: DEFENSE_BADGE_STYLES.COLORBLIND,
      label: game.i18n.localize(
        "pf2e-unified-spellbook.DefenseBadgeStyleChoices.Colorblind",
      ),
    },
  ];

  const radiosHtml = options
    .map(
      (opt) => `
      <label class="usb-settings-option">
        <input type="radio" name="defenseBadgeStyle" value="${opt.value}" ${opt.value === currentStyle ? "checked" : ""} />
        <span>${foundry.utils.escapeHTML(opt.label)}</span>
      </label>`,
    )
    .join("");

  const content = `
    <div class="usb-quick-settings">
      <div class="usb-settings-section">
        <p class="usb-settings-heading">${foundry.utils.escapeHTML(game.i18n.localize("pf2e-unified-spellbook.DefenseBadgeStyle"))}</p>
        <p class="usb-settings-hint">${foundry.utils.escapeHTML(game.i18n.localize("pf2e-unified-spellbook.DefenseBadgeStyleHint"))}</p>
        <div class="usb-settings-options">${radiosHtml}</div>
      </div>
      <div class="usb-settings-section usb-settings-divider">
        <label class="usb-settings-option">
          <input type="checkbox" name="showAreaColumn" ${showArea ? "checked" : ""} />
          <span>${foundry.utils.escapeHTML(game.i18n.localize("pf2e-unified-spellbook.ShowAreaColumn"))}</span>
        </label>
      </div>
    </div>
  `;

  const DialogV2 = foundry.applications?.api?.DialogV2;
  if (DialogV2) {
    await DialogV2.wait({
      window: {
        title: game.i18n.localize("pf2e-unified-spellbook.QuickSettingsTitle"),
        icon: "fa-solid fa-gear",
      },
      content,
      buttons: [
        {
          action: "save",
          label: game.i18n.localize("pf2e-unified-spellbook.Save"),
          icon: "fa-solid fa-check",
          default: true,
          callback: (_event, _button, dialog) => {
            const selected = dialog.element.querySelector(
              'input[name="defenseBadgeStyle"]:checked',
            )?.value;
            if (selected) {
              game.settings.set(moduleId, "defenseBadgeStyle", selected);
            }
            const areaCheckbox = dialog.element.querySelector(
              'input[name="showAreaColumn"]',
            );
            if (areaCheckbox) {
              game.settings.set(
                moduleId,
                "showAreaColumn",
                Boolean(areaCheckbox.checked),
              );
            }
          },
        },
      ],
      rejectClose: false,
    });
  } else {
    game.settings.sheet.render(true);
  }
}

export async function addSettings(MODULE_ID) {
  /*
   * Create setting to show focus spells on top or on bottom
   */
  game.settings.register(MODULE_ID, "showFocusSpellsOnBottom", {
    name: game.i18n.localize("pf2e-unified-spellbook.ShowFocusSpellsOnBottom"),
    hint: game.i18n.localize(
      "pf2e-unified-spellbook.ShowFocusSpellsOnBottomHint",
    ),
    scope: "client", // "world" = sync to db, "client" = local storage
    config: true, // false if you dont want it to show in module config
    type: Boolean, // Number, Boolean, String, or even a custom class or DataModel
    default: false,
    filePicker: false, // set true with a String `type` to use a file picker input,
    requiresReload: false, // when changing the setting, prompt the user to reload
  });

  game.settings.register(MODULE_ID, "defenseBadgeStyle", {
    name: game.i18n.localize("pf2e-unified-spellbook.DefenseBadgeStyle"),
    hint: game.i18n.localize("pf2e-unified-spellbook.DefenseBadgeStyleHint"),
    scope: "client",
    config: true,
    type: String,
    choices: {
      [DEFENSE_BADGE_STYLES.SYSTEM]: game.i18n.localize(
        "pf2e-unified-spellbook.DefenseBadgeStyleChoices.System",
      ),
      [DEFENSE_BADGE_STYLES.COLORED]: game.i18n.localize(
        "pf2e-unified-spellbook.DefenseBadgeStyleChoices.Colored",
      ),
      [DEFENSE_BADGE_STYLES.COLORBLIND]: game.i18n.localize(
        "pf2e-unified-spellbook.DefenseBadgeStyleChoices.Colorblind",
      ),
    },
    default: DEFENSE_BADGE_STYLES.SYSTEM,
    requiresReload: false,
    onChange: (value) => applyDefenseBadgeStyleClass(value),
  });

  game.settings.register(MODULE_ID, "showAreaColumn", {
    name: game.i18n.localize("pf2e-unified-spellbook.ShowAreaColumn"),
    hint: game.i18n.localize("pf2e-unified-spellbook.ShowAreaColumnHint"),
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    requiresReload: false,
    onChange: (value) => applyShowAreaColumnClass(value),
  });

  applyDefenseBadgeStyleClass(
    game.settings.get(MODULE_ID, "defenseBadgeStyle"),
  );
  applyShowAreaColumnClass(game.settings.get(MODULE_ID, "showAreaColumn"));
}
