import "../dist/utility-belt.umd.js";
const { getFormFields, updateForm } = UtilityBelt;

describe("Forms helpers", () => {
  it("Should get enabled form fields with supported control semantics", () => {
    const form = createForm();
    const { name, email, age, gender, subscribe, country, comments } =
      getFormFields(form);

    expect(name).to.be.equal("John");
    expect(email).to.be.equal("john@example.com");
    expect(age).to.be.equal("30");
    expect(gender).to.be.equal("male");
    expect(subscribe).to.be.eql(["subscribe", "updates"]);
    expect(country).to.be.equal("ca");
    expect(comments).to.be.equal("Hello test");

    form.remove();
  });

  it("Should exclude disabled controls", () => {
    const form = createForm();
    form.elements.name.disabled = true;
    form.elements.subscribe[1].disabled = true;

    const fields = getFormFields(form);

    expect(fields.name).to.be.undefined;
    expect(fields.subscribe).to.be.equal("subscribe");

    form.remove();
  });

  it("Should get form fields including checkbox state", () => {
    const form = createForm();
    const { name, email, age, gender, subscribe, country, comments } =
      getFormFields(form, { includeCheckboxState: true });

    expect(name).to.be.equal("John");
    expect(email).to.be.equal("john@example.com");
    expect(age).to.be.equal("30");
    expect(gender).to.be.equal("male");
    expect(subscribe).to.be.eql([
      { value: "subscribe", checked: true },
      { value: "updates", checked: false },
    ]);
    expect(country).to.be.equal("ca");
    expect(comments).to.be.equal("Hello test");

    form.remove();
  });

  it("Should update form fields values", () => {
    const form = createForm();
    updateForm(form, {
      name: "Jane",
      gender: {
        value: "female",
        checked: true,
      },
      country: "uk",
    });

    const { name, gender, country } = getFormFields(form);

    expect(name).to.be.equal("Jane");
    expect(gender).to.be.equal("female");
    form.remove();
  });

  it("Should select radios and grouped checkboxes without changing their values", () => {
    const form = createForm();
    const { gender, subscribe } = form.elements;
    const values = (list) => Array.from(list, (input) => input.value);
    const checked = (list) => Array.from(list, (input) => input.checked);

    updateForm(form, { gender: "female", subscribe: "updates" });
    expect(values(gender)).to.eql(["male", "female"]);
    expect(checked(gender)).to.eql([false, true]);
    expect(values(subscribe)).to.eql(["subscribe", "updates"]);
    expect(checked(subscribe)).to.eql([false, true]);

    updateForm(form, {
      gender: null,
      subscribe: { value: "subscribe", checked: true },
    });
    expect(checked(gender)).to.eql([false, false]);
    expect(checked(subscribe)).to.eql([true, true]);

    form.remove();
  });

  it("Should toggle a single checkbox with a boolean", () => {
    const form = document.createElement("form");
    form.innerHTML = `<input type="checkbox" name="active" value="yes">`;

    updateForm(form, { active: true });

    expect(form.elements.active.checked).to.be.true;
    expect(form.elements.active.value).to.equal("yes");
  });
});

// ---- Helpers ----------------

function createForm() {
  const form = document.createElement("form");

  form.style.position = "absolute";
  form.style.pointerEvents = "none";
  form.style.opacity = 0;

  form.innerHTML = `
  <input type="text" name="name" value="John">
  <input type="email" name="email" value="john@example.com">
  <input type="number" name="age" min="1" max="100" value="30">
  <input type="radio" name="gender" value="male" checked>
  <input type="radio" name="gender" value="female">
  <input type="checkbox" name="subscribe" value="subscribe" checked>
  <input type="checkbox" name="subscribe" value="updates">
  <select name="country">
    <option value="us">United States</option>
    <option value="uk">United Kingdom</option>
    <option value="ca" selected>Canada</option>
  </select>
  <textarea name="comments" rows="4" cols="50">Hello test</textarea>
  <input type="submit" value="Submit">
`;

  document.body.appendChild(form);

  return form;
}
