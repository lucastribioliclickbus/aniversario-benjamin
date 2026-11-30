import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_ADULTS,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
  companionSlots,
  createGuestBook,
  describeCompanions,
  findGuest,
  googleFormPayload,
  greetingName,
  validateName,
  validateRsvp,
} from "../assets/rsvp.js";

const guestBook = createGuestBook(
  [
    "Maria Aparecida de Souza",
    "João Pedro Gonçalves",
    "Cida",
    "Dona Zuleide",
    "Rafaella",
    "Thaynara",
    "Phellipe",
    "Deborah",
    "Nina",
    "Otávio",
  ],
  ["Esposa", "Marido"],
  ["Mãe", "Dona Ormezinda"],
);

const validInput = Object.freeze({
  name: "Maria Souza",
  attending: "yes",
  adults: "2",
  children: "1",
  companions: Object.freeze({ adults: Object.freeze(["Otávio"]), children: Object.freeze(["Nina"]) }),
  message: "  Mal posso esperar!  ",
});

describe("createGuestBook", () => {
  it("sorts, trims and deduplicates the guest names", () => {
    const book = createGuestBook([" Otávio ", "Ana", "Ágata", "Ana"], []);
    assert.deepEqual(book.names, ["Ágata", "Ana", "Otávio"]);
  });

  it("keeps companion roles apart from the guests", () => {
    assert.deepEqual(guestBook.roles, ["Esposa", "Marido"]);
    assert.equal(guestBook.names.includes("Esposa"), false);
  });
});

describe("findGuest", () => {
  it("returns the listed name for the full name", () => {
    assert.equal(findGuest("Maria Aparecida de Souza", guestBook), "Maria Aparecida de Souza");
  });

  it("ignores case, accents, extra spaces and punctuation", () => {
    assert.equal(findGuest("  JOAO   pedro goncalves. ", guestBook), "João Pedro Gonçalves");
  });

  it("accepts the first name plus any listed surname", () => {
    assert.equal(findGuest("Maria Souza", guestBook), "Maria Aparecida de Souza");
    assert.equal(findGuest("João Gonçalves", guestBook), "João Pedro Gonçalves");
  });

  it("accepts a typed name with more surnames than the list", () => {
    assert.equal(findGuest("João Pedro Gonçalves Lima", guestBook), "João Pedro Gonçalves");
  });

  it("accepts any surname when the list has only the first name", () => {
    assert.equal(findGuest("Cida Ferreira Lima", guestBook), "Cida");
  });

  it("ignores honorifics on both sides", () => {
    assert.equal(findGuest("Zuleide", guestBook), "Dona Zuleide");
    assert.equal(findGuest("dona zuleide", guestBook), "Dona Zuleide");
    assert.equal(findGuest("Tia Cida", guestBook), "Cida");
  });

  it("accepts double letters, y for i, ph for f and th for t", () => {
    assert.equal(findGuest("Rafaela", guestBook), "Rafaella");
    assert.equal(findGuest("Tainara", guestBook), "Thaynara");
    assert.equal(findGuest("Felipe", guestBook), "Phellipe");
  });

  it("ignores a trailing h", () => {
    assert.equal(findGuest("Débora", guestBook), "Deborah");
  });

  it("rejects a first name alone when the list has a surname", () => {
    assert.equal(findGuest("Maria", guestBook), null);
  });

  it("rejects a name that is not on the list", () => {
    assert.equal(findGuest("Carlos Souza", guestBook), null);
  });

  it("rejects blank, symbol-only and honorific-only input", () => {
    assert.equal(findGuest("   ", guestBook), null);
    assert.equal(findGuest("!!!", guestBook), null);
    assert.equal(findGuest("Dona", guestBook), null);
  });

  it("does not treat companion roles as guests", () => {
    assert.equal(findGuest("Marido", guestBook), null);
  });

  it("does not treat blocked names as guests", () => {
    assert.equal(findGuest("Mãe", guestBook), null);
    assert.equal(findGuest("Dona Ormezinda", guestBook), null);
  });
});

