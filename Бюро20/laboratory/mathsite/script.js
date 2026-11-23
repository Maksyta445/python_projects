// ============ ТЕМА ============
function toggleTheme() {
  document.body.classList.toggle('dark-theme');
  const isDark = document.body.classList.contains('dark-theme');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
}
if (localStorage.getItem('theme') === 'dark') {
  document.body.classList.add('dark-theme');
}

// ============ КОПИРОВАНИЕ ============
function copyToClipboard(id) {
  const text = document.getElementById(id).textContent;
  navigator.clipboard.writeText(text).then(() => {
    alert('Результат скопирован в буфер обмена!');
  }).catch(err => {
    alert('Ошибка копирования: ' + err);
  });
}

// ============ УМНАЯ КЛАВИАТУРА ============
function insertEq(str) {
  const input = document.getElementById('eq_input');
  input.value += str;
  input.focus();
}

// ============ УТИЛИТЫ ============
const fmt = (x, p = 6) => {
  if (!isFinite(x)) return String(x);
  if (Number.isInteger(x)) return String(x);
  let rounded = Number(x.toFixed(4));
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded);
};
const val = (id) => {
  const el = document.getElementById(id);
  if(!el) throw new Error('Поле не найдено: ' + id);
  const v = parseFloat(el.value.replace(',', '.'));
  if (isNaN(v)) throw new Error('Введите число в поле ' + id);
  return v;
};
const showOut = (id, text) => {
  const el = document.getElementById(id);
  if(el) el.textContent = text;
};
const run = (fn, outId) => {
  try {
    const res = fn();
    if (outId && res) {
      showOut(outId, res);
      document.getElementById(outId).scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  } catch (e) { alert('Ошибка: ' + e.message); }
};

// ============ ГЕНЕРАЦИЯ СПРАВОЧНИКА ============
function renderFormulas() {
  const grid = document.getElementById('formula_grid');
  if (!grid) return;
  grid.innerHTML = '';
  formulasDB.forEach(item => {
    const card = document.createElement('div');
    card.className = 'card formula-card';
    card.innerHTML = `<h3>${item.title}</h3><div class="formula-text">${item.text}</div>`;
    grid.appendChild(card);
  });
}
function filterFormulas() {
  const query = document.getElementById('formula_search').value.toLowerCase().trim();
  const cards = document.querySelectorAll('.formula-card');
  const noResults = document.getElementById('noResults');
  let found = 0;
  cards.forEach(card => {
    const text = card.innerText.toLowerCase();
    if (text.includes(query)) { card.style.display = 'flex'; found++; }
    else { card.style.display = 'none'; }
  });
  if (noResults) noResults.style.display = (found === 0 && query !== '') ? 'block' : 'none';
}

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
    if (k === '=') {
      try { calcResult.textContent = '= ' + fmt(safeEval(exprInput.value), 10); }
      catch (e) { alert('Ошибка: ' + e.message); }
      return;
    }
    exprInput.value += k;
  });
});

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

