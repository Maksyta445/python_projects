// ============ УТИЛИТЫ ============
const fmt = (x, p = 6) => {
  if (!isFinite(x)) return String(x);
  if (Number.isInteger(x)) return String(x);
  return Number(x.toPrecision(p)).toString();
};
const val = (id) => {
  const el = document.getElementById(id);
  if(!el) throw new Error('Поле не найдено: ' + id);
  const v = parseFloat(el.value.replace(',', '.'));
  if (isNaN(v)) throw new Error('Введите число в поле');
  return v;
};
const showOut = (id, text) => {
  const el = document.getElementById(id);
  if(el) el.textContent = text;
};

// Универсальный запуск: вычисляет, показывает и скроллит к ответу
const run = (fn, outId) => {
  try {
    const res = fn();
    if (outId && res) {
      showOut(outId, res);
      document.getElementById(outId).scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  } catch (e) {
    alert('Ошибка: ' + e.message);
  }
};

// ============ ВКЛАДКИ ============
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

// ============ КАЛЬКУЛЯТОР ============
const exprInput = document.getElementById('expr');
const calcResult = document.getElementById('calcResult');

document.querySelectorAll('.keys button').forEach(b => {
  b.addEventListener('click', () => {
    const k = b.dataset.k;
    if (k === 'C') { exprInput.value = ''; calcResult.textContent = 'Результат:'; return; }
    if (k === '⌫') { exprInput.value = exprInput.value.slice(0, -1); return; }
    if (k === '=') { evaluate(); return; }
    exprInput.value += k;
  });
});
exprInput.addEventListener('keydown', e => { if (e.key === 'Enter') evaluate(); });

function evaluate() {
  try {
    const result = safeEval(exprInput.value);
    calcResult.textContent = '= ' + fmt(result, 10);
  } catch (e) {
    calcResult.textContent = 'Ошибка';
    alert('Не удалось вычислить: ' + e.message);
  }
}

function safeEval(raw) {
  let expr = raw.replace(/\^/g, '**').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'Math.PI');
  expr = expr.replace(/(?<![a-zA-Z])e(?![a-zA-Z])/g, 'Math.E');
  expr = expr.replace(/(\d+(?:\.\d+)?)!/g, 'fact($1)');
  const funcs = {
    sin: x => Math.sin(x * Math.PI / 180), cos: x => Math.cos(x * Math.PI / 180),
    tan: x => Math.tan(x * Math.PI / 180), asin: x => Math.asin(x) * 180 / Math.PI,
    acos: x => Math.acos(x) * 180 / Math.PI, atan: x => Math.atan(x) * 180 / Math.PI,
    sqrt: Math.sqrt, log: Math.log10, ln: Math.log, abs: Math.abs, exp: Math.exp,
    fact: n => { n = Math.round(n); if (n < 0) throw new Error('Факториал < 0'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }
  };
  let js = expr;
  for (const name in funcs) js = js.replace(new RegExp('\\b' + name + '\\b', 'g'), 'F_' + name);
  const scope = {}; for (const name in funcs) scope['F_' + name] = funcs[name];
  const fn = new Function(...Object.keys(scope), `"use strict"; return (${js});`);
  return fn(...Object.values(scope));
}

// ============ ДРОБИ ============
const calcFrac = (op) => {
  try {
    let a = val('f_a'), b = val('f_b'), c = val('f_c'), d = val('f_d');
    if (b === 0 || d === 0) throw new Error('Знаменатель не может быть 0');
    let num, den;
    if (op === '+') { num = a*d + c*b; den = b*d; }
    else if (op === '-') { num = a*d - c*b; den = b*d; }
    else if (op === '*') { num = a*c; den = b*d; }
    else if (op === '/') { num = a*d; den = b*c; if (den === 0) throw new Error('Деление на 0'); }
    
    const gcd = (x, y) => y ? gcd(y, x % y) : Math.abs(x);
    const g = gcd(num, den);
    num /= g; den /= g;
    
    const res = den === 1 ? `${num}` : `${num}/${den}`;
    const dec = fmt(num / den);
    showOut('fracOut', `Результат: ${res}\nВ десятичной: ${dec}`);
    document.getElementById('fracOut').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) { alert('Ошибка: ' + e.message); }
};

// ============ АЛГЕБРА ============
const solveLin = () => {
  const a = val('la'), b = val('lb');
  return `${fmt(a)}x + ${fmt(b)} = 0\n` + (a === 0 ? (b === 0 ? 'Бесконечно много' : 'Нет корней') : `x = ${fmt(-b / a)}`);
};
const solveQuad = () => {
  const a = val('qa'), b = val('qb'), c = val('qc');
  if (a === 0) return solveLin();
  const D = b*b - 4*a*c;
  let out = `${fmt(a)}x² + ${fmt(b)}x + ${fmt(c)} = 0\nD = ${fmt(D)}\n`;
  if (D > 0) out += `x₁ = ${fmt((-b + Math.sqrt(D))/(2*a))}\nx₂ = ${fmt((-b - Math.sqrt(D))/(2*a))}`;
  else if (D === 0) out += `x = ${fmt(-b/(2*a))}`;
  else out += 'Действительных корней нет';
  return out;
};
const solveSys = () => {
  const [a1, b1, c1, a2, b2, c2] = ['sa1','sb1','sc1','sa2','sb2','sc2'].map(val);
  const D = a1*b2 - a2*b1;
  if (D === 0) return 'D = 0 — единственного решения нет';
  return `x = ${fmt((c1*b2 - c2*b1)/D)}\ny = ${fmt((a1*c2 - a2*c1)/D)}`;
};
const solveAP = () => {
  const a1 = val('prog1'), d = val('progD'), n = Math.round(val('progN'));
  const an = a1 + d*(n-1);
  return `aₙ = ${fmt(an)}\nSₙ = ${fmt(n*(a1+an)/2)}`;
};
const solveGP = () => {
  const b1 = val('prog1'), q = val('progD'), n = Math.round(val('progN'));
  const bn = b1 * Math.pow(q, n-1);
  const s = q === 1 ? b1*n : b1*(Math.pow(q, n)-1)/(q-1);
  return `bₙ = ${fmt(bn)}\nSₙ = ${fmt(s)}`;
};
const solveLog = () => {
  const a = val('log_a'), b = val('log_b');
  if (a <= 0 || a === 1 || b <= 0) throw new Error('Некорректные данные для логарифма');
  return `log_${a}(${b}) = ${fmt(Math.log(b) / Math.log(a))}`;
};

// ============ ГЕОМЕТРИЯ ============
const triArea = () => `S = ${fmt(val('tra') * val('trh') / 2)}`;
const heron = () => {
  const a = val('hea'), b = val('heb'), c = val('hec');
  const p = (a+b+c)/2;
  const v = p*(p-a)*(p-b)*(p-c);
  if (v < 0) throw new Error('Треугольника не существует');
  return `S = ${fmt(Math.sqrt(v))}`;
};
const pythagoras = () => `c = ${fmt(Math.hypot(val('pyth_a'), val('pyth_b')))}`;
const circleCalc = () => {
  const r = val('cr');
  return `Длина: ${fmt(2*Math.PI*r)}\nПлощадь: ${fmt(Math.PI*r*r)}`;
};
const trapezoid = () => `S = ${fmt((val('trap_a')+val('trap_b'))/2*val('trap_h'))}`;
const ballVolume = () => `V = ${fmt(4/3 * Math.PI * Math.pow(val('ball_r'), 3))}`;
const distance = () => {
  const x1=val('dx1'), y1=val('dy1'), x2=val('dx2'), y2=val('dy2');
  return `d = ${fmt(Math.hypot(x2-x1, y2-y1))}`;
};
const vectorCalc = () => {
  const x1=val('v1x'), y1=val('v1y'), x2=val('v2x'), y2=val('v2y');
  return `|v₁| = ${fmt(Math.hypot(x1, y1))}\n|v₂| = ${fmt(Math.hypot(x2, y2))}\nСкалярное = ${fmt(x1*x2 + y1*y2)}`;
};

// ============ ТРИГОНОМЕТРИЯ ============
const trigVals = () => {
  const rad = val('angle') * Math.PI / 180;
  return `sin = ${fmt(Math.sin(rad))}\ncos = ${fmt(Math.cos(rad))}\ntg = ${fmt(Math.tan(rad))}`;
};
const lawCos = () => {
  const a=val('coa'), b=val('cob'), g=val('cog');
  return `c = ${fmt(Math.sqrt(a*a + b*b - 2*a*b*Math.cos(g*Math.PI/180)))}`;
};
const lawSin = () => {
  const a=val('sia'), al=val('sial'), be=val('sibe');
  return `b = ${fmt(a * Math.sin(be*Math.PI/180) / Math.sin(al*Math.PI/180))}`;
};
const trigIdentity = () => {
  const s = val('t_sin');
  if (Math.abs(s) > 1) throw new Error('sin α не может быть больше 1');
  const c = Math.sqrt(1 - s*s);
  return `sin = ${s}\ncos = ±${fmt(c)}\ntg = ±${fmt(s/c)}`;
};

// ============ ВЕРОЯТНОСТЬ ============
const probability = () => {
  const n = val('prob_n'), m = val('prob_m');
  if (n === 0) throw new Error('n ≠ 0');
  return `P = ${fmt(m/n)}`;
};

// ============ ЧИСЛА ============
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
const gcdLcm = () => {
  const a = Math.round(val('na')), b = Math.round(val('nb'));
  const g = gcd(a, b);
  return `НОД = ${g}\nНОК = ${g ? Math.abs(a*b)/g : 0}`;
};
const factorize = () => {
  let n = Math.abs(Math.round(val('nn')));
  const orig = n;
  if (n < 2) return `${orig} = ${orig}`;
  const parts = [];
  for (let d = 2; d * d <= n; d++) { while (n % d === 0) { parts.push(d); n /= d; } }
  if (n > 1) parts.push(n);
  return `${orig} = ${parts.join(' × ')}`;
};
const percentOf = () => `${fmt(val('pa') * val('pp') / 100)}`;
const proportion = () => {
  const a = val('pra'), b = val('prb'), c = val('prc');
  if (a === 0) throw new Error('a ≠ 0');
  return `x = ${fmt(b*c/a)}`;
};
const discount = () => {
  const p = val('dp'), pct = val('dpct');
  return `Скидка = ${fmt(p*pct/100)}\nНовая = ${fmt(p*(1-pct/100))}`;
};

// ============ ФИЗИКА ============
const speedCalc = () => {
  const t = val('pht');
  if (t === 0) throw new Error('t ≠ 0');
  return `v = ${fmt(val('phs') / t)}`;
};
const densityCalc = () => {
  const V = val('phV');
  if (V === 0) throw new Error('V ≠ 0');
  return `ρ = ${fmt(val('phm') / V)}`;
};
const ohmCalc = () => {
  const U = val('phU');
  const I = document.getElementById('phI').value.trim();
  const R = document.getElementById('phR').value.trim();
  if (I) return `R = ${fmt(U / parseFloat(I))} Ом`;
  else if (R) return `I = ${fmt(U / parseFloat(R))} А`;
  else throw new Error('Задайте I или R');
};
const newtonCalc = () => `F = ${fmt(val('phfm') * val('phfa'))} Н`;
const kineticCalc = () => `Eₖ = ${fmt(0.5 * val('phkm') * Math.pow(val('phkv'), 2))} Дж`;
const potentialCalc = () => `Eₚ = ${fmt(val('phpm') * 9.8 * val('phph'))} Дж`;

// ============ ГРАФИК ============
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

function evalFx(expr, x) {
  const js = expr.replace(/\^/g, '**').replace(/π/g, 'Math.PI').replace(/\bx\b/g, '(x)');
  const funcs = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, log: Math.log10, ln: Math.log, abs: Math.abs, exp: Math.exp };
  let code = js;
  for (const n in funcs) code = code.replace(new RegExp('\\b' + n + '\\b', 'g'), 'Math.' + n);
  const fn = new Function('x', `"use strict"; return (${code});`);
  return fn(x);
}