describe("validateName", () => {
  it("returns the trimmed name and the listed guest", () => {
    assert.deepEqual(validateName("  Maria   Souza ", guestBook), {
      ok: true,
      name: "Maria Souza",
      guest: "Maria Aparecida de Souza",
    });
  });

  it("capitalizes the name and keeps particles lowercase", () => {
    assert.equal(validateName("  mARIA  DA souza ", guestBook).name, "Maria da Souza");
  });

  it("reports a missing name", () => {
    assert.deepEqual(validateName("   ", guestBook), { ok: false, error: "missing-name" });
  });

  it("reports a name without letters or made only of honorifics as missing", () => {
    for (const typed of ["!!!", "123", ".", "Dona", "Tia Vó"]) {
      assert.deepEqual(validateName(typed, guestBook), { ok: false, error: "missing-name" }, typed);
    }
  });

  it("reports a name that is too long", () => {
    assert.deepEqual(validateName("a".repeat(81), guestBook), { ok: false, error: "name-too-long" });
  });

  it("rejects more than one person in the name field", () => {
    for (const typed of [
      "cida e dona ormezinda",
      "Cida, Ormezinda",
      "Cida & Bia",
      "Cida + Bia",
      "Cida/Bia",
      "Cida Dona Ormezinda",
      "Otávio Tio Silvio",
      "otavio vó cida",
    ]) {
      assert.deepEqual(validateName(typed, guestBook), { ok: false, error: "one-person-only" }, typed);
    }
  });

  it("accepts an honorific as the first word", () => {
    assert.equal(validateName("Dona Zuleide", guestBook).guest, "Dona Zuleide");
    assert.equal(validateName("Vó Cida", guestBook).guest, "Cida");
  });

  it("accepts a name that is not on the list without a listed guest", () => {
    assert.deepEqual(validateName("carlos souza", guestBook), { ok: true, name: "Carlos Souza", guest: null });
  });

  it("accepts a name that is close to a listed guest as typed", () => {
    assert.deepEqual(validateName("Zuleida", guestBook), { ok: true, name: "Zuleida", guest: null });
  });

  it("rejects the blocked names with or without honorific, accents, case and surname", () => {
    for (const typed of ["Mãe", "mae", "MÃE Silva", "Dona Ormezinda", "ormezinda", "Vó Ormezinda", "Ormezinda Lima"]) {
      assert.deepEqual(validateName(typed, guestBook), { ok: false, error: "not-invited" }, typed);
    }
  });

  it("accepts names that only resemble a blocked name", () => {
    for (const typed of ["Maeli", "Ana Mãe", "Ormezindo"]) {
      assert.equal(validateName(typed, guestBook).ok, true, typed);
    }
  });

  it("blocks nothing when there are no blocked names", () => {
    assert.equal(validateName("Mãe", createGuestBook([], [])).ok, true);
  });
});

describe("companionSlots", () => {
  it("lists the extra adults after the guest and then the children", () => {
    assert.deepEqual(companionSlots(3, 2), [
      { kind: "adult", number: 2 },
      { kind: "adult", number: 3 },
      { kind: "child", number: 1 },
      { kind: "child", number: 2 },
    ]);
  });

  it("is empty when the guest goes alone", () => {
    assert.deepEqual(companionSlots(1, 0), []);
  });
});

