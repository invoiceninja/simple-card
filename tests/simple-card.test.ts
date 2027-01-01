import { beforeEach, describe, expect, it } from "vitest";
import { SimpleCard, createSimpleCard } from "../src/index";

function typeValue(input: HTMLInputElement, value: string) {
  input.focus();
  input.value = value;
  input.setSelectionRange(value.length, value.length);
  input.dispatchEvent(new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" }));
}

function typeKeyByKey(input: HTMLInputElement, chars: string) {
  input.value = "";
  input.focus();
  input.setSelectionRange(0, 0);

  for (const ch of chars) {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const before = new InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      data: ch,
      inputType: "insertText",
    });

    if (input.dispatchEvent(before)) {
      input.value = input.value.slice(0, start) + ch + input.value.slice(end);
      input.setSelectionRange(start + ch.length, start + ch.length);
      input.dispatchEvent(
        new InputEvent("input", { bubbles: true, data: ch, inputType: "insertText" })
      );
    }
  }
}

describe("SimpleCard", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <form>
        <input id="number" type="text" />
        <input id="date" type="text" />
        <input id="cvv" type="text" />
      </form>
    `;
  });

  it("mounts with CSS selectors and attaches window globals", () => {
    const sc = new SimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    expect(sc.number).toBe(document.querySelector("#number"));
    expect(sc.date).toBe(document.querySelector("#date"));
    expect(sc.cvv).toBe(document.querySelector("#cvv"));
    expect(window.SimpleCard).toBe(SimpleCard);
    expect(window.createSimpleCard).toBe(createSimpleCard);
  });

  it("mounts with HTMLInputElement references via createSimpleCard", () => {
    const numberEl = document.querySelector("#number") as HTMLInputElement;
    const dateEl = document.querySelector("#date") as HTMLInputElement;
    const cvvEl = document.querySelector("#cvv") as HTMLInputElement;

    const sc = createSimpleCard({
      fields: {
        card: {
          number: numberEl,
          date: dateEl,
          cvv: cvvEl,
        },
      },
    }).mount();

    expect(sc).toBeInstanceOf(SimpleCard);
    expect(sc.number).toBe(numberEl);
    expect(sc.date).toBe(dateEl);
    expect(sc.cvv).toBe(cvvEl);
  });

  it("formats card numbers and strips non-digits with Maskito", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    typeValue(sc.number, "4123a4567b8912c3456");
    expect(sc.number.value).toBe("4123 4567 8912 3456");

    typeValue(sc.number, "5123456789123456");
    expect(sc.number.value).toBe("5123 4567 8912 3456");

    typeValue(sc.number, "378282246310005");
    expect(sc.number.value).toBe("3782 822463 10005");

    typeValue(sc.number, "6011111111111117");
    expect(sc.number.value).toBe("6011 1111 1111 1117");

    typeValue(sc.number, "30569309025904");
    expect(sc.number.value).toBe("3056 9309 0259 04");

    typeValue(sc.number, "3512345678901234");
    expect(sc.number.value).toBe("3512 3456 7890 1234");
  });

  it("formats JCB 35xxx and Diners Club numbers when typed key by key", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    typeKeyByKey(sc.number, "3512345678901234");
    expect(sc.number.value).toBe("3512 3456 7890 1234");
    expect(sc.type()).toBe("jcb");
    expect(sc.check().number.valid).toBe(true);

    typeKeyByKey(sc.number, "30569309025904");
    expect(sc.number.value).toBe("3056 9309 0259 04");
    expect(sc.type()).toBe("diners");
    expect(sc.check().number.valid).toBe(true);
  });

  it("formats expiration dates as mm/yy with Maskito", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    typeValue(sc.date, "1228");
    expect(sc.date.value).toBe("12/28");

    typeValue(sc.date, "12a28");
    expect(sc.date.value).toBe("12/28");

    typeValue(sc.date, "0928");
    expect(sc.date.value).toBe("09/28");
  });

  it("enforces dynamic CVV mask length for Amex vs non-Amex cards", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    typeValue(sc.number, "378282246310005");
    typeValue(sc.cvv, "12345");
    expect(sc.cvv.value).toBe("1234");

    typeValue(sc.number, "4123456789123456");
    typeValue(sc.cvv, "1234");
    expect(sc.cvv.value).toBe("123");
  });

  it("detects card types accurately", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    const cases: Array<[string, ReturnType<SimpleCard["type"]>]> = [
      ["4123456789123456", "visa"],
      ["5123456789123456", "mastercard"],
      ["2223003122003222", "mastercard"],
      ["378282246310005", "amex"],
      ["6011111111111117", "discover"],
      ["30569309025904", "diners"],
      ["213112345678123", "jcb"],
      ["3512345678901234", "jcb"],
      ["9999", "unknown"],
    ];

    for (const [input, expected] of cases) {
      typeValue(sc.number, input);
      expect(sc.type()).toBe(expected);
    }
  });

  it("extracts field values cleanly", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    typeValue(sc.number, "4123456789123456");
    typeValue(sc.date, "0929");
    typeValue(sc.cvv, "456");

    expect(sc.value("number")).toBe("4123456789123456");
    expect(sc.value("date")).toBe("09/29");
    expect(sc.value("month")).toBe("09");
    expect(sc.value("year")).toBe("29");
    expect(sc.value("cvv")).toBe("456");
  });

  it("validates Visa and Amex cards and reports invalid fields", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    typeValue(sc.number, "4123456789123456");
    typeValue(sc.date, "1228");
    typeValue(sc.cvv, "123");

    expect(sc.check()).toEqual({
      valid: true,
      number: { valid: true, value: "4123 4567 8912 3456" },
      date: { valid: true, value: "12/28" },
      cvv: { valid: true, value: "123" },
    });

    typeValue(sc.number, "378282246310005");
    typeValue(sc.cvv, "1234");
    expect(sc.check()).toEqual({
      valid: true,
      number: { valid: true, value: "3782 822463 10005" },
      date: { valid: true, value: "12/28" },
      cvv: { valid: true, value: "1234" },
    });

    typeValue(sc.number, "30569309025904");
    typeValue(sc.cvv, "123");
    expect(sc.check()).toEqual({
      valid: true,
      number: { valid: true, value: "3056 9309 0259 04" },
      date: { valid: true, value: "12/28" },
      cvv: { valid: true, value: "123" },
    });

    typeValue(sc.number, "3512345678901234");
    typeValue(sc.cvv, "123");
    expect(sc.check()).toEqual({
      valid: true,
      number: { valid: true, value: "3512 3456 7890 1234" },
      date: { valid: true, value: "12/28" },
      cvv: { valid: true, value: "123" },
    });

    typeValue(sc.number, "6440000000000000");
    typeValue(sc.cvv, "123");
    expect(sc.type()).toBe("discover");
    expect(sc.check().number.valid).toBe(true);

    typeValue(sc.number, "39000000000004");
    typeValue(sc.cvv, "123");
    expect(sc.type()).toBe("diners");
    expect(sc.check().number.valid).toBe(true);

    typeValue(sc.number, "4123");
    typeValue(sc.date, "01");
    typeValue(sc.cvv, "12");
    expect(sc.check()).toEqual({
      valid: false,
      number: { valid: false, value: "4123" },
      date: { valid: false, value: "01" },
      cvv: { valid: false, value: "12" },
    });
  });

  it("returns empty strings for missing or partial date parts", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    expect(sc.value("month")).toBe("");
    expect(sc.value("year")).toBe("");

    typeValue(sc.date, "12");
    expect(sc.value("month")).toBe("12");
    expect(sc.value("year")).toBe("");
  });

  it("throws clearly on a missing selector without partially binding other inputs", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#missing",
        },
      },
    });

    expect(() => sc.mount()).toThrow(/cvv/);

    const numberEl = document.querySelector("#number") as HTMLInputElement;
    typeKeyByKey(numberEl, "4123456789123456");
    expect(numberEl.value).toBe("4123456789123456");
  });

  it("detaches Maskito listeners on destroy() and supports remounting", () => {
    const sc = createSimpleCard({
      fields: {
        card: {
          number: "#number",
          date: "#date",
          cvv: "#cvv",
        },
      },
    }).mount();

    sc.destroy();
    typeKeyByKey(sc.number, "4123456789123456");
    expect(sc.number.value).toBe("4123456789123456");

    sc.mount();
    typeKeyByKey(sc.number, "4123456789123456");
    expect(sc.number.value).toBe("4123 4567 8912 3456");
  });
});
