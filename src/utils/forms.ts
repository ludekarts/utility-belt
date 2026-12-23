export type CheckboxValue = { value?: string; checked: boolean };
export type FormValue = string | boolean | CheckboxValue;
export type FormFields = Record<string, FormValue | FormValue[]>;
export type FormUpdateValue = FormValue | number | null;
export type FormFieldsOptions = {
  onlySelectedCheckboxes?: boolean;
  includeCheckboxState?: boolean;
  onlyCheckboxState?: boolean;
  onlyRecentValues?: boolean;
};

/**
 *
 * Get an object with all form fields and their values.
 * A field with one value is returned as is, with several values as an array.
 *
 * @example
 *
 * <form id="myForm">
 *   <input type="text" name="name" value="John">
 *   <input type="number" name="age" value="25">
 *   <input type="radio" name="mood" value="bad">
 *   <input type="radio" name="mood" value="good" checked>
 *   <input type="checkbox" name="element" value="🔥" checked>
 *   <input type="checkbox" name="element" value="💧">
 * </form>
 *
 * const { name, age, mood, element } = getFormFields("#myForm");
 * // element => ["🔥", "💧"]
 *
 * Checkbox values are included whether checked or not. Radio groups include
 * only their checked value, `<select multiple>` its selected options.
 * Disabled form controls are excluded.
 *
 * OR w/ options:
 *
 * -> includeCheckboxState: true - include the checkbox state in the result (checked/unchecked)
 *
 * const { name, age, mood, element } = getFormFields("#myForm",  { includeCheckboxState: true });
 * // element => [{ value: "🔥", checked: true }, { value: "💧", checked: false }]
 *
 * -> onlyCheckboxState: true - only include the checkbox state in the result (true/false)
 *
 * const { name, age, mood, element } = getFormFields("#myForm",  { onlyCheckboxState: true });
 * // element => [true, false]
 *
 * -> onlyRecentValues: true - include only the most recent (last in the DOM tree) value for each "name" field
 *
 * const { name, age, mood, element } = getFormFields("#myForm",  { onlyRecentValues: true });
 * // element => "💧"
 *
 * -> onlySelectedCheckboxes: true - include in the result only value of selected checkboxes
 *
 * const { name, age, mood, element } = getFormFields("#myForm",  { onlySelectedCheckboxes: true });
 * // element => "🔥"
 *
 */
export function getFormFields<R extends FormFields = FormFields>(
  selector: HTMLFormElement | string,
  options: FormFieldsOptions = {},
): R {
  const form =
    typeof selector === "string" ? document.querySelector(selector) : selector;

  if (!form) {
    throw new Error("GetFormFieldsError:Cannot find form element to read");
  }

  const {
    onlySelectedCheckboxes = false,
    includeCheckboxState = false,
    onlyCheckboxState = false,
    onlyRecentValues = false,
  } = options;
  const fields = new Map<string, FormValue[]>();

  for (const element of (form as HTMLFormElement).elements) {
    // ":disabled" also covers controls inside a disabled <fieldset>.
    if (
      !isFormControl(element) ||
      !element.name ||
      element.matches(":disabled")
    ) {
      continue;
    }

    const { name, value } = element;

    // Add new name.
    if (!fields.has(name)) {
      fields.set(name, []);
    }

    // Handle checkboxes.
    if (element instanceof HTMLInputElement && element.type === "checkbox") {
      if (onlySelectedCheckboxes && !element.checked) {
        continue;
      }

      let pushValue: FormValue = onlyCheckboxState ? element.checked : value;

      if (includeCheckboxState) {
        pushValue = onlyCheckboxState
          ? { checked: element.checked }
          : { value, checked: element.checked };
      }
      fields.get(name)?.push(pushValue);
    }

    // Handle radio buttons.
    else if (element instanceof HTMLInputElement && element.type === "radio") {
      element.checked && fields.set(name, [value]);
    } else if (element instanceof HTMLSelectElement && element.multiple) {
      fields
        .get(name)
        ?.push(
          ...Array.from(element.selectedOptions, (option) => option.value),
        );
    }

    // Handle other input types.
    else {
      fields.get(name)?.push(value);
    }
  }

  // Cleanup.

  const result: FormFields = {};
  for (const [name, values] of fields.entries()) {
    const recentValue = values[values.length - 1];

    // Set only the most recent value.
    if (values.length === 0) {
      continue;
    }
    // If only one value then set it as a single value not an array.
    if (onlyRecentValues || values.length === 1) {
      result[name] = recentValue;
    }
    // Keep multiple values if not requires only recent value.
    else {
      result[name] = values;
    }
  }

  return result as R;
}

