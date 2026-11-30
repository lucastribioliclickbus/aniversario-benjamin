const NAME_PARTICLES = new Set(["de", "da", "do", "das", "dos", "e"]);
const HONORIFICS = new Set(["dona", "seu", "sr", "sra", "tia", "tio", "vo", "vovo"]);
const MULTIPLE_PEOPLE = /[,&+/]|\s+e\s+/i;

export const MAX_ADULTS = 10;
export const MAX_CHILDREN = 10;
export const MAX_NAME_LENGTH = 80;
export const MAX_MESSAGE_LENGTH = 300;

const soundAlike = (token) =>
  token
    .replace(/ph/g, "f")
    .replace(/th/g, "t")
    .replace(/y/g, "i")
    .replace(/(.)\1+/g, "$1")
    .replace(/(.)h$/, "$1");

const stripAccents = (text) => text.normalize("NFD").replace(/\p{M}/gu, "");

const nameTokens = (rawName) =>
  stripAccents(rawName)
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token && !NAME_PARTICLES.has(token) && !HONORIFICS.has(token))
    .map(soundAlike);

const keysFromTokens = ([first, ...rest]) =>
  first ? [[first, ...rest].join(" "), ...rest.map((token) => `${first} ${token}`)] : [];

const uniqueSorted = (names) =>
  Object.freeze(
    [...new Set(names.map((name) => name.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")),
  );

export const createGuestBook = (guestNames, companionRoles = []) => {
  const names = uniqueSorted(guestNames);
  const roles = uniqueSorted(companionRoles);
  const byKey = new Map(names.flatMap((name) => keysFromTokens(nameTokens(name)).map((key) => [key, name])));
  return Object.freeze({ names, roles, byKey });
};

export const findGuest = (rawName, guestBook) => {
  const tokens = nameTokens(rawName);
  if (!tokens.length) {
    return null;
  }
  const key = [...keysFromTokens(tokens), tokens[0]].find((candidate) => guestBook.byKey.has(candidate));
  return key ? guestBook.byKey.get(key) : null;
};

const editDistance = (source, target) => {
  const previous = Array.from({ length: target.length + 1 }, (_, index) => index);
  for (let row = 1; row <= source.length; row += 1) {
    let diagonal = previous[0];
    previous[0] = row;
    for (let column = 1; column <= target.length; column += 1) {
      const above = previous[column];
      const cost = source[row - 1] === target[column - 1] ? 0 : 1;
      previous[column] = Math.min(above + 1, previous[column - 1] + 1, diagonal + cost);
      diagonal = above;
    }
  }
  return previous[target.length];
};

const allowedDistance = (guestKey) => (guestKey.length <= 4 ? 1 : 2);

export const suggestGuest = (rawName, guestBook) => {
  const tokens = nameTokens(rawName);
  if (!tokens.length) {
    return null;
  }
  const typedVariants = [tokens.join(" "), tokens[0]];
  const candidates = guestBook.names
    .map((name) => {
      const guestKey = nameTokens(name).join(" ");
      const distance = Math.min(...typedVariants.map((typed) => editDistance(typed, guestKey)));
      return { name, distance, allowed: allowedDistance(guestKey) };
    })
    .filter(({ distance, allowed }) => distance > 0 && distance <= allowed);
  const shortest = Math.min(...candidates.map(({ distance }) => distance));
  const closest = candidates.filter(({ distance }) => distance === shortest);
  return closest.length === 1 ? closest[0].name : null;
};

const capitalize = (word) =>
  NAME_PARTICLES.has(word.toLocaleLowerCase("pt-BR"))
    ? word.toLocaleLowerCase("pt-BR")
    : word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1).toLocaleLowerCase("pt-BR");

const toDisplayName = (rawName) => rawName.trim().split(/\s+/).map(capitalize).join(" ");

const isHonorific = (word) => HONORIFICS.has(stripAccents(word).toLowerCase());

const hasHonorificAfterFirstWord = (name) =>
  name
    .split(/[^\p{L}]+/u)
    .filter(Boolean)
    .slice(1)
    .some(isHonorific);

export const greetingName = (displayName) =>
  displayName.split(" ").find((word) => !isHonorific(word)) ?? displayName;

const failure = (error, details = {}) => Object.freeze({ ok: false, error, ...details });

const parseCount = (raw, min, max) => {
  const trimmed = raw.trim();
  const value = trimmed === "" ? Number.NaN : Number(trimmed);
  return Number.isInteger(value) && value >= min && value <= max ? value : null;
};

export const validateName = (rawName, guestBook) => {
  const name = toDisplayName(rawName);
  if (!name) {
    return failure("missing-name");
  }
  if (name.length > MAX_NAME_LENGTH) {
    return failure("name-too-long");
  }
  if (MULTIPLE_PEOPLE.test(name) || hasHonorificAfterFirstWord(name)) {
    return failure("one-person-only");
  }
  const guest = findGuest(name, guestBook);
  if (!guest) {
    return failure("not-invited", { suggestion: suggestGuest(name, guestBook) });
  }
  return Object.freeze({ ok: true, name, guest });
};

export const companionSlots = (adults, children) =>
  Object.freeze([
    ...Array.from({ length: Math.max(adults - 1, 0) }, (_, index) => Object.freeze({ kind: "adult", number: index + 2 })),
    ...Array.from({ length: Math.max(children, 0) }, (_, index) => Object.freeze({ kind: "child", number: index + 1 })),
  ]);

const pickedFor = (picked, slot) =>
  (slot.kind === "adult" ? picked.adults[slot.number - 2] : picked.children[slot.number - 1]) ?? "";

const validateCompanions = (picked, slots, guest, guestBook) => {
  const guests = new Set(guestBook.names);
  const roles = new Set(guestBook.roles);
  const isListedFor = (slot, name) => guests.has(name) || (slot.kind === "adult" && roles.has(name));
  const chosen = new Set([guest]);
  for (const slot of slots) {
    const name = pickedFor(picked, slot);
    if (!name) {
      return failure("missing-companion", { slot });
    }
    if (!isListedFor(slot, name)) {
      return failure("unknown-companion", { slot });
    }
    if (chosen.has(name)) {
      return failure("duplicate-companion", { slot, name });
    }
    chosen.add(name);
  }
  return Object.freeze({
    ok: true,
    companions: Object.freeze({
      adults: Object.freeze(slots.filter((slot) => slot.kind === "adult").map((slot) => pickedFor(picked, slot))),
      children: Object.freeze(slots.filter((slot) => slot.kind === "child").map((slot) => pickedFor(picked, slot))),
    }),
  });
};

const NO_COMPANIONS = Object.freeze({ adults: Object.freeze([]), children: Object.freeze([]) });

export const validateRsvp = (input, guestBook) => {
  const nameResult = validateName(input.name, guestBook);
  if (!nameResult.ok) {
    return nameResult;
  }
  if (input.attending !== "yes" && input.attending !== "no") {
    return failure("missing-attendance");
  }
  const attending = input.attending === "yes";
  const adults = attending ? parseCount(input.adults, 1, MAX_ADULTS) : 0;
  if (adults === null) {
    return failure("invalid-adults");
  }
  const children = attending ? parseCount(input.children, 0, MAX_CHILDREN) : 0;
  if (children === null) {
    return failure("invalid-children");
  }
  const companionsResult = attending
    ? validateCompanions(input.companions, companionSlots(adults, children), nameResult.guest, guestBook)
    : Object.freeze({ ok: true, companions: NO_COMPANIONS });
  if (!companionsResult.ok) {
    return companionsResult;
  }
  const message = input.message.trim();
  if (message.length > MAX_MESSAGE_LENGTH) {
    return failure("message-too-long");
  }
  return Object.freeze({
    ok: true,
    rsvp: Object.freeze({
      name: nameResult.name,
      guest: nameResult.guest,
      attending,
      adults,
      children,
      companions: companionsResult.companions,
      message,
    }),
  });
};

export const describeCompanions = ({ adults, children }) =>
  [adults.length ? `Adultos: ${adults.join(", ")}` : "", children.length ? `Crianças: ${children.join(", ")}` : ""]
    .filter(Boolean)
    .join("; ");

export const googleFormPayload = (rsvp, entries) =>
  new URLSearchParams({
    [entries.name]: rsvp.name,
    [entries.attending]: rsvp.attending ? "Sim" : "Não",
    [entries.adults]: String(rsvp.adults),
    [entries.children]: String(rsvp.children),
    [entries.companions]: describeCompanions(rsvp.companions),
    [entries.message]: rsvp.message,
  });
