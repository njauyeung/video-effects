// What the editor runs in. Two hosts give it files, commands and a model: the Claude app, and engine/editor.mjs, which runs it in any browser.
// Everything else asks here, so nothing outside this file depends on one company's app. A host is an object with use(name), which resolves
// to a module or null: desktop (files and commands), sample (the model), dictation, db, mcp, downloads.
const h = window.editorHost || window.claude;
export const hosted = !!h?.use, local = !!window.editorHost, use = async n => hosted ? h.use(n) : null;
export const NAME = local ? 'Assistant' : 'Claude';
