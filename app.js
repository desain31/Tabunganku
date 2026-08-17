// State Aplikasi
let transactions = JSON.parse(localStorage.getItem('tabungan_pro_transactions')) || [];
let savingGoals = JSON.parse(localStorage.getItem('tabungan_pro_goals_multi')) || [];
let isDarkMode = localStorage.getItem('tabungan_pro_dark') === 'true';
let deleteTargetId = null;
let expenseChart = null;

// Kategori Transaksi
const categories = {
    pemasukan: ['Gaji', 'Bonus', 'Investasi', 'Hadiah', 'Lainnya'],
    pengeluaran: ['Makanan & Minuman', 'Transportasi', 'Belanja', 'Tagihan & Utilitas', 'Hiburan', 'Kesehatan', 'Lainnya']
};

// DOM Elements
const totalSaldoEl = document.getElementById('total-saldo');
const totalPemasukanEl = document.getElementById('total-pemasukan');
const totalPengeluaranEl = document.getElementById('total-pengeluaran');
const formEl = document.getElementById('transaction-form');
const keteranganEl = document.getElementById('keterangan');
const jumlahEl = document.getElementById('jumlah');
const tipeEl = document.getElementById('tipe');
const kategoriEl = document.getElementById('kategori');
const targetAlokasiEl = document.getElementById('target-alokasi');
const goalAllocationGroup = document.getElementById('goal-allocation-group');
const goalsContainer = document.getElementById('goals-container');
const listEl = document.getElementById('transaction-list');
const themeToggleBtn = document.getElementById('theme-toggle');

// Filter & Search DOM
const searchInput = document.getElementById('search-input');
const filterTipe = document.getElementById('filter-tipe');
const filterKategori = document.getElementById('filter-kategori');

// Modal DOM
const confirmModal = document.getElementById('confirm-modal');
const goalModal = document.getElementById('goal-modal');

// Format Rupiah & Unformat
function formatRupiah(angka) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
    }).format(angka);
}

function parseCurrency(str) {
    return parseFloat(String(str).replace(/[^0-9]/g, '')) || 0;
}

// Input Auto-Formatting Ribuan
jumlahEl.addEventListener('input', function(e) {
    let value = parseCurrency(e.target.value);
    e.target.value = value ? value.toLocaleString('id-ID') : '';
});

document.getElementById('goal-target-input').addEventListener('input', function(e) {
    let value = parseCurrency(e.target.value);
    e.target.value = value ? value.toLocaleString('id-ID') : '';
});

// Update Option Kategori & Target Alokasi berdasarkan Tipe
function populateCategories() {
    const tipe = tipeEl.value;
    kategoriEl.innerHTML = '';
    categories[tipe].forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.innerText = cat;
        kategoriEl.appendChild(opt);
    });

    // Tampilkan opsi alokasi target jika tipe Pemasukan
    if (tipe === 'pemasukan') {
        goalAllocationGroup.style.display = 'block';
        populateTargetOptions();
    } else {
        goalAllocationGroup.style.display = 'none';
        targetAlokasiEl.value = 'none';
    }
}

function populateTargetOptions() {
    targetAlokasiEl.innerHTML = '<option value="none">-- Tidak Alokasikan (Kas Umum) --</option>';
    savingGoals.forEach(goal => {
        const opt = document.createElement('option');
        opt.value = goal.id;
        opt.innerText = goal.nama;
        targetAlokasiEl.appendChild(opt);
    });
}

function populateFilterCategories() {
    filterKategori.innerHTML = '<option value="semua">Semua Kategori</option>';
    const allCats = [...categories.pemasukan, ...categories.pengeluaran];
    [...new Set(allCats)].forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.innerText = cat;
        filterKategori.appendChild(opt);
    });
}

tipeEl.addEventListener('change', populateCategories);

// Dark Mode Toggle
function applyTheme() {
    if (isDarkMode) {
        document.body.classList.add('dark-mode');
        themeToggleBtn.innerText = '☀️ Mode Terang';
    } else {
        document.body.classList.remove('dark-mode');
        themeToggleBtn.innerText = '🌙 Mode Gelap';
    }
}

