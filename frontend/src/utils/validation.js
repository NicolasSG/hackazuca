// The forms' rules. Each function returns one message per field: empty when the field is fine.
import { EMAIL_PATTERN, MESSAGES, NAME_LENGTH, PASSWORD_LENGTH } from "./config";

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
