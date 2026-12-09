// Saves small pieces of state in the browser. Storage can be missing or
// refuse writes (private mode, embedded frames), so every call is guarded and
// the app keeps working from memory for the rest of the visit.

const PREFIX = 'addadi.v1.';
const memory = new Map();

export const store = {
  get(key, fallback) {
    try {
      const raw = window.localStorage.getItem(PREFIX + key);
      if (raw != null) return JSON.parse(raw);
    } catch (_) {
      // fall through to memory
    }
    return memory.has(key) ? memory.get(key) : fallback;
  },

  set(key, value) {
    memory.set(key, value);
    try {
      window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (_) {
      // kept in memory only
    }
  },
};
