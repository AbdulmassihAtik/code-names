// A small lexer for literal-reference checks, not a JavaScript interpreter.
// Strings, comments and regular expressions must not look like executable calls.
export function sourceTokens(source) {
  const tokens = [];
  let at = 0;
  const push = (kind, value) => tokens.push({kind, value});
  const expressionStart = new Set(['(', '[', '{', '=', ':', ',', ';', '!', '?', '&&', '||', '??', '=>', 'return', 'throw', 'case']);

  function scan(interpolation = false) {
    let braces = 0;
    while (at < source.length) {
      const char = source[at];
      if (/\s/.test(char)) { at++; continue; }
      if (source.startsWith('//', at)) {
        while (at < source.length && source[at] !== '\n') at++;
        continue;
      }
      if (source.startsWith('/*', at)) {
        const end = source.indexOf('*/', at + 2);
        at = end < 0 ? source.length : end + 2;
        continue;
      }
      if (char === '"' || char === "'") {
        const start = ++at;
        while (at < source.length && source[at] !== char) at += source[at] === '\\' ? 2 : 1;
        const raw = source.slice(start, at++);
        const value = raw.replace(/\\(u\{[\da-f]+\}|u[\da-f]{4}|x[\da-f]{2}|\r?\n|.)/gi, (_, escape) => {
          if (escape.startsWith('u{')) return String.fromCodePoint(parseInt(escape.slice(2, -1), 16));
          if (/^[ux][\da-f]+$/i.test(escape)) return String.fromCodePoint(parseInt(escape.slice(1), 16));
          return ({n: '\n', r: '\r', t: '\t', '\n': '', '\r\n': ''})[escape] ?? escape;
        });
        push('string', value);
        continue;
      }
      if (char === '`') {
        push('template', '`'); at++;
        while (at < source.length && source[at] !== '`') {
          if (source[at] === '\\') at += 2;
          else if (source.startsWith('${', at)) { at += 2; scan(true); }
          else at++;
        }
        at++; continue;
      }
      if (char === '/' && (!tokens.length || expressionStart.has(tokens.at(-1).value))) {
        at++; let characterClass = false;
        while (at < source.length) {
          const current = source[at++];
          if (current === '\\') at++;
          else if (current === '[') characterClass = true;
          else if (current === ']') characterClass = false;
          else if (current === '/' && !characterClass) break;
        }
        while (/[a-z]/i.test(source[at] ?? '') && at < source.length) at++;
        push('regex', ''); continue;
      }
      if (/[\w$]/.test(char)) {
        const start = at++;
        while (at < source.length && /[\w$]/.test(source[at])) at++;
        push('word', source.slice(start, at)); continue;
      }
      if (interpolation && char === '}' && braces === 0) { at++; return; }
      if (char === '{') braces++;
      if (char === '}') braces--;
      const pair = source.slice(at, at + 2);
      if (['?.', '=>', '&&', '||', '??'].includes(pair)) { push('punctuation', pair); at += 2; }
      else { push('punctuation', char); at++; }
    }
  }
  scan();
  return tokens;
}
