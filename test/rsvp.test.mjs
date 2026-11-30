import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_ADULTS,
  MAX_MESSAGE_LENGTH,
  googleFormPayload,
  greetingName,
  guestHashes,
  isInvited,
  validateName,
  validateRsvp,
} from "../assets/rsvp.js";

const invited = new Set(
  guestHashes([
    "Maria Aparecida de Souza",
    "João Pedro Gonçalves",
    "Cida",
    "Dona Zuleica",
    "Rafaella",
    "Thaynara",
    "Phellipe",
    "Deborah",
  ]),
);

const validInput = Object.freeze({
  name: "Maria Souza",
  attending: "yes",
  adults: "2",
  children: "1",
  message: "  Mal posso esperar!  ",
});

describe("isInvited", () => {
  it("accepts the full name exactly as listed", () => {
    assert.equal(isInvited("Maria Aparecida de Souza", invited), true);
  });

  it("ignores case, accents, extra spaces and punctuation", () => {
    assert.equal(isInvited("  JOAO   pedro goncalves. ", invited), true);
  });

  it("accepts first name plus any of the listed surnames", () => {
    assert.equal(isInvited("Maria Souza", invited), true);
    assert.equal(isInvited("João Gonçalves", invited), true);
  });

  it("accepts a typed name with more surnames than the list", () => {
    assert.equal(isInvited("João Pedro Gonçalves Lima", invited), true);
  });

  it("accepts a single-word name when the list has it as a single word", () => {
    assert.equal(isInvited("cida", invited), true);
  });

  it("accepts any surname when the list has only the first name", () => {
    assert.equal(isInvited("Cida Ferreira Lima", invited), true);
  });

  it("ignores honorifics on both sides", () => {
    assert.equal(isInvited("Zuleica", invited), true);
    assert.equal(isInvited("dona zuleica", invited), true);
    assert.equal(isInvited("Tia Cida", invited), true);
  });

  it("rejects an honorific alone", () => {
    assert.equal(isInvited("Dona", invited), false);
  });

  it("accepts common spelling variants", () => {
    for (const variant of ["Rafaela", "Raffaela", "Tainara", "Thainara", "Taynara", "Felipe", "Fellipe", "Phelipe"]) {
      assert.equal(isInvited(variant, invited), true, variant);
    }
  });

  it("ignores a trailing h", () => {
    assert.equal(isInvited("Debora", invited), true);
    assert.equal(isInvited("Débora", invited), true);
  });

  it("rejects a first name alone when the list has a surname", () => {
    assert.equal(isInvited("Maria", invited), false);
  });

  it("rejects a name that is not on the list", () => {
    assert.equal(isInvited("Carlos Souza", invited), false);
  });

  it("rejects blank and symbol-only input", () => {
    assert.equal(isInvited("   ", invited), false);
    assert.equal(isInvited("!!!", invited), false);
  });
});

describe("guestHashes", () => {
  it("does not expose the guest names", () => {
    const hashes = guestHashes(["Maria Aparecida de Souza"]);
    assert.ok(hashes.every((hash) => /^[0-9a-f]+$/.test(hash)));
    for (const key of ["maria aparecida souza", "maria aparecida", "maria souza"]) {
      assert.equal(hashes.includes(key), false, key);
    }
  });

  it("returns sorted unique hashes", () => {
    const hashes = guestHashes(["Maria Aparecida Souza", "maria aparecida souza"]);
    assert.deepEqual(hashes, [...new Set(hashes)].sort());
    assert.equal(hashes.length, 3);
  });
});

describe("validateName", () => {
  it("returns the trimmed name of an invited guest", () => {
    assert.deepEqual(validateName("  Maria   Souza ", invited), { ok: true, name: "Maria Souza" });
  });

  it("capitalizes the name and keeps particles lowercase", () => {
    assert.deepEqual(validateName("  mARIA  DA souza ", invited), { ok: true, name: "Maria da Souza" });
  });

  it("reports a missing name", () => {
    assert.deepEqual(validateName("   ", invited), { ok: false, error: "missing-name" });
  });

  it("reports a name that is too long", () => {
    assert.deepEqual(validateName("a".repeat(81), invited), { ok: false, error: "name-too-long" });
  });

  it("reports a guest who is not invited", () => {
    assert.deepEqual(validateName("Carlos Souza", invited), { ok: false, error: "not-invited" });
  });
});

describe("validateRsvp", () => {
  it("builds the rsvp of an invited guest who is attending", () => {
    assert.deepEqual(validateRsvp(validInput, invited), {
      ok: true,
      rsvp: { name: "Maria Souza", attending: true, adults: 2, children: 1, message: "Mal posso esperar!" },
    });
  });

  it("zeroes companions when the guest is not attending", () => {
    const result = validateRsvp({ ...validInput, attending: "no", adults: "abc", children: "" }, invited);
    assert.equal(result.ok, true);
    assert.equal(result.rsvp.adults, 0);
    assert.equal(result.rsvp.children, 0);
  });

  it("rejects a guest who is not invited before anything else", () => {
    assert.deepEqual(validateRsvp({ ...validInput, name: "Carlos Souza", attending: "" }, invited), {
      ok: false,
      error: "not-invited",
    });
  });

  it("requires an attendance answer", () => {
    assert.deepEqual(validateRsvp({ ...validInput, attending: "" }, invited), {
      ok: false,
      error: "missing-attendance",
    });
  });

  for (const adults of ["0", "", "1.5", "abc", String(MAX_ADULTS + 1)]) {
    it(`rejects ${JSON.stringify(adults)} adults`, () => {
      assert.deepEqual(validateRsvp({ ...validInput, adults }, invited), { ok: false, error: "invalid-adults" });
    });
  }

  it("accepts the adult limit", () => {
    assert.equal(validateRsvp({ ...validInput, adults: String(MAX_ADULTS) }, invited).ok, true);
  });

  for (const children of ["", "-1", "11"]) {
    it(`rejects ${JSON.stringify(children)} children`, () => {
      assert.deepEqual(validateRsvp({ ...validInput, children }, invited), { ok: false, error: "invalid-children" });
    });
  }

  it("accepts zero children", () => {
    assert.equal(validateRsvp({ ...validInput, children: "0" }, invited).rsvp.children, 0);
  });

  it("rejects a message above the limit", () => {
    const message = "x".repeat(MAX_MESSAGE_LENGTH + 1);
    assert.deepEqual(validateRsvp({ ...validInput, message }, invited), { ok: false, error: "message-too-long" });
  });
});

describe("greetingName", () => {
  it("uses the first name", () => {
    assert.equal(greetingName("Maria Souza"), "Maria");
  });

  it("skips honorifics", () => {
    assert.equal(greetingName("Dona Zuleica"), "Zuleica");
    assert.equal(greetingName("Vó Cida"), "Cida");
  });

  it("falls back to the whole name when it is only an honorific", () => {
    assert.equal(greetingName("Vó"), "Vó");
  });
});

describe("googleFormPayload", () => {
  it("maps the rsvp onto the form entry ids", () => {
    const entries = { name: "entry.1", attending: "entry.2", adults: "entry.3", children: "entry.4", message: "entry.5" };
    const payload = googleFormPayload(
      { name: "Maria Souza", attending: false, adults: 0, children: 0, message: "Beijos" },
      entries,
    );
    assert.equal(payload.toString(), "entry.1=Maria+Souza&entry.2=N%C3%A3o&entry.3=0&entry.4=0&entry.5=Beijos");
  });
});
