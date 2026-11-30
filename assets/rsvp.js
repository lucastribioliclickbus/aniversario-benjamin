const HASH_SALT = "benjamin-1-ano";
const NAME_PARTICLES = new Set(["de", "da", "do", "das", "dos", "e"]);
const HONORIFICS = new Set(["dona", "seu", "sr", "sra", "tia", "tio", "vo", "vovo"]);

export const MAX_ADULTS = 10;
export const MAX_CHILDREN = 10;
export const MAX_NAME_LENGTH = 80;
export const MAX_MESSAGE_LENGTH = 300;

const cyrb53 = (text) => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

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

const guestKeys = (guestName) => keysFromTokens(nameTokens(guestName));

const typedKeys = (typedName) => {
  const tokens = nameTokens(typedName);
  return tokens.length ? [...keysFromTokens(tokens), tokens[0]] : [];
};

const hashKey = (key) => cyrb53(`${HASH_SALT}|${key}`).toString(16);

export const guestHashes = (guestNames) =>
  [...new Set(guestNames.flatMap(guestKeys).map(hashKey))].sort();

export const isInvited = (rawName, invitedHashes) =>
  typedKeys(rawName).some((key) => invitedHashes.has(hashKey(key)));

const capitalize = (word) =>
  NAME_PARTICLES.has(word.toLocaleLowerCase("pt-BR"))
    ? word.toLocaleLowerCase("pt-BR")
    : word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1).toLocaleLowerCase("pt-BR");

const toDisplayName = (rawName) => rawName.trim().split(/\s+/).map(capitalize).join(" ");

const isHonorific = (word) => HONORIFICS.has(stripAccents(word).toLowerCase());

export const greetingName = (displayName) =>
  displayName.split(" ").find((word) => !isHonorific(word)) ?? displayName;

const failure = (error) => Object.freeze({ ok: false, error });

const parseCount = (raw, min, max) => {
  const trimmed = raw.trim();
  const value = trimmed === "" ? Number.NaN : Number(trimmed);
  return Number.isInteger(value) && value >= min && value <= max ? value : null;
};

export const validateName = (rawName, invitedHashes) => {
  const name = toDisplayName(rawName);
  if (!name) {
    return failure("missing-name");
  }
  if (name.length > MAX_NAME_LENGTH) {
    return failure("name-too-long");
  }
  if (!isInvited(name, invitedHashes)) {
    return failure("not-invited");
  }
  return Object.freeze({ ok: true, name });
};

export const validateRsvp = (input, invitedHashes) => {
  const nameResult = validateName(input.name, invitedHashes);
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
  const message = input.message.trim();
  if (message.length > MAX_MESSAGE_LENGTH) {
    return failure("message-too-long");
  }
  return Object.freeze({
    ok: true,
    rsvp: Object.freeze({ name: nameResult.name, attending, adults, children, message }),
  });
};

export const googleFormPayload = (rsvp, entries) =>
  new URLSearchParams({
    [entries.name]: rsvp.name,
    [entries.attending]: rsvp.attending ? "Sim" : "Não",
    [entries.adults]: String(rsvp.adults),
    [entries.children]: String(rsvp.children),
    [entries.message]: rsvp.message,
  });
