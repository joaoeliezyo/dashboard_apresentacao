// State
const state = {
  pontuacao: [],
  atendidos: [],
  tempos: [],
  filters: {
    region: '',
    municipality: ''
  },
  charts: {
    pontuacoes: null,
    tempos: null,
    atendimentos: null
  }
};

// Custom Choices.js instances
let regionSelect, municipalitySelect;

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  initSelects();
  
  try {
    await loadData();
    populateFilters();
    updateDashboard();
    
    document.getElementById('loader').classList.add('hidden');
    document.getElementById('dashboard-grid').classList.remove('hidden');
  } catch (err) {
    console.error('Error loading data:', err);
    document.getElementById('loader').innerHTML = '<p style="color:var(--accent-red)">Erro ao carregar os dados. Verifique os arquivos CSV no diretório raiz.</p>';
  }
});

function initSelects() {
  regionSelect = new Choices('#regionFilter', {
    searchEnabled: true,
    itemSelectText: '',
    shouldSort: false,
    placeholderValue: 'Todas as Regiões'
  });

  municipalitySelect = new Choices('#municipalityFilter', {
    searchEnabled: true,
    itemSelectText: '',
    shouldSort: false,
    placeholderValue: 'Todos os Municípios'
  });

  document.getElementById('regionFilter').addEventListener('change', (e) => {
    state.filters.region = e.target.value;
    updateMunicipalityDropdown();
    updateDashboard();
  });

  document.getElementById('municipalityFilter').addEventListener('change', (e) => {
    state.filters.municipality = e.target.value;
    updateDashboard();
  });
}

async function loadData() {
  const parseCSV = (url) => {
    return new Promise((resolve, reject) => {
      Papa.parse(url, {
        download: true,
        header: true,
        skipEmptyLines: true,
        complete: (results) => resolve(results.data),
        error: (err) => reject(err)
      });
    });
  };

  const [pontData, atendData, tempData] = await Promise.all([
    parseCSV('./Distribuição Pontuação - May 6, 2026.csv'),
    parseCSV('./Solicitados x Atendidos - May 6, 2026.csv'),
    parseCSV('./Tempo Médio x Quantidade Analise - May 6, 2026.csv')
  ]);

  state.pontuacao = pontData;
  state.atendidos = atendData;
  state.tempos = tempData;
}

function populateFilters() {
  const regions = new Set();
  
  // Collect from all datasets
  [state.pontuacao, state.atendidos, state.tempos].forEach(dataset => {
    dataset.forEach(row => {
      if (row['Região']) regions.add(row['Região'].trim());
    });
  });

  const regionOptions = Array.from(regions).sort().map(r => ({ value: r, label: r }));
  regionOptions.unshift({ value: '', label: 'Todas as Regiões' });
  regionSelect.setChoices(regionOptions, 'value', 'label', true);

  updateMunicipalityDropdown();
}

function updateMunicipalityDropdown() {
  const municipalities = new Set();
  const selectedRegion = state.filters.region;

  [state.pontuacao, state.atendidos, state.tempos].forEach(dataset => {
    dataset.forEach(row => {
      if (row['Região'] && row['Município']) {
        if (!selectedRegion || row['Região'].trim() === selectedRegion) {
          municipalities.add(row['Município'].trim());
        }
      }
    });
  });

  const munOptions = Array.from(municipalities).sort().map(m => ({ value: m, label: m }));
  munOptions.unshift({ value: '', label: 'Todos os Municípios' });
  
  municipalitySelect.clearStore();
  municipalitySelect.setChoices(munOptions, 'value', 'label', true);
  
  state.filters.municipality = '';
}

function filterData(data) {
  return data.filter(row => {
    const regionMatch = !state.filters.region || (row['Região'] && row['Região'].trim() === state.filters.region);
    const munMatch = !state.filters.municipality || (row['Município'] && row['Município'].trim() === state.filters.municipality);
    return regionMatch && munMatch;
  });
}

