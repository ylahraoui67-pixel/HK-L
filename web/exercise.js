// Parse a small numeric subset of C expressions. No evaluation of JavaScript or user programs.
function evaluate(source, variables, integer) {
  if (source.length > 180) throw Error('Keep the expression at or below 180 characters.');
  const tokens = source.match(/(?:\d+\.?\d*|\.\d+)|[a-zA-Z_]\w*|>=|<=|==|!=|\S/g) || [];
  let pos = 0;
  const eat = symbol => tokens[pos] === symbol && ++pos;
  function atom(active) {
    if (eat('-')) return -atom(active);
    if (eat('+')) return atom(active);
    if (eat('(')) {
      const n = ternary(active);
      if (!eat(')')) throw Error('Close the parentheses.');
      return n;
    }
    const t=tokens[pos++];
    if (Object.hasOwn(variables,t)) return variables[t];
    if (Number.isFinite(Number(t)) && (!integer || !t.includes('.'))) return Number(t);
    throw Error('Use the parameters and numbers shown in the function.');
  }
  const operators = [
    {'*':(a,b)=>a*b, '/':(a,b)=>integer ? Math.trunc(a/b) : a/b},
    {'+':(a,b)=>a+b, '-':(a,b)=>a-b},
    {'>':(a,b)=>a>b, '<':(a,b)=>a<b, '>=':(a,b)=>a>=b, '<=':(a,b)=>a<=b},
    {'==':(a,b)=>a===b, '!=':(a,b)=>a!==b}
  ];
  function binary(level, active) {
    if (level<0) return atom(active);
    let n=binary(level-1,active);
    const ops=operators[level];
    while (Object.hasOwn(ops,tokens[pos])) {
      const op=ops[tokens[pos++]];
      const right=binary(level-1,active);
      if (active) n=Number(op(n,right));
      if (!Number.isFinite(n)) throw Error('Check for division by zero.');
    }
    return n;
  }
  function ternary(active = true) {
    const condition=binary(operators.length-1,active);
    if (!eat('?')) return condition;
    const yes=ternary(active && !!condition);
    if (!eat(':')) throw Error('Use ? followed by : for the two choices.');
    const no=ternary(active && !condition);
    return condition ? yes : no;
  }
  const result=ternary();
  if(pos!==tokens.length) throw Error('Enter only the missing expression.');
  return result;
}
