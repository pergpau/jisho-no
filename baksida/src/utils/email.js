// Keep in sync with backend/app/utils/email.js.
const EMAIL = /^[^\s@,;:<>()[\]"\\]+@[\p{L}\p{N}.-]+\.[\p{L}\p{N}-]{2,}$/u;

export const isValidEmail = email =>
  typeof email === 'string' && email.length <= 50 && EMAIL.test(email);
