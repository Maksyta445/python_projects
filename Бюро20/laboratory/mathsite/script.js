// ============ ТЕМА ============
function toggleTheme() {
  document.body.classList.toggle('dark-theme');
  const isDark = document.body.classList.contains('dark-theme');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
  if(document.getElementById('canvas')) drawGraph();
}
if (localStorage.getItem('theme') === 'dark') document.body.classList.add('dark-theme');

// ============ КОПИРОВАНИЕ ============
function copyToClipboard(id) {
  const text = document.getElementById(id).textContent;
  navigator.clipboard.writeText(text).then(() => alert('Скопировано!')).catch(err => alert('Ошибка: ' + err));
}

// ============ УЛУЧШЕННЫЙ ГОЛОСОВОЙ ВВОД (МАКСИМУМ) ============
const micBtn = document.getElementById('micBtn');
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition && micBtn) {
  const recognition = new SpeechRecognition();
  recognition.lang = 'ru-RU';
  recognition.interimResults = false;

  micBtn.addEventListener('click', () => {
    try { recognition.start(); micBtn.textContent = '🎤 Слушаю...'; } catch (e) {}
  });

  recognition.onresult = (event) => {
    let text = event.results[0][0].transcript.toLowerCase();
    
    // 1. Заменяем искаженные слова и команды
    text = text
      .replace(/икс|ик|экс|игрик|игрек/g, 'x')
      .replace(/плюс|прибавить/g, '+')
      .replace(/минус|отнять|вычесть/g, '-')
      .replace(/умножить|умножить на/g, '*')
      .replace(/разделить|делить на/g, '/')
      .replace(/равно|получается/g, '=')
      .replace(/факториал|восклицательный знак/g, '!')
      .replace(/корень из|корень/g, 'sqrt')
      .replace(/в квадрате|во второй|второй/g, '^2')
      .replace(/в кубе|в третьей|третьей/g, '^3')
      .replace(/в четвертой|четвертой/g, '^4')
      .replace(/в пятой|пятой/g, '^5')
      .replace(/в степени|степень/g, '^');

    // 2. Заменяем числа
    const numWords = {
      'ноль': '0', 'один': '1', 'одна': '1', 'два': '2', 'две': '2', 'три': '3', 
      'четыре': '4', 'пять': '5', 'шесть': '6', 'семь': '7', 'восемь': '8', 'девять': '9',
      'десять': '10', 'одиннадцать': '11', 'двенадцать': '12', 'тринадцать': '13',
      'четырнадцать': '14', 'пятнадцать': '15', 'шестнадцать': '16', 'семнадцать': '17',
      'восемнадцать': '18', 'девятнадцать': '19', 'двадцать': '20', 'тридцать': '30',
      'сорок': '40', 'пятьдесят': '50', 'шестьдесят': '60', 'семьдесят': '70',
      'восемьдесят': '80', 'девяносто': '90', 'сто': '100'
    };
    for (const [word, num] of Object.entries(numWords)) {
      text = text.replace(new RegExp('\\b' + word + '\\b', 'g'), num);
    }

    // 3. Убираем пробелы между числами
    text = text.replace(/(\d)\s+(\d)/g, '$1$2');

    // 4. Убираем предлоги
    text = text.replace(/\b(на|в|во|и|с|по|равно)\b/g, '');

    // 5. Убираем пробелы
    text = text.replace(/\s+/g, '');

    // 6. Очистка от мусора
    text = text.replace(/[^0-9x\^\+\-\*\/\=\(\)\!\.sqrt]/g, '');

    // 7. Скобки для корня
    text = text.replace(/sqrt([0-9x]+)/g, 'sqrt($1)');

    document.getElementById('eq_input').value = text;
    micBtn.textContent = '🎤 Сказать';
  };

  recognition.onerror = () => { micBtn.textContent = '🎤 Сказать'; };
  recognition.onend = () => { micBtn.textContent = '🎤 Сказать'; };
}

