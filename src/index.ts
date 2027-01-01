import { Maskito, MaskitoElement } from "@maskito/core";
import { maskitoDateOptionsGenerator } from "@maskito/kit";

export const numbers = /^(?:\d{4}[ -]?){0,3}\d{0,4}$/;

export const masks = {
  // Visa: Starts with 4, 13 or 16 digits
  visa: {
    final: /^4[0-9]{12}(?:[0-9]{3})?$/, // Exactly 13 or 16 digits
    start: /^4/, // Checks if the input starts with 4
    mask: [
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(3).fill(/\d/), // Optional for 13-digit cards
    ],
  },

  // MasterCard: Starts with 51-55 or 2221-2720, 16 digits
  mastercard: {
    final:
      /^(?:5[1-5][0-9]{2}|222[1-9]|22[3-9][0-9]|2[3-6][0-9]{2}|27[01][0-9]|2720)[0-9]{12}$/, // Exactly 16 digits
    start: /^(?:5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/, // Checks if the input starts with 51-55 or 2221-2720
    mask: [
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
    ],
  },

  // American Express: Starts with 34 or 37, 15 digits
  amex: {
    final: /^3[47][0-9]{13}$/, // Exactly 15 digits
    start: /^3[47]/, // Checks if the input starts with 34 or 37
    mask: [
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(6).fill(/\d/),
      " ",
      ...new Array(5).fill(/\d/),
    ],
  },

  // Discover: Starts with 6011 or 65 or 64[4-9], 16 digits
  discover: {
    final: /^6(?:011|5[0-9]{2}|4[4-9][0-9])[0-9]{12}$/, // Exactly 16 digits
    start: /^(6011|65|64[4-9])/, // Checks if the input starts with 6011, 65, or 64 followed by 4-9
    mask: [
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
    ],
  },

  // Diners Club: Starts with 30[0-5], 36, 38, or 39, 14 digits
  diners: {
    final: /^3(?:0[0-5]|[689][0-9])[0-9]{11}$/, // Exactly 14 digits
    start: /^(30[0-5]|36|38|39)/, // Checks if the input starts with 30-35, 36, 38, or 39
    mask: [
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(2).fill(/\d/),
    ],
  },

  // JCB: Starts with 2131, 1800, or 35[0-9]{3}, 15 or 16 digits
  jcb: {
    final: /^(?:2131|1800|35\d{3})\d{11}$/, // Exactly 15 or 16 digits
    start: /^(2131|1800|35[0-9]{3})/, // Checks if the input starts with 2131, 1800, or 35 followed by 3 digits
    mask: [
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/),
      " ",
      ...new Array(4).fill(/\d/), // Supports 15- and 16-digit cards
    ],
  },
};

type CardType = keyof typeof masks;

function detectCardType(raw: string): CardType | "unknown" {
  const value = raw.replace(/\s+/g, "");

  for (const type of Object.keys(masks) as CardType[]) {
    if (masks[type].start.test(value)) {
      return type;
    }
  }

  return "unknown";
}

export type Options = {
  fields: {
    card: {
      number: string | HTMLInputElement;
      date: string | HTMLInputElement;
      cvv: string | HTMLInputElement;
    };
  };
};

export class SimpleCard {
  public declare number: HTMLInputElement;
  public declare date: HTMLInputElement;
  public declare cvv: HTMLInputElement;
  #masks: Maskito[] = [];

  constructor(public options: Options) {}

  #resolveInput(
    field: "number" | "date" | "cvv",
    target: string | HTMLInputElement
  ): HTMLInputElement {
    const element =
      target instanceof HTMLInputElement
        ? target
        : document.querySelector<HTMLInputElement>(target);

    if (!element) {
      throw new Error(
        `SimpleCard: could not find "${field}" input (${String(target)})`
      );
    }

    return element;
  }

  mount() {
    const number = this.#resolveInput("number", this.options.fields.card.number);
    const date = this.#resolveInput("date", this.options.fields.card.date);
    const cvv = this.#resolveInput("cvv", this.options.fields.card.cvv);

    this.destroy();

    this.number = number;
    this.date = date;
    this.cvv = cvv;

    this.#mask();

    return this;
  }

  destroy() {
    for (const mask of this.#masks) {
      mask.destroy();
    }

    this.#masks = [];
  }

  #mask() {
    this.#masks = [
      new Maskito(this.number as MaskitoElement, {
        mask: (state) => {
          const type = detectCardType(state.value);

          return type === "unknown" ? numbers : masks[type].mask;
        },
      }),

      new Maskito(
        this.date as MaskitoElement,
        maskitoDateOptionsGenerator({
          mode: "mm/yy",
          separator: "/",
        })
      ),

      new Maskito(this.cvv as MaskitoElement, {
        mask: () => {
          if (this.type() === "amex") {
            return [/\d/, /\d/, /\d/, /\d/];
          }

          return [/\d/, /\d/, /\d/];
        },
      }),
    ];
  }

  check() {
    const rawNumber = this.value("number")!;
    const number = Object.values(masks).some((mask) =>
      mask.final.test(rawNumber)
    );

    const date = /^(0[1-9]|1[0-2])\/\d{2}$/.test(this.date.value);

    const cvv =
      this.type() === "amex"
        ? /^[0-9]{4}$/.test(this.cvv.value)
        : /^[0-9]{3}$/.test(this.cvv.value);

    return {
      valid: number && date && cvv,
      number: {
        valid: number,
        value: this.number.value,
      },
      date: {
        valid: date,
        value: this.date.value,
      },
      cvv: {
        valid: cvv,
        value: this.cvv.value,
      },
    };
  }

  type() {
    return detectCardType(this.number.value);
  }

  value(field: "number" | "date" | "year" | "month" | "cvv") {
    if (field === "number") {
      return this.number.value.replace(/\s+/g, "");
    }

    if (field === "date") {
      return this.date.value;
    }

    if (field === "year") {
      const [, year = ""] = this.date.value.split("/");

      return year;
    }

    if (field === "month") {
      const [month] = this.date.value.split("/");

      return month;
    }

    if (field === "cvv") {
      return this.cvv.value;
    }

    return null;
  }
}

declare global {
  interface Window {
    SimpleCard: typeof SimpleCard;
    createSimpleCard: typeof createSimpleCard;
  }
}

if (typeof window !== "undefined") {
  window.SimpleCard = SimpleCard;
  window.createSimpleCard = createSimpleCard;
}

export function createSimpleCard(options: Options) {
  return new SimpleCard(options);
}