// ============ РЕШАТЕЛЬ УРАВНЕНИЙ ============
const solveEquationSteps = () => {
  let eq = document.getElementById('eq_input').value.replace(/\s+/g, '').replace(/,/g, '.').toLowerCase();
  if (!eq.includes('=')) throw new Error('Нет знака =');
  
  let [left, right] = eq.split('=');
  
  const preprocess = (str) => str.replace(/(\d+)\/(\d+)/g, (match, p1, p2) => (parseFloat(p1) / parseFloat(p2)).toString());
  left = preprocess(left); right = preprocess(right);

  const getCoefs = (str) => {
    let a = 0, c = 0;
    let match;
    const rx2 = /([+-]?\d*\.?\d*)x\^2/g;
    while ((match = rx2.exec(str)) !== null) {
      let coef = match[1];
      if (coef === '' || coef === '+') coef = 1; else if (coef === '-') coef = -1; else coef = parseFloat(coef);
      a += coef;
    }
    let rest = str.replace(/([+-]?\d*\.?\d*)x\^2/g, '');
    const rx1 = /([+-]?\d*\.?\d*)x(?!\^)/g;
    while ((match = rx1.exec(rest)) !== null) {
      let coef = match[1];
      if (coef === '' || coef === '+') coef = 1; else if (coef === '-') coef = -1; else coef = parseFloat(coef);
      c += coef; 
    }
    rest = rest.replace(/([+-]?\d*\.?\d*)x(?!\^)/g, '');
    let b = 0;
    const rx0 = /([+-]?\d*\.?\d+)/g;
    while ((match = rx0.exec(rest)) !== null) b += parseFloat(match[1]);
    return { a, b: c, c: b }; 
  };

  let L = getCoefs(left); let R = getCoefs(right);

  const formatPart = (coefX, coefNum, isXOnly) => {
    if (isXOnly) {
      if (coefX === 0) return "0";
      return `${coefX === 1 ? '' : coefX === -1 ? '-' : fmt(coefX)}x`;
    } else {
      if (coefNum === 0) return "0";
      return fmt(coefNum);
    }
  };

  let out = `Исходное уравнение:\n${left} = ${right}\n\n`;

  if (L.a !== 0 || R.a !== 0) {
    let a = L.a - R.a, b = L.b - R.b, c = L.c - R.c;
    out += `1. Перенесём все слагаемые в левую часть:\n${fmt(a)}x² ${b >= 0 ? '+' : '-'} ${fmt(Math.abs(b))}x ${c >= 0 ? '+' : '-'} ${fmt(Math.abs(c))} = 0\n\n`;
    const D = b*b - 4*a*c;
    out += `2. Находим дискриминант:\nD = b² - 4ac = (${b})² - 4·(${a})·(${c}) = ${fmt(D)}\n\n`;
    if (D > 0) out += `3. D > 0, два корня:\nx₁ = (-b + √D) / 2a = ${fmt((-b + Math.sqrt(D))/(2*a))}\nx₂ = (-b - √D) / 2a = ${fmt((-b - Math.sqrt(D))/(2*a))}`;
    else if (D === 0) out += `3. D = 0, один корень:\nx = -b / 2a = ${fmt(-b/(2*a))}`;
    else out += `3. D < 0, действительных корней нет.`;
  } else {
    if (L.b === R.b) {
      out += L.c === R.c ? "Ответ: Бесконечно много решений (x — любое)" : "Ответ: Нет решений (корней нет)";
    } else {
      let step = 1; let xCoef, numVal;
      if (L.b >= R.b) {
        xCoef = L.b - R.b; numVal = R.c - L.c;
        out += `${step++}. Слева x больше. Оставим x слева, а числа перенесём вправо (сменим знаки):\n`;
        out += `${formatPart(L.b, 0, true)} ${R.b !== 0 ? (R.b > 0 ? '- ' + formatPart(Math.abs(R.b), 0, true) : '+ ' + formatPart(Math.abs(R.b), 0, true)) : ''} = ${formatPart(0, R.c, false)} ${L.c !== 0 ? (L.c > 0 ? '- ' + formatPart(0, Math.abs(L.c), false) : '+ ' + formatPart(0, Math.abs(L.c), false)) : ''}\n\n`;
        out += `${step++}. Приведём подобные:\n${xCoef}x = ${fmt(numVal)}\n\n`;
      } else {
        xCoef = R.b - L.b; numVal = L.c - R.c;
        out += `${step++}. Слева x меньше. Перенесём x вправо, а числа влево (сменим знаки):\n`;
        out += `${formatPart(0, L.c, false)} ${R.c !== 0 ? (R.c > 0 ? '- ' + formatPart(0, Math.abs(R.c), false) : '+ ' + formatPart(0, Math.abs(R.c), false)) : ''} = ${formatPart(R.b, 0, true)} ${L.b !== 0 ? (L.b > 0 ? '- ' + formatPart(Math.abs(L.b), 0, true) : '+ ' + formatPart(Math.abs(L.b), 0, true)) : ''}\n\n`;
        out += `${step++}. Приведём подобные:\n${fmt(numVal)} = ${xCoef}x\n\n`;
      }
      out += `${step++}. Разделим обе части на ${xCoef}:\nx = ${fmt(numVal)} / ${xCoef}\nx = ${fmt(numVal / xCoef)}`;
    }
  }
  return out;
};

