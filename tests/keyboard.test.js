import "../dist/utility-belt.umd.js";

const { parseConfig } = UtilityBelt;

describe("Keyboard helpers", () => {
  it("converts letters and digits to event codes in both notations", () => {
    expect(parseConfig("Ctrl+z")).to.equal("KeyZ+Ctrl");
    expect(parseConfig({ key: "Z", ctrl: true })).to.equal("KeyZ+Ctrl");
    expect(parseConfig("Shift+1")).to.equal("Digit1+Shift");
    expect(parseConfig({ key: "Enter" })).to.equal("Enter");
  });
});
