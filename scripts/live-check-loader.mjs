// Node 22.12+ harness-only loader. Production keeps Next's server-only guard.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = new URL('../', import.meta.url).href;
const emptyMarker = 'data:text/javascript,export%20%7B%7D';

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'server-only' && context.parentURL?.startsWith(root)) {
    return { url: emptyMarker, shortCircuit: true };
  }
  if (specifier.startsWith('.') && context.parentURL?.startsWith(root) && !/\.[a-z]+$/i.test(specifier)) {
    return nextResolve(`${specifier}.ts`, context);
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith(root) && url.endsWith('.ts')) {
    const source = await readFile(new URL(url), 'utf8');
    const result = ts.transpileModule(source, {
      fileName: fileURLToPath(url),
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, esModuleInterop: true },
    });
    return { format: 'module', source: result.outputText, shortCircuit: true };
  }
  return nextLoad(url, context);
}
