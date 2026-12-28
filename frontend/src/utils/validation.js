// The forms' rules. Each function returns one message per field: empty when the field is fine.
import {
  EMAIL_PATTERN, MAX_TOPICS, MESSAGES, NAME_LENGTH, NAME_MIN_LENGTH, PASSWORD_LENGTH, REVIEW_TEXT_LIMITS,
} from "./config";

function checkEmail(email) {
  const trimmed = email.trim();
  if (!trimmed) return MESSAGES.emailRequired;
  return EMAIL_PATTERN.test(trimmed) ? "" : MESSAGES.emailInvalid;
}

function checkLength(text, { min, max }) {
  return text.length >= min && text.length <= max;
}

export function validateSignin({ email, password }) {
  let passwordError = "";
  if (!password) passwordError = MESSAGES.passwordRequired;
  else if (password.length > PASSWORD_LENGTH.max) passwordError = MESSAGES.passwordTooLong;
  return { email: checkEmail(email), password: passwordError };
}

export function validateSignup({ name, email, password }) {
  let nameError = "";
  if (!name.trim()) nameError = MESSAGES.nameRequired;
  else if (!checkLength(name.trim(), NAME_LENGTH)) nameError = MESSAGES.nameLength;

  let passwordError = "";
  if (!password) passwordError = MESSAGES.passwordRequired;
  else if (!checkLength(password, PASSWORD_LENGTH)) passwordError = MESSAGES.passwordLength;

  return { name: nameError, email: checkEmail(email), password: passwordError };
}

// /admin: the corrections of an event. `values` holds strings ("" for empty) and `topics`.
const LONG_TEXT_FIELDS = ["organizer", "city", "state", "eligibility", "prize", "summary"];

function isHttpsLink(text) {
  try {
    const url = new URL(text);
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
}

export function validateReviewEdit(values) {
  const name = values.name.trim();
  let nameError = "";
  if (!name) nameError = MESSAGES.reviewNameRequired;
  else if (name.length < NAME_MIN_LENGTH || name.length > REVIEW_TEXT_LIMITS.name) {
    nameError = MESSAGES.reviewNameLength;
  }

  const errors = {
    name: nameError,
    link: isHttpsLink(values.link.trim()) ? "" : MESSAGES.reviewLinkInvalid,
    topics: values.topics.length > MAX_TOPICS ? MESSAGES.reviewTooManyTopics : "",
  };
  LONG_TEXT_FIELDS.forEach((field) => {
    const max = REVIEW_TEXT_LIMITS[field];
    errors[field] = values[field].trim().length > max ? MESSAGES.reviewTooLong(max) : "";
  });
  return errors;
}

// The dates come from date inputs (YYYY-MM-DD or ""), which compare correctly as text. An end
// before its start gets the message, under the end date.
export function validateReviewDates({
  registrationStart, registrationEnd, eventStart, eventEnd,
}) {
  return {
    registrationEnd: registrationStart && registrationEnd && registrationEnd < registrationStart
      ? MESSAGES.reviewRegistrationOrder
      : "",
    eventEnd: eventStart && eventEnd && eventEnd < eventStart ? MESSAGES.reviewEventOrder : "",
  };
}

export function validateRejection({ reason }) {
  const max = REVIEW_TEXT_LIMITS.rejectionReason;
  return { reason: reason.trim().length > max ? MESSAGES.reviewTooLong(max) : "" };
}