/**
 * This is an imperative way to update a form. When providing a @source object all form's inputs that names matches
 * fields in @source will be translated into the inputs "value".
 *
 *
 * @example
 *
 *💡HINT:
 * If you want to update other properties on the input e.g. "checked" field then use object notation
 * instead a plain value like so:
 *
 * updateForm("#form", {
 *   name: "Rex",
 *   active: {
 *     checked: true,
 *     value: "🦖"
 *   }
 * });
 *
 * 💡HINT:
 *  For radio buttons and checkboxes the value selects the matching input.
 *  Their "value" attributes are not changed e.g.:
 *
 *  <form id="form">
 *    <input type="radio" name="mood" value="bad">
 *    <input type="radio" name="mood" value="neutral" checked>
 *    <input type="radio" name="mood" value="good">
 *  </form>
 *
 *  . . .
 *
 * updateForm("#form", { mood: "good" });
 *
 *  A boolean checks or unchecks a checkbox: { active: true }.
 *  Use object notation to check or uncheck one checkbox of a group and keep
 *  the others: { element: { value: "🔥", checked: false } }.
 *  On a single checkbox object notation also sets its "value".
 *
 * 💡HINT:
 *  Arrays select several checkboxes or <select multiple> options: { element: ["🔥", "💧"] }.
 *  The output of getFormFields with "includeCheckboxState" or "onlySelectedCheckboxes"
 *  can be passed back. Note that by default it lists unchecked checkboxes too.
 *  Other inputs sharing a name receive the array items in DOM order.
 *
 **/
export function updateForm(
  selector: HTMLFormElement | string,
  source: Record<string, FormUpdateValue | FormUpdateValue[]>,
) {
  const form =
    selector instanceof HTMLFormElement
      ? selector
      : document.querySelector(selector);

  if (form instanceof HTMLFormElement) {
    const elements = Array.from(form.elements);
    elements.forEach((element) => {
      if (
        isFormControl(element) &&
        element.name &&
        Object.hasOwn(source, element.name)
      ) {
        const value = source[element.name];
        if (value === undefined) {
          return;
        }
        if (element instanceof HTMLSelectElement && element.multiple) {
          updateSelect(element, value);
        } else if (Array.isArray(value)) {
          updateFromList(element, value, elements);
        } else {
          updateControl(element, value, elements);
        }
      }
    });
  } else {
    throw new Error("UpdateFormError:Cannot find form element to update");
  }
}

type FormControl =
  | HTMLInputElement
  | HTMLSelectElement
  | HTMLButtonElement
  | HTMLTextAreaElement;

function updateControl(
  element: FormControl,
  value: FormUpdateValue,
  elements: Element[],
) {
  if (isToggle(element)) {
    // The "value" of a radio or checkbox identifies it, so it's only set explicitly on a single checkbox.
    if (isSimpleValue(value)) {
      element.checked =
        typeof value === "boolean" && element.type === "checkbox"
          ? value
          : value !== null && element.value === String(value);
    } else if (!isGrouped(element, elements)) {
      if (value.value !== undefined) {
        element.value = value.value;
      }
      element.checked = value.checked;
    } else if (value.value === undefined || value.value === element.value) {
      element.checked = value.checked;
    }
  } else if (element.type === "file") {
    // Browsers only allow to clear a file input.
    if (value === null || value === "") {
      element.value = "";
    }
  } else if (isSimpleValue(value)) {
    element.value = value === null ? "" : String(value);
  } else {
    if (value.value !== undefined) {
      element.value = value.value;
    }
    if (element instanceof HTMLInputElement) {
      element.checked = value.checked;
    }
  }
}

function updateFromList(
  element: FormControl,
  list: FormUpdateValue[],
  elements: Element[],
) {
  const [first] = list;
  // Booleans and objects without "value" describe states, not selected values.
  const isStateList =
    typeof first === "boolean" ||
    (!isSimpleValue(first) && first !== undefined && first.value === undefined);

  if (isToggle(element) && !isStateList) {
    if (isSimpleValue(first) || first === undefined) {
      element.checked = list.some((item) => String(item) === element.value);
    } else {
      const match = list.find(
        (item) => !isSimpleValue(item) && item.value === element.value,
      ) as CheckboxValue | undefined;
      if (match) {
        element.checked = match.checked;
      }
    }
  } else {
    // By position among the enabled controls of the same name.
    const position = elements
      .filter(
        (other) =>
          isFormControl(other) &&
          other.name === element.name &&
          isToggle(other) === isToggle(element) &&
          !other.matches(":disabled"),
      )
      .indexOf(element);
    const item = list[position];
    if (item !== undefined) {
      updateControl(element, item, elements);
    }
  }
}

function updateSelect(
  select: HTMLSelectElement,
  value: FormUpdateValue | FormUpdateValue[],
) {
  const selected = [value]
    .flat()
    .filter((item) => item !== null)
    .map((item) => (isSimpleValue(item) ? String(item) : item!.value));

  for (const option of select.options) {
    option.selected = selected.includes(option.value);
  }
}

function isFormControl(element: Element): element is FormControl {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLButtonElement ||
    element instanceof HTMLTextAreaElement
  );
}

// Radio buttons and checkboxes.
function isToggle(element: Element): element is HTMLInputElement {
  return (
    element instanceof HTMLInputElement &&
    (element.type === "radio" || element.type === "checkbox")
  );
}

// Radios, and checkboxes sharing a name.
function isGrouped(input: HTMLInputElement, elements: Element[]) {
  return (
    input.type === "radio" ||
    elements.some(
      (other) =>
        other !== input && isToggle(other) && other.name === input.name,
    )
  );
}

function isSimpleValue(
  value: unknown,
): value is string | boolean | number | null {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}
