import "../dist/utility-belt.umd.js";
const { PubSub } = UtilityBelt;

describe("PubSub tests", () => {
  const pubsub = PubSub();

  it("Should have default namespace", () => {
    expect(pubsub.__namespace().has("/")).to.be.true;
  });

  it("Should create new 'hello' subject in default namespace", () => {
    pubsub.on("hello", () => 0);
    expect(pubsub.__namespace("/").observers.has("hello")).to.be.true;
  });

  it("Should create 'custom' namespace", () => {
    pubsub.on("custom", "x", () => 0);
    expect(pubsub.__namespace().has("custom")).to.be.true;
  });

  it("Should create new 'hello' subject in 'custom' namespace", () => {
    pubsub.on("custom", "hello", () => 0);
    expect(pubsub.__namespace("custom").observers.has("hello")).to.be.true;
  });

  it("Should publish message in 'hello' subject in default namespace", () => {
    pubsub.on("hello", (m) => expect(m).to.equal("This is message"));
    pubsub.emit("hello", "This is message");
  });

  it("Should publish message in 'hello' subject in 'custom' namespace", () => {
    pubsub.on("custom", "hello", (m) => expect(m).to.equal("This is message"));
    pubsub.emit("custom", "hello", "This is message");
  });

  it("Should not be able to remove default namespace", () => {
    const ns = pubsub.__namespace("/", { remove: true });
    expect(ns.has("/")).to.be.true;
  });

  it("Should remove 'custom' namespace", () => {
    const ns = pubsub.__namespace("custom", { remove: true });
    expect(ns.has("custom")).to.be.false;
  });

  it("Should unsubscribe from 'greetings' subject in default namespace", () => {
    const fn = () => 0;
    pubsub.on("greetings", fn);
    pubsub.off("greetings", fn);
    expect(pubsub.__namespace("/").observers.has("greetings")).to.be.false;
  });

  it("Should unsubscribe from 'greetings' subject in 'custom' namespace", () => {
    const fn = () => 0;
    pubsub.on("custom", "hello", fn);
    pubsub.on("custom", "greetings", fn);
    pubsub.off("custom", "greetings", fn);
    expect(pubsub.__namespace("custom").observers.has("greetings")).to.be.false;
  });

  it("Should subscribe to all events in default namespasce", () => {
    const spy = chai.spy();
    pubsub.on("*", spy);
    pubsub.emit("hi", "This is HI message!");
    pubsub.emit("ho", "This is HO message!");
    pubsub.emit("he", "This is HE message!");
    expect(spy).to.have.been.called(3);
  });

  it("Should subscribe to all events in 'custom' namespasce", () => {
    const spy = chai.spy();
    pubsub.on("custom", "*", spy);
    pubsub.emit("custom", "hi", "This is HI message!");
    pubsub.emit("custom", "ho", "This is HO message!");
    pubsub.emit("custom", "he", "This is HE message!");
    expect(spy).to.have.been.called(3);
  });

  it("Should unsubscribe from all events", () => {
    const bus = PubSub();
    const all = chai.spy();
    const single = () => 0;
    bus.on("custom", "*", all);
    bus.on("custom", "x", single);

    bus.off("custom", "x", single);
    bus.emit("custom", "x", 1);
    bus.off("custom", "*", all);
    bus.emit("custom", "x", 2);

    expect(all).to.have.been.called(1);
    expect(bus.__namespace().has("custom")).to.be.false;
  });

  it("Should call every subscriber when one unsubscribes during emit", () => {
    const bus = PubSub();
    const next = chai.spy();
    const nextAll = chai.spy();
    const once = () => bus.off("x", once);
    const onceAll = () => bus.off("*", onceAll);
    bus.on("x", once);
    bus.on("x", next);
    bus.on("*", onceAll);
    bus.on("*", nextAll);

    bus.emit("x", 1);

    expect(next).to.have.been.called(1);
    expect(nextAll).to.have.been.called(1);
  });
});
