const INPUT_SIZES = [100, 1000, 5000, 10000, 50000, 100000];
let baseRecords = [];
let sortedBySize = {};
let chartObj = null;

// Memecah satu baris CSV dengan aman terhadap tanda kutip ganda
function splitCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

// Mengubah teks CSV menjadi array objek siswa dengan nilai akhir (rata-rata 3 skor)
function parseStudentCSV(csvText) {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const header = splitCSVLine(lines[0]).map((h) => h.toLowerCase());
  const mathIdx = header.indexOf("math score") !== -1 ? header.indexOf("math score") : 5;
  const readIdx = header.indexOf("reading score") !== -1 ? header.indexOf("reading score") : 6;
  const writeIdx = header.indexOf("writing score") !== -1 ? header.indexOf("writing score") : 7;

  const records = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const cols = splitCSVLine(lines[i]);
    const math = Number(cols[mathIdx]);
    const reading = Number(cols[readIdx]);
    const writing = Number(cols[writeIdx]);
    const finalScore = Number(((math + reading + writing) / 3).toFixed(2));

    records.push({
      rowNumber: i,
      gender: cols[0] || "-",
      race: cols[1] || "-",
      parentEducation: cols[2] || "-",
      lunch: cols[3] || "-",
      testPrep: cols[4] || "-",
      math,
      reading,
      writing,
      finalScore
    });
  }
  return records;
}

// Sampling untuk ukuran kecil, duplikasi/bootstrap deterministik untuk ukuran besar
function createSampledOrBootstrappedData(source, targetSize) {
  const output = [];
  if (source.length === 0) return output;

  if (targetSize <= source.length) {
    const step = source.length / targetSize;
    for (let i = 0; i < targetSize; i++) {
      const idx = Math.floor(i * step);
      output.push({ ...source[idx], sampleIndex: i + 1 });
    }
  } else {
    for (let i = 0; i < targetSize; i++) {
      const src = source[i % source.length];
      output.push({ ...src, sampleIndex: i + 1 });
    }
  }
  return output;
}

// Merge Sort manual berdasarkan finalScore (menaik) tanpa Array.prototype.sort()
function mergeSortManual(arr) {
  if (arr.length <= 1) return arr;
  const mid = Math.floor(arr.length / 2);
  const left = mergeSortManual(arr.slice(0, mid));
  const right = mergeSortManual(arr.slice(mid));
  return mergeSortedArrays(left, right);
}

function mergeSortedArrays(left, right) {
  const merged = [];
  let i = 0;
  let j = 0;

  while (i < left.length && j < right.length) {
    if (left[i].finalScore <= right[j].finalScore) {
      merged.push(left[i++]);
    } else {
      merged.push(right[j++]);
    }
  }
  while (i < left.length) merged.push(left[i++]);
  while (j < right.length) merged.push(right[j++]);
  return merged;
}

// Menyiapkan array terurut per ukuran input di luar pengukuran waktu pencarian
function prepareAllSizes(records) {
  baseRecords = records;
  sortedBySize = {};

  for (const size of INPUT_SIZES) {
    const subset = createSampledOrBootstrappedData(baseRecords, size);
    sortedBySize[size] = mergeSortManual(subset);
  }

  document.getElementById("datasetStatus").textContent =
    `Dataset aktif: ${baseRecords.length} data asli. Siap diuji pada ukuran ${INPUT_SIZES.join(", ")}.`;
}

// ==========================================
// ALGORITMA 1: BINARY SEARCH ITERATIF
// ==========================================
function binarySearchIterative(sortedArr, target) {
  let low = 0;
  let high = sortedArr.length - 1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const current = sortedArr[mid].finalScore;

    if (current === target) {
      return mid;
    } else if (current < target) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return -1;
}

// ==========================================
// ALGORITMA 2: BINARY SEARCH REKURSIF
// ==========================================
function binarySearchRecursive(sortedArr, target, low = 0, high = sortedArr.length - 1) {
  if (low > high) {
    return -1;
  }

  const mid = Math.floor((low + high) / 2);
  const current = sortedArr[mid].finalScore;

  if (current === target) {
    return mid;
  } else if (current < target) {
    return binarySearchRecursive(sortedArr, target, mid + 1, high);
  } else {
    return binarySearchRecursive(sortedArr, target, low, mid - 1);
  }
}

// Mengukur running time murni eksekusi search menggunakan performance.now()
function benchmarkSearchFn(searchFn, sortedArr, target, runs = 3000) {
  let foundIndex = -1;
  const start = performance.now();
  for (let r = 0; r < runs; r++) {
    foundIndex = searchFn(sortedArr, target);
  }
  const end = performance.now();

  return {
    foundIndex,
    avgMs: (end - start) / runs
  };
}