// ============ 5-6 КЛАСС ============
const percentOfNumber = () => {
  const a = val('pa_a'), b = val('pa_b');
  return `A% от B (${a}% от ${b}):\n${b} · ${a} / 100 = ${fmt(b * a / 100)}`;
};
const percentRatio = () => {
  const a = val('pa_a'), b = val('pa_b');
  if (b === 0) throw new Error('B не может быть 0');
  return `Сколько % составляет A от B:\n(${a} / ${b}) · 100% = ${fmt(a / b * 100)}%`;
};
const percentChange = () => {
  const a = val('pa_a'), b = val('pa_b');
  if (a === 0) throw new Error('A не может быть 0');
  const diff = b - a;
  const p = (diff / a) * 100;
  return `Изменение от A к B:\n(B - A) / A · 100% = (${b} - ${a}) / ${a} · 100%\n= ${fmt(p)}%` + (p > 0 ? " (увеличение)" : " (уменьшение)");
};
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
const proportion = () => {
  const a = val('pra'), b = val('prb'), c = val('prc');
  if (a === 0) throw new Error('a ≠ 0');
  return `x = (b · c) / a = (${b} · ${c}) / ${a} = ${fmt(b*c/a)}`;
};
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
    showOut('priOut', `Результат: ${res}\nВ десятичной: ${fmt(num / den)}`);
    document.getElementById('priOut').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) { alert('Ошибка: ' + e.message); }
};
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);

// ============ АЛГЕБРА ============
const fsu = () => {
  const a = val('fsu_a'), b = val('fsu_b');
  return `(a + b)² = (${a} + ${b})² = ${fmt((a+b)*(a+b))}\n(a - b)² = (${a} - ${b})² = ${fmt((a-b)*(a-b))}\na² - b² = ${a}² - ${b}² = ${fmt(a*a - b*b)}`;
};
const solveLin = () => {
  const a = val('la'), b = val('lb');
  return `${fmt(a)}x + ${fmt(b)} = 0\n` + (a === 0 ? (b === 0 ? 'Бесконечно много' : 'Нет корней') : `${fmt(a)}x = ${-b}\nx = ${fmt(-b / a)}`);
};
const solveQuad = () => {
  const a = val('qa'), b = val('qb'), c = val('qc');
  if (a === 0) return solveLin();
  const D = b*b - 4*a*c;
  let out = `${fmt(a)}x² + ${fmt(b)}x + ${fmt(c)} = 0\nD = (${b})² - 4·(${a})·(${c}) = ${fmt(D)}\n`;
  if (D > 0) out += `x₁ = ${fmt((-b + Math.sqrt(D))/(2*a))}\nx₂ = ${fmt((-b - Math.sqrt(D))/(2*a))}`;
  else if (D === 0) out += `x = ${fmt(-b/(2*a))}`;
  else out += 'Действительных корней нет';
  return out;
};
const solveSys = () => {
  const [a1, b1, c1, a2, b2, c2] = ['sa1','sb1','sc1','sa2','sb2','sc2'].map(val);
  const D = a1*b2 - a2*b1;
  if (D === 0) return 'D = 0 — единственного решения нет';
  return `x = (c₁b₂ - c₂b₁) / D = ${fmt((c1*b2 - c2*b1)/D)}\ny = (a₁c₂ - a₂c₁) / D = ${fmt((a1*c2 - a2*c1)/D)}`;
};
const solveLog = () => {
  const a = val('log_a'), b = val('log_b');
  if (a <= 0 || a === 1 || b <= 0) throw new Error('Некорректные данные');
  return `log_${a}(${b}) = ${fmt(Math.log(b) / Math.log(a))}`;
};

