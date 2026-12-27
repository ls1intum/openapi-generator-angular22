import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const exports = {};
const compiled = ts.transpile(readFileSync(process.argv[2], 'utf8'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, experimentalDecorators: true });
let request;
const http = { put: (url, body, options) => (request = { body, headers: { ...options?.headers } }) };
const modules = {
    '@angular/core': { inject: () => http, Service: () => (target) => target },
    '@angular/common/http': { HttpClient: class {} },
};
new Function('exports', 'require', compiled)(exports, (name) => modules[name]);
const api = new exports.OutcomeApi();

api.setOutcome('DISMISSED');
assert.deepEqual(request, { body: '"DISMISSED"', headers: { 'Content-Type': 'application/json' } }, 'an enum value goes out as JSON');
api.setTitle('a "quoted" title', { headers: { 'content-type': 'text/plain', 'X-Extra': 'kept' } });
assert.deepEqual(request, { body: '"a \\"quoted\\" title"', headers: { 'X-Extra': 'kept', 'Content-Type': 'application/json' } }, 'a string goes out as JSON, whatever content type the caller passes');
api.setNote('plain');
assert.deepEqual(request, { body: 'plain', headers: {} }, 'a text/plain body stays as it is');
api.setPoints(3);
assert.deepEqual(request, { body: 3, headers: {} }, 'HttpClient turns a number into JSON itself');
