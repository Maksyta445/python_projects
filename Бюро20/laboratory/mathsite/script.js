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

// ============ РЕШАТЕЛЬ УРАВНЕНИЙ (ФИНАЛЬНЫЙ) ============
const solveEquationSteps = () => {
  let eq = document.getElementById('eq_input').value.replace(/\s+/g, '').replace(/,/g, '.').toLowerCase();
  if (!eq.includes('=')) throw new Error('Нет знака =');
  
  let [left, right] = eq.split('=');
  
  // Предобработка дробей вида x/2 -> 0.5x
  const preprocess = (str) => {
    // Ищем шаблон число/число
    let res = str.replace(/(\d+)\/(\d+)/g, (match, p1, p2) => {
      return (parseFloat(p1) / parseFloat(p2)).toString();
    });
    return res;
  };

  left = preprocess(left);
  right = preprocess(right);

  const getCoefs = (str) => {
    let a = 0, c = 0;
    let match;
    // x^2
    const rx2 = /([+-]?\d*\.?\d*)x\^2/g;
    while ((match = rx2.exec(str)) !== null) {
      let coef = match[1];
      if (coef === '' || coef === '+') coef = 1;
      else if (coef === '-') coef = -1;
      else coef = parseFloat(coef);
      a += coef;
    }
    let rest = str.replace(/([+-]?\d*\.?\d*)x\^2/g, '');
    
    // x
    const rx1 = /([+-]?\d*\.?\d*)x(?!\^)/g;
    while ((match = rx1.exec(rest)) !== null) {
      let coef = match[1];
      if (coef === '' || coef === '+') coef = 1;
      else if (coef === '-') coef = -1;
      else coef = parseFloat(coef);
      c += coef; 
    }
    rest = rest.replace(/([+-]?\d*\.?\d*)x(?!\^)/g, '');
    
    // числа
    let b = 0;
    const rx0 = /([+-]?\d*\.?\d+)/g;
    while ((match = rx0.exec(rest)) !== null) {
      b += parseFloat(match[1]);
    }
    return { a, b: c, c: b }; 
  };

  let L = getCoefs(left);
  let R = getCoefs(right);

  // Функция для красивого вывода выражения (только x или только число)
  const formatPart = (coefX, coefNum, isXOnly) => {
    let parts = [];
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
    // Квадратное уравнение
    let a = L.a - R.a, b = L.b - R.b, c = L.c - R.c;
    out += `1. Перенесём все слагаемые в левую часть:\n${fmt(a)}x² ${b >= 0 ? '+' : '-'} ${fmt(Math.abs(b))}x ${c >= 0 ? '+' : '-'} ${fmt(Math.abs(c))} = 0\n\n`;
    const D = b*b - 4*a*c;
    out += `2. Находим дискриминант:\nD = b² - 4ac = (${b})² - 4·(${a})·(${c}) = ${fmt(D)}\n\n`;
    if (D > 0) out += `3. D > 0, два корня:\nx₁ = (-b + √D) / 2a = ${fmt((-b + Math.sqrt(D))/(2*a))}\nx₂ = (-b - √D) / 2a = ${fmt((-b - Math.sqrt(D))/(2*a))}`;
    else if (D === 0) out += `3. D = 0, один корень:\nx = -b / 2a = ${fmt(-b/(2*a))}`;
    else out += `3. D < 0, действительных корней нет.`;
  } else {
    // Линейное уравнение
    if (L.b === R.b) {
      out += L.c === R.c ? "Ответ: Бесконечно много решений (x — любое)" : "Ответ: Нет решений (корней нет)";
    } else {
      let step = 1;
      let xLeft, xRight, numLeft, numRight, xCoef, numVal;
      let sideXStr, sideNumStr;

      // Решаем, куда переносить x (чтобы слева был положительный коэффициент)
      if (L.b >= R.b) {
        // Оставляем x слева, числа переносим вправо
        xLeft = L.b; xRight = R.b;
        numLeft = L.c; numRight = R.c;
        
        xCoef = L.b - R.b;
        numVal = R.c - L.c;
        
        let signX = R.b > 0 ? '-' : '+';
        let valX = Math.abs(R.b);
        let signNum = L.c > 0 ? '-' : '+';
        let valNum = Math.abs(L.c);

        out += `${step++}. Слева x больше. Оставим x слева, а числа перенесём вправо (сменим знаки):\n`;
        out += `${formatPart(L.b, 0, true)} ${R.b !== 0 ? signX + ' ' + formatPart(valX, 0, true) : ''} = ${formatPart(0, R.c, false)} ${L.c !== 0 ? signNum + ' ' + formatPart(0, valNum, false) : ''}\n\n`;
        out += `${step++}. Приведём подобные:\n${xCoef}x = ${fmt(numVal)}\n\n`;
      } else {
        // Слева x меньше, переносим вправо (чтобы там был положительный x)
        xLeft = L.b; xRight = R.b;
        numLeft = L.c; numRight = R.c;
        
        xCoef = R.b - L.b;
        numVal = L.c - R.c;

        let signX = L.b > 0 ? '-' : '+';
        let valX = Math.abs(L.b);
        let signNum = R.c > 0 ? '-' : '+';
        let valNum = Math.abs(R.c);

        out += `${step++}. Слева x меньше. Перенесём x вправо, а числа влево (сменим знаки):\n`;
        out += `${formatPart(0, L.c, false)} ${R.c !== 0 ? signNum + ' ' + formatPart(0, valNum, false) : ''} = ${formatPart(R.b, 0, true)} ${L.b !== 0 ? signX + ' ' + formatPart(valX, 0, true) : ''}\n\n`;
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
const vieta = () => {
  const x1 = val('v_x1'), x2 = val('v_x2');
  const p = -(x1 + x2);
  const q = x1 * x2;
  return `Уравнение вида x² + px + q = 0\np = -(x₁ + x₂) = ${fmt(p)}\nq = x₁ · x₂ = ${fmt(q)}\n\nОтвет: x² ${p >= 0 ? '+' : ''} ${fmt(p)}x ${q >= 0 ? '+' : ''} ${fmt(q)} = 0`;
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
const solveAP = () => {
  const a1 = val('ap_a1'), d = val('ap_d'), n = Math.round(val('ap_n'));
  const an = a1 + d*(n-1);
  return `aₙ = ${fmt(an)}\nSₙ = ${fmt(n*(a1+an)/2)}`;
};
const solveGP = () => {
  const b1 = val('gp_b1'), q = val('gp_q'), n = Math.round(val('gp_n'));
  const bn = b1 * Math.pow(q, n-1);
  const s = q === 1 ? b1*n : b1*(Math.pow(q, n)-1)/(q-1);
  return `bₙ = ${fmt(bn)}\nSₙ = ${fmt(s)}`;
};

// ============ МАТРИЦЫ ============
const det2 = () => {
  const a11 = val('m1_11'), a12 = val('m1_12'), a21 = val('m1_21'), a22 = val('m1_22');
  return `Δ = ${a11}·${a22} - ${a12}·${a21} = ${fmt(a11*a22 - a12*a21)}`;
};
const det3 = () => {
  const a = ['m3_11','m3_12','m3_13','m3_21','m3_22','m3_23','m3_31','m3_32','m3_33'].map(val);
  const det = a[0]*a[4]*a[8] + a[1]*a[5]*a[6] + a[2]*a[3]*a[7] - a[2]*a[4]*a[6] - a[0]*a[5]*a[7] - a[1]*a[3]*a[8];
  return `Δ = ${fmt(det)}`;
};

// ============ КОМПЛЕКСНЫЕ ============
const calcComplex = (op) => {
  const a1 = val('c_a1'), b1 = val('c_b1'), a2 = val('c_a2'), b2 = val('c_b2');
  let a, b;
  if (op === '+') { a = a1+a2; b = b1+b2; }
  else if (op === '-') { a = a1-a2; b = b1-b2; }
  else if (op === '*') { a = a1*a2 - b1*b2; b = a1*b2 + a2*b1; }
  else if (op === '/') {
    const den = a2*a2 + b2*b2;
    if (den === 0) throw new Error('Деление на 0');
    a = (a1*a2 + b1*b2) / den;
    b = (b1*a2 - a1*b2) / den;
  }
  let res = `${fmt(a)} ${b >= 0 ? '+' : '-'} ${fmt(Math.abs(b))}i`;
  showOut('compOut', res);
  document.getElementById('compOut').scrollIntoView({ behavior: 'smooth', block: 'center' });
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
const calcParallelogram = () => {
  const a = val('par_a'), h = val('par_h');
  return `Площадь параллелограмма: S = a·h = ${fmt(a*h)}`;
};
const lawCos = () => {
  const a=val('coa'), b=val('cob'), g=val('cog');
  return `c = √(${a}² + ${b}² - 2·${a}·${b}·cos(${g}°)) = ${fmt(Math.sqrt(a*a + b*b - 2*a*b*Math.cos(g*Math.PI/180)))}`;
};
const lawSin = () => {
  const a=val('sia'), al=val('sial'), be=val('sibe');
  return `b = a · sin(β) / sin(α) = ${fmt(a * Math.sin(be*Math.PI/180) / Math.sin(al*Math.PI/180))}`;
};
const distance = () => {
  const x1=val('dx1'), y1=val('dy1'), x2=val('dx2'), y2=val('dy2');
  return `d = √((x₂-x₁)² + (y₂-y₁)²) = ${fmt(Math.hypot(x2-x1, y2-y1))}`;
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
const solveCosEq = () => {
  const a = val('pro_cos_eq');
  if (a < -1 || a > 1) throw new Error('a должно быть от -1 до 1');
  const rad = Math.acos(a);
  return `x = ±arccos(${a}) + 360°k = ±${fmt(rad * 180/Math.PI)}° + 360°k`;
};

// ============ ВЕКТОРЫ 3D ============
const vector3D = () => {
  const x1=val('v3x1'), y1=val('v3y1'), z1=val('v3z1');
  const x2=val('v3x2'), y2=val('v3y2'), z2=val('v3z2');
  const len1 = Math.sqrt(x1*x1 + y1*y1 + z1*z1);
  const len2 = Math.sqrt(x2*x2 + y2*y2 + z2*z2);
  const dot = x1*x2 + y1*y2 + z1*z2;
  const cx = y1*z2 - z1*y2; const cy = z1*x2 - x1*z2; const cz = x1*y2 - y1*x2;
  const crossLen = Math.sqrt(cx*cx + cy*cy + cz*cz);
  return `|a| = ${fmt(len1)}\n|b| = ${fmt(len2)}\nСкалярное = ${fmt(dot)}\nВекторное = (${fmt(cx)}; ${fmt(cy)}; ${fmt(cz)})\n|a×b| = ${fmt(crossLen)}`;
};

// ============ ОБЪЁМЫ 3D ============
const calcCylinder = () => {
  const r = val('cyl_r'), h = val('cyl_h');
  return `V = ${fmt(Math.PI * r * r * h)}\nS_полн = ${fmt(2 * Math.PI * r * (r + h))}`;
};
const calcCone = () => {
  const r = val('con_r'), h = val('con_h');
  const l = Math.sqrt(r*r + h*h);
  return `V = ${fmt(1/3 * Math.PI * r * r * h)}\nS_полн = ${fmt(Math.PI * r * (r + l))}`;
};
const calcFrustum = () => {
  const r1 = val('frust_r1'), r2 = val('frust_r2'), h = val('frust_h');
  return `V = ${fmt(1/3 * Math.PI * h * (r1*r1 + r1*r2 + r2*r2))}`;
};
const calcPyramid = () => {
  const a = val('pyr_a'), h = val('pyr_h'), n = Math.round(val('pyr_n'));
  const S_osn = (n * a * a) / (4 * Math.tan(Math.PI / n));
  return `V = ${fmt(1/3 * S_osn * h)}\nS_осн = ${fmt(S_osn)}`;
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
const calcArch = () => {
  const rho = val('ph_ar_rho'), V = val('ph_ar_V');
  return `F_арх = ρ·g·V = ${rho} · 9.8 · ${V} = ${fmt(rho * 9.8 * V)} Н`;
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

// ============ ХИМИЯ ============
const atomicMasses = { H:1, He:4, Li:7, Be:9, B:11, C:12, N:14, O:16, F:19, Ne:20, Na:23, Mg:24, Al:27, Si:28, P:31, S:32, Cl:35.5, K:39, Ca:40, Fe:56, Cu:64, Zn:65, Ag:108, Ba:137 };
const calcMolarMass = () => {
  const formula = document.getElementById('chem_formula').value.trim();
  if (!formula) throw new Error('Введите формулу');
  let total = 0;
  const regex = /([A-Z][a-z]?)(\d*)/g;
  let match;
  let parsedAny = false;
  while ((match = regex.exec(formula)) !== null) {
    const el = match[1];
    const count = parseInt(match[2]) || 1;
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

// ============ СТАТИСТИКА ============
const parseNums = (id) => {
  const str = document.getElementById(id).value;
  return str.split(',').map(x => parseFloat(x.trim().replace(',', '.'))).filter(x => !isNaN(x));
};
const calcStats = () => {
  const arr = parseNums('stat_nums');
  if (arr.length === 0) throw new Error('Введите числа');
  arr.sort((a, b) => a - b);
  const sum = arr.reduce((a, b) => a + b, 0);
  const mean = sum / arr.length;
  const mid = Math.floor(arr.length / 2);
  const median = arr.length % 2 !== 0 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
  const counts = {};
  arr.forEach(x => counts[x] = (counts[x] || 0) + 1);
  let mode = arr[0], maxC = 0;
  for (const k in counts) if (counts[k] > maxC) { maxC = counts[k]; mode = k; }
  return `Количество: ${arr.length}\nСумма: ${fmt(sum)}\nСреднее: ${fmt(mean)}\nМедиана: ${fmt(median)}\nМода: ${mode}`;
};
const calcVariance = () => {
  const arr = parseNums('stat_var');
  if (arr.length === 0) throw new Error('Введите числа');
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance = arr.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / arr.length;
  return `Среднее: ${fmt(mean)}\nДисперсия: ${fmt(variance)}\nСт. отклонение: ${fmt(Math.sqrt(variance))}`;
};
const fact = n => { n = Math.round(n); if (n < 0) throw new Error('Факториал < 0'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
const comb = (n, k) => fact(n) / (fact(k) * fact(n - k));
const perm = n => fact(n);
const arrFunc = (n, k) => fact(n) / fact(n - k);
const calcComb = () => {
  const n = Math.round(val('comb_n'));
  const k = Math.round(val('comb_k'));
  if (n < 0 || k < 0 || k > n) throw new Error('Некорректные n и k');
  return `C(n,k) = ${fmt(comb(n, k))}\nA(n,k) = ${fmt(arrFunc(n, k))}\nP(n) = ${fmt(perm(n))}`;
};
const probability = () => {
  const n = val('prob_n'), m = val('prob_m');
  if (n === 0) throw new Error('n ≠ 0');
  return `P = ${fmt(m/n)}`;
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
  ctx.strokeStyle = '#90caf9'; ctx.lineWidth = 1.5;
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
  ctx.fillStyle = '#1a237e';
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

// ============ ПОИСК ПО ФОРМУЛАМ ============
function filterFormulas() {
  const query = document.getElementById('formula_search').value.toLowerCase();
  const cards = document.querySelectorAll('.formula-card');
  cards.forEach(card => {
    const text = card.innerText.toLowerCase();
    card.style.display = text.includes(query) ? 'flex' : 'none';
  });
}

window.addEventListener('load', () => {
  if(document.getElementById('canvas')) drawGraph();
});