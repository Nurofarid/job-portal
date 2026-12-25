// Small helpers to check request input before it reaches the database.
import { HttpError } from './errors.js';

export function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw new HttpError(400, `Please fill in: ${missing.join(', ')}.`);
}

export const clean = (value) => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
};

export function toInt(value, name, { min, max, optional = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return null;
    throw new HttpError(400, `${name} is required.`);
  }
  const n = Number(value);
  if (!Number.isInteger(n)) throw new HttpError(400, `${name} must be a whole number.`);
  if (min !== undefined && n < min) throw new HttpError(400, `${name} must be at least ${min}.`);
  if (max !== undefined && n > max) throw new HttpError(400, `${name} must be at most ${max}.`);
  return n;
}

export function toNumber(value, name) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new HttpError(400, `${name} must be a positive number.`);
  return n;
}

export function oneOf(value, allowed, name, fallback) {
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback;
    throw new HttpError(400, `${name} is required.`);
  }
  if (!allowed.includes(value)) throw new HttpError(400, `${name} must be one of: ${allowed.join(', ')}.`);
  return value;
}

export function toIdList(value, name) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new HttpError(400, `${name} must be a list.`);
  const ids = value.map((v) => Number(v));
  if (ids.some((n) => !Number.isInteger(n) || n <= 0)) throw new HttpError(400, `${name} contains an invalid id.`);
  return [...new Set(ids)];
}

export function checkEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new HttpError(400, 'Please enter a valid email address.');
  return e;
}

export function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 6) {
    throw new HttpError(400, 'Password must be at least 6 characters.');
  }
  return password;
}
