import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

export function loadTypescript(filename, globals = {}) {
  const cache = new Map();
  function load(file) {
    file = path.resolve(file);
    if (cache.has(file)) return cache.get(file).exports;
    const source = fs.readFileSync(file, 'utf8');
    // The test VM runs CommonJS without Vite's import.meta.env replacement.
    const { outputText } = ts.transpileModule(source.replaceAll('import.meta.env', 'importMetaEnv').replaceAll('import.meta.url', JSON.stringify(pathToFileURL(file).href)), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
    });
    const module = { exports: {} };
    cache.set(file, module);
    const context = vm.createContext({ console, Date, DOMException, importMetaEnv: {}, ...globals });
    const wrapper = vm.runInContext(`(function(exports, require, module) { ${outputText}\n})`, context, { filename: file });
    const require = createRequire(file);
    wrapper(module.exports, (specifier) => specifier.startsWith('.')
      ? load(path.resolve(path.dirname(file), `${specifier}.ts`))
      : require(specifier), module);
    return module.exports;
  }
  return load(filename);
}
