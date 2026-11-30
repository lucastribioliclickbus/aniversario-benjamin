import { BLOCKED_NAMES, COMPANION_ROLES, GUESTS } from "./guest-list.js";
import { PARTY } from "./party.js";
import {
  MAX_ADULTS,
  MAX_CHILDREN,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
  companionSlots,
  createGuestBook,
  googleFormPayload,
  greetingName,
  validateName,
  validateRsvp,
} from "./rsvp.js";

const guestBook = createGuestBook(GUESTS, COMPANION_ROLES, BLOCKED_NAMES);

const slotLabel = (slot) => (slot.kind === "adult" ? `Adulto ${slot.number}` : `Criança ${slot.number}`);
const slotKey = (slot) => `${slot.kind}-${slot.number}`;

const ERROR_MESSAGES = Object.freeze({
  "missing-name": () => "Digite seu nome.",
  "name-too-long": () => "Esse nome ficou comprido demais.",
  "one-person-only": () => "Digite só o seu nome. Quem vai junto você escolhe no próximo passo.",
  "not-invited": () => "Esse nome não está na lista de convidados.",
  "missing-attendance": () => "Conta pra gente: você vai?",
  "invalid-adults": () => `Informe de 1 a ${MAX_ADULTS} adultos, contando você.`,
  "invalid-children": () => `Informe de 0 a ${MAX_CHILDREN} crianças.`,
  "missing-companion": ({ slot }) =>
    slot.kind === "child" ? `Escreva o nome da ${slotLabel(slot)}.` : `Escolha quem vai como ${slotLabel(slot)}.`,
  "unknown-companion": ({ slot }) => `Escolha na lista quem vai como ${slotLabel(slot)}.`,
  "companion-too-long": ({ slot }) => `O nome da ${slotLabel(slot)} ficou comprido demais.`,
  "one-child-per-slot": ({ slot }) =>
    `Escreva só uma criança em ${slotLabel(slot)}. Se forem mais, aumente o número de crianças.`,
  "duplicate-companion": ({ slot, name }) =>
    `${name} já está na confirmação. Escolha outra pessoa como ${slotLabel(slot)}.`,
  "message-too-long": () => `O recado pode ter até ${MAX_MESSAGE_LENGTH} caracteres.`,
  "send-failed": () => "Não conseguimos enviar agora. Confira sua internet e tente de novo.",
});

const SEND_LABEL = "Enviar confirmação";
const SENDING_LABEL = "Enviando…";
const SEND_TIMEOUT_MS = 15000;

const form = document.querySelector("#rsvp-form");
const nameInput = form.elements.namedItem("name");
const adultsInput = form.elements.namedItem("adults");
const childrenInput = form.elements.namedItem("children");
const detailsStep = form.querySelector("[data-step='details']");
const companionsFields = form.querySelector("[data-companions]");
const slotsFieldset = form.querySelector("[data-companion-slots]");
const slotList = form.querySelector("[data-slot-list]");
const guestSuggestions = form.querySelector("[data-guest-suggestions]");
const greeting = form.querySelector("[data-greeting]");
const errorBox = form.querySelector("[data-error]");
const sendButton = detailsStep.querySelector("button[type='submit']");
const doneSection = document.querySelector("#rsvp-done");

nameInput.maxLength = MAX_NAME_LENGTH;
adultsInput.max = String(MAX_ADULTS);
childrenInput.max = String(MAX_CHILDREN);
form.elements.namedItem("message").maxLength = MAX_MESSAGE_LENGTH;

const slotField = (slot) => slotList.querySelector(`[name='${slotKey(slot)}']`);

const showError = (result) => {
  errorBox.textContent = ERROR_MESSAGES[result.error](result);
  errorBox.hidden = false;
  if (result.slot) {
    slotField(result.slot)?.focus();
  }
};

const clearError = () => {
  errorBox.textContent = "";
  errorBox.hidden = true;
};

const isAttending = () => form.querySelector("input[name='attending']:checked")?.value === "yes";

const countFrom = (input, min, max) => {
  const value = Number(input.value);
  return Number.isInteger(value) ? Math.min(Math.max(value, min), max) : min;
};

const buildOption = (value, label = value) => {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  return option;
};

const buildOptionGroup = (label, names) => {
  const group = document.createElement("optgroup");
  group.label = label;
  group.append(...names.map((name) => buildOption(name)));
  return group;
};

guestSuggestions.replaceChildren(...guestBook.names.map((name) => buildOption(name)));

const buildAdultSelect = () => {
  const select = document.createElement("select");
  const guests = guestBook.names.filter((name) => name !== form.dataset.guest);
  select.append(
    buildOption("", "Escolha…"),
    buildOptionGroup("Acompanhante", guestBook.roles),
    buildOptionGroup("Convidados", guests),
  );
  return select;
};

const buildChildInput = () => {
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = MAX_NAME_LENGTH;
  input.autocomplete = "off";
  input.setAttribute("list", guestSuggestions.id);
  input.placeholder = "Nome da criança";
  return input;
};

