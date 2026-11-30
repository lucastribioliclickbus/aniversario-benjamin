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

const nameKey = (rawName) => nameTokens(rawName).join(" ");

const keysFromTokens = ([first, ...rest]) =>
  first ? [[first, ...rest].join(" "), ...rest.map((token) => `${first} ${token}`)] : [];

const uniqueSorted = (names) =>
  Object.freeze(
    [...new Set(names.map((name) => name.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")),
  );

const indexByKey = (names) =>
  new Map(names.flatMap((name) => keysFromTokens(nameTokens(name)).map((key) => [key, name])));

export const createGuestBook = (guestNames, companionRoles = [], blockedNames = []) => {
  const names = uniqueSorted(guestNames);
  const roles = uniqueSorted(companionRoles);
  const byKey = indexByKey(names);
  const blockedByKey = indexByKey(uniqueSorted(blockedNames));
  return Object.freeze({ names, roles, byKey, blockedByKey });
};

const lookUp = (rawName, byKey) => {
  const tokens = nameTokens(rawName);
  if (!tokens.length) {
    return null;
  }
  const key = [...keysFromTokens(tokens), tokens[0]].find((candidate) => byKey.has(candidate));
  return key ? byKey.get(key) : null;
};

export const findGuest = (rawName, guestBook) => lookUp(rawName, guestBook.byKey);

const isBlocked = (rawName, guestBook) => lookUp(rawName, guestBook.blockedByKey) !== null;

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
  if (!nameKey(name)) {
    return failure("missing-name");
  }
  if (name.length > MAX_NAME_LENGTH) {
    return failure("name-too-long");
  }
  if (MULTIPLE_PEOPLE.test(name) || hasHonorificAfterFirstWord(name)) {
    return failure("one-person-only");
  }
  if (isBlocked(name, guestBook)) {
    return failure("not-invited");
  }
  return Object.freeze({ ok: true, name, guest: findGuest(name, guestBook) });
};

export const companionSlots = (adults, children) =>
  Object.freeze([
    ...Array.from({ length: Math.max(adults - 1, 0) }, (_, index) => Object.freeze({ kind: "adult", number: index + 2 })),
    ...Array.from({ length: Math.max(children, 0) }, (_, index) => Object.freeze({ kind: "child", number: index + 1 })),
  ]);

const pickedFor = (picked, slot) =>
  (slot.kind === "adult" ? picked.adults[slot.number - 2] : picked.children[slot.number - 1]) ?? "";

const companionName = (slot, picked) =>
  slot.kind === "child" ? toDisplayName(pickedFor(picked, slot)) : pickedFor(picked, slot);

const companionProblem = (slot, name, listedAdults) => {
  if (!nameKey(name)) {
    return "missing-companion";
  }
  if (slot.kind === "adult") {
    return listedAdults.has(name) ? null : "unknown-companion";
  }
  if (name.length > MAX_NAME_LENGTH) {
    return "companion-too-long";
  }
  return MULTIPLE_PEOPLE.test(name) ? "one-child-per-slot" : null;
};

const validateCompanions = (picked, slots, confirming, guestBook) => {
  const listedAdults = new Set([...guestBook.names, ...guestBook.roles]);
  const named = slots.map((slot) => Object.freeze({ slot, name: companionName(slot, picked) }));
  const chosen = new Set([confirming.name, confirming.guest].filter(Boolean).map(nameKey));
  for (const { slot, name } of named) {
    const problem = companionProblem(slot, name, listedAdults);
    if (problem) {
      return failure(problem, { slot });
    }
    if (chosen.has(nameKey(name))) {
      return failure("duplicate-companion", { slot, name });
    }
    chosen.add(nameKey(name));
  }
  const namesOf = (kind) => Object.freeze(named.filter(({ slot }) => slot.kind === kind).map(({ name }) => name));
  return Object.freeze({ ok: true, companions: Object.freeze({ adults: namesOf("adult"), children: namesOf("child") }) });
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
    ? validateCompanions(input.companions, companionSlots(adults, children), nameResult, guestBook)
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