function parseMonthString(monthStr) {
  // Converts "MM/YYYY" to a sortable primitive or Date
  if (!monthStr || !monthStr.includes('/')) return 0;
  const [m, y] = monthStr.split('/');
  return new Date(parseInt(y), parseInt(m) - 1).getTime();
}

// Chart Global Settings
Chart.defaults.color = '#404943';
Chart.defaults.font.family = 'Roboto, sans-serif';

const commonOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      labels: {
        color: '#191C1A',
        font: { size: 13 }
      }
    },
    tooltip: {
      backgroundColor: '#F0F3EB',
      titleColor: '#191C1A',
      bodyColor: '#404943',
      borderColor: '#BFC9C2',
      borderWidth: 1,
      padding: 12
    }
  },
  scales: {
    x: {
      grid: {
        color: 'rgba(0, 0, 0, 0.05)',
        drawBorder: false
      },
      ticks: { color: '#404943' }
    },
    y: {
      grid: {
        color: 'rgba(0, 0, 0, 0.05)',
        drawBorder: false
      },
      ticks: { color: '#404943' },
      beginAtZero: true
    }
  }
};

function updateDashboard() {
  const filteredPontuacao = filterData(state.pontuacao);
  const filteredAtendidos = filterData(state.atendidos);
  const filteredTempos = filterData(state.tempos);

  renderPontuacoesChart(filteredPontuacao);
  renderTemposChart(filteredTempos);
  renderAtendimentosChart(filteredAtendidos);
}

function getSortedMonths(dataset) {
  const monthsSet = new Set();
  dataset.forEach(r => {
    if (r['Mês/Ano']) monthsSet.add(r['Mês/Ano']);
  });
  return Array.from(monthsSet).sort((a, b) => parseMonthString(a) - parseMonthString(b));
}

function timeToHours(timeStr) {
  if (!timeStr || timeStr.trim() === '') return 0;
  const parts = timeStr.split(':');
  if (parts.length !== 3) return 0;
  return parseInt(parts[0]) + (parseInt(parts[1]) / 60) + (parseInt(parts[2]) / 3600);
}

function renderPontuacoesChart(pont) {
  const months = getSortedMonths(pont);
  
  // Aggregate averages by month for Documentos, Tempos, and Índice Atendimento
  const dataMap = {};
  months.forEach(m => dataMap[m] = { 
    sumDocs: 0, countDocs: 0, 
    sumTempo: 0, countTempo: 0, 
    sumInd: 0, countInd: 0 
  });

  pont.forEach(r => {
    const m = r['Mês/Ano'];
    if (!m || !dataMap[m]) return;
    
    if (r['Sigla Tipo Documento'] === '-') {
      const val = parseFloat(r['Pont Ind Atendimento']);
      if (!isNaN(val)) {
        dataMap[m].sumInd += val;
        dataMap[m].countInd++;
      }
    } else {
      const valDocs = parseFloat(r['Pont Doc Habilitados']);
      if (!isNaN(valDocs)) {
        dataMap[m].sumDocs += valDocs;
        dataMap[m].countDocs++;
      }
      const valTempo = parseFloat(r['Pont Tempo Analise']);
      if (!isNaN(valTempo)) {
        dataMap[m].sumTempo += valTempo;
        dataMap[m].countTempo++;
      }
    }
  });

  const dsDocs = months.map(m => dataMap[m].countDocs > 0 ? (dataMap[m].sumDocs / dataMap[m].countDocs).toFixed(1) : 0);
  const dsTempo = months.map(m => dataMap[m].countTempo > 0 ? (dataMap[m].sumTempo / dataMap[m].countTempo).toFixed(1) : 0);
  const dsInd = months.map(m => dataMap[m].countInd > 0 ? (dataMap[m].sumInd / dataMap[m].countInd).toFixed(1) : 0);

  const ctx = document.getElementById('chartPontuacoes').getContext('2d');
  
  if (state.charts.pontuacoes) {
    state.charts.pontuacoes.destroy();
  }

  state.charts.pontuacoes = new Chart(ctx, {
    type: 'line',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Documentos Habilitados (Média)',
          data: dsDocs,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          tension: 0.3,
          fill: true
        },
        {
          label: 'Tempo de Análise (Média)',
          data: dsTempo,
          borderColor: '#f59e0b',
          backgroundColor: 'rgba(245, 158, 11, 0.1)',
          tension: 0.3,
          fill: true
        },
        {
          label: 'Índice de Atendimento (Geral)',
          data: dsInd,
          borderColor: '#8b5cf6',
          backgroundColor: 'rgba(139, 92, 246, 0.1)',
          tension: 0.3,
          fill: true
        }
      ]
    },
    options: commonOptions
  });
}