const buildSlotField = (slot, value) => {
  const id = `companion-${slotKey(slot)}`;
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = slotLabel(slot);
  const control = slot.kind === "adult" ? buildAdultSelect() : buildChildInput();
  control.id = id;
  control.name = slotKey(slot);
  control.dataset.kind = slot.kind;
  control.value = value ?? "";
  const field = document.createElement("div");
  field.className = "field";
  field.append(label, control);
  return field;
};

const slotFields = () => [...slotList.querySelectorAll("select, input")];

const slotSelects = () => [...slotList.querySelectorAll("select")];

const refreshAvailability = () => {
  const selects = slotSelects();
  const taken = new Set(selects.map((select) => select.value).filter(Boolean));
  selects.forEach((select) => {
    [...select.options].forEach((option) => {
      option.disabled = option.value !== "" && option.value !== select.value && taken.has(option.value);
    });
  });
};

const renderSlots = () => {
  if (!isAttending()) {
    slotsFieldset.hidden = true;
    return;
  }
  const slots = companionSlots(countFrom(adultsInput, 1, MAX_ADULTS), countFrom(childrenInput, 0, MAX_CHILDREN));
  const picks = new Map(slotFields().map((field) => [field.name, field.value]));
  slotList.replaceChildren(...slots.map((slot) => buildSlotField(slot, picks.get(slotKey(slot)))));
  slotsFieldset.hidden = slots.length === 0;
  refreshAvailability();
};

const picksOf = (kind) => slotFields().filter((field) => field.dataset.kind === kind).map((field) => field.value);

const readForm = () => {
  const data = new FormData(form);
  const field = (key) => String(data.get(key) ?? "");
  return {
    name: field("name"),
    attending: field("attending"),
    adults: field("adults"),
    children: field("children"),
    companions: { adults: picksOf("adult"), children: picksOf("child") },
    message: field("message"),
  };
};

const openDetails = ({ name, guest }) => {
  greeting.textContent = `Oi, ${greetingName(name)}! Que bom te ver por aqui.`;
  nameInput.value = name;
  nameInput.readOnly = true;
  form.dataset.guest = guest ?? "";
  form.dataset.step = "details";
  detailsStep.hidden = false;
  renderSlots();
  form.querySelector("input[name='attending']").focus();
};

const resetToName = () => {
  nameInput.readOnly = false;
  delete form.dataset.guest;
  form.dataset.step = "name";
  detailsStep.hidden = true;
  slotList.replaceChildren();
  slotsFieldset.hidden = true;
  clearError();
  nameInput.focus();
};

const recordOnGoogleForm = (rsvp) => {
  const body = googleFormPayload(rsvp, PARTY.googleForm.entries);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
  return fetch(PARTY.googleForm.action, {
    method: "POST",
    mode: "no-cors",
    body,
    signal: controller.signal,
  }).finally(() => clearTimeout(timer));
};

const tryRecordOnGoogleForm = async (rsvp) => {
  try {
    await recordOnGoogleForm(rsvp);
    return true;
  } catch {
    return false;
  }
};

const setSending = (sending) => {
  sendButton.disabled = sending;
  sendButton.textContent = sending ? SENDING_LABEL : SEND_LABEL;
};

const showDone = (rsvp) => {
  doneSection.querySelector("[data-done-title]").textContent = rsvp.attending
    ? `Oba, ${greetingName(rsvp.name)}! Te esperamos lá.`
    : `Que pena, ${greetingName(rsvp.name)}! Vamos sentir sua falta.`;
  form.hidden = true;
  doneSection.hidden = false;
  doneSection.focus();
};

const submitName = () => {
  const result = validateName(readForm().name, guestBook);
  if (!result.ok) {
    showError(result);
    return;
  }
  clearError();
  openDetails(result);
};

const submitRsvp = async () => {
  if (sendButton.disabled) {
    return;
  }
  const result = validateRsvp(readForm(), guestBook);
  if (!result.ok) {
    showError(result);
    return;
  }
  clearError();
  setSending(true);
  const sent = await tryRecordOnGoogleForm(result.rsvp);
  setSending(false);
  if (!sent) {
    showError({ error: "send-failed" });
    sendButton.focus();
    return;
  }
  showDone(result.rsvp);
};

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (form.dataset.step === "details") {
    submitRsvp();
  } else {
    submitName();
  }
});

form.addEventListener("input", (event) => {
  if (event.target === adultsInput || event.target === childrenInput) {
    renderSlots();
  }
});

form.addEventListener("change", (event) => {
  if (event.target.name === "attending") {
    companionsFields.hidden = event.target.value !== "yes";
    renderSlots();
    clearError();
  }
  if (event.target.closest("[data-slot-list]")) {
    refreshAvailability();
    clearError();
  }
});

form.querySelector("[data-action='change-name']").addEventListener("click", resetToName);