// ============ AI-РЕПЕТИТОР ============
async function askAI() {
  const query = document.getElementById('ai_input').value.trim();
  const chat = document.getElementById('ai_chat');
  if (!query) return;
  
  chat.innerHTML += `<div style="margin-bottom:10px; color:var(--accent);"><b>Вы:</b> ${query}</div>`;
  document.getElementById('ai_input').value = '';
  chat.scrollTop = chat.scrollHeight;

  const loadingId = 'loading-' + Date.now();
  chat.innerHTML += `<div id="${loadingId}" style="margin-bottom:10px; color:var(--text-light);">AI-Репетитор думает...</div>`;
  chat.scrollTop = chat.scrollHeight;

  try {
    const response = await puter.ai.chat(
      `Ты — умный репетитор по математике, физике и химии. Отвечай кратко и по делу. Если это задача — реши её по шагам. Вопрос: ${query}`, 
      { model: 'gpt-5-nano' } 
    );

    const loadingEl = document.getElementById(loadingId);
    if (loadingEl) loadingEl.remove();

    if (response && response.message && response.message.content) {
      let aiText = response.message.content.replace(/\n/g, '<br>');
      chat.innerHTML += `<div style="margin-bottom:10px; padding:12px; background:var(--panel); border-radius:8px; border-left:4px solid var(--accent);">
        <b>AI-Репетитор:</b><br>${aiText}</div>`;
    } else {
      throw new Error("Пустой ответ");
    }
  } catch (error) {
    const loadingEl = document.getElementById(loadingId);
    if (loadingEl) loadingEl.remove();
    chat.innerHTML += `<div style="margin-bottom:10px; padding:12px; background:var(--panel); border-radius:8px; border-left:4px solid var(--danger);">
      <b>Ошибка:</b> Проверь интернет.<br><small>${error.message}</small></div>`;
  }
  chat.scrollTop = chat.scrollHeight;
}

// ============ РЕШАТЕЛЬ УРАВНЕНИЙ ============
function solveWithNerdamer() {
  const eq = document.getElementById('eq_input').value.trim();
  const out = document.getElementById('eqOut');
  if (!eq) return;
  
  try {
    let cleanEq = eq.replace(/\s/g, '');
    if (cleanEq.includes('=')) {
      let [left, right] = cleanEq.split('=');
      let expression = `(${left}) - (${right})`;
      let variable = 'x';
      if (cleanEq.includes('y')) variable = 'y';
      
      const solutions = nerdamer.solveEquations(expression, variable);
      
      if (solutions.length === 0) {
        out.textContent = "Корней нет или решений бесконечно много.";
      } else {
        let resText = `Уравнение: ${eq}\n\n`;
        solutions.forEach((sol, i) => {
          let finalSol = sol.toString();
          if (finalSol.includes('factorial')) finalSol = nerdamer(finalSol).evaluate().text();
          if (finalSol.includes('sqrt')) finalSol = nerdamer(`simplify(${finalSol})`).text();
          
          let prefix = solutions.length > 1 ? `${variable}${i+1}` : variable;
          resText += `${prefix} = ${finalSol}\n`;
        });
        out.textContent = resText;
      }
    } else {
      let res = nerdamer(cleanEq).evaluate().text();
      out.textContent = `${cleanEq} = ${res}`;
    }
  } catch (error) {
    out.textContent = "Ошибка: Nerdamer не может решить это уравнение.";
  }
}

// ============ УТИЛИТЫ ============
const fmt = (x, p = 6) => {
  if (!isFinite(x)) return String(x);
  if (Number.isInteger(x)) return String(x);
  let rounded = Number(x.toFixed(4));
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
};
const val = (id) => {
  const el = document.getElementById(id);
  if(!el) throw new Error('Поле не найдено');
  const v = parseFloat(el.value.replace(',', '.'));
  if (isNaN(v)) throw new Error('Введите число');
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

// ============ СПРАВОЧНИК ============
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
    if (btn.dataset.tab === 'formulas') renderFormulas();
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
      try {
        let expr = exprInput.value.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
        expr = expr.replace(/sin\(([^)]+)\)/g, 'sin($1 deg)').replace(/cos\(([^)]+)\)/g, 'cos($1 deg)').replace(/tan\(([^)]+)\)/g, 'tan($1 deg)');
        const res = nerdamer(expr).evaluate().text();
        calcResult.textContent = '= ' + res;
      } catch (e) { alert('Ошибка: ' + e.message); }
      return;
    }
    exprInput.value += k;
  });
});

// ============ 5-6 КЛАСС ============
const percentOfNumber = () => { return `${val('pa_b') * val('pa_a') / 100}`; };
const percentRatio = () => { if (val('pa_b') === 0) throw new Error('B≠0'); return `${val('pa_a') / val('pa_b') * 100}%`; };
const percentChange = () => { const a = val('pa_a'), b = val('pa_b'); return `${((b - a) / a) * 100}%`; };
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
const proportion = () => { return `${val('prb') * val('prc') / val('pra')}`; };
const calcFrac = (op) => {
  let a = val('f_a'), b = val('f_b'), c = val('f_c'), d = val('f_d');
  if (b === 0 || d === 0) throw new Error('Знаменатель ≠ 0');
  let num, den;
  if (op === '+') { num = a*d + c*b; den = b*d; }
  else if (op === '-') { num = a*d - c*b; den = b*d; }
  else if (op === '*') { num = a*c; den = b*d; }
  else if (op === '/') { num = a*d; den = b*c; if (den === 0) throw new Error('Дел. на 0'); }
  const gcd = (x, y) => y ? gcd(y, x % y) : Math.abs(x);
  const g = gcd(num, den);
  num /= g; den /= g;
  showOut('priOut', `Результат: ${den === 1 ? num : num + '/' + den}\nВ десятичной: ${fmt(num / den)}`);
};
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);

// ============ АЛГЕБРА ============
const solveLin = () => {
  const a = val('la'), b = val('lb');
  return (a === 0 ? (b === 0 ? 'Бесконечно много' : 'Нет корней') : `x = ${fmt(-b / a)}`);
};
const solveQuad = () => {
  const a = val('qa'), b = val('qb'), c = val('qc');
  if (a === 0) return solveLin();
  const D = b*b - 4*a*c;
  let out = `D = ${fmt(D)}\n`;
  if (D > 0) out += `x₁ = ${fmt((-b + Math.sqrt(D))/(2*a))}\nx₂ = ${fmt((-b - Math.sqrt(D))/(2*a))}`;
  else if (D === 0) out += `x = ${fmt(-b/(2*a))}`;
  else out += 'Корней нет';
  return out;
};

// ============ МАТРИЦЫ ============
const det2 = () => { return `${val('m2_11')*val('m2_22') - val('m2_12')*val('m2_21')}`; };
const solveSys3 = () => {
  const a1=val('s3_a1'), b1=val('s3_b1'), c1=val('s3_c1'), d1=val('s3_d1');
  const a2=val('s3_a2'), b2=val('s3_b2'), c2=val('s3_c2'), d2=val('s3_d2');
  const a3=val('s3_a3'), b3=val('s3_b3'), c3=val('s3_c3'), d3=val('s3_d3');
  const D = a1*(b2*c3 - b3*c2) - b1*(a2*c3 - a3*c2) + c1*(a2*b3 - a3*b2);
  if (D === 0) return 'D = 0.';
  return `x = ${fmt((d1*(b2*c3 - b3*c2) - b1*(d2*c3 - d3*c2) + c1*(d2*b3 - d3*b2))/D)}\ny = ${fmt((a1*(d2*c3 - d3*c2) - d1*(a2*c3 - a3*c2) + c1*(a2*d3 - a3*d2))/D)}\nz = ${fmt((a1*(b2*d3 - b3*d2) - b1*(a2*d3 - a3*d2) + d1*(a2*b3 - a3*b2))/D)}`;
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
    if (den === 0) throw new Error('Дел. на 0');
    a = (a1*a2 + b1*b2) / den; b = (b1*a2 - a1*b2) / den;
  }
  showOut('compOut', `${fmt(a)} ${b >= 0 ? '+' : '-'} ${fmt(Math.abs(b))}i`);
};

// ============ ГЕОМЕТРИЯ ============
const heron = () => {
  const a = val('hea'), b = val('heb'), c = val('hec');
  const p = (a+b+c)/2;
  return `${fmt(Math.sqrt(p*(p-a)*(p-b)*(p-c)))}`;
};
const circleCalc = () => {
  const r = val('cr');
  return `C = ${fmt(2*Math.PI*r)}\nS = ${fmt(Math.PI*r*r)}`;
};

// ============ ВЕКТОРЫ 3D ============
const vector3D = () => {
  const x1 = val('v3_x1'), y1 = val('v3_y1'), z1 = val('v3_z1');
  const x2 = val('v3_x2'), y2 = val('v3_y2'), z2 = val('v3_z2');
  const len1 = Math.sqrt(x1*x1 + y1*y1 + z1*z1);
  const len2 = Math.sqrt(x2*x2 + y2*y2 + z2*z2);
  const dot = x1*x2 + y1*y2 + z1*z2;
  const cx = y1*z2 - z1*y2, cy = z1*x2 - x1*z2, cz = x1*y2 - y1*x2;
  return `|a| = ${fmt(len1)}\n|b| = ${fmt(len2)}\na·b = ${fmt(dot)}\na×b = (${fmt(cx)}; ${fmt(cy)}; ${fmt(cz)})`;
};

// ============ ОБЪЁМЫ 3D ============
const calcCylinder = () => { const r = val('cyl_r'), h = val('cyl_h'); return `V = ${fmt(Math.PI*r*r*h)}\nS = ${fmt(2*Math.PI*r*(r+h))}`; };
const calcCone = () => { const r = val('con_r'), h = val('con_h'); const l = Math.sqrt(r*r + h*h); return `V = ${fmt(1/3*Math.PI*r*r*h)}\nS = ${fmt(Math.PI*r*(r+l))}`; };
const calcBall = () => { const r = val('ball_r'); return `V = ${fmt(4/3*Math.PI*Math.pow(r, 3))}\nS = ${fmt(4*Math.PI*r*r)}`; };

// ============ ТРИГОНОМЕТРИЯ ============
const trigVals = () => {
  const rad = val('angle') * Math.PI / 180;
  return `sin = ${fmt(Math.sin(rad))}\ncos = ${fmt(Math.cos(rad))}\ntg = ${fmt(Math.tan(rad))}\nctg = ${fmt(1/Math.tan(rad))}`;
};

// ============ ФИЗИКА ============
const calcSpeed = () => { return `${fmt(val('ph_s') / val('ph_t'))} м/с`; };
const ohmCalc = () => {
  const U = document.getElementById('phU').value;
  const I = document.getElementById('phI').value;
  const R = document.getElementById('phR').value;
  if (U && I) return `R = ${fmt(U/I)} Ом`;
  if (U && R) return `I = ${fmt(U/R)} А`;
  if (I && R) return `U = ${fmt(I*R)} В`;
  throw new Error('Введите 2 значения');
};

// ============ ХИМИЯ ============
const atomicMasses = { H:1, He:4, Li:7, Be:9, B:11, C:12, N:14, O:16, F:19, Ne:20, Na:23, Mg:24, Al:27, Si:28, P:31, S:32, Cl:35.5, K:39, Ca:40, Fe:56, Cu:64, Zn:65, Ag:108, Ba:137 };
const calcMolarMass = () => {
  const formula = document.getElementById('chem_formula').value.trim();
  let total = 0;
  const regex = /([A-Z][a-z]?)(\d*)/g;
  let match;
  while ((match = regex.exec(formula)) !== null) {
    const el = match[1]; const count = parseInt(match[2]) || 1;
    if (atomicMasses[el] !== undefined) total += atomicMasses[el] * count;
    else throw new Error(`Неизвестный элемент: ${el}`);
  }
  return `M = ${fmt(total)} г/моль`;
};
const balanceReaction = () => {
  const eq = document.getElementById('chem_balance').value.replace(/\s/g, '');
  if (!eq.includes('=')) throw new Error('Нет знака =');
  let [left, right] = eq.split('=');
  let leftMols = left.split('+'), rightMols = right.split('+');
  const parseFormula = (f) => {
    let counts = {}; const regex = /([A-Z][a-z]?)(\d*)/g; let match;
    while ((match = regex.exec(f)) !== null) { counts[match[1]] = (counts[match[1]] || 0) + (parseInt(match[2]) || 1); }
    return counts;
  };
  const leftAtoms = leftMols.map(parseFormula), rightAtoms = rightMols.map(parseFormula);
  for (let a = 1; a <= 10; a++) {
    for (let b = 1; b <= 10; b++) {
      for (let c = 1; c <= 10; c++) {
        for (let d = 1; d <= 10; d++) {
          if (leftAtoms.length === 2 && rightAtoms.length === 1) {
            const tL = {}, tR = {};
            for (let k in leftAtoms[0]) tL[k] = (tL[k] || 0) + leftAtoms[0][k] * a;
            for (let k in leftAtoms[1]) tL[k] = (tL[k] || 0) + leftAtoms[1][k] * b;
            for (let k in rightAtoms[0]) tR[k] = (tR[k] || 0) + rightAtoms[0][k] * c;
            let match = true;
            for (let k in tL) if (tL[k] !== tR[k]) match = false;
            for (let k in tR) if (tL[k] !== tR[k]) match = false;
            if (match && Object.keys(tL).length > 0) {
              return `${a === 1 ? '' : a}${leftMols[0]} + ${b === 1 ? '' : b}${leftMols[1]} = ${c === 1 ? '' : c}${rightMols[0]}`;
            }
          }
        }
      }
    }
  }
  return "Не удалось уравнять";
};

// ============ ГРАФИК (С TAN И COT) ============
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const tooltip = document.getElementById('graphTooltip');
let graphData = [];

function evalFx(expr, x) {
  // Заменяем ctg на 1/tan, чтобы движок понял
  let js = expr.replace(/\^/g, '**').replace(/π/g, 'Math.PI').replace(/\bx\b/g, '(x)');
  js = js.replace(/ctg/g, 'cot');
  
  const funcs = { 
    sin: Math.sin, cos: Math.cos, tan: Math.tan, 
    cot: x => 1/Math.tan(x),
    asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sqrt: Math.sqrt, log: Math.log10, ln: Math.log, abs: Math.abs, exp: Math.exp 
  };
  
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
  graphData = []; let ymin = Infinity, ymax = -Infinity; const N = 600;
  
  for (let i = 0; i <= N; i++) {
    const x = x0 + (x1 - x0) * i / N;
    try {
      const y = evalFx(expr, x);
      if (!isFinite(y)) continue;
      graphData.push({ x, y });
      if (y < ymin) ymin = y;
      if (y > ymax) ymax = y;
    } catch { }
  }
  if (graphData.length === 0) throw new Error('Не удалось построить');
  if (ymin === ymax) { ymin -= 1; ymax += 1; }
  const pad = (ymax - ymin) * 0.1; ymin -= pad; ymax += pad;
  const tx = x => m + (x - x0) / (x1 - x0) * (W - 2 * m);
  const ty = y => H - m - (y - ymin) / (ymax - ymin) * (H - 2 * m);
  
  ctx.strokeStyle = document.body.classList.contains('dark-theme') ? '#475569' : '#90caf9'; ctx.lineWidth = 1.5;
  if (ymin <= 0 && ymax >= 0) { ctx.beginPath(); ctx.moveTo(m, ty(0)); ctx.lineTo(W - m, ty(0)); ctx.stroke(); }
  if (x0 <= 0 && x1 >= 0) { ctx.beginPath(); ctx.moveTo(tx(0), m); ctx.lineTo(tx(0), H - m); ctx.stroke(); }
  
  ctx.strokeStyle = '#1976d2'; ctx.lineWidth = 3;
  ctx.beginPath();
  let started = false;
  for (const p of graphData) {
    const X = tx(p.x), Y = ty(p.y);
    if (!started) { ctx.moveTo(X, Y); started = true; }
    else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  ctx.fillStyle = document.body.classList.contains('dark-theme') ? '#f8fafc' : '#1a237e';
  ctx.font = 'bold 16px Consolas, monospace';
  ctx.fillText('y = ' + expr, m + 6, 24);
  canvas._x0 = x0; canvas._x1 = x1; canvas._ymin = ymin; canvas._ymax = ymax; canvas._m = m;
};

if (canvas) {
  canvas.addEventListener('mousemove', (e) => {
    if (graphData.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const m = canvas._m, W = canvas.width;
    const index = Math.round((mouseX - m) / (W - 2 * m) * 600);
    if (index >= 0 && index < graphData.length) {
      const pt = graphData[index];
      if (pt) {
        tooltip.style.display = 'block';
        tooltip.style.left = (e.clientX - rect.left + 15) + 'px';
        tooltip.style.top = (e.clientY - rect.top - 15) + 'px';
        tooltip.innerHTML = `x = ${fmt(pt.x)}<br>y = ${fmt(pt.y)}`;
      }
    }
  });
  canvas.addEventListener('mouseleave', () => { tooltip.style.display = 'none'; });
}

// ============ ИНИЦИАЛИЗАЦИЯ ============
window.addEventListener('load', () => {
  renderFormulas();
  if(document.getElementById('canvas')) drawGraph();
});