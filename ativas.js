// State
const state = {
  ativas: [],
  filters: {
    municipality: ''
  },
  charts: {
    porte: null,
    natureza: null,
    secao: null,
    classificacao: null
  }
};

// Custom Choices.js instance
let municipalitySelect;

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
    document.getElementById('loader').innerHTML = '<p style="color:var(--md-sys-color-error)">Erro ao carregar os dados. Verifique o arquivo "Empresas ativas.csv" no diretório raiz.</p>';
  }
});

function initSelects() {
  municipalitySelect = new Choices('#municipalityFilter', {
    searchEnabled: true,
    itemSelectText: '',
    shouldSort: false,
    placeholderValue: 'Todos os Municípios'
  });

  document.getElementById('municipalityFilter').addEventListener('change', (e) => {
    state.filters.municipality = e.target.value;
    updateDashboard();
  });
}

async function loadData() {
  return new Promise((resolve, reject) => {
    Papa.parse('./Empresas ativas.csv', {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        state.ativas = results.data;
        resolve();
      },
      error: (err) => reject(err)
    });
  });
}

function populateFilters() {
  const municipalities = new Set();
  
  state.ativas.forEach(row => {
    if (row['Municipio - PI']) municipalities.add(row['Municipio - PI'].trim());
  });

  const munOptions = Array.from(municipalities).sort().map(m => ({ value: m, label: m }));
  munOptions.unshift({ value: '', label: 'Todos os Municípios' });
  municipalitySelect.setChoices(munOptions, 'value', 'label', true);
}

function filterData() {
  return state.ativas.filter(row => {
    return !state.filters.municipality || (row['Municipio - PI'] && row['Municipio - PI'].trim() === state.filters.municipality);
  });
}

function normalizeValue(val) {
  if (!val || val.trim() === '' || val.trim() === '-') return 'Não Informado';
  return val.trim();
}

function getTopCategory(data, key) {
  if (!data || data.length === 0) return '-';
  const counts = {};
  let maxCount = 0;
  let topCat = '-';
  
  data.forEach(r => {
    let val = normalizeValue(r[key]);
    if (val !== 'Não Informado') {
      counts[val] = (counts[val] || 0) + 1;
      if (counts[val] > maxCount) {
        maxCount = counts[val];
        topCat = val;
      }
    }
  });
  return topCat === '-' ? 'Nenhum' : topCat;
}

function getCounts(data, key) {
  const counts = {};
  data.forEach(r => {
    const val = normalizeValue(r[key]);
    counts[val] = (counts[val] || 0) + 1;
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
  renderPorteChart(filteredData);
  renderNaturezaChart(filteredData);
  renderSecaoChart(filteredData);
  renderClassificacaoChart(filteredData);
}

function renderPorteChart(data) {
  const counts = getCounts(data, 'Porte');
  const labels = Object.keys(counts).sort((a,b) => counts[b] - counts[a]);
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
  const labels = Object.keys(counts).sort((a,b) => counts[b] - counts[a]);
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