// ============ ГЕОМЕТРИЯ ============
const heron = () => {
  const a = val('hea'), b = val('heb'), c = val('hec');
  const p = (a+b+c)/2;
  const v = p*(p-a)*(p-b)*(p-c);
  if (v < 0) throw new Error('Треугольника не существует');
  return `p = ${fmt(p)}\nS = √(${p}·(${p-a})·(${p-b})·(${p-c})) = ${fmt(Math.sqrt(v))}`;
};
const pythagoras = () => {
  const a = val('pyth_a'), b = val('pyth_b');
  const c = Math.hypot(a, b);
  return `c = √(a²+b²) = √(${a}²+${b}²) = ${fmt(c)}\nα = ${fmt(Math.atan(a/b)*180/Math.PI)}°\nβ = ${fmt(Math.atan(b/a)*180/Math.PI)}°\nS = ${fmt(a*b/2)}`;
};
const circleCalc = () => {
  const r = val('cr');
  const angle = parseFloat(document.getElementById('cr_angle').value) || 0;
  let out = `Длина: C = 2πR = ${fmt(2*Math.PI*r)}\nПлощадь: S = πR² = ${fmt(Math.PI*r*r)}`;
  if (angle > 0) out += `\nДуга: l = πRα/180 = ${fmt(Math.PI*r*angle/180)}\nСектор: S = πR²α/360 = ${fmt(Math.PI*r*r*angle/360)}`;
  return out;
};
const vector2D = () => {
  const x1 = val('v1x'), y1 = val('v1y'), x2 = val('v2x'), y2 = val('v2y');
  const len1 = Math.hypot(x1, y1), len2 = Math.hypot(x2, y2);
  const dot = x1*x2 + y1*y2;
  return `|a| = ${fmt(len1)}\n|b| = ${fmt(len2)}\nСкалярное = ${fmt(dot)}`;
};

// ============ ТРИГОНОМЕТРИЯ ============
const trigVals = () => {
  const rad = val('angle') * Math.PI / 180;
  return `sin = ${fmt(Math.sin(rad))}\ncos = ${fmt(Math.cos(rad))}\ntg = ${fmt(Math.tan(rad))}\nctg = ${fmt(1/Math.tan(rad))}`;
};
const trigIdentity = () => {
  const s = val('t_sin');
  if (Math.abs(s) > 1) throw new Error('sin α не может быть больше 1');
  const c = Math.sqrt(1 - s*s);
  return `sin = ${fmt(s)}\ncos = ±√(1 - sin²) = ±${fmt(c)}\ntg = ±${fmt(s/c)}`;
};
const solveSinEq = () => {
  const a = val('pro_sin_eq');
  if (a < -1 || a > 1) throw new Error('a должно быть от -1 до 1');
  const rad = Math.asin(a);
  return `x₁ = arcsin(${a}) + 360°k = ${fmt(rad * 180/Math.PI)}° + 360°k\nx₂ = 180° - arcsin(${a}) + 360°k = ${fmt(180 - rad * 180/Math.PI)}° + 360°k`;
};

// ============ ФИЗИКА ============
const calcSpeed = () => {
  const s = val('ph_s'), t = val('ph_t');
  if (t === 0) throw new Error('t ≠ 0');
  return `v = S / t = ${s} / ${t} = ${fmt(s/t)} м/с`;
};
const calcDensity = () => {
  const m = val('ph_m'), V = val('ph_V');
  if (V === 0) throw new Error('V ≠ 0');
  return `ρ = m / V = ${m} / ${V} = ${fmt(m/V)} кг/м³`;
};
const calcGravity = () => {
  const m = val('ph_gm');
  return `F = m·g = ${m} · 9.8 = ${fmt(m*9.8)} Н`;
};
const calcPressure = () => {
  const F = val('ph_F'), S = val('ph_S');
  if (S === 0) throw new Error('S ≠ 0');
  return `p = F / S = ${F} / ${S} = ${fmt(F/S)} Па`;
};
const ohmCalc = () => {
  const U = document.getElementById('phU').value;
  const I = document.getElementById('phI').value;
  const R = document.getElementById('phR').value;
  if (U && I) return `R = U/I = ${fmt(U/I)} Ом`;
  if (U && R) return `I = U/R = ${fmt(U/R)} А`;
  if (I && R) return `U = I·R = ${fmt(I*R)} В`;
  throw new Error('Введите 2 значения');
};
const calcAcceleration = () => {
  const v = val('ph_a_v'), v0 = val('ph_a_v0'), t = val('ph_a_t');
  if (t === 0) throw new Error('t ≠ 0');
  return `a = (v - v₀) / t = (${v} - ${v0}) / ${t} = ${fmt((v - v0) / t)} м/с²`;
};
const calcResistors = () => {
  const r1 = val('res_r1'), r2 = val('res_r2');
  return `Последовательное: R = R₁ + R₂ = ${fmt(r1 + r2)} Ом\nПараллельное: R = (R₁·R₂) / (R₁+R₂) = ${fmt((r1*r2)/(r1+r2))} Ом`;
};
const calcTemp = () => {
  const c = val('temp_c');
  return `T = t (°C) + 273 = ${fmt(c + 273)} К`;
};

