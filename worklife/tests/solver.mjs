// Construye la respuesta correcta (o una errónea) para cualquier ejercicio. Útil para tests.
export function solve(ex, { wrong = false } = {}) {
  switch (ex.format) {
    case 'journal': {
      const lines = ex.solution.lines.map((l) => ({ account: l.accounts[0], debit: l.side === 'D' ? l.amount : '', credit: l.side === 'H' ? l.amount : '' }));
      if (wrong) lines[0].debit = lines[0].debit ? lines[0].debit + 10 : ''; 
      return { lines };
    }
    case 'form': { const a = {}; ex.fields.forEach((f) => { a[f.id] = f.kind === 'number' ? (wrong ? f.answer + 5 : f.answer) : f.kind === 'select' ? (f.answers || [f.answer])[0] : 'x'; }); return a; }
    case 'audit': return { flags: wrong ? [] : Object.keys(ex.solution.errorFields), action: ex.solution.action.options.reduce((a, b) => (a.score >= b.score ? a : b)).id };
    case 'reconcile': return { status: { ...ex.solution.status }, balance: wrong ? 0 : ex.solution.balance.answer };
    case 'classify': { const a = {}; ex.items.forEach((i) => { a[i.id] = ex.solution[i.id].accept[0]; }); if (wrong) a[ex.items[0].id] = 'zzz'; return a; }
    case 'order': { const ids = ex.items.map((i) => i.id); const cons = ex.solution.constraints; const ord = ids.slice().sort((a, b) => cons.filter((c) => c.before === a).length - cons.filter((c) => c.before === b).length).reverse(); return { order: wrong ? ord.reverse() : ord }; }
    case 'select': return { selected: wrong ? ex.items.map((i) => i.id) : (ex.solution.mustInclude || []).map((m) => m.id).concat(ex.solution.niceToHave || []) };
    case 'compose': return { text: wrong ? 'ok' : 'Buenos días:\n\n' + ex.rubric.elements.map((e) => e.patterns[0].replace(/[\\.?*]/g, '')).join(' ') + ' Les escribo en relación con este asunto, con todos los datos necesarios para que puedan revisarlo y quedamos a la espera de su respuesta antes del viernes. Gracias de antemano por su colaboración y quedo a su disposición para cualquier duda que tengan sobre la documentación enviada hoy.\n\nUn saludo cordial.' };
    case 'decision': return { choice: (wrong ? ex.options.reduce((a, b) => (a.score <= b.score ? a : b)) : ex.options.reduce((a, b) => (a.score >= b.score ? a : b))).id };
  }
}
