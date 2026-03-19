/* ============================================
   VIP Generosity Calculator -- app.js
   ============================================ */

let selectedLevel = null;
let selectedLimit = null;

/* -- VIP Level selection -- */
function selectVip(el) {
  document.querySelectorAll('.vip-pill').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  selectedLevel = el.dataset.level;
  selectedLimit = parseFloat(el.dataset.limit);
}

/* -- Currency formatter -- */
function fmt(n) {
  return 'R$ ' + n.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

/* -- IMS paste parser --
   Handles: R$2,235,501.00 | R$ 2,235,501.00 | 2,235,501.00 | 2235501.00
   Commas are thousand separators, dot is decimal separator.
-- */
function parseIMS(raw) {
  const cleaned = raw.replace(/R\$\s*/g, '').replace(/,/g, '').trim();
  const val = parseFloat(cleaned);
  return isNaN(val) ? NaN : val;
}

function attachPasteParser(id) {
  const el = document.getElementById(id);
  el.addEventListener('paste', function(e) {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData).getData('text');
    const val = parseIMS(pasted);
    if (!isNaN(val)) {
      el.value = val.toFixed(2);
    } else {
      el.value = pasted.replace(/R\$\s*/g, '').trim();
    }
  });
}

attachPasteParser('deposit');
attachPasteParser('withdraw');
attachPasteParser('bonus');

/* -- Google Sheets integration -- */
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbxyzvQENm2vrXX-ZTAHhNxiShvzUAWQcf9oNE1zidnyGgi-iG-vVAwmsl68RFpwKWt3lw/exec';

function saveToSheet(payload) {
  fetch(SHEET_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).catch(function() {});
}

/* -- Main calculation -- */
function calculate() {
  document.getElementById('err-fields').style.display = 'none';
  document.getElementById('err-net').style.display   = 'none';

  const username = document.getElementById('username').value.trim();
  const deposit  = parseIMS(document.getElementById('deposit').value);
  const withdraw = parseIMS(document.getElementById('withdraw').value);
  const bonus    = parseIMS(document.getElementById('bonus').value);

  if (!username || isNaN(deposit) || isNaN(withdraw) || isNaN(bonus) || !selectedLevel) {
    document.getElementById('err-fields').style.display = 'block';
    return;
  }

  const net = deposit - withdraw;
  if (net <= 0) {
    document.getElementById('err-net').style.display = 'block';
    document.getElementById('result-card').classList.remove('visible');
    return;
  }

  const genPct    = (bonus / net) * 100;
  const limit     = selectedLimit;
  const pctUsed   = genPct / limit;
  const remaining = ((limit / 100) * net) - bonus;
  const isOver    = genPct > limit;
  const isWarn    = !isOver && (pctUsed >= 0.80);

  document.getElementById('res-name').textContent  = username;
  document.getElementById('res-vip').textContent   = 'VIP ' + selectedLevel;
  document.getElementById('res-meta').textContent  = 'VIP ' + selectedLevel + ' - Generosity ' + genPct.toFixed(2) + '%';
  document.getElementById('res-pct').textContent   = genPct.toFixed(2) + '%';
  document.getElementById('res-limit').textContent = 'Limite para VIP ' + selectedLevel + ': ' + limit + '%';
  document.getElementById('prog-limit-label').textContent = limit + '%';

  document.getElementById('m-dep').textContent = fmt(deposit);
  document.getElementById('m-wit').textContent = fmt(withdraw);
  document.getElementById('m-net').textContent = fmt(net);
  document.getElementById('m-bon').textContent = fmt(bonus);

  const fillPct = Math.min(pctUsed * 100, 100);
  document.getElementById('limit-marker').style.left = '100%';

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
    diag.innerHTML = '<strong>Limite excedido em ' + (genPct - limit).toFixed(2) + ' pontos percentuais</strong>'
      + 'O cliente ja recebeu <strong>' + fmt(excess) + '</strong> acima da margem permitida para VIP ' + selectedLevel + '. '
      + 'Nenhum bonus adicional deve ser concedido ate que a relacao se normalize.';
  } else if (isWarn) {
    fill.style.background = '#F59E0B';
    dot.style.background  = '#F59E0B';
    num.style.color       = '#FCD34D';
    diag.className        = 'diagnosis-box warn';
    diag.innerHTML = '<strong>Atencao - margem quase esgotada (' + (pctUsed * 100).toFixed(0) + '% do limite usado)</strong>'
      + 'Ainda e possivel conceder ate <strong>' + fmt(remaining) + '</strong> em bonus. '
      + 'Qualquer valor acima disso ultrapassara o limite de ' + limit + '% para VIP ' + selectedLevel + '.';
  } else {
    fill.style.background = 'linear-gradient(90deg, #8B6508, #D4A017, #F0C040)';
    dot.style.background  = '#22C55E';
    num.style.color       = '#F0EEE8';
    diag.className        = 'diagnosis-box ok';
    diag.innerHTML = '<strong>Dentro da margem (' + (pctUsed * 100).toFixed(0) + '% do limite usado)</strong>'
      + 'O cliente pode receber ate mais <strong>' + fmt(remaining) + '</strong> em bonus mantendo '
      + 'a generosity abaixo de ' + limit + '% - limite para VIP ' + selectedLevel + '.';
  }

  fill.style.width = '0%';
  const card = document.getElementById('result-card');
  card.classList.remove('visible');
  void card.offsetWidth;

  card.classList.add('visible');
  setTimeout(function() {
    fill.style.width = fillPct.toFixed(1) + '%';
  }, 80);

  // Save to Google Sheets
  saveToSheet({
    username:   username,
    vipLevel:   selectedLevel,
    deposit:    deposit,
    withdraw:   withdraw,
    net:        net,
    bonus:      bonus,
    generosity: parseFloat(genPct.toFixed(2))
  });
}

/* -- Allow Enter key to trigger calculation -- */
document.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') calculate();
});
