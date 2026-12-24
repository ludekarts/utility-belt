type KeyConfig =
  | string
  | {
      key: string;
      shift?: boolean;
      ctrl?: boolean;
      alt?: boolean;
      meta?: boolean;
    };

/**
 * Creates a handler for keyboard events. Keys are matched by "event.code".
 * Single letters and digits are converted ("z" -> "KeyZ", "1" -> "Digit1"),
 * other keys need their code name: "Enter", "Escape", "ArrowUp", "Slash".
 * Modifiers ("Shift", "Ctrl", "Alt", "Meta") must match exactly, in any order.
 *
 * `filterFn` returning false skips the event. The optional `done` callback runs
 * on every event that passes the filter, matched or not.
 *
 * @example
 *
 * input.onkeydown = keyboard((event) => !event.repeat)
 *   .key("Ctrl+Z", undo, true) // String notation, `true` calls preventDefault.
 *   .key({ key: "Z", shift: true, ctrl: true }, redo) // Object notation.
 *   .done();
 *
 */
export function keyboard(filterFn?: (event: KeyboardEvent) => boolean) {
  let keyCombos = new Map();

  function executeEventCallback(keyHash: string, event: KeyboardEvent) {
    if (keyCombos.has(keyHash)) {
      const [callback, preventDefault] = keyCombos.get(keyHash);
      preventDefault && event.preventDefault();
      callback(event);
    }
  }

  const api = Object.freeze({
    key(
      config: KeyConfig,
      callback: (event: KeyboardEvent) => void,
      preventDefault = false,
    ) {
      const keyHash = parseConfig(config);
      keyCombos.set(keyHash, [callback, preventDefault]);
      return api;
    },

    done(defaultCallback?: (event: KeyboardEvent) => void) {
      return (event: KeyboardEvent) => {
        const keyHash = parseConfig({
          key: event.code,
          alt: event.altKey,
          ctrl: event.ctrlKey,
          meta: event.metaKey,
          shift: event.shiftKey,
        });

        if (filterFn) {
          if (filterFn(event)) {
            executeEventCallback(keyHash, event);
            defaultCallback?.(event);
          }
        } else {
          executeEventCallback(keyHash, event);
          defaultCallback?.(event);
        }
      };
    },
  });

  return api;
}

/**
 * Turns a key config into the identifier used by `keyboard`.
 *
 * @example
 *
 * parseConfig("Ctrl+z"); // "KeyZ+Ctrl"
 * parseConfig({ key: "Enter", shift: true }); // "Enter+Shift"
 */
export function parseConfig(config: KeyConfig): string {
  let keyHash;

  if (typeof config === "string") {
    const keys = config.split("+");
    const key = keys.filter(notActionKey).map(toKeyCode);
    if (key.length > 1) {
      throw new Error("KeyboardHelperError: Too many keys in config");
    }
    keyHash =
      key[0] +
      (keys.includes("Shift") ? "+Shift" : "") +
      (keys.includes("Ctrl") ? "+Ctrl" : "") +
      (keys.includes("Alt") ? "+Alt" : "") +
      (keys.includes("Meta") ? "+Meta" : "");
  } else if (typeof config === "object") {
    const { shift, ctrl, alt, meta, key } = config;
    keyHash =
      toKeyCode(key) +
      (Boolean(shift) ? "+Shift" : "") +
      (Boolean(ctrl) ? "+Ctrl" : "") +
      (Boolean(alt) ? "+Alt" : "") +
      (Boolean(meta) ? "+Meta" : "");
  } else {
    throw new Error("KeyboardHelperError: Invalid event config");
  }

  return keyHash;
}

// Single letters and digits to their "event.code" form: "z" -> "KeyZ", "1" -> "Digit1".
function toKeyCode(key: string) {
  if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
  if (/^\d$/.test(key)) return `Digit${key}`;
  return key;
}

function notActionKey(key: string) {
  return key !== "Shift" && key !== "Ctrl" && key !== "Alt" && key !== "Meta";
}
