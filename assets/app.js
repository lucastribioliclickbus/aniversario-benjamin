import invitedHashList from "./guest-list.js";
import { PARTY } from "./party.js";
import {
  MAX_ADULTS,
  MAX_CHILDREN,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
  googleFormPayload,
  greetingName,
  validateName,
  validateRsvp,
} from "./rsvp.js";

const invitedHashes = new Set(invitedHashList);

const ERROR_MESSAGES = Object.freeze({
  "missing-name": "Digite seu nome.",
  "name-too-long": "Esse nome ficou comprido demais.",
  "not-invited": "Esse nome não está na lista de convidados. Confira se digitou certinho.",
  "missing-attendance": "Conta pra gente: você vai?",
  "invalid-adults": `Informe de 1 a ${MAX_ADULTS} adultos, contando você.`,
  "invalid-children": `Informe de 0 a ${MAX_CHILDREN} crianças.`,
  "message-too-long": `O recado pode ter até ${MAX_MESSAGE_LENGTH} caracteres.`,
  "send-failed": "Não conseguimos enviar agora. Confira sua internet e tente de novo.",
});

const SEND_LABEL = "Enviar confirmação";
const SENDING_LABEL = "Enviando…";
const SEND_TIMEOUT_MS = 15000;

const form = document.querySelector("#rsvp-form");
const nameInput = form.elements.namedItem("name");
const detailsStep = form.querySelector("[data-step='details']");
const companionsFields = form.querySelector("[data-companions]");
const greeting = form.querySelector("[data-greeting]");
const errorBox = form.querySelector("[data-error]");
const sendButton = detailsStep.querySelector("button[type='submit']");
const doneSection = document.querySelector("#rsvp-done");

nameInput.maxLength = MAX_NAME_LENGTH;
form.elements.namedItem("adults").max = String(MAX_ADULTS);
form.elements.namedItem("children").max = String(MAX_CHILDREN);
form.elements.namedItem("message").maxLength = MAX_MESSAGE_LENGTH;

const showError = (code) => {
  errorBox.textContent = ERROR_MESSAGES[code];
  errorBox.hidden = false;
};

const clearError = () => {
  errorBox.textContent = "";
  errorBox.hidden = true;
};

const readForm = () => {
  const data = new FormData(form);
  const field = (key) => String(data.get(key) ?? "");
  return {
    name: field("name"),
    attending: field("attending"),
    adults: field("adults"),
    children: field("children"),
    message: field("message"),
  };
};

const openDetails = (name) => {
  greeting.textContent = `Oi, ${greetingName(name)}! Que bom te ver por aqui.`;
  nameInput.value = name;
  nameInput.readOnly = true;
  form.dataset.step = "details";
  detailsStep.hidden = false;
  form.querySelector("input[name='attending']").focus();
};

const resetToName = () => {
  nameInput.readOnly = false;
  form.dataset.step = "name";
  detailsStep.hidden = true;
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
  const result = validateName(readForm().name, invitedHashes);
  if (!result.ok) {
    showError(result.error);
    return;
  }
  clearError();
  openDetails(result.name);
};

const submitRsvp = async () => {
  if (sendButton.disabled) {
    return;
  }
  const result = validateRsvp(readForm(), invitedHashes);
  if (!result.ok) {
    showError(result.error);
    return;
  }
  clearError();
  setSending(true);
  const sent = await tryRecordOnGoogleForm(result.rsvp);
  setSending(false);
  if (!sent) {
    showError("send-failed");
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

form.addEventListener("change", (event) => {
  if (event.target.name === "attending") {
    companionsFields.hidden = event.target.value !== "yes";
    clearError();
  }
});

form.querySelector("[data-action='change-name']").addEventListener("click", resetToName);