function renderSingleSearchCard(elementId, label, outcome, arr) {
  const el = document.getElementById(elementId);
  if (outcome.foundIndex === -1) {
    el.innerHTML = `
      <strong>${label}</strong><br />
      Status: Tidak ditemukan<br />
      Waktu rata-rata: <code>${outcome.avgMs.toFixed(6)} ms</code>
    `;
    return;
  }

  const item = arr[outcome.foundIndex];
  el.innerHTML = `
    <strong>${label}</strong><br />
    Indeks ditemukan: <code>${outcome.foundIndex}</code> | Nilai Akhir: <strong>${item.finalScore}</strong><br />
    Detail: Math ${item.math}, Reading ${item.reading}, Writing ${item.writing}<br />
    Waktu rata-rata: <code>${outcome.avgMs.toFixed(6)} ms</code>
  `;
}

document.getElementById("searchBtn").addEventListener("click", () => {
  const size = Number(document.getElementById("sizeSelect").value);
  const target = Number(Number(document.getElementById("targetInput").value).toFixed(2));
  const dataset = sortedBySize[size];

  if (!dataset || dataset.length === 0) return;

  const iterOut = benchmarkSearchFn(binarySearchIterative, dataset, target);
  const recOut = benchmarkSearchFn(binarySearchRecursive, dataset, target);

  renderSingleSearchCard("iterBox", "Binary Search Iteratif", iterOut, dataset);
  renderSingleSearchCard("recBox", "Binary Search Rekursif", recOut, dataset);
});

document.getElementById("benchmarkBtn").addEventListener("click", () => {
  const scenario = document.getElementById("scenarioSelect").value;
  const tbody = document.querySelector("#resultTable tbody");
  tbody.innerHTML = "";

  const iterSeries = [];
  const recSeries = [];

  for (const size of INPUT_SIZES) {
    const dataset = sortedBySize[size];
    if (!dataset || dataset.length === 0) continue;

    let targetVal;
    if (scenario === "best") {
      targetVal = dataset[Math.floor((dataset.length - 1) / 2)].finalScore;
    } else if (scenario === "average") {
      targetVal = dataset[Math.floor(dataset.length * 0.25)].finalScore;
    } else {
      targetVal = -1;
    }

    const iterOut = benchmarkSearchFn(binarySearchIterative, dataset, targetVal, 5000);
    const recOut = benchmarkSearchFn(binarySearchRecursive, dataset, targetVal, 5000);

    iterSeries.push(Number(iterOut.avgMs.toFixed(6)));
    recSeries.push(Number(recOut.avgMs.toFixed(6)));

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${size.toLocaleString("id-ID")}</td>
      <td>${targetVal}</td>
      <td>${iterOut.avgMs.toFixed(6)}</td>
      <td>${recOut.avgMs.toFixed(6)}</td>
    `;
    tbody.appendChild(tr);
  }

  drawComparisonChart(INPUT_SIZES, iterSeries, recSeries, scenario);
});

function drawComparisonChart(sizes, iterData, recData, scenario) {
  const ctx = document.getElementById("chartCanvas").getContext("2d");
  if (chartObj) {
    chartObj.destroy();
  }

  chartObj = new Chart(ctx, {
    type: "line",
    data: {
      labels: sizes.map((n) => n.toLocaleString("id-ID")),
      datasets: [
        {
          label: "Iteratif (ms)",
          data: iterData,
          borderColor: "#2563eb",
          backgroundColor: "#2563eb",
          tension: 0.2
        },
        {
          label: "Rekursif (ms)",
          data: recData,
          borderColor: "#dc2626",
          backgroundColor: "#dc2626",
          tension: 0.2
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        title: {
          display: true,
          text: `Running Time Binary Search — Skenario: ${scenario.toUpperCase()}`
        }
      },
      scales: {
        x: { title: { display: true, text: "Ukuran Input (n)" } },
        y: {
          title: { display: true, text: "Waktu Eksekusi Rata-Rata (ms)" },
          beginAtZero: true
        }
      }
    }
  });
}

// Upload CSV manual dari antarmuka web
document.getElementById("csvInput").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const parsed = parseStudentCSV(e.target.result);
    prepareAllSizes(parsed);
  };
  reader.readAsText(file);
});

// Muat otomatis StudentsPerformance.csv saat halaman dibuka di localhost
(async function init() {
  try {
    const response = await fetch("StudentsPerformance.csv");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const text = await response.text();
    const parsed = parseStudentCSV(text);
    prepareAllSizes(parsed);
  } catch (err) {
    document.getElementById("datasetStatus").textContent =
      `Gagal memuat StudentsPerformance.csv otomatis (${err.message}). Gunakan tombol Upload CSV atau jalankan lewat server lokal (Live Server / npx serve src).`;
  }
})();