describe("validateRsvp", () => {
  it("builds the rsvp of an invited guest with companions", () => {
    assert.deepEqual(validateRsvp(validInput, guestBook), {
      ok: true,
      rsvp: {
        name: "Maria Souza",
        guest: "Maria Aparecida de Souza",
        attending: true,
        adults: 2,
        children: 1,
        companions: { adults: ["Otávio"], children: ["Nina"] },
        message: "Mal posso esperar!",
      },
    });
  });

  it("accepts companion roles", () => {
    const companions = { adults: ["Marido"], children: ["Nina"] };
    assert.deepEqual(validateRsvp({ ...validInput, companions }, guestBook).rsvp.companions, companions);
  });

  it("accepts any typed name for a child and capitalizes it", () => {
    const companions = { adults: ["Otávio"], children: ["  joão  da silva "] };
    assert.deepEqual(validateRsvp({ ...validInput, companions }, guestBook).rsvp.companions, {
      adults: ["Otávio"],
      children: ["João da Silva"],
    });
  });

  it("requires letters in a typed child name", () => {
    for (const typed of ["   ", "!!!", "Dona"]) {
      const companions = { adults: ["Otávio"], children: [typed] };
      assert.deepEqual(
        validateRsvp({ ...validInput, companions }, guestBook),
        { ok: false, error: "missing-companion", slot: { kind: "child", number: 1 } },
        typed,
      );
    }
  });

  it("rejects a typed child name above the limit", () => {
    const companions = { adults: ["Otávio"], children: ["a".repeat(MAX_NAME_LENGTH + 1)] };
    assert.deepEqual(validateRsvp({ ...validInput, companions }, guestBook), {
      ok: false,
      error: "companion-too-long",
      slot: { kind: "child", number: 1 },
    });
  });

  it("rejects more than one child in the same slot", () => {
    for (const typed of ["Nina e Davi", "Nina, Davi", "Nina/Davi"]) {
      const companions = { adults: ["Otávio"], children: [typed] };
      assert.deepEqual(
        validateRsvp({ ...validInput, companions }, guestBook),
        { ok: false, error: "one-child-per-slot", slot: { kind: "child", number: 1 } },
        typed,
      );
    }
  });

  it("rejects the same typed child twice regardless of case and accents", () => {
    const companions = { adults: ["Otávio"], children: ["Davi Lucca", "DAVÍ lucca"] };
    assert.deepEqual(validateRsvp({ ...validInput, children: "2", companions }, guestBook), {
      ok: false,
      error: "duplicate-companion",
      slot: { kind: "child", number: 2 },
      name: "Daví Lucca",
    });
  });

  it("rejects a typed child with the name of the person confirming", () => {
    const companions = { adults: ["Marido"], children: ["carlos souza"] };
    assert.equal(
      validateRsvp({ ...validInput, name: "Carlos Souza", companions }, guestBook).error,
      "duplicate-companion",
    );
  });

  it("accepts a child of a person who is not on the list", () => {
    const companions = { adults: ["Marido"], children: ["Davi"] };
    assert.deepEqual(validateRsvp({ ...validInput, name: "Carlos Souza", companions }, guestBook).rsvp.companions, {
      adults: ["Marido"],
      children: ["Davi"],
    });
  });

  it("ignores picks beyond the informed counts", () => {
    const companions = { adults: ["Otávio", "Cida"], children: ["Nina", "Deborah"] };
    assert.deepEqual(validateRsvp({ ...validInput, companions }, guestBook).rsvp.companions, {
      adults: ["Otávio"],
      children: ["Nina"],
    });
  });

  it("zeroes counts and companions when the guest is not attending", () => {
    const result = validateRsvp(
      { ...validInput, attending: "no", adults: "abc", children: "", companions: { adults: [""], children: [] } },
      guestBook,
    );
    assert.equal(result.ok, true);
    assert.deepEqual(
      { adults: result.rsvp.adults, children: result.rsvp.children, companions: result.rsvp.companions },
      { adults: 0, children: 0, companions: { adults: [], children: [] } },
    );
  });

  it("builds the rsvp of a name that is not on the list", () => {
    const result = validateRsvp({ ...validInput, name: "Carlos Souza" }, guestBook);
    assert.equal(result.ok, true);
    assert.equal(result.rsvp.name, "Carlos Souza");
    assert.equal(result.rsvp.guest, null);
    assert.deepEqual(result.rsvp.companions, { adults: ["Otávio"], children: ["Nina"] });
  });

  it("rejects a blocked name before anything else", () => {
    assert.equal(validateRsvp({ ...validInput, name: "Dona Ormezinda", attending: "" }, guestBook).error, "not-invited");
  });

  it("requires an attendance answer", () => {
    assert.deepEqual(validateRsvp({ ...validInput, attending: "" }, guestBook), {
      ok: false,
      error: "missing-attendance",
    });
  });

  for (const adults of ["0", "", "1.5", "abc", String(MAX_ADULTS + 1)]) {
    it(`rejects ${JSON.stringify(adults)} adults`, () => {
      assert.deepEqual(validateRsvp({ ...validInput, adults }, guestBook), { ok: false, error: "invalid-adults" });
    });
  }

  for (const children of ["", "-1", "11"]) {
    it(`rejects ${JSON.stringify(children)} children`, () => {
      assert.deepEqual(validateRsvp({ ...validInput, children }, guestBook), {
        ok: false,
        error: "invalid-children",
      });
    });
  }

  it("requires every companion slot to be filled", () => {
    const companions = { adults: ["Otávio"], children: [""] };
    assert.deepEqual(validateRsvp({ ...validInput, companions }, guestBook), {
      ok: false,
      error: "missing-companion",
      slot: { kind: "child", number: 1 },
    });
  });

  it("rejects a companion who is not on the list", () => {
    const companions = { adults: ["Ormezinda"], children: ["Nina"] };
    assert.deepEqual(validateRsvp({ ...validInput, companions }, guestBook), {
      ok: false,
      error: "unknown-companion",
      slot: { kind: "adult", number: 2 },
    });
  });

  it("rejects the same companion twice", () => {
    const companions = { adults: ["Otávio"], children: ["Otávio"] };
    assert.deepEqual(validateRsvp({ ...validInput, companions }, guestBook), {
      ok: false,
      error: "duplicate-companion",
      slot: { kind: "child", number: 1 },
      name: "Otávio",
    });
  });

  it("rejects the guest as their own companion", () => {
    const companions = { adults: ["Maria Aparecida de Souza"], children: ["Nina"] };
    assert.equal(validateRsvp({ ...validInput, companions }, guestBook).error, "duplicate-companion");
  });

  it("rejects a message above the limit", () => {
    const message = "x".repeat(MAX_MESSAGE_LENGTH + 1);
    assert.deepEqual(validateRsvp({ ...validInput, message }, guestBook), { ok: false, error: "message-too-long" });
  });
});

