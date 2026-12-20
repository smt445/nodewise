// ============================================================
//  Progress export / import
//  Lets a learner download their progress as a JSON file and load it
//  again in another browser. No account, no server: the file is the backup.
//
//  YOUR FEATURE. The shape below is fixed; the two function bodies are yours.
//  Run `npm test`: test/progress-io.test.js describes the expected behaviour.
//  Those tests are marked "todo" until you remove the TODO flag in that file.
// ============================================================
(function (root) {
  'use strict';

  // Every key the site writes to localStorage starts with this.
  const PREFIX = 'nodewise:';
  // Written into every export, checked on import.
  const FORMAT = 'nodewise-progress';
  const VERSION = 1;
  // Keys that describe a running session, not progress. Never exported.
  const SESSION_KEYS = ['exam', 'examStart'];
  // Refuse files larger than this many characters.
  const MAX_CHARS = 5 * 1024 * 1024;

  /**
   * Build the export file's text.
   * @param {Storage} storage  window.localStorage in the browser, a fake in tests
   * @param {Date} [now]       injected so tests can fix the timestamp
   * @returns {string} JSON text:
   *   { "format": FORMAT, "version": VERSION, "exportedAt": ISO string,
   *     "items": { "<key without PREFIX>": "<raw stored string>", ... } }
   */
  function exportProgress(storage, now = new Date()) {
    // TODO: walk storage.length / storage.key(i); keep only PREFIX keys that are not session keys
    throw new Error('exportProgress is not written yet');
  }

  /**
   * Load an export file's text into storage.
   * @param {Storage} storage
   * @param {string} text           the file's contents
   * @param {{mode?: 'merge'|'replace'}} [opts]
   *   merge (default): keep what is there; for a "q:<id>" record keep whichever has the larger "at"
   *   replace: remove every PREFIX key first, then write the file's items
   * @returns {{ imported: number, skipped: number }}
   * @throws {Error} with a message a learner can read, when the file is not a usable export
   */
  function importProgress(storage, text, opts = {}) {
    // TODO: size check, JSON.parse, format/version check, per-item validation, merge rules
    throw new Error('importProgress is not written yet');
  }

  const api = { PREFIX, FORMAT, VERSION, SESSION_KEYS, MAX_CHARS, exportProgress, importProgress };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ProgressIO = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