themeToggleBtn.addEventListener('click', () => {
    isDarkMode = !isDarkMode;
    localStorage.setItem('tabungan_pro_dark', isDarkMode);
    applyTheme();
});

// Render Saving Goals & Hitung Terkumpul Per Target
function renderGoals() {
    goalsContainer.innerHTML = '';

    if (savingGoals.length === 0) {
        goalsContainer.innerHTML = '<p style="color: var(--text-muted); grid-column: 1/-1;">Belum ada target tabungan. Klik "+ Tambah Target Baru" untuk membuat.</p>';
        return;
    }

    savingGoals.forEach(goal => {
        // Hitung total terkumpul untuk target ini berdasarkan transaksi yang dialokasikan
        const terkumpul = transactions
            .filter(t => t.tipe === 'pemasukan' && t.targetId === goal.id)
            .reduce((sum, t) => sum + t.jumlah, 0);

        const percent = Math.min(100, Math.max(0, (terkumpul / goal.target) * 100));

        const card = document.createElement('div');
        card.classList.add('goal-card');
        card.innerHTML = `
            <div class="goal-header">
                <span class="goal-title">${goal.nama}</span>
                <button class="goal-delete-btn" onclick="hapusGoal('${goal.id}')" title="Hapus Target">✕</button>
            </div>
            <div class="goal-amount-detail">
                <span>${formatRupiah(terkumpul)}</span> / <strong>${formatRupiah(goal.target)}</strong>
            </div>
            <div class="progress-bar-bg">
                <div class="progress-bar-fill" style="width: ${percent}%;"></div>
            </div>
            <p class="goal-percentage-text">${percent.toFixed(1)}% tercapai</p>
        `;

        goalsContainer.appendChild(card);
    });
}

// Update Summary Totals
function updateSummary() {
    const totalPemasukan = transactions
        .filter(i => i.tipe === 'pemasukan')
        .reduce((acc, i) => acc + i.jumlah, 0);

    const totalPengeluaran = transactions
        .filter(i => i.tipe === 'pengeluaran')
        .reduce((acc, i) => acc + i.jumlah, 0);

    const totalSaldo = totalPemasukan - totalPengeluaran;

    totalSaldoEl.innerText = formatRupiah(totalSaldo);
    totalPemasukanEl.innerText = formatRupiah(totalPemasukan);
    totalPengeluaranEl.innerText = formatRupiah(totalPengeluaran);

    renderGoals();
    updateChart();
}

// Visualisasi Grafik (Chart.js) - Mengikuti Kartu Biru, Hijau, Merah
function updateChart() {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    // Hitung total dari transaksi
    const totalPemasukan = transactions
        .filter(t => t.tipe === 'pemasukan')
        .reduce((s, t) => s + t.jumlah, 0);

    const totalPengeluaran = transactions
        .filter(t => t.tipe === 'pengeluaran')
        .reduce((s, t) => s + t.jumlah, 0);

    const totalSaldo = Math.max(0, totalPemasukan - totalPengeluaran);

    let labels = [];
    let data = [];
    let bgColors = [];

    // Jika belum ada transaksi sama sekali
    if (totalPemasukan === 0 && totalPengeluaran === 0) {
        labels = ['Belum ada data'];
        data = [1];
        bgColors = ['#cccccc'];
    } else {
        // Masing-masing disesuaikan dengan warna kartu di atas:
        // Biru: Total Saldo Utama (#2980b9)
        // Hijau: Total Pemasukan (#2ecc71)
        // Merah: Total Pengeluaran (#e74c3c)
        labels = ['Total Saldo Utama', 'Total Pemasukan', 'Total Pengeluaran'];
        data = [totalSaldo, totalPemasukan, totalPengeluaran];
        bgColors = ['#2980b9', '#2ecc71', '#e74c3c'];
    }

    if (expenseChart) {
        expenseChart.destroy();
    }

    expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: bgColors,
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { 
                    position: 'bottom',
                    labels: {
                        boxWidth: 12,
                        padding: 15
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            if (context.label === 'Belum ada data') return ' Belum ada data';
                            const val = context.raw || 0;
                            return ` ${context.label}: ${formatRupiah(val)}`;
                        }
                    }
                }
            }
        }
    });
}

// Render daftar transaksi dengan Filter & Search
function renderTransactions() {
    listEl.innerHTML = '';

    const keyword = searchInput.value.toLowerCase();
    const tipeVal = filterTipe.value;
    const katVal = filterKategori.value;

    const filtered = transactions.filter(t => {
        const matchKeyword = t.keterangan.toLowerCase().includes(keyword);
        const matchTipe = tipeVal === 'semua' || t.tipe === tipeVal;
        const matchKat = katVal === 'semua' || t.kategori === katVal;
        return matchKeyword && matchTipe && matchKat;
    });

    if (filtered.length === 0) {
        listEl.innerHTML = '<li style="text-align: center; color: var(--text-muted); padding: 15px;">Transaksi tidak ditemukan.</li>';
        return;
    }

    filtered.forEach(item => {
        const li = document.createElement('li');
        li.classList.add('transaction-item', item.tipe);
        const tanda = item.tipe === 'pemasukan' ? '+' : '-';

        // Nama target jika ada
        let targetBadge = '';
        if (item.targetId && item.targetId !== 'none') {
            const targetObj = savingGoals.find(g => g.id === item.targetId);
            if (targetObj) {
                targetBadge = `<span class="item-target-badge">🎯 ${targetObj.nama}</span>`;
            }
        }

        li.innerHTML = `
            <div class="item-info">
                <span class="item-desc">${item.keterangan}</span>
                <span class="item-category">${item.kategori} ${targetBadge ? '| ' + targetBadge : ''}</span>
                <span class="item-date">${item.tanggal}</span>
            </div>
            <div>
                <span class="item-amount">${tanda} ${formatRupiah(item.jumlah)}</span>
                <button class="btn-delete" onclick="openDeleteModal('${item.id}')">✕</button>
            </div>
        `;

        listEl.appendChild(li);
    });
}

// Event Listeners Search & Filter
searchInput.addEventListener('input', renderTransactions);
filterTipe.addEventListener('change', renderTransactions);
filterKategori.addEventListener('change', renderTransactions);

// Tambah Transaksi
formEl.addEventListener('submit', function(e) {
    e.preventDefault();

    const keterangan = keteranganEl.value.trim();
    const jumlah = parseCurrency(jumlahEl.value);
    const tipe = tipeEl.value;
    const kategori = kategoriEl.value;
    const targetId = targetAlokasiEl.value;
    const tanggal = new Date().toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric'
    });

    if (keterangan && jumlah > 0) {
        transactions.unshift({
            id: 'trx_' + Date.now(),
            keterangan,
            jumlah,
            tipe,
            kategori,
            targetId: tipe === 'pemasukan' ? targetId : 'none',
            tanggal
        });

        simpanKeStorage();
        init();

        keteranganEl.value = '';
        jumlahEl.value = '';
    }
});

// Modal Konfirmasi Hapus Transaksi
function openDeleteModal(id) {
    deleteTargetId = id;
    confirmModal.style.display = 'flex';
}

document.getElementById('btn-confirm-delete').addEventListener('click', () => {
    if (deleteTargetId) {
        transactions = transactions.filter(t => t.id !== deleteTargetId);
        simpanKeStorage();
        init();
        deleteTargetId = null;
    }
    confirmModal.style.display = 'none';
});

document.getElementById('btn-cancel-delete').addEventListener('click', () => {
    confirmModal.style.display = 'none';
});

// Kelola Target Tabungan (Add & Delete Goals)
document.getElementById('btn-add-goal').addEventListener('click', () => {
    document.getElementById('goal-nama-input').value = '';
    document.getElementById('goal-target-input').value = '';
    goalModal.style.display = 'flex';
});

document.getElementById('btn-save-goal').addEventListener('click', () => {
    const nama = document.getElementById('goal-nama-input').value.trim();
    const target = parseCurrency(document.getElementById('goal-target-input').value);

    if (nama && target > 0) {
        savingGoals.push({
            id: 'goal_' + Date.now(),
            nama,
            target
        });

        localStorage.setItem('tabungan_pro_goals_multi', JSON.stringify(savingGoals));
        goalModal.style.display = 'none';
        init();
    }
});

document.getElementById('btn-close-goal-modal').addEventListener('click', () => {
    goalModal.style.display = 'none';
});

function hapusGoal(id) {
    if (confirm("Hapus target tabungan ini? Transaksi yang sudah masuk tidak akan terhapus, tetapi alokasinya akan dilepas.")) {
        savingGoals = savingGoals.filter(g => g.id !== id);
        localStorage.setItem('tabungan_pro_goals_multi', JSON.stringify(savingGoals));
        init();
    }
}

// Cetak Nota Laporan PDF Menggunakan Bawaan Browser (100% Bebas Kertas Kosong)
document.getElementById('btn-export-pdf').addEventListener('click', () => {
    if (transactions.length === 0) {
        alert("Belum ada transaksi untuk dicetak!");
        return;
    }

    const totalPemasukan = transactions.filter(i => i.tipe === 'pemasukan').reduce((a, b) => a + b.jumlah, 0);
    const totalPengeluaran = transactions.filter(i => i.tipe === 'pengeluaran').reduce((a, b) => a + b.jumlah, 0);
    const totalSaldo = totalPemasukan - totalPengeluaran;
    const now = new Date().toLocaleString('id-ID');

    // Ringkasan Saving Goals
    let goalsSummaryHTML = '';
    savingGoals.forEach(g => {
        const terkumpul = transactions
            .filter(t => t.tipe === 'pemasukan' && t.targetId === g.id)
            .reduce((s, t) => s + t.jumlah, 0);
        const percent = Math.min(100, (terkumpul / g.target) * 100).toFixed(1);
        goalsSummaryHTML += `
            <div style="margin-bottom: 4px; font-size: 11px; color: #000;">
                <strong>${g.nama}:</strong> ${formatRupiah(terkumpul)} / ${formatRupiah(g.target)} (${percent}%)
            </div>
        `;
    });

    // Tabel Rincian Transaksi
    let runningSaldo = 0;
    const sortedTx = [...transactions].reverse();
    const rowsArr = sortedTx.map(item => {
        if (item.tipe === 'pemasukan') runningSaldo += item.jumlah;
        else runningSaldo -= item.jumlah;

        let targetNama = '-';
        if (item.targetId && item.targetId !== 'none') {
            const tg = savingGoals.find(g => g.id === item.targetId);
            if (tg) targetNama = tg.nama;
        }

        return `
            <tr style="border-bottom: 1px solid #ccc;">
                <td style="padding: 6px; font-size: 11px; color: #000;">${item.tanggal}</td>
                <td style="padding: 6px; font-size: 11px; color: #000;">${item.keterangan}</td>
                <td style="padding: 6px; font-size: 11px; color: #000;">${item.kategori}</td>
                <td style="padding: 6px; font-size: 11px; color: #000;">${targetNama}</td>
                <td style="padding: 6px; font-size: 11px; text-align: right; font-weight: bold; color: ${item.tipe === 'pemasukan' ? '#27ae60' : '#c0392b'};">
                    ${item.tipe === 'pemasukan' ? '+' : '-'} ${formatRupiah(item.jumlah)}
                </td>
                <td style="padding: 6px; font-size: 11px; text-align: right; font-weight: bold; color: #000;">${formatRupiah(runningSaldo)}</td>
            </tr>
        `;
    });

    const receiptArea = document.getElementById('print-receipt-area');
    receiptArea.innerHTML = `
        <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 15px;">
            <h2 style="margin: 0; color: #000; font-size: 20px;">NOTA LAPORAN TABUNGAN HARIAN</h2>
            <p style="margin: 5px 0 0 0; font-size: 11px; color: #444;">Tanggal Cetak: ${now}</p>
        </div>

        <div style="display: flex; justify-content: space-between; margin-bottom: 15px; background: #f8f9fa; padding: 12px; border: 1px solid #ccc; border-radius: 6px; font-size: 11px;">
            <div style="width: 48%;">
                <p style="margin: 3px 0; color: #000;"><strong>Total Pemasukan:</strong> <span style="color: #27ae60;">${formatRupiah(totalPemasukan)}</span></p>
                <p style="margin: 3px 0; color: #000;"><strong>Total Pengeluaran:</strong> <span style="color: #c0392b;">${formatRupiah(totalPengeluaran)}</span></p>
                <p style="margin: 5px 0 0 0; font-size: 13px; color: #000;"><strong>SISA SALDO UTAMA:</strong> <span style="color: #2980b9;">${formatRupiah(totalSaldo)}</span></p>
            </div>
            <div style="width: 48%; border-left: 1px solid #ccc; padding-left: 12px;">
                <p style="margin: 3px 0 6px 0; color: #000;"><strong>Status Target Tabungan:</strong></p>
                ${goalsSummaryHTML || '<span style="color:#666;">- Belum ada target -</span>'}
            </div>
        </div>

        <h3 style="font-size: 12px; margin: 15px 0 8px 0; border-bottom: 1px solid #000; padding-bottom: 4px; color: #000;">RINCIAN TRANSAKSI</h3>
        <table style="width: 100%; border-collapse: collapse; margin-top: 5px;">
            <thead>
                <tr style="background-color: #2c3e50; color: #fff;">
                    <th style="padding: 6px; font-size: 11px; text-align: left;">Tanggal</th>
                    <th style="padding: 6px; font-size: 11px; text-align: left;">Keterangan</th>
                    <th style="padding: 6px; font-size: 11px; text-align: left;">Kategori</th>
                    <th style="padding: 6px; font-size: 11px; text-align: left;">Target Tabungan</th>
                    <th style="padding: 6px; font-size: 11px; text-align: right;">Nominal</th>
                    <th style="padding: 6px; font-size: 11px; text-align: right;">Saldo</th>
                </tr>
            </thead>
            <tbody>
                ${rowsArr.reverse().join('')}
            </tbody>
        </table>

        <div style="margin-top: 25px; text-align: right; font-size: 10px; color: #555;">
            <p>Dokumen ini ditayangkan dan dicetak secara otomatis dari aplikasi Tabungan Harian Pro.</p>
        </div>
    `;

    // Jalankan jendela Cetak/Simpan PDF bawaan browser
    setTimeout(() => {
        window.print();
    }, 200);
});

// Backup & Restore JSON
document.getElementById('btn-export-json').addEventListener('click', () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
        transactions,
        savingGoals
    }));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `backup_tabungan_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
});

document.getElementById('import-json-file').addEventListener('change', function(e) {
    const fileReader = new FileReader();
    fileReader.onload = function(event) {
        try {
            const data = JSON.parse(event.target.result);
            if (data.transactions) {
                transactions = data.transactions;
                savingGoals = data.savingGoals || [];
                simpanKeStorage();
                localStorage.setItem('tabungan_pro_goals_multi', JSON.stringify(savingGoals));
                init();
                alert('Data berhasil dipulihkan!');
            }
        } catch (err) {
            alert('File JSON tidak valid.');
        }
    };
    if (e.target.files[0]) {
        fileReader.readAsText(e.target.files[0]);
    }
});

// Save to LocalStorage
function simpanKeStorage() {
    localStorage.setItem('tabungan_pro_transactions', JSON.stringify(transactions));
}

// Inisialisasi Aplikasi
function init() {
    applyTheme();
    populateCategories();
    populateFilterCategories();
    updateSummary();
    renderTransactions();
}

init();