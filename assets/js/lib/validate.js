// Form validation rules. Each rule is a function (value, allValues) => message,
// returning '' when the value is fine. Pure functions, tested in Node.

const text = (value) => (value === undefined || value === null ? '' : String(value));

export function isEmail(value) {
  // Practical check: one @, no spaces, a dot in the domain, no dot at either end.
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(text(value).trim());
}

export function isUrl(value) {
  try {
    const url = new URL(text(value).trim());
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.includes('.');
  } catch {
    return false;
  }
}

export const rules = {
  required: (message) => (value) => {
    if (typeof value === 'boolean') return value ? '' : message;
    return text(value).trim() ? '' : message;
  },
  email: (message) => (value) => (!text(value).trim() || isEmail(value) ? '' : message),
  url: (message) => (value) => (!text(value).trim() || isUrl(value) ? '' : message),
  minLength: (min, message) => (value) => (!text(value) || text(value).trim().length >= min ? '' : message),
  maxLength: (max, message) => (value) => (text(value).length <= max ? '' : message),
  pattern: (regex, message) => (value) => (!text(value) || regex.test(text(value)) ? '' : message),
  matches: (field, message) => (value, values = {}) => (text(value) === text(values[field]) ? '' : message),
  strongPassword: (message) => (value) => (!text(value) || passwordStrength(value).score >= 3 ? '' : message),
};

export function validateField(value, fieldRules = [], values = {}) {
  for (const rule of fieldRules) {
    const message = rule(value, values);
    if (message) return message;
  }
  return '';
}

// Returns { valid, errors } where errors only has keys for fields that failed,
// in the order the schema lists them (so the first error is the first field).
export function validateForm(values, schema) {
  const errors = {};
  for (const [name, fieldRules] of Object.entries(schema)) {
    const message = validateField(values[name], fieldRules, values);
    if (message) errors[name] = message;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

// Password strength from 0 (very weak) to 4 (strong), based on length and
// character variety, with a penalty for very common patterns.
export function passwordStrength(password) {
  const value = text(password);
  if (!value) return { score: 0, label: 'Empty' };
  let score = 0;
  if (value.length >= 8) score++;
  if (value.length >= 12) score++;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(value)).length;
  if (kinds >= 3) score++;
  if (kinds === 4 && value.length >= 10) score++;
  if (/^(password|qwerty|letmein|admin|welcome)/i.test(value) || /(.)\1{3,}/.test(value) || /^(?:0123|1234|abcd)/i.test(value)) {
    score = Math.min(score, 1);
  }
  if (value.length < 8) score = Math.min(score, 1);
  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];
  return { score, label: labels[score] };
}