// ============ ХИМИЯ ============
const atomicMasses = { H:1, He:4, Li:7, Be:9, B:11, C:12, N:14, O:16, F:19, Ne:20, Na:23, Mg:24, Al:27, Si:28, P:31, S:32, Cl:35.5, K:39, Ca:40, Fe:56, Cu:64, Zn:65, Ag:108, Ba:137 };

const calcMolarMass = () => {
  const formula = document.getElementById('chem_formula').value.trim();
  if (!formula) throw new Error('Введите формулу');
  let total = 0;
  const regex = /([A-Z][a-z]?)(\d*)/g;
  let match; let parsedAny = false;
  while ((match = regex.exec(formula)) !== null) {
    const el = match[1]; const count = parseInt(match[2]) || 1;
    if (atomicMasses[el] !== undefined) { total += atomicMasses[el] * count; parsedAny = true; }
    else { throw new Error(`Неизвестный элемент: ${el}`); }
  }
  if (!parsedAny) throw new Error('Не удалось распознать формулу');
  return `M(${formula}) = ${fmt(total)} г/моль`;
};
const calcMassFraction = () => {
  const m_sub = val('chem_m_sub'), m_sol = val('chem_m_sol');
  if (m_sol === 0) throw new Error('m_р-ра ≠ 0');
  return `ω = (m_в-ва / m_р-ра) · 100% = (${m_sub} / ${m_sol}) · 100% = ${fmt(m_sub / m_sol * 100)}%`;
};
const calcMoles = () => {
  const m = val('chem_n_m'), M = val('chem_n_M');
  if (M === 0) throw new Error('M ≠ 0');
  return `n = m / M = ${m} / ${M} = ${fmt(m/M)} моль`;
};
const calcGasVolume = () => {
  const n = val('chem_v_n');
  return `V = n · 22.4 = ${n} · 22.4 = ${fmt(n * 22.4)} л`;
};
const balanceReaction = () => {
  const eq = document.getElementById('chem_balance').value.replace(/\s/g, '');
  if (!eq.includes('=')) throw new Error('Нет знака =');
  let [left, right] = eq.split('=');
  let leftMols = left.split('+');
  let rightMols = right.split('+');

  const parseFormula = (f) => {
    let counts = {};
    const regex = /([A-Z][a-z]?)(\d*)/g;
    let match;
    while ((match = regex.exec(f)) !== null) {
      const el = match[1]; const count = parseInt(match[2]) || 1;
      counts[el] = (counts[el] || 0) + count;
    }
    return counts;
  };

  const leftAtoms = leftMols.map(parseFormula);
  const rightAtoms = rightMols.map(parseFormula);

  for (let a = 1; a <= 10; a++) {
    for (let b = 1; b <= 10; b++) {
      for (let c = 1; c <= 10; c++) {
        for (let d = 1; d <= 10; d++) {
          if (leftAtoms.length === 2 && rightAtoms.length === 1) {
            const testLeft = {};
            for (let k in leftAtoms[0]) testLeft[k] = (testLeft[k] || 0) + leftAtoms[0][k] * a;
            for (let k in leftAtoms[1]) testLeft[k] = (testLeft[k] || 0) + leftAtoms[1][k] * b;

            const testRight = {};
            for (let k in rightAtoms[0]) testRight[k] = (testRight[k] || 0) + rightAtoms[0][k] * c;

            let match = true;
            for (let k in testLeft) if (testLeft[k] !== testRight[k]) match = false;
            for (let k in testRight) if (testLeft[k] !== testRight[k]) match = false;

            if (match && Object.keys(testLeft).length > 0) {
              return `${a === 1 ? '' : a}${leftMols[0]} + ${b === 1 ? '' : b}${leftMols[1]} = ${c === 1 ? '' : c}${rightMols[0]}`;
            }
          }
        }
      }
    }
  }
  return "Не удалось уравнять";
};

