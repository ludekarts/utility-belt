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
    expect(subscribe).to.be.equal("subscribe");
    expect(country).to.be.equal("ca");
    expect(comments).to.be.equal("Hello test");

    form.remove();
  });

  it("Should include only checked checkboxes by default", () => {
    const form = makeForm(`
      <input type="checkbox" name="agree" value="on">
      <input type="checkbox" name="tag" value="a">
      <input type="checkbox" name="tag" value="b" checked>
      <input type="checkbox" name="tag" value="c" checked>`);

    expect(getFormFields(form)).to.eql({ tag: ["b", "c"] });
    expect(getFormFields(form, { onlyRecentValues: true })).to.eql({ tag: "c" });
    expect(getFormFields(form, { onlyCheckboxState: true })).to.eql({
      agree: false,
      tag: [false, true, true],
    });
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

  it("Should treat a single checkbox like a group for plain values", () => {
    const form = makeForm(
      `<input type="checkbox" name="tag" value="a" checked>`,
    );
    const { tag } = form.elements;

    updateForm(form, { tag: "b" });
    expect([tag.value, tag.checked]).to.eql(["a", false]);
    updateForm(form, { tag: ["a"] });
    expect(tag.checked).to.be.true;
    updateForm(form, { tag: null });
    expect([tag.value, tag.checked]).to.eql(["a", false]);
    updateForm(form, { tag: { value: "c", checked: true } });
    expect([tag.value, tag.checked]).to.eql(["c", true]);
  });

  it("Should write back what getFormFields returns", () => {
    const html = `
      <input type="checkbox" name="box" value="a">
      <input type="checkbox" name="box" value="b" checked>
      <input type="text" name="text" value="">
      <input type="text" name="text" value="" disabled>
      <input type="text" name="text" value="">
      <select multiple name="many"><option>x</option><option>y</option><option>z</option></select>`;
    const source = makeForm(html);
    const [first, , third] = source.querySelectorAll("[name=text]");
    first.value = "1";
    third.value = "3";
    updateForm(source, { many: ["x", "z"] });

    [
      { includeCheckboxState: true },
      { onlyCheckboxState: true },
      {},
    ].forEach((options) => {
      const target = makeForm(html);
      updateForm(target, getFormFields(source, options));
      expect(getFormFields(target)).to.eql(getFormFields(source));
      expect(
        getFormFields(target, { includeCheckboxState: true }),
      ).to.eql(getFormFields(source, { includeCheckboxState: true }));
    });
    expect(getFormFields(source).many).to.eql(["x", "z"]);
  });

  it("Should accept a selector and skip controls in a disabled fieldset", () => {
    const form = makeForm(`
      <input name="name" value="John">
      <fieldset disabled><input name="secret" value="x"></fieldset>`);
    form.id = "selector-form";
    document.body.appendChild(form);

    expect(getFormFields("#selector-form")).to.eql({ name: "John" });
    expect(() => getFormFields("#missing")).to.throw("Cannot find form");

    form.remove();
  });

  it("Should leave file inputs and fields missing in the source alone", () => {
    const form = makeForm(`
      <input type="file" name="file">
      <input type="checkbox" name="constructor" checked>
      <input name="name" value="old">`);

    updateForm(form, { file: "a.txt", name: "new" });

    expect(form.elements.name.value).to.equal("new");
    expect(form.elements[1].checked).to.be.true;
  });
});

// ---- Helpers ----------------

function makeForm(html) {
  const form = document.createElement("form");
  form.innerHTML = html;
  return form;
}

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
