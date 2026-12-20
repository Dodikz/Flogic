import { FlogicProgram } from './types';

export const FLOGIC_PRESETS: { id: string; label: string; program: FlogicProgram }[] = [
  {
    id: 'basic',
    label: 'Input, Hitung & If',
    program: {
      name: 'Program Nilai',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 'n1', kind: 'Comment', expr: 'Hitung nilai akhir & status kelulusan' },
            { id: 'n2', kind: 'Declare', varName: 'nama', varType: 'String' },
            { id: 'n3', kind: 'Declare', varName: 'nilai', varType: 'Integer' },
            { id: 'n4', kind: 'Declare', varName: 'rata', varType: 'Real' },
            { id: 'n5', kind: 'Output', expr: '"Masukkan nama siswa:"' },
            { id: 'n6', kind: 'Input', target: 'nama' },
            { id: 'n7', kind: 'Output', expr: '"Masukkan nilai (0-100):"' },
            { id: 'n8', kind: 'Input', target: 'nilai' },
            { id: 'n9', kind: 'Assign', target: 'rata', expr: 'nilai / 2' },
            {
              id: 'n10',
              kind: 'If',
              condition: 'nilai >= 75',
              yesBranch: [{ id: 'n11', kind: 'Output', expr: '"Selamat " & nama & ", Lulus! (Setengah: " & rata & ")"' }],
              noBranch: [{ id: 'n12', kind: 'Output', expr: '"Halo " & nama & ", perlu belajar lagi."' }],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'array-for',
    label: 'Array & For Loop',
    program: {
      name: 'Array & For',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 'a1', kind: 'Declare', varName: 'nilai', varType: 'Integer', isArray: true, arraySize: '5' },
            { id: 'a2', kind: 'Declare', varName: 'i', varType: 'Integer' },
            { id: 'a3', kind: 'Declare', varName: 'total', varType: 'Integer' },
            { id: 'a4', kind: 'Assign', target: 'total', expr: '0' },
            {
              id: 'a5',
              kind: 'For',
              forVar: 'i',
              forStart: '0',
              forEnd: '4',
              forStep: '1',
              forDir: 'to',
              body: [
                { id: 'a6', kind: 'Assign', target: 'nilai[i]', expr: '(i + 1) * 20' },
                { id: 'a7', kind: 'Assign', target: 'total', expr: 'total + nilai[i]' },
                { id: 'a8', kind: 'Output', expr: '"nilai[" & i & "] = " & nilai[i]' },
              ],
            },
            { id: 'a9', kind: 'Output', expr: '"Total semua: " & total' },
          ],
        },
      ],
    },
  },
  {
    id: 'turtle-rect',
    label: 'Turtle Persegi Panjang',
    program: {
      name: 'Turtle Graphics',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 't1', kind: 'Clear' },
            { id: 't2', kind: 'Home' },
            { id: 't3', kind: 'Pen', penDown: true, penColor: '#38bdf8' },
            { id: 't4', kind: 'Declare', varName: 'i', varType: 'Integer' },
            {
              id: 't5',
              kind: 'For',
              forVar: 'i',
              forStart: '1',
              forEnd: '2',
              forStep: '1',
              forDir: 'to',
              body: [
                { id: 't6', kind: 'Forward', distance: '120' },
                { id: 't7', kind: 'Turn', turnDir: 'right', angle: '90' },
                { id: 't8', kind: 'Forward', distance: '70' },
                { id: 't9', kind: 'Turn', turnDir: 'right', angle: '90' },
              ],
            },
            { id: 't10', kind: 'Output', expr: '"Persegi panjang selesai digambar!"' },
          ],
        },
      ],
    },
  },
  {
    id: 'call-func',
    label: 'Fungsi & Call',
    program: {
      name: 'Contoh Call Fungsi',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 'c1', kind: 'Comment', expr: 'Contoh memanggil fungsi buatan dengan Call' },
            { id: 'c2', kind: 'Call', expr: 'tampilMenu()' },
            { id: 'c3', kind: 'Declare', varName: 'p', varType: 'Integer' },
            { id: 'c4', kind: 'Declare', varName: 'l', varType: 'Integer' },
            { id: 'c5', kind: 'Output', expr: '"Masukkan panjang:"' },
            { id: 'c6', kind: 'Input', target: 'p' },
            { id: 'c7', kind: 'Output', expr: '"Masukkan lebar:"' },
            { id: 'c8', kind: 'Input', target: 'l' },
            { id: 'c9', kind: 'Call', expr: 'hitungLuas(p, l)' },
          ],
        },
        {
          name: 'tampilMenu',
          params: [],
          body: [
            { id: 'cm1', kind: 'Output', expr: '"=== Program Hitung Luas ==="' },
            { id: 'cm2', kind: 'Output', expr: '"Masukkan ukuran sisi persegi panjang."' },
          ],
        },
        {
          name: 'hitungLuas',
          params: [
            { name: 'panjang', type: 'Integer' },
            { name: 'lebar', type: 'Integer' },
          ],
          body: [
            { id: 'ch1', kind: 'Declare', varName: 'luas', varType: 'Integer' },
            { id: 'ch2', kind: 'Assign', target: 'luas', expr: 'panjang * lebar' },
            { id: 'ch3', kind: 'Output', expr: '"Luas (" & panjang & " x " & lebar & ") = " & luas' },
          ],
        },
      ],
    },
  },
  {
    id: 'file-io',
    label: 'File: Tulis & Baca',
    program: {
      name: 'Contoh File Teks',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 'f1', kind: 'Comment', expr: 'Menulis lalu membaca kembali file teks catatan.txt' },
            { id: 'f2', kind: 'Declare', varName: 'nama', varType: 'String' },
            { id: 'f3', kind: 'Declare', varName: 'baris1', varType: 'String' },
            { id: 'f4', kind: 'Declare', varName: 'baris2', varType: 'String' },
            { id: 'f5', kind: 'Output', expr: '"Masukkan nama Anda:"' },
            { id: 'f6', kind: 'Input', target: 'nama' },
            { id: 'f7', kind: 'Open', fileName: 'catatan.txt', fileMode: 'write' },
            { id: 'f8', kind: 'Write', expr: '"Halo, " & nama' },
            { id: 'f9', kind: 'Write', expr: '"Data tersimpan di catatan.txt"' },
            { id: 'f10', kind: 'Close' },
            { id: 'f11', kind: 'Open', fileName: 'catatan.txt', fileMode: 'read' },
            { id: 'f12', kind: 'Read', target: 'baris1' },
            { id: 'f13', kind: 'Read', target: 'baris2' },
            { id: 'f14', kind: 'Close' },
            { id: 'f15', kind: 'Output', expr: '"Isi baris 1: " & baris1' },
            { id: 'f16', kind: 'Output', expr: '"Isi baris 2: " & baris2' },
          ],
        },
      ],
    },
  },
  {
    id: 'while-countdown',
    label: 'While: Hitung Mundur',
    program: {
      name: 'Hitung Mundur While',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 'w1', kind: 'Comment', expr: 'Perulangan While dari n turun sampai 1' },
            { id: 'w2', kind: 'Declare', varName: 'n', varType: 'Integer' },
            { id: 'w3', kind: 'Output', expr: '"Mulai hitung mundur dari berapa?"' },
            { id: 'w4', kind: 'Input', target: 'n' },
            {
              id: 'w5',
              kind: 'While',
              condition: 'n > 0',
              body: [
                { id: 'w6', kind: 'Output', expr: 'n' },
                { id: 'w7', kind: 'Assign', target: 'n', expr: 'n - 1' },
              ],
            },
            { id: 'w8', kind: 'Output', expr: '"Selesai!"' },
          ],
        },
      ],
    },
  },
  {
    id: 'do-validate',
    label: 'Do-While: Validasi Input',
    program: {
      name: 'Validasi Do-While',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 'd1', kind: 'Comment', expr: 'Ulangi input hingga angka positif (> 0)' },
            { id: 'd2', kind: 'Declare', varName: 'angka', varType: 'Integer' },
            {
              id: 'd3',
              kind: 'Do',
              condition: 'angka <= 0',
              body: [
                { id: 'd4', kind: 'Output', expr: '"Masukkan angka positif (> 0):"' },
                { id: 'd5', kind: 'Input', target: 'angka' },
              ],
            },
            { id: 'd6', kind: 'Output', expr: '"Angka valid: " & angka' },
          ],
        },
      ],
    },
  },
  {
    id: 'turtle-star',
    label: 'Turtle Bintang 5 Sisi',
    program: {
      name: 'Turtle Bintang',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 's1', kind: 'Clear' },
            { id: 's2', kind: 'Home' },
            { id: 's3', kind: 'Pen', penDown: true, penColor: '#facc15' },
            { id: 's4', kind: 'Declare', varName: 'i', varType: 'Integer' },
            {
              id: 's5',
              kind: 'For',
              forVar: 'i',
              forStart: '1',
              forEnd: '5',
              forStep: '1',
              forDir: 'to',
              body: [
                { id: 's6', kind: 'Forward', distance: '120' },
                { id: 's7', kind: 'Turn', turnDir: 'right', angle: '144' },
              ],
            },
            { id: 's8', kind: 'Output', expr: '"Bintang selesai digambar!"' },
          ],
        },
      ],
    },
  },
  {
    id: 'adv-process',
    label: 'Advanced: Konektor & Proses Lanjutan',
    program: {
      name: 'Advanced Proses & Konektor',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 'ap1', kind: 'Comment', expr: 'Semua simbol Konektor, Persiapan & Proses Lanjutan (ISO 5807)' },
            { id: 'ap2', kind: 'Preparation', expr: 'Inisialisasi batch = 1, maks = 5' },
            { id: 'ap3', kind: 'ManualOperation', expr: 'Verifikasi berkas fisik operator' },
            { id: 'ap4', kind: 'LoopLimit', expr: 'Ulangi maks 5 batch' },
            { id: 'ap5', kind: 'Extract', expr: 'Ekstrak baris valid dari input' },
            { id: 'ap6', kind: 'Sort', expr: 'Urutkan ID transaksi (A-Z)' },
            { id: 'ap7', kind: 'Collate', expr: 'Susun ulang & padankan arsip' },
            { id: 'ap8', kind: 'Merge', expr: 'Gabungkan hasil ke antrean utama' },
            { id: 'ap9', kind: 'SummingJunction', expr: 'Gabung jalur' },
            { id: 'ap10', kind: 'Or', expr: 'Pilih cabang' },
            { id: 'ap11', kind: 'Delay', expr: 'Tunggu sinkronisasi 3 detik' },
            { id: 'ap12', kind: 'OnPageConnector', expr: 'A' },
            { id: 'ap13', kind: 'OffPageConnector', expr: 'Hal. 2' },
            { id: 'ap14', kind: 'Output', expr: '"Pipeline proses lanjutan selesai"' },
          ],
        },
      ],
    },
  },
  {
    id: 'adv-data',
    label: 'Advanced: Data, Dokumen & Media',
    program: {
      name: 'Advanced Data & Media',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 'ad1', kind: 'Comment', expr: 'Semua simbol Data, Dokumen & Media Penyimpanan (ISO 5807)' },
            { id: 'ad2', kind: 'ManualInput', expr: 'Ketik kode petugas & PIN' },
            { id: 'ad3', kind: 'InternalStorage', expr: 'Buffer RAM: sesi_aktif' },
            { id: 'ad4', kind: 'StoredData', expr: 'Cache transaksi sementara' },
            { id: 'ad5', kind: 'PunchedCard', expr: 'Kartu absensi batch lama' },
            { id: 'ad6', kind: 'PunchedTape', expr: 'Pita log mesin kasir' },
            { id: 'ad7', kind: 'SequentialAccessStorage', expr: 'Arsip pita magnetik (backup)' },
            { id: 'ad8', kind: 'DirectAccessStorage', expr: 'SSD Cache / Direct Access' },
            { id: 'ad9', kind: 'Database', expr: 'DB_Transaksi (Magnetic Disk)' },
            { id: 'ad10', kind: 'Display', expr: 'Tampilkan ringkasan di monitor' },
            { id: 'ad11', kind: 'Document', expr: 'Cetak Nota_Transaksi.pdf' },
            { id: 'ad12', kind: 'MultiDocument', expr: 'Cetak rangkap arsip faktur' },
          ],
        },
      ],
    },
  },
  {
    id: 'adv-warehouse',
    label: 'Advanced: Sistem Gudang & Database',
    program: {
      name: 'Sistem Gudang ISO 5807',
      functions: [
        {
          name: 'Main',
          params: [],
          body: [
            { id: 'aw1', kind: 'Comment', expr: 'Alur penerimaan barang gudang dengan simbol Advanced' },
            { id: 'aw2', kind: 'Preparation', expr: 'Siapkan sesi inventaris gudang' },
            { id: 'aw3', kind: 'ManualInput', expr: 'Scan / input kode SKU barang' },
            { id: 'aw4', kind: 'ManualOperation', expr: 'Cek kondisi kemasan barang' },
            { id: 'aw5', kind: 'Database', expr: 'Cek stok di DB_Inventaris' },
            { id: 'aw6', kind: 'Sort', expr: 'Urutkan rak berdasarkan prioritas' },
            { id: 'aw7', kind: 'DirectAccessStorage', expr: 'Simpan indeks lokasi SSD' },
            { id: 'aw8', kind: 'Delay', expr: 'Tunggu konfirmasi supervisor' },
            { id: 'aw9', kind: 'Display', expr: 'Tampilkan lokasi rak tujuan' },
            { id: 'aw10', kind: 'MultiDocument', expr: 'Cetak Surat Jalan & Label Rak' },
          ],
        },
      ],
    },
  },
];
