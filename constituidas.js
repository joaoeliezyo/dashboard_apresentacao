// State
const state = {
  constituidas: [],
  filters: {
    municipality: '',
    month: ''
  },
  charts: {
    evolucao: null,
    porte: null,
    natureza: null,
    secao: null,
    classificacao: null
  }
};

// Custom Choices.js instances
let municipalitySelect, monthSelect;

const monthOrder = {
  'jan': 1, 'fev': 2, 'mar': 3, 'abr': 4, 'mai': 5, 'jun': 6,
  'jul': 7, 'ago': 8, 'set': 9, 'out': 10, 'nov': 11, 'dez': 12
};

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
    document.getElementById('loader').innerHTML = '<p style="color:var(--md-sys-color-error)">Erro ao carregar os dados. Verifique o arquivo Constituidas.csv no diretório raiz.</p>';
  }
});

function initSelects() {
  municipalitySelect = new Choices('#municipalityFilter', {
    searchEnabled: true,
    itemSelectText: '',
    shouldSort: false,
    placeholderValue: 'Todos os Municípios'
  });

  monthSelect = new Choices('#monthFilter', {
    searchEnabled: false,
    itemSelectText: '',
    shouldSort: false,
    placeholderValue: 'Todos os Meses'
  });

  document.getElementById('municipalityFilter').addEventListener('change', (e) => {
    state.filters.municipality = e.target.value;
    updateDashboard();
  });

  document.getElementById('monthFilter').addEventListener('change', (e) => {
    state.filters.month = e.target.value;
    updateDashboard();
  });
}

async function loadData() {
  return new Promise((resolve, reject) => {
    Papa.parse('./Constituidas.csv', {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        state.constituidas = results.data;
        resolve();
      },
      error: (err) => reject(err)
    });
  });
}

function populateFilters() {
  const municipalities = new Set();
  const months = new Set();
  
  state.constituidas.forEach(row => {
    if (row['Municipio']) municipalities.add(row['Municipio'].trim());
    if (row['Mês da Constituicao']) months.add(row['Mês da Constituicao'].trim().toLowerCase());
  });

  const munOptions = Array.from(municipalities).sort().map(m => ({ value: m, label: m }));
  munOptions.unshift({ value: '', label: 'Todos os Municípios' });
  municipalitySelect.setChoices(munOptions, 'value', 'label', true);

  const monthOptions = Array.from(months)
    .sort((a, b) => (monthOrder[a] || 99) - (monthOrder[b] || 99))
    .map(m => ({ value: m, label: m.charAt(0).toUpperCase() + m.slice(1) }));
  monthOptions.unshift({ value: '', label: 'Todos os Meses' });
  monthSelect.setChoices(monthOptions, 'value', 'label', true);
}

function filterData() {
  return state.constituidas.filter(row => {
    const munMatch = !state.filters.municipality || (row['Municipio'] && row['Municipio'].trim() === state.filters.municipality);
    const monthMatch = !state.filters.month || (row['Mês da Constituicao'] && row['Mês da Constituicao'].trim().toLowerCase() === state.filters.month);
    return munMatch && monthMatch;
  });
}

function getTopCategory(data, key) {
  if (!data || data.length === 0) return '-';
  const counts = {};
  let maxCount = 0;
  let topCat = '-';
  
  data.forEach(r => {
    const val = r[key];
    if (val && val.trim() !== '') {
      const cleanVal = val.trim();
      counts[cleanVal] = (counts[cleanVal] || 0) + 1;
      if (counts[cleanVal] > maxCount) {
        maxCount = counts[cleanVal];
        topCat = cleanVal;
      }
    }
  });
  return topCat;
}

function getCounts(data, key) {
  const counts = {};
  data.forEach(r => {
    const val = r[key];
    if (val && val.trim() !== '') {
      const cleanVal = val.trim();
      counts[cleanVal] = (counts[cleanVal] || 0) + 1;
    }
  });
  return counts;
}

// Chart.js Configuration MD3 Light Theme
Chart.defaults.color = '#404943';
Chart.defaults.font.family = 'Roboto, sans-serif';

const commonOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      labels: { color: '#191C1A', font: { size: 13 } }
    },
    tooltip: {
      backgroundColor: '#F0F3EB',
      titleColor: '#191C1A',
      bodyColor: '#404943',
      borderColor: '#BFC9C2',
      borderWidth: 1,
      padding: 12
    }
  }
};

const commonScales = {
  x: {
    grid: { color: 'rgba(0, 0, 0, 0.05)', drawBorder: false },
    ticks: { color: '#404943' }
  },
  y: {
    grid: { color: 'rgba(0, 0, 0, 0.05)', drawBorder: false },
    ticks: { color: '#404943' },
    beginAtZero: true
  }
};

const colorPalette = [
  '#006874', // Primary
  '#4A6267', // Secondary
  '#BA1A1A', // Error/Red
  '#146C2E', // Green
  '#6F43C0', // Purple
  '#8C5000', // Orange
  '#001F24',
  '#BFC9C2'
];

function formatNumber(num) {
  return new Intl.NumberFormat('pt-BR').format(num);
}

function updateDashboard() {
  const filteredData = filterData();

  // Update KPIs
  document.getElementById('kpi-total').textContent = formatNumber(filteredData.length);
  document.getElementById('kpi-top-porte').textContent = getTopCategory(filteredData, 'Porte');
  document.getElementById('kpi-top-natureza').textContent = getTopCategory(filteredData, 'Natureza Jurídica');
  document.getElementById('kpi-top-secao').textContent = getTopCategory(filteredData, 'Seção Atividade');

  // Render Charts
  renderEvolucaoChart(filteredData);
  renderPorteChart(filteredData);
  renderNaturezaChart(filteredData);
  renderSecaoChart(filteredData);
  renderClassificacaoChart(filteredData);
}

function renderEvolucaoChart(data) {
  const counts = getCounts(data, 'Mês da Constituicao');
  
  // Sort months
  const months = Object.keys(counts).sort((a, b) => (monthOrder[a.toLowerCase()] || 99) - (monthOrder[b.toLowerCase()] || 99));
  const dataset = months.map(m => counts[m]);

  const ctx = document.getElementById('chartEvolucao').getContext('2d');
  if (state.charts.evolucao) state.charts.evolucao.destroy();

  state.charts.evolucao = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months.map(m => m.charAt(0).toUpperCase() + m.slice(1)),
      datasets: [{
        label: 'Empresas Constituídas',
        data: dataset,
        backgroundColor: 'rgba(0, 104, 116, 0.8)', // Primary color with opacity
        borderRadius: 4
      }]
    },
    options: {
      ...commonOptions,
      scales: commonScales
    }
  });
}

function renderPorteChart(data) {
  const counts = getCounts(data, 'Porte');
  const labels = Object.keys(counts);
  const dataset = labels.map(l => counts[l]);

  const ctx = document.getElementById('chartPorte').getContext('2d');
  if (state.charts.porte) state.charts.porte.destroy();

  state.charts.porte = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: dataset,
        backgroundColor: colorPalette.slice(0, labels.length),
        borderWidth: 2,
        borderColor: '#FBFDF9'
      }]
    },
    options: {
      ...commonOptions,
      cutout: '65%'
    }
  });
}

function renderClassificacaoChart(data) {
  const counts = getCounts(data, 'Tipo Classificação Empresa');
  const labels = Object.keys(counts);
  const dataset = labels.map(l => counts[l]);

  const ctx = document.getElementById('chartClassificacao').getContext('2d');
  if (state.charts.classificacao) state.charts.classificacao.destroy();

  state.charts.classificacao = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: dataset,
        backgroundColor: colorPalette.slice(0, labels.length).reverse(),
        borderWidth: 2,
        borderColor: '#FBFDF9'
      }]
    },
    options: {
      ...commonOptions,
      cutout: '65%'
    }
  });
}

function renderNaturezaChart(data) {
  const counts = getCounts(data, 'Natureza Jurídica');
  // Sort descending
  const sortedLabels = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const dataset = sortedLabels.map(l => counts[l]);

  const ctx = document.getElementById('chartNatureza').getContext('2d');
  if (state.charts.natureza) state.charts.natureza.destroy();

  state.charts.natureza = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: sortedLabels,
      datasets: [{
        label: 'Quantidade',
        data: dataset,
        backgroundColor: 'rgba(74, 98, 103, 0.8)', // Secondary color
        borderRadius: 4
      }]
    },
    options: {
      ...commonOptions,
      indexAxis: 'y', // Horizontal bar chart due to long names
      scales: {
        x: commonScales.x,
        y: {
          ...commonScales.y,
          ticks: {
            ...commonScales.y.ticks,
            callback: function(value, index) {
              const label = this.getLabelForValue(value);
              return label.length > 25 ? label.substr(0, 25) + '...' : label;
            }
          }
        }
      },
      plugins: {
        ...commonOptions.plugins,
        tooltip: {
          ...commonOptions.plugins.tooltip,
          callbacks: {
            title: function(context) {
              return context[0].label; // Full name on tooltip
            }
          }
        }
      }
    }
  });
}

function renderSecaoChart(data) {
  const counts = getCounts(data, 'Seção Atividade');
  const sortedLabels = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const dataset = sortedLabels.map(l => counts[l]);

  const ctx = document.getElementById('chartSecao').getContext('2d');
  if (state.charts.secao) state.charts.secao.destroy();

  state.charts.secao = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: sortedLabels,
      datasets: [{
        label: 'Quantidade',
        data: dataset,
        backgroundColor: 'rgba(20, 108, 46, 0.8)', // Green
        borderRadius: 4
      }]
    },
    options: {
      ...commonOptions,
      indexAxis: 'y', // Horizontal bar chart
      scales: {
        x: commonScales.x,
        y: {
          ...commonScales.y,
          ticks: {
            ...commonScales.y.ticks,
            callback: function(value, index) {
              const label = this.getLabelForValue(value);
              return label.length > 25 ? label.substr(0, 25) + '...' : label;
            }
          }
        }
      },
      plugins: {
        ...commonOptions.plugins,
        tooltip: {
          ...commonOptions.plugins.tooltip,
          callbacks: {
            title: function(context) {
              return context[0].label;
            }
          }
        }
      }
    }
  });
}