describe("greetingName", () => {
  it("uses the first name", () => {
    assert.equal(greetingName("Maria Souza"), "Maria");
  });

  it("skips honorifics", () => {
    assert.equal(greetingName("Dona Zuleide"), "Zuleide");
    assert.equal(greetingName("Vó Cida"), "Cida");
  });

  it("falls back to the whole name when it is only an honorific", () => {
    assert.equal(greetingName("Vó"), "Vó");
  });
});

describe("describeCompanions", () => {
  it("lists adults and children", () => {
    assert.equal(
      describeCompanions({ adults: ["Otávio", "Marido"], children: ["Nina"] }),
      "Adultos: Otávio, Marido; Crianças: Nina",
    );
  });

  it("omits the empty group", () => {
    assert.equal(describeCompanions({ adults: [], children: ["Nina"] }), "Crianças: Nina");
  });

  it("is empty when nobody goes along", () => {
    assert.equal(describeCompanions({ adults: [], children: [] }), "");
  });
});

describe("googleFormPayload", () => {
  it("maps the rsvp onto the form entry ids", () => {
    const entries = {
      name: "entry.1",
      attending: "entry.2",
      adults: "entry.3",
      children: "entry.4",
      companions: "entry.5",
      message: "entry.6",
    };
    const payload = googleFormPayload(
      {
        name: "Maria Souza",
        attending: true,
        adults: 2,
        children: 0,
        companions: { adults: ["Otávio"], children: [] },
        message: "Beijos",
      },
      entries,
    );
    assert.equal(
      payload.toString(),
      "entry.1=Maria+Souza&entry.2=Sim&entry.3=2&entry.4=0&entry.5=Adultos%3A+Ot%C3%A1vio&entry.6=Beijos",
    );
  });
});