// ============ СТАТИСТИКА ============
const parseNums = (id) => {
  const str = document.getElementById(id).value;
  return str.split(',').map(x => parseFloat(x.trim().replace(',', '.'))).filter(x => !isNaN(x));
};
const calcAverage = () => {
  const arr = parseNums('stat_avg');
  if (arr.length === 0) throw new Error('Введите числа');
  const sum = arr.reduce((a, b) => a + b, 0);
  return `Сумма: ${fmt(sum)}\nСреднее: ${fmt(sum / arr.length)}`;
};
const calcMedianMode = () => {
  const arr = parseNums('stat_med');
  if (arr.length === 0) throw new Error('Введите числа');
  arr.sort((a, b) => a - b);
  const mid = Math.floor(arr.length / 2);
  const median = arr.length % 2 !== 0 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
  const counts = {};
  arr.forEach(x => counts[x] = (counts[x] || 0) + 1);
  let mode = arr[0], maxC = 0;
  for (const k in counts) if (counts[k] > maxC) { maxC = counts[k]; mode = k; }
  return `Медиана: ${fmt(median)}\nМода: ${mode}`;
};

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
  if (!(x1 > x0)) throw new Error('x «до» > «от»');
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
    } catch { }
  }
  if (!pts.length) throw new Error('Не удалось построить');
  if (ymin === ymax) { ymin -= 1; ymax += 1; }
  const pad = (ymax - ymin) * 0.1;
  ymin -= pad; ymax += pad;
  const tx = x => m + (x - x0) / (x1 - x0) * (W - 2 * m);
  const ty = y => H - m - (y - ymin) / (ymax - ymin) * (H - 2 * m);
  ctx.strokeStyle = document.body.classList.contains('dark-theme') ? '#475569' : '#90caf9'; ctx.lineWidth = 1.5;
  if (ymin <= 0 && ymax >= 0) { ctx.beginPath(); ctx.moveTo(m, ty(0)); ctx.lineTo(W - m, ty(0)); ctx.stroke(); }
  if (x0 <= 0 && x1 >= 0) { ctx.beginPath(); ctx.moveTo(tx(0), m); ctx.lineTo(tx(0), H - m); ctx.stroke(); }
  ctx.strokeStyle = '#1976d2'; ctx.lineWidth = 3;
  ctx.beginPath();
  let started = false;
  for (const p of pts) {
    const X = tx(p.x), Y = ty(p.y);
    if (!started) { ctx.moveTo(X, Y); started = true; }
    else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  ctx.fillStyle = document.body.classList.contains('dark-theme') ? '#f8fafc' : '#1a237e';
  ctx.font = 'bold 16px Consolas, monospace';
  ctx.fillText('y = ' + expr, m + 6, 24);
};
const analyzeGraph = () => {
  const expr = document.getElementById('fx').value || 'sin(x)';
  const x0 = parseFloat(document.getElementById('gx0').value);
  const x1 = parseFloat(document.getElementById('gx1').value);
  const N = 1000;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const x = x0 + (x1 - x0) * i / N;
    try {
      const y = evalFx(expr, x);
      if (isFinite(y)) pts.push({ x, y });
    } catch { }
  }
  const roots = [];
  for (let i = 0; i < pts.length - 1; i++) {
    if (Math.sign(pts[i].y) !== Math.sign(pts[i+1].y)) {
      const root = pts[i].x - pts[i].y * (pts[i+1].x - pts[i].x) / (pts[i+1].y - pts[i].y);
      roots.push(root);
    }
  }
  const extrema = [];
  for (let i = 1; i < pts.length - 1; i++) {
    if ((pts[i].y > pts[i-1].y && pts[i].y > pts[i+1].y) || (pts[i].y < pts[i-1].y && pts[i].y < pts[i+1].y)) {
      extrema.push({ x: pts[i].x, y: pts[i].y, type: pts[i].y > pts[i-1].y ? 'max' : 'min' });
    }
  }
  let out = "Корни:\n" + (roots.length ? roots.map(r => `  x ≈ ${fmt(r)}`).join('\n') : "  Нет") + "\n\nЭкстремумы:\n";
  out += extrema.length ? extrema.map(e => `  ${e.type}: (${fmt(e.x)}; ${fmt(e.y)})`).join('\n') : "  Нет";
  return out;
};

window.addEventListener('load', () => {
  renderFormulas();
  if(document.getElementById('canvas')) drawGraph();
  const observer = new MutationObserver(() => { if(document.getElementById('canvas')) drawGraph(); });
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
});