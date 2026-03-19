/* ============================================
   VIP Generosity Calculator — app.js
   ============================================ */

let selectedLevel = null;
let selectedLimit = null;

/* ── VIP Level selection ── */
function selectVip(el) {
  document.querySelectorAll('.vip-pill').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  selectedLevel = el.dataset.level;
  selectedLimit = parseFloat(el.dataset.limit);
}

/* ── Currency formatter ── */
function fmt(n) {
  return 'R$ ' + n.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

/* ── IMS paste parser ──
   Handles formats like: R$2,235,501.00 | R$ 2,235,501.00 | 2,235,501.00 | 2235501.00
   Commas are thousand separators, dot is decimal separator.
── */
function parseIMS(raw) {
  // Strip R$, spaces, then remove commas (thousand sep) and parse
  const cleaned = raw.replace(/R\$\s*/g, '').replace(/,/g, '').trim();
  const val = parseFloat(cleaned);
  return isNaN(val) ? NaN : val;
}

function attachPasteParser(id) {
  const el = document.getElementById(id);
  el.addEventListener('paste', (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData).getData('text');
    const val = parseIMS(pasted);
    if (!isNaN(val)) {
      el.value = val.toFixed(2);
    } else {
      // fallback: paste raw so user can fix manually
      el.value = pasted.replace(/R\$\s*/g, '').trim();
    }
  });
}

// Attach to all financial fields
attachPasteParser('deposit');
attachPasteParser('withdraw');
attachPasteParser('bonus');

/* ── Main calculation ── */
function calculate() {
  // Hide errors
  document.getElementById('err-fields').style.display = 'none';
  document.getElementById('err-net').style.display   = 'none';

  // Read inputs — support both plain numbers and IMS format typed directly
  const username = document.getElementById('username').value.trim();
  const deposit  = parseIMS(document.getElementById('deposit').value);
  const withdraw = parseIMS(document.getElementById('withdraw').value);
  const bonus    = parseIMS(document.getElementById('bonus').value);

  // Validate: all fields + VIP selected
  if (!username || isNaN(deposit) || isNaN(withdraw) || isNaN(bonus) || !selectedLevel) {
    document.getElementById('err-fields').style.display = 'block';
    return;
  }

  // Validate: net must be positive
  const net = deposit - withdraw;
  if (net <= 0) {
    document.getElementById('err-net').style.display = 'block';
    document.getElementById('result-card').classList.remove('visible');
    return;
  }

  // Core formula: Generosity = Bonus / Net × 100
  const genPct   = (bonus / net) * 100;
  const limit    = selectedLimit;
  const pctUsed  = genPct / limit; // ratio (can exceed 1)
  const remaining = ((limit / 100) * net) - bonus; // R$ still available
  const isOver   = genPct > limit;
  const isWarn   = !isOver && (pctUsed >= 0.80);

  // ── Populate result card ──
  document.getElementById('res-name').textContent = username;
  document.getElementById('res-vip').textContent  = 'VIP ' + selectedLevel;
  document.getElementById('res-meta').textContent = `VIP ${selectedLevel} · Generosity ${genPct.toFixed(2)}%`;
  document.getElementById('res-pct').textContent  = genPct.toFixed(2) + '%';
  document.getElementById('res-limit').textContent = `Limite para VIP ${selectedLevel}: ${limit}%`;
  document.getElementById('prog-limit-label').textContent = limit + '%';

  document.getElementById('m-dep').textContent = fmt(deposit);
  document.getElementById('m-wit').textContent = fmt(withdraw);
  document.getElementById('m-net').textContent = fmt(net);
  document.getElementById('m-bon').textContent = fmt(bonus);

  // Progress bar fill (cap at 100% visually)
  const fillPct  = Math.min(pctUsed * 100, 100);

  // Limit marker position
  const markerPct = 100; // always at end since fill is relative to limit
  document.getElementById('limit-marker').style.left = '100%';

  // Colors based on status
  const fill = document.getElementById('progress-fill');
  const dot  = document.getElementById('status-dot');
  const diag = document.getElementById('diagnosis');
  const num  = document.getElementById('res-pct');

  if (isOver) {
    fill.style.background = '#EF4444';
    dot.style.background  = '#EF4444';
    num.style.color       = '#FCA5A5';
    diag.className        = 'diagnosis-box over';
    const excess = bonus - (limit / 100) * net;
    diag.innerHTML = `
      <strong>⚠ Limite excedido em ${(genPct - limit).toFixed(2)} pontos percentuais</strong>
      O cliente já recebeu <strong>${fmt(excess)}</strong> acima da margem permitida para VIP ${selectedLevel}. 
      Nenhum bonus adicional deve ser concedido até que a relação se normalize.
    `;
  } else if (isWarn) {
    fill.style.background = '#F59E0B';
    dot.style.background  = '#F59E0B';
    num.style.color       = '#FCD34D';
    diag.className        = 'diagnosis-box warn';
    diag.innerHTML = `
      <strong>⚡ Atenção — margem quase esgotada (${(pctUsed * 100).toFixed(0)}% do limite usado)</strong>
      Ainda é possível conceder até <strong>${fmt(remaining)}</strong> em bonus.
      Qualquer valor acima disso ultrapassará o limite de ${limit}% estabelecido para VIP ${selectedLevel}.
    `;
  } else {
    fill.style.background = 'linear-gradient(90deg, #8B6508, #D4A017, #F0C040)';
    dot.style.background  = '#22C55E';
    num.style.color       = '#F0EEE8';
    diag.className        = 'diagnosis-box ok';
    diag.innerHTML = `
      <strong>✓ Dentro da margem (${(pctUsed * 100).toFixed(0)}% do limite usado)</strong>
      O cliente pode receber até mais <strong>${fmt(remaining)}</strong> em bonus mantendo
      a generosity abaixo de ${limit}% — limite para VIP ${selectedLevel}.
    `;
  }

  // Animate progress bar
  fill.style.width = '0%';
  const card = document.getElementById('result-card');
  card.classList.remove('visible');
  void card.offsetWidth; // reflow to re-trigger animation

  card.classList.add('visible');
  setTimeout(() => {
    fill.style.width = fillPct.toFixed(1) + '%';
  }, 80);
}

/* ── Allow Enter key to trigger calculation ── */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') calculate();
});