function renderTemposChart(temp) {
  const months = getSortedMonths(temp);
  
  // Find unique document types
  const docTypes = new Set();
  temp.forEach(r => {
    if (r['Tipo Documento']) docTypes.add(r['Tipo Documento'].trim());
  });
  const typesArray = Array.from(docTypes).sort();

  const dataMap = {};
  months.forEach(m => {
    dataMap[m] = {};
    typesArray.forEach(t => {
      dataMap[m][t] = { sumHrs: 0, count: 0 };
    });
  });

  temp.forEach(r => {
    const m = r['Mês/Ano'];
    const t = r['Tipo Documento'] ? r['Tipo Documento'].trim() : null;
    if (!m || !t || !dataMap[m] || !dataMap[m][t]) return;
    
    const hrs = timeToHours(r['Média Tempo de Analise']);
    if (hrs > 0) {
      dataMap[m][t].sumHrs += hrs;
      dataMap[m][t].count++;
    }
  });

  const colors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];

  const datasets = typesArray.map((t, index) => {
    const ds = months.map(m => dataMap[m][t].count > 0 ? (dataMap[m][t].sumHrs / dataMap[m][t].count).toFixed(2) : 0);
    const color = colors[index % colors.length];
    return {
      label: t,
      data: ds,
      borderColor: color,
      backgroundColor: 'transparent',
      tension: 0.3,
      fill: false,
      borderWidth: 2
    };
  });

  const ctx = document.getElementById('chartTempos').getContext('2d');
  
  if (state.charts.tempos) {
    state.charts.tempos.destroy();
  }

  state.charts.tempos = new Chart(ctx, {
    type: 'line',
    data: {
      labels: months,
      datasets: datasets
    },
    options: {
      ...commonOptions,
      plugins: {
        ...commonOptions.plugins,
        tooltip: {
          ...commonOptions.plugins.tooltip,
          callbacks: {
            label: function(context) {
              return `${context.dataset.label}: ${context.parsed.y} Horas`;
            }
          }
        }
      }
    }
  });
}

function renderAtendimentosChart(atend) {
  const months = getSortedMonths(atend);
  
  const dataMap = {};
  months.forEach(m => dataMap[m] = { solicitados: 0, atendidos: 0 });

  atend.forEach(r => {
    const m = r['Mês/Ano'];
    if (!m || !dataMap[m]) return;
    dataMap[m].solicitados += parseInt(r['Qtd. Solicitações'] || 0);
    dataMap[m].atendidos += parseInt(r['Qtd. Solicitações Atendidas'] || 0);
  });

  const dsSol = months.map(m => dataMap[m].solicitados);
  const dsAtend = months.map(m => dataMap[m].atendidos);

  const ctx = document.getElementById('chartAtendimentos').getContext('2d');
  
  if (state.charts.atendimentos) {
    state.charts.atendimentos.destroy();
  }

  state.charts.atendimentos = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Total Solicitado',
          data: dsSol,
          backgroundColor: 'rgba(59, 130, 246, 0.8)',
          borderRadius: 4
        },
        {
          label: 'Total Atendido',
          data: dsAtend,
          backgroundColor: 'rgba(16, 185, 129, 0.8)',
          borderRadius: 4
        }
      ]
    },
    options: commonOptions
  });
}