const drawGraph = () => {
  const expr = document.getElementById('fx').value || 'sin(x)';
  const x0 = parseFloat(document.getElementById('gx0').value);
  const x1 = parseFloat(document.getElementById('gx1').value);
  if (!(x1 > x0)) throw new Error('x «до» должно быть больше «от»');

  const W = canvas.width, H = canvas.height, m = 40;
  ctx.clearRect(0, 0, W, H);

  const N = 600;
  const pts = [];
  let ymin = Infinity, ymax = -Infinity;
  for (let i = 0; i <= N; i++) {
    const x = x0 + (x1 - x0) * i / N;
    try {
      const y = evalFx(expr, x);
      if (!isFinite(y)) continue;
      pts.push({ x, y });
      if (y < ymin) ymin = y;
      if (y > ymax) ymax = y;
    } catch { /* skip */ }
  }
  if (!pts.length) throw new Error('Не удалось построить график');
  if (ymin === ymax) { ymin -= 1; ymax += 1; }
  const pad = (ymax - ymin) * 0.1;
  ymin -= pad; ymax += pad;

  const tx = x => m + (x - x0) / (x1 - x0) * (W - 2 * m);
  const ty = y => H - m - (y - ymin) / (ymax - ymin) * (H - 2 * m);

  ctx.strokeStyle = '#90caf9'; ctx.lineWidth = 1.5;
  if (ymin <= 0 && ymax >= 0) { ctx.beginPath(); ctx.moveTo(m, ty(0)); ctx.lineTo(W - m, ty(0)); ctx.stroke(); }
  if (x0 <= 0 && x1 >= 0) { ctx.beginPath(); ctx.moveTo(tx(0), m); ctx.lineTo(tx(0), H - m); ctx.stroke(); }

  ctx.strokeStyle = '#1e88e5'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  let started = false;
  for (const p of pts) {
    const X = tx(p.x), Y = ty(p.y);
    if (!started) { ctx.moveTo(X, Y); started = true; }
    else ctx.lineTo(X, Y);
  }
  ctx.stroke();

  ctx.fillStyle = '#0d47a1';
  ctx.font = 'bold 16px Consolas, monospace';
  ctx.fillText('y = ' + expr, m + 6, 24);
};

window.addEventListener('load', () => {
  if(document.getElementById('canvas')) drawGraph();
});