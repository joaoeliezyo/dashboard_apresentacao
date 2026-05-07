// Configuration for the CSV files
const FILES = {
  PONTUACAO: './Distribuição Pontuação - May 6, 2026.csv',
  ATENDIDOS: './Solicitados x Atendidos - May 6, 2026.csv',
  TEMPOS: './Tempo Médio x Quantidade Analise - May 6, 2026.csv'
};

// Global state to store parsed data
const state = {
  pontuacao: [],
  atendidos: [],
  tempos: [],
  filters: {
    region: '',
    municipality: '',
    months: []
  },
  choicesInstances: {}
};

// Initialization
document.addEventListener('DOMContentLoaded', init);

async function init() {
  try {
    // 1. Fetch and Parse all CSVs
    await Promise.all([
      loadCSV(FILES.PONTUACAO, 'pontuacao'),
      loadCSV(FILES.ATENDIDOS, 'atendidos'),
      loadCSV(FILES.TEMPOS, 'tempos')
    ]);

    // 2. Initialize UI Components
    setupFilters();
    
    // 3. Initial Render
    updateDashboard();

    // 4. Hide Loader, show Dashboard
    document.getElementById('loader').classList.add('hidden');
    document.getElementById('dashboard-grid').classList.remove('hidden');

  } catch (error) {
    console.error("Error initializing dashboard:", error);
    document.getElementById('loader').innerHTML = `<p style="color:var(--accent-red)">Erro ao carregar os dados. Verifique o console.</p>`;
  }
}

// Helper to wrap PapaParse in a Promise
function loadCSV(file, stateKey) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      download: true,
      header: true,
      delimiter: ";",
      skipEmptyLines: true,
      complete: function(results) {
        state[stateKey] = results.data;
        resolve();
      },
      error: function(err) {
        reject(err);
      }
    });
  });
}

// Setup Filters
function setupFilters() {
  const regions = new Set();
  const municipalities = new Map(); // Region -> Set of Municipalities
  const months = new Set();

  // Extract unique values from all datasets
  const allData = [...state.pontuacao, ...state.atendidos, ...state.tempos];
  
  allData.forEach(row => {
    if (row['Região']) {
      regions.add(row['Região']);
      if (!municipalities.has(row['Região'])) {
        municipalities.set(row['Região'], new Set());
      }
      if (row['Município']) {
        municipalities.get(row['Região']).add(row['Município']);
      }
    }
    if (row['Mês/Ano']) {
      months.add(row['Mês/Ano']);
    }
  });

  // Populate Região
  const regionSelect = document.getElementById('regionFilter');
  Array.from(regions).sort().forEach(r => {
    const option = document.createElement('option');
    option.value = r;
    option.textContent = r;
    regionSelect.appendChild(option);
  });

  // Initialize Choices.js for Month (Multi-select)
  const monthSelect = document.getElementById('monthFilter');
  Array.from(months).sort((a, b) => {
    // Basic MM/YYYY sort
    const [ma, ya] = a.split('/');
    const [mb, yb] = b.split('/');
    if (ya !== yb) return ya - yb;
    return ma - mb;
  }).forEach(m => {
    const option = document.createElement('option');
    option.value = m;
    option.textContent = m;
    monthSelect.appendChild(option);
  });

  state.choicesInstances.month = new Choices(monthSelect, {
    removeItemButton: true,
    searchEnabled: false,
    placeholderValue: 'Selecione os meses',
    itemSelectText: ''
  });

  // Event Listeners
  regionSelect.addEventListener('change', (e) => {
    state.filters.region = e.target.value;
    updateMunicipalityDropdown(municipalities);
    updateDashboard();
  });

  document.getElementById('municipalityFilter').addEventListener('change', (e) => {
    state.filters.municipality = e.target.value;
    updateDashboard();
  });

  monthSelect.addEventListener('change', (e) => {
    // Get selected values from choices
    const selected = state.choicesInstances.month.getValue(true);
    state.filters.months = selected;
    updateDashboard();
  });

  // Populate initial municipalities
  updateMunicipalityDropdown(municipalities);
}

function updateMunicipalityDropdown(municipalitiesMap) {
  const munSelect = document.getElementById('municipalityFilter');
  const currentRegion = state.filters.region;
  
  // Clear current options except the first one
  munSelect.innerHTML = '<option value="">Todos os Municípios</option>';
  
  let munsToAdd = new Set();
  if (currentRegion && municipalitiesMap.has(currentRegion)) {
    munsToAdd = municipalitiesMap.get(currentRegion);
  } else if (!currentRegion) {
    // If no region, add all municipalities
    municipalitiesMap.forEach(muns => {
      muns.forEach(m => munsToAdd.add(m));
    });
  }

  Array.from(munsToAdd).sort().forEach(m => {
    const option = document.createElement('option');
    option.value = m;
    option.textContent = m;
    munSelect.appendChild(option);
  });

  state.filters.municipality = ''; // Reset municipality selection
}

// Filtering Logic
function filterData(dataset) {
  return dataset.filter(row => {
    const matchRegion = !state.filters.region || row['Região'] === state.filters.region;
    const matchMun = !state.filters.municipality || row['Município'] === state.filters.municipality;
    const matchMonth = state.filters.months.length === 0 || state.filters.months.includes(row['Mês/Ano']);
    
    return matchRegion && matchMun && matchMonth;
  });
}

// Time String to Hours Converter (HH:MM:SS)
function timeToHours(timeStr) {
  if (!timeStr || timeStr === '-' || timeStr === '0') return 0;
  const parts = timeStr.split(':');
  if (parts.length === 3) {
    return parseInt(parts[0]) + (parseInt(parts[1]) / 60) + (parseInt(parts[2]) / 3600);
  }
  return 0;
}

function formatHours(hours) {
  if (!hours || isNaN(hours)) return "00:00:00";
  const totalSeconds = Math.round(hours * 3600);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function formatNumber(num) {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(num);
}

// Dashboard Update Logic
function updateDashboard() {
  const filteredPontuacao = filterData(state.pontuacao);
  const filteredAtendidos = filterData(state.atendidos);
  const filteredTempos = filterData(state.tempos);

  calculatePontuacoes(filteredPontuacao);
  calculateTempos(filteredTempos);
  calculateAtendimento(filteredAtendidos);
  renderTables(filteredPontuacao, filteredTempos, filteredAtendidos);
}

// --- KPI Calculations ---

function calculatePontuacoes(pont) {
  const container = document.getElementById('pontuacoes-container');
  container.innerHTML = '';

  let sumIndAtend = 0;
  let countIndAtend = 0;

  const docTypes = {};

  pont.forEach(r => {
    const tipo = r['Sigla Tipo Documento'];
    if (!tipo) return;

    if (tipo === '-') {
      const val = parseFloat(r['Pont Ind Atendimento']);
      if (!isNaN(val)) {
        sumIndAtend += val;
        countIndAtend++;
      }
    } else {
      if (!docTypes[tipo]) {
        docTypes[tipo] = {
          sumDocs: 0,
          countDocs: 0,
          sumTempo: 0,
          countTempo: 0
        };
      }
      const valDocs = parseFloat(r['Pont Doc Habilitados']);
      if (!isNaN(valDocs)) {
        docTypes[tipo].sumDocs += valDocs;
        docTypes[tipo].countDocs++;
      }

      const valTempo = parseFloat(r['Pont Tempo Analise']);
      if (!isNaN(valTempo)) {
        docTypes[tipo].sumTempo += valTempo;
        docTypes[tipo].countTempo++;
      }
    }
  });

  const avgIndAtend = countIndAtend > 0 ? (sumIndAtend / countIndAtend) : 0;

  let html = `
    <div class="cards-grid" style="margin-bottom: 2.5rem;">
      <div class="kpi-card highlight">
        <div class="kpi-icon purple"><i class="ph ph-users"></i></div>
        <div class="kpi-details">
          <h3>Índice de Atendimento (Geral)</h3>
          <p class="kpi-value">${formatNumber(avgIndAtend)}</p>
        </div>
      </div>
    </div>
  `;

  // Documentos Habilitados
  html += `<h3 style="margin-bottom: 1.25rem; color: var(--text-main); font-size: 1.2rem;"><i class="ph ph-file-text" style="color: var(--accent-green); margin-right: 0.5rem; vertical-align: middle;"></i>Pontuação: Documentos Habilitados</h3>`;
  html += `<div class="cards-grid" style="margin-bottom: 2.5rem;">`;
  for (const [tipo, metrics] of Object.entries(docTypes).sort()) {
    const avgDocs = metrics.countDocs > 0 ? (metrics.sumDocs / metrics.countDocs) : 0;
    html += `
      <div class="kpi-card">
        <div class="kpi-icon green"><i class="ph ph-check"></i></div>
        <div class="kpi-details">
          <h3>${tipo}</h3>
          <p class="kpi-value">${formatNumber(avgDocs)}</p>
        </div>
      </div>
    `;
  }
  html += `</div>`;

  // Tempo de Análise
  html += `<h3 style="margin-bottom: 1.25rem; color: var(--text-main); font-size: 1.2rem;"><i class="ph ph-hourglass-high" style="color: var(--accent-orange); margin-right: 0.5rem; vertical-align: middle;"></i>Pontuação: Tempo de Análise</h3>`;
  html += `<div class="cards-grid">`;
  for (const [tipo, metrics] of Object.entries(docTypes).sort()) {
    const avgTempo = metrics.countTempo > 0 ? (metrics.sumTempo / metrics.countTempo) : 0;
    html += `
      <div class="kpi-card">
        <div class="kpi-icon orange"><i class="ph ph-clock"></i></div>
        <div class="kpi-details">
          <h3>${tipo}</h3>
          <p class="kpi-value">${formatNumber(avgTempo)}</p>
        </div>
      </div>
    `;
  }
  html += `</div>`;

  if (pont.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted)">Nenhum dado encontrado para os filtros selecionados.</p>';
  } else {
    container.innerHTML = html;
  }
}

function calculateTempos(temp) {
  const container = document.getElementById('tempos-container');
  container.innerHTML = ''; // Clear previous content

  // Group data by Tipo Documento
  const groups = {};
  temp.forEach(r => {
    const tipo = r['Tipo Documento'];
    if (!tipo) return;
    if (!groups[tipo]) {
      groups[tipo] = {
        sumTimeHrs: 0,
        countTime: 0, // Count of processes with time > 0 for avg calculation
        totalAnalises: 0,
        t_zero: 0,
        t_0_24: 0,
        t_24_48: 0,
        t_48_1w: 0,
        t_1w_1m: 0,
        t_gt_1m: 0
      };
    }

    const hrs = timeToHours(r['Média Tempo de Analise']);
    const qtd = parseInt(r['Qtd Analise'] || 0);
    
    // We treat each 'Qtd Analise' as having this average time, 
    // or we just count rows. The prompt says "quantos processos tem tempo...".
    // Usually 'Qtd Analise' is the number of processes. So if Qtd Analise is 2, 
    // and time is 10h, it means 2 processes have this time.
    
    if (hrs > 0) {
      groups[tipo].sumTimeHrs += (hrs * qtd);
      groups[tipo].countTime += qtd;
    }
    
    groups[tipo].totalAnalises += qtd;

    // Bucket categorization
    if (hrs === 0) {
      groups[tipo].t_zero += qtd;
    } else if (hrs > 0 && hrs < 24) {
      groups[tipo].t_0_24 += qtd;
    } else if (hrs >= 24 && hrs < 48) {
      groups[tipo].t_24_48 += qtd;
    } else if (hrs >= 48 && hrs < 168) { // 1 semana = 168h
      groups[tipo].t_48_1w += qtd;
    } else if (hrs >= 168 && hrs < 720) { // 1 mês ~= 720h (30 dias)
      groups[tipo].t_1w_1m += qtd;
    } else if (hrs >= 720) {
      groups[tipo].t_gt_1m += qtd;
    }
  });

  // Generate HTML for each group
  const fragment = document.createDocumentFragment();
  
  for (const [tipo, metrics] of Object.entries(groups).sort()) {
    const avgTime = metrics.countTime > 0 ? (metrics.sumTimeHrs / metrics.countTime) : 0;
    
    const block = document.createElement('div');
    // Using simple margin bottom to separate document types instead of a bordered block 
    // to keep it cleaner, or keep doc-type-block but remove its background.
    block.style.marginBottom = '3rem';
    
    block.innerHTML = `
      <div class="doc-type-header" style="border-bottom: 2px solid var(--accent-red); margin-bottom: 1.5rem; display: inline-flex; padding-right: 2rem;">
        <i class="ph ph-file-text" style="font-size: 2rem; color: var(--accent-red);"></i>
        <h3 style="font-size: 1.5rem;">${tipo}</h3>
      </div>
      <div class="cards-grid">
        <div class="kpi-card">
          <div class="kpi-icon red"><i class="ph ph-clock-countdown"></i></div>
          <div class="kpi-details">
            <h3>Tempo Médio</h3>
            <p class="kpi-value">${formatHours(avgTime)}</p>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon yellow"><i class="ph ph-magnifying-glass"></i></div>
          <div class="kpi-details">
            <h3>Total Analisado</h3>
            <p class="kpi-value">${formatNumber(metrics.totalAnalises)}</p>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon green"><i class="ph ph-check-circle"></i></div>
          <div class="kpi-details">
            <h3>Tempo = 0</h3>
            <p class="kpi-value">${formatNumber(metrics.t_zero)}</p>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon blue"><i class="ph ph-clock"></i></div>
          <div class="kpi-details">
            <h3>0 a 24 Hrs</h3>
            <p class="kpi-value">${formatNumber(metrics.t_0_24)}</p>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon blue"><i class="ph ph-clock"></i></div>
          <div class="kpi-details">
            <h3>24 a 48 Hrs</h3>
            <p class="kpi-value">${formatNumber(metrics.t_24_48)}</p>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon orange"><i class="ph ph-hourglass-low"></i></div>
          <div class="kpi-details">
            <h3>48h a 1 Semana</h3>
            <p class="kpi-value">${formatNumber(metrics.t_48_1w)}</p>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon orange"><i class="ph ph-hourglass-medium"></i></div>
          <div class="kpi-details">
            <h3>1 Semana a 1 Mês</h3>
            <p class="kpi-value">${formatNumber(metrics.t_1w_1m)}</p>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon red"><i class="ph ph-hourglass-high"></i></div>
          <div class="kpi-details">
            <h3>Mais de 1 Mês</h3>
            <p class="kpi-value">${formatNumber(metrics.t_gt_1m)}</p>
          </div>
        </div>
      </div>
    `;
    fragment.appendChild(block);
  }
  
  if (Object.keys(groups).length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted)">Nenhum dado encontrado para os filtros selecionados.</p>';
  } else {
    container.appendChild(fragment);
  }
}

function calculateAtendimento(atend) {
  let totalSol = 0;
  let totalAtend = 0;

  atend.forEach(r => {
    totalSol += parseInt(r['Qtd. Solicitações'] || 0);
    totalAtend += parseInt(r['Qtd. Solicitações Atendidas'] || 0);
  });

  const taxa = totalSol > 0 ? (totalAtend / totalSol) * 100 : 0;

  document.getElementById('kpi-atend-solicitado').textContent = formatNumber(totalSol);
  document.getElementById('kpi-atend-atendido').textContent = formatNumber(totalAtend);
  document.getElementById('kpi-atend-taxa').textContent = formatNumber(taxa) + '%';
}

// --- Tables Generation ---

function generateTableHTML(data) {
  if (!data || data.length === 0) {
    return '<p style="padding: 1.5rem; color: var(--text-muted); text-align: center;">Nenhum registro encontrado para os filtros atuais.</p>';
  }

  const leftAlignCols = ['Região', 'Município', 'Tipo Documento', 'Protocolo'];
  const headers = Object.keys(data[0]);
  
  let html = '<table><thead><tr>';
  headers.forEach(h => {
    const alignStyle = leftAlignCols.includes(h) ? 'text-align: left;' : 'text-align: center;';
    html += `<th style="${alignStyle}">${h}</th>`;
  });
  html += '</tr></thead><tbody>';

  // Limit to max 500 rows to prevent extreme lag if filtering returns too much
  const displayData = data.slice(0, 500);

  displayData.forEach(row => {
    html += '<tr>';
    headers.forEach(h => {
      const alignStyle = leftAlignCols.includes(h) ? 'text-align: left;' : 'text-align: center;';
      let val = row[h];
      if (val === undefined || val === null) val = '';
      html += `<td style="${alignStyle}">${val}</td>`;
    });
    html += '</tr>';
  });

  html += '</tbody></table>';
  
  if (data.length > 500) {
    html += `<p style="padding: 1rem; color: var(--text-muted); text-align: center; font-size: 0.85rem;">Exibindo as primeiras 500 linhas de ${data.length} totais.</p>`;
  }
  
  return html;
}

function renderTables(pont, temp, atend) {
  // 1. Pontuação Doc Habilitados
  const pontDocs = pont
    .filter(r => r['Sigla Tipo Documento'] !== '-')
    .map(r => ({
      'Região': r['Região'],
      'Município': r['Município'],
      'Tipo Documento': r['Sigla Tipo Documento'],
      'Mês/Ano': r['Mês/Ano'],
      'Pontuação': r['Pont Doc Habilitados']
    }));

  // 2. Pontuação Tempo Análise
  const pontTempo = pont
    .filter(r => r['Sigla Tipo Documento'] !== '-')
    .map(r => ({
      'Região': r['Região'],
      'Município': r['Município'],
      'Tipo Documento': r['Sigla Tipo Documento'],
      'Mês/Ano': r['Mês/Ano'],
      'Pontuação': r['Pont Tempo Analise']
    }));

  // 3. Pontuação Índice Atendimento
  const pontInd = pont
    .filter(r => r['Sigla Tipo Documento'] === '-')
    .map(r => ({
      'Região': r['Região'],
      'Município': r['Município'],
      'Mês/Ano': r['Mês/Ano'],
      'Pontuação': r['Pont Ind Atendimento']
    }));

  document.getElementById('table-pont-docs-container').innerHTML = generateTableHTML(pontDocs);
  document.getElementById('table-pont-tempo-container').innerHTML = generateTableHTML(pontTempo);
  document.getElementById('table-pont-ind-container').innerHTML = generateTableHTML(pontInd);

  document.getElementById('table-tempos-container').innerHTML = generateTableHTML(temp);
  document.getElementById('table-solicitacoes-container').innerHTML = generateTableHTML(atend);
}
