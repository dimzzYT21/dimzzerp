/**
 * ==============================================================================
 * DimzzERP - Google Apps Script Backend & Google Sheets Database
 * Web App Mini ERP: Pembelian, Penjualan, Stok, HPP, Invoice, Lap. Keuangan, CRM
 * ==============================================================================
 * AMAN UNTUK DATA LAMA:
 * - setupDatabase() TIDAK akan menghapus data yang sudah ada di Google Sheets.
 * - Jika sheet sudah ada & berisi data, setupDatabase() hanya menambahkan kolom
 *   baru yang belum ada (misal kolom 'avatar' di sheet Users) tanpa menyentuh baris lama.
 * - Data sebelumnya dari Google Sheets Anda juga sudah tersimpan sebagai backup
 *   di dalam 'sample' jika suatu saat dibuat di Spreadsheet baru.
 * ==============================================================================
 */

// Konfigurasi Nama Sheet Database
var SHEETS = {
  USERS: 'Users',
  PRODUCTS: 'Products',
  PURCHASES: 'Purchases',
  SALES: 'Sales',
  STOCK_OPNAME: 'StockOpname',
  EXPENSES: 'Expenses',
  CUSTOMERS: 'Customers',
  ACCOUNTS: 'Accounts',
  SETTINGS: 'Settings'
};

/**
 * 1. FUNGSI SETUP / UPGRADE DATABASE AMAN (TIDAK MENGHAPUS DATA SEBELUMNYA)
 * - Jika sheet belum ada / kosong: membuat sheet baru & mengisi data backup sebelumnya.
 * - Jika sheet sudah ada & berisi data: PERTAHANKAN SEMUA DATA LAMA, hanya tambahkan kolom header baru yang kurang.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var definitions = [
    {
      name: SHEETS.USERS,
      color: '#102a71',
      headers: ["id","name","email","password","role","phone","status","avatar","created_at"],
      sample: [
        ["USR-001","Dimas Prasetyo (Owner)","owner@dimzzerp.com","dimzz123","owner",81234567890,"active","https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250","2026-11-03T09:27:44.254Z"],
        ["USR-002","Siti Rahma (Kasir/Staff)","kasir@dimzzerp.com","kasir123","karyawan",89876543210,"active","https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=250","2026-11-03T09:27:44.254Z"]
      ]
    },
    {
      name: SHEETS.PRODUCTS,
      color: '#0d9488',
      headers: ["sku","name","category","unit","stock","min_stock","buy_price","hpp","sell_price","barcode","image_url","card_color","tag","desc","updated_at"],
      sample: [
        ["BRG-001","Kopi Arabika Gayo 250g","Kopi & Beans","Pcs",44,10,35000,35000,55000,8991001,"https://lh3.googleusercontent.com/d/1gayo_arabika_beans_dimzz_001","crypto-card-1","Bestseller","Biji kopi pilihan single origin Gayo Aceh dengan notes floral & caramel manis.","2026-11-20T03:33:29.825Z"],
        ["BRG-002","Espresso Charcoal Blend 500g","Kopi & Beans","Pcs",32,8,55000,55000,85000,8991002,"https://lh3.googleusercontent.com/d/1espresso_dark_roast_dimzz_002","crypto-card-2","Signature","Blend dark roast bold & pekat, crema tebal sempurna untuk base kopi susu.","2026-11-01T10:00:00Z"],
        ["BRG-003","Matcha Latte Uji Premium","Minuman Olahan","Cup",25,5,15000,15000,28000,8991003,"https://lh3.googleusercontent.com/d/1matcha_latte_green_dimzz_003","crypto-card-3","Favorit","Bubuk matcha impor Kyoto dipadukan susu fresh milk creamy lembut.","2026-11-01T10:00:00Z"],
        ["BRG-004","Iced Caramel Macchiato","Kopi & Minuman","Cup",30,6,17000,17000,32000,8991004,"https://lh3.googleusercontent.com/d/1caramel_macchiato_ice_dimzz_004","crypto-card-4","Populer","Layer espresso, sirup vanilla premium, dan saus karamel lezat di atas susu dingin.","2026-11-01T10:00:00Z"],
        ["BRG-005","Cold Brew Black Reserve","Kopi & Minuman","Botol",17,5,14000,14000,26000,8991005,"https://lh3.googleusercontent.com/d/1cold_brew_black_dimzz_005","crypto-card-5","Dingin","Ekstraksi dingin 18 jam tanpa ampas, asam rendah, rasa bersih menyegarkan.","2026-12-01T11:06:29.608Z"],
        ["BRG-006","Blue Ocean Mint Mocktail","Minuman Olahan","Cup",21,5,13000,13000,25000,8991006,"https://lh3.googleusercontent.com/d/1blue_ocean_mocktail_dimzz_006","crypto-card-6","Fresh","Kombinasi sparkling soda, sirup curacao biru, perasan jeruk nipis & daun mint segar.","2026-12-01T11:06:19.990Z"],
        ["BRG-007","Dark Chocolate Lava Cake","Makanan & Pastry","Pcs",15,4,18000,18000,35000,8991007,"https://lh3.googleusercontent.com/d/1dark_choco_cake_dimzz_007","crypto-card-7","Manis","Kue cokelat Belgia lumer meleleh hangat di tengah dengan bubuk kakao murni.","2026-11-01T10:00:00Z"],
        ["BRG-008","Artisan Butter Croissant","Makanan & Pastry","Pcs",28,6,11000,11000,22000,8991008,"https://lh3.googleusercontent.com/d/1french_croissant_butter_dimzz_008","crypto-card-8","Renyah","Pastry Prancis berlayer flaky renyah di luar, lembut berserat dengan aroma butter Prancis.","2026-11-01T10:00:00Z"],
        ["BRG-009","Avocado Coffee Supreme","Kopi & Minuman","Cup",20,5,18000,18000,34000,8991009,"https://lh3.googleusercontent.com/d/1avocado_coffee_float_dimzz_009","crypto-card-9","Spesial","Jus alpukat mentega kental disiram espresso double shot dan topping es krim vanila.","2026-11-01T10:00:00Z"],
        ["BRG-010","Crispy Matcha Croffle","Makanan & Pastry","Pcs",16,4,14000,14000,27000,8991010,"https://lh3.googleusercontent.com/d/1matcha_croffle_waffle_dimzz_010","crypto-card-10","Camilan","Croissant panggang wafel renyah dengan lelehan glaze matcha & taburan almond gurih.","2026-11-01T10:00:00Z"],
        ["BRG-011","Pistachio Cream Frappe","Minuman Olahan","Cup",19,5,16000,16000,30000,8991011,"https://lh3.googleusercontent.com/d/1pistachio_cream_frappe_dimzz_011","crypto-card-11","Nutty","Frappe kacang pistachio panggang dengan whipped cream gurih legit dan saus white choco.","2026-11-01T10:00:00Z"],
        ["BRG-012","Lotus Biscoff Frappuccino","Kopi & Minuman","Cup",23,5,17000,17000,33000,8991012,"https://lh3.googleusercontent.com/d/1lotus_biscoff_frappe_dimzz_012","crypto-card-12","Best Pick","Kopi frappe biskuit caramel Lotus Biscoff dengan remahan biskuit renyah beraroma kayu manis.","2026-12-01T11:05:56.839Z"],
        ["BRG-013","jahe","Kopi & Minuman",1,22222,1,23455,1111,50000,"","https://lh3.googleusercontent.com/d/1ld1T_aoUwQhNnCO1T5En5i_Yhsa-Jj7_","crypto-card-9","Menu Rekomendasi","hanya jahe","2026-11-20T03:40:12.217Z"]
      ]
    },
    {
      name: SHEETS.PURCHASES,
      color: '#ea580c',
      headers: ["id","date","supplier","invoice_no","items_json","total","payment_status","notes","created_by","created_at"],
      sample: [
        ["PO-20261101-001","2026-10-31T17:00:00.000Z","PT Sumber Kopi Nusantara","SUP-INV-8821","[]",1500000,"Lunas","Restock biji kopi awal bulan","Dimas Prasetyo","2026-11-01T09:00:00Z"],
        ["PO-20261102-002","2026-11-01T17:00:00.000Z","CV Indo Kemasan Sejahtera","IK-5542","[]",595000,"Lunas","Restock susu dan syrup","Siti Rahma","2026-11-02T11:30:00Z"]
      ]
    },
    {
      name: SHEETS.SALES,
      color: '#2563eb',
      headers: ["id","invoice_no","date","customer_id","customer_name","items_json","subtotal","discount","tax","total","pay_amount","change","pay_method","payment_status","notes","cashier","created_at"],
      sample: [
        ["SLS-1795145609818","INV/20261120/0001","2026-11-19T17:00:00.000Z","CUST-UMUM","Pelanggan Walk-In","[]",55000,0,0,55000,55000,0,"Tunai","Lunas","Transaksi Cepat Dashboard","Dimas Prasetyo (Owner)","2026-11-20T03:33:29.818Z"],
        ["SLS-20261102-001","INV/20261102/0001","2026-11-01T17:00:00.000Z","CUST-001","Budi Santoso","[]",136000,6000,0,130000,150000,20000,"Tunai","Lunas","Member Gold - diskon Rp 6.000","Siti Rahma","2026-11-02T13:40:00Z"],
        ["SLS-20261103-002","INV/20261103/0002","2026-11-02T17:00:00.000Z","CUST-002","Kedai Kopi Senja (B2B)","[]",790000,40000,0,750000,250000,0,"Tempo","Lunas","DP Rp 250.000, Sisa Piutang Rp 500.000 tempo 7 hari","Dimas Prasetyo","2026-11-03T10:15:00Z"],
        ["SLS-20261103-003","INV/20261103/0003","2026-11-02T17:00:00.000Z","CUST-003","Anita Wijaya","[]",87000,0,0,87000,87000,0,"QRIS","Lunas","Pembayaran via QRIS BCA","Siti Rahma","2026-11-03T11:45:00Z"],
        ["SLS-1795145832187","INV/20261120/0002","2026-11-19T17:00:00.000Z","CUST-UMUM","Pelanggan Walk-In","[{\"sku\":\"BRG-002\",\"name\":\"Espresso Charcoal Blend 500g\",\"unit\":\"Pcs\",\"price\":85000,\"hpp\":55000,\"qty\":1,\"subtotal\":85000}]",85000,0,0,85000,85000,0,"Tunai","Lunas","Transaksi Cepat Dashboard","Dimas Prasetyo (Owner)","2026-11-20T03:37:16.683Z"],
        ["SLS-1796121937314","INV/20261201/0001","2026-11-30T17:00:00.000Z","CUST-UMUM","Pelanggan Umum","[{\"sku\":\"BRG-001\",\"name\":\"Kopi Arabika Gayo 250g\",\"unit\":\"Pcs\",\"price\":55000,\"hpp\":35000,\"qty\":1,\"subtotal\":55000},{\"sku\":\"BRG-002\",\"name\":\"Espresso Charcoal Blend 500g\",\"unit\":\"Pcs\",\"price\":85000,\"hpp\":55000,\"qty\":1,\"subtotal\":85000}]",140000,0,0,140000,140000,0,"Transfer BCA","Lunas","atas nama anjay","Dimas Prasetyo (Owner)","2026-12-01T10:45:40.896Z"],
        ["SLS-1796122126067","INV/20261201/0002","2026-11-30T17:00:00.000Z","CUST-UMUM","Pelanggan Umum","[{\"sku\":\"BRG-001\",\"name\":\"Kopi Arabika Gayo 250g\",\"unit\":\"Pcs\",\"price\":55000,\"hpp\":35000,\"qty\":1,\"subtotal\":55000},{\"sku\":\"BRG-002\",\"name\":\"Espresso Charcoal Blend 500g\",\"unit\":\"Pcs\",\"price\":85000,\"hpp\":55000,\"qty\":1,\"subtotal\":85000}]",140000,0,0,140000,140000,0,"Tunai","Lunas","atas nama anjay","Dimas Prasetyo (Owner)","2026-12-01T10:48:49.956Z"],
        ["SLS-1796122551757","INV/20261201/0003","2026-11-30T17:00:00.000Z","CUST-UMUM","Pelanggan Walk-In","[{\"sku\":\"BRG-001\",\"name\":\"Kopi Arabika Gayo 250g\",\"unit\":\"Pcs\",\"price\":55000,\"hpp\":35000,\"qty\":1,\"subtotal\":55000}]",55000,0,0,55000,55000,0,"Tunai","Lunas","Transaksi Cepat Dashboard","Dimas Prasetyo (Owner)","2026-12-01T10:55:55.640Z"],
        ["SLS-1796123156830","INV/20261201/0004","2026-11-30T17:00:00.000Z","CUST-UMUM","Pelanggan Walk-In","[{\"sku\":\"BRG-012\",\"name\":\"Lotus Biscoff Frappuccino\",\"unit\":\"Cup\",\"price\":33000,\"hpp\":17000,\"qty\":1,\"subtotal\":33000}]",33000,0,0,33000,33000,0,"Tunai","Lunas","Transaksi Cepat Dashboard","Dimas Prasetyo (Owner)","2026-12-01T11:06:00.481Z"],
        ["SLS-1796123179982","INV/20261201/0005","2026-11-30T17:00:00.000Z","CUST-UMUM","Pelanggan Walk-In","[{\"sku\":\"BRG-006\",\"name\":\"Blue Ocean Mint Mocktail\",\"unit\":\"Cup\",\"price\":25000,\"hpp\":13000,\"qty\":1,\"subtotal\":25000}]",25000,0,0,25000,25000,0,"Tunai","Lunas","Transaksi Cepat Dashboard","Dimas Prasetyo (Owner)","2026-12-01T11:06:23.817Z"],
        ["SLS-1796123189599","INV/20261201/0006","2026-11-30T17:00:00.000Z","CUST-UMUM","Pelanggan Walk-In","[{\"sku\":\"BRG-005\",\"name\":\"Cold Brew Black Reserve\",\"unit\":\"Botol\",\"price\":26000,\"hpp\":14000,\"qty\":1,\"subtotal\":26000}]",26000,0,0,26000,26000,0,"Tunai","Lunas","Transaksi Cepat Dashboard","Dimas Prasetyo (Owner)","2026-12-01T11:06:33.175Z"]
      ]
    },
    {
      name: SHEETS.STOCK_OPNAME,
      color: '#4f46e5',
      headers: ["id","date","sku","product_name","system_stock","physical_stock","diff","diff_value","reason","notes","user","created_at"],
      sample: [
        ["SOP-20261031-001","2026-10-30T17:00:00.000Z","BRG-004","Paper Cup 12oz + Tutup",6,4,-2,44000,"Barang Rusak / Basah","Kena tumpahan air saat hujan","Dimas Prasetyo","2026-10-31T17:00:00Z"]
      ]
    },
    {
      name: SHEETS.EXPENSES,
      color: '#dc2626',
      headers: ["id","date","category","description","amount","user","created_at"],
      sample: [
        ["EXP-20261101-001","2026-10-31T17:00:00.000Z","Listrik & Air","Beli token listrik toko PLN 2200W",250000,"Dimas Prasetyo","2026-11-01T08:30:00Z"],
        ["EXP-20261102-002","2026-11-01T17:00:00.000Z","Operasional Toko","Isi ulang galon & perlengkapan bersih toko",85000,"Siti Rahma","2026-11-02T14:00:00Z"],
        ["EXP-20261102-003","2026-11-01T17:00:00.000Z","Gaji Karyawan","Uang makan & transport mingguan kasir",300000,"Dimas Prasetyo","2026-11-02T17:00:00Z"]
      ]
    },
    {
      name: SHEETS.CUSTOMERS,
      color: '#7c3aed',
      headers: ["id","name","phone","email","address","tier","total_spent","total_orders","outstanding_balance","notes","created_at"],
      sample: [
        ["CUST-001","Budi Santoso",81298765432,"budi.santoso@gmail.com","Jl. Merdeka No. 45, Kebayoran Baru, Jakarta Selatan","Gold",1850000,8,0,"Pecinta Kopi Arabika Gayo, rutin beli tiap awal minggu","2026-10-05T10:00:00Z"],
        ["CUST-002","Kedai Kopi Senja (B2B)",82155443322,"kopisenja.bdg@gmail.com","Ruko Sunset Blok B3, Dago, Bandung","VIP",7450000,14,500000,"Customer grosir beans & sirup. Tempo 7 hari via invoice.","2026-09-15T11:20:00Z"],
        ["CUST-003","Anita Wijaya",87711223344,"anita.wijaya@outlook.com","Jl. Dahlia Indah No. 12, Surabaya","Silver",650000,4,0,"Favorit: Sirup Vanilla & Paper Cup","2026-10-18T14:15:00Z"],
        ["CUST-004","Hendra Pratama",85233445566,"hendra.p@yahoo.com","Jl. Pemuda No. 7, Semarang","Regular",220000,2,0,"Pelanggan baru retail","2026-10-29T16:00:00Z"]
      ]
    },
    {
      name: SHEETS.ACCOUNTS,
      color: '#059669',
      headers: ["code","name","category","balance","updated_at"],
      sample: [
        [1001,"Kas Tunai Toko","Aset Lancar",4250000,"2026-11-03T09:27:44.254Z"],
        [1002,"Bank BCA Operasional","Aset Lancar",28500000,"2026-11-03T09:27:44.254Z"],
        [1003,"Bank Mandiri Usaha","Aset Lancar",15200000,"2026-11-03T09:27:44.254Z"],
        [1004,"Piutang Usaha Pelanggan","Aset Lancar",500000,"2026-11-03T09:27:44.254Z"],
        [2001,"Hutang Usaha Supplier","Kewajiban",0,"2026-11-03T09:27:44.254Z"],
        [3001,"Modal Awal Disetor","Ekuitas",45000000,"2026-11-03T09:27:44.254Z"]
      ]
    },
    {
      name: SHEETS.SETTINGS,
      color: '#334155',
      headers: ["key","value"],
      sample: [
        ["company_name","Dimzz Coffee & Roastery"],
        ["company_address","Jl. Gatot Subroto No. 88, Jakarta Selatan"],
        ["company_phone","0812-3456-7890"],
        ["company_email","hello@dimzzerp.com"],
        ["invoice_footer","Terima kasih atas kepercayaan Anda berbisnis dengan DimzzERP!"],
        ["currency","IDR"],
        ["tax_rate",0],
        ["sync_time","2026-11-03T09:27:44.254Z"]
      ]
    }
  ];

  definitions.forEach(function(def) {
    var sheet = ss.getSheetByName(def.name);
    var isNewOrEmpty = false;

    if (!sheet) {
      sheet = ss.insertSheet(def.name);
      isNewOrEmpty = true;
    } else if (sheet.getLastRow() === 0) {
      isNewOrEmpty = true;
    }

    if (isNewOrEmpty) {
      // Sheet baru / kosong: buat header dan isi data backup sebelumnya
      sheet.appendRow(def.headers);
      if (def.sample && def.sample.length > 0) {
        sheet.getRange(2, 1, def.sample.length, def.headers.length).setValues(def.sample);
      }
    } else {
      // Sheet SUDAH ADA DATA: JANGAN clear()! Cukup tambahkan kolom header baru yang belum ada
      var existingCols = sheet.getLastColumn();
      var existingHeaders = existingCols > 0
        ? sheet.getRange(1, 1, 1, existingCols).getValues()[0]
        : [];

      def.headers.forEach(function(colName) {
        if (existingHeaders.indexOf(colName) === -1) {
          var nextCol = sheet.getLastColumn() + 1;
          sheet.getRange(1, nextCol).setValue(colName);
          existingHeaders.push(colName);
        }
      });

      // Jika hanya ada baris header (baris 1) tanpa isi data sama sekali, isi data backup
      if (sheet.getLastRow() === 1 && def.sample && def.sample.length > 0) {
        def.sample.forEach(function(row) {
          var obj = {};
          def.headers.forEach(function(h, idx) { obj[h] = row[idx]; });
          var mappedRow = existingHeaders.map(function(h) {
            return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
          });
          sheet.appendRow(mappedRow);
        });
      }
    }

    // Styling baris header (aman, tidak mengubah isi data baris 2 dst)
    var totalCols = Math.max(sheet.getLastColumn(), def.headers.length);
    var headerRange = sheet.getRange(1, 1, 1, totalCols);
    headerRange.setBackground(def.color);
    headerRange.setFontColor('#FFFFFF');
    headerRange.setFontWeight('bold');
    headerRange.setHorizontalAlignment('center');
    sheet.setFrozenRows(1);

    // Auto-fit columns
    for (var i = 1; i <= totalCols; i++) {
      sheet.autoResizeColumn(i);
    }
  });

  // Hapus 'Sheet1' default hanya jika ada sheet lain
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1) {
    try { ss.deleteSheet(defaultSheet); } catch (e) {}
  }

  Logger.log('✅ Setup / Upgrade DimzzERP Database selesai (Data sebelumnya tetap aman)!');
  return 'Database DimzzERP Siap & Data Sebelumnya Tetap Aman!';
}

/**
 * 2. ENDPOINT GET (Menerima permintaan data dari DimzzERP)
 */
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'ping';
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      return jsonResponse({
        status: 'success',
        message: 'DimzzERP Google Sheets API Active & Connected!',
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'getAll') {
      var fullData = {};
      Object.keys(SHEETS).forEach(function(key) {
        var sheetName = SHEETS[key];
        fullData[sheetName.toLowerCase()] = readSheetData(ss, sheetName);
      });
      return jsonResponse({
        status: 'success',
        data: fullData,
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'getTable' && e.parameter.table) {
      var tableData = readSheetData(ss, e.parameter.table);
      return jsonResponse({
        status: 'success',
        table: e.parameter.table,
        data: tableData
      });
    }

    return jsonResponse({ status: 'error', message: 'Action GET tidak dikenal' }, 400);

  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() }, 500);
  }
}

/**
 * 3. ENDPOINT POST (Menyimpan / Sinkronisasi Transaksi dari DimzzERP ke Google Sheets)
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ status: 'error', message: 'Payload kosong' }, 400);
    }

    var payload = JSON.parse(e.postData.contents);
    var action = payload.action;
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // A. Login Verification
    if (action === 'login') {
      var users = readSheetData(ss, SHEETS.USERS);
      var user = users.find(function(u) {
        return (u.email === payload.email || u.id === payload.email) && u.password === payload.password;
      });
      if (user) {
        if (user.status !== 'active') {
          return jsonResponse({ status: 'error', message: 'Akun Anda dinonaktifkan oleh Owner.' });
        }
        var safeUser = Object.assign({}, user);
        delete safeUser.password;
        return jsonResponse({ status: 'success', user: safeUser });
      } else {
        return jsonResponse({ status: 'error', message: 'Email / ID atau Password salah!' });
      }
    }

    // B. Save Sale (Penjualan - pakai mapping header dinamis agar aman)
    if (action === 'saveSale') {
      var sale = payload.data;
      var saleObj = {
        id: sale.id || '',
        invoice_no: sale.invoice_no || '',
        date: sale.date || '',
        customer_id: sale.customer_id || 'CUST-UMUM',
        customer_name: sale.customer_name || 'Pelanggan Umum',
        items_json: typeof sale.items === 'string' ? sale.items : JSON.stringify(sale.items || []),
        subtotal: sale.subtotal !== undefined ? sale.subtotal : (sale.total || 0),
        discount: sale.discount || 0,
        tax: sale.tax || 0,
        total: sale.total || 0,
        pay_amount: sale.pay_amount !== undefined ? sale.pay_amount : (sale.total || 0),
        change: sale.change !== undefined ? sale.change : (sale.change_amount || 0),
        pay_method: sale.pay_method || 'Tunai',
        payment_status: sale.payment_status || 'Lunas',
        notes: sale.notes || '',
        cashier: sale.cashier || sale.created_by || 'Kasir',
        created_at: sale.created_at || new Date().toISOString()
      };
      upsertObjectRow(ss, SHEETS.SALES, 'id', saleObj.id, saleObj);
      return jsonResponse({ status: 'success', message: 'Penjualan berhasil dicatat ke Sheets', id: saleObj.id });
    }

    // C. Save Purchase (Pembelian)
    if (action === 'savePurchase') {
      var po = payload.data;
      var poObj = {
        id: po.id || '',
        date: po.date || '',
        supplier: po.supplier || '',
        invoice_no: po.invoice_no || '',
        items_json: typeof po.items === 'string' ? po.items : JSON.stringify(po.items || []),
        total: po.total || 0,
        payment_status: po.payment_status || 'Lunas',
        notes: po.notes || '',
        created_by: po.created_by || 'Owner',
        created_at: po.created_at || new Date().toISOString()
      };
      upsertObjectRow(ss, SHEETS.PURCHASES, 'id', poObj.id, poObj);
      return jsonResponse({ status: 'success', message: 'Pembelian berhasil dicatat ke Sheets', id: poObj.id });
    }

    // D. Save / Update Product (Mapping Dinamis sesuai Nama Kolom di Header Google Sheets)
    if (action === 'saveProduct') {
      var prod = payload.data;
      upsertObjectRow(ss, SHEETS.PRODUCTS, 'sku', prod.sku, prod);
      return jsonResponse({ status: 'success', message: 'Data produk & foto tersimpan di Google Sheets sesuai kolom' });
    }

    // D2. Upload Product Image to Google Drive -> Returns Google CDN lh3 link
    if (action === 'uploadProductImage') {
      try {
        var base64Data = payload.base64;
        if (!base64Data) {
          return jsonResponse({ status: 'error', message: 'Data base64 gambar tidak ditemukan' }, 400);
        }
        var fileName = payload.fileName || ('prod_' + (payload.sku || Date.now()) + '.jpg');
        var mimeType = payload.mimeType || 'image/jpeg';

        if (base64Data.indexOf(';base64,') !== -1) {
          base64Data = base64Data.split(';base64,')[1];
        }

        var decoded = Utilities.base64Decode(base64Data);
        var blob = Utilities.newBlob(decoded, mimeType, fileName);

        var folderName = 'DimzzERP_ProductImages';
        var folders = DriveApp.getFoldersByName(folderName);
        var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

        var file = folder.createFile(blob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        var fileId = file.getId();
        var lh3Url = 'https://lh3.googleusercontent.com/d/' + fileId;

        return jsonResponse({
          status: 'success',
          fileId: fileId,
          lh3Url: lh3Url,
          message: 'Foto produk berhasil diunggah ke Google Drive dengan format lh3!'
        });
      } catch (uploadErr) {
        return jsonResponse({ status: 'error', message: 'Gagal upload ke Drive: ' + uploadErr.toString() }, 500);
      }
    }

    // E. Save Stock Opname
    if (action === 'saveStockOpname') {
      var opname = payload.data;
      var opObj = {
        id: opname.id || '',
        date: opname.date || '',
        sku: opname.sku || '',
        product_name: opname.product_name || '',
        system_stock: opname.system_stock || 0,
        physical_stock: opname.physical_stock || 0,
        diff: opname.diff || 0,
        diff_value: opname.diff_value || 0,
        reason: opname.reason || '',
        notes: opname.notes || '',
        user: opname.user || '',
        created_at: opname.created_at || new Date().toISOString()
      };
      upsertObjectRow(ss, SHEETS.STOCK_OPNAME, 'id', opObj.id, opObj);
      return jsonResponse({ status: 'success', message: 'Stok Opname dicatat di Sheets' });
    }

    // F. Save Expense (Beban Operasional)
    if (action === 'saveExpense') {
      var exp = payload.data;
      var expObj = {
        id: exp.id || '',
        date: exp.date || '',
        category: exp.category || '',
        description: exp.description || '',
        amount: exp.amount || 0,
        user: exp.user || '',
        created_at: exp.created_at || new Date().toISOString()
      };
      upsertObjectRow(ss, SHEETS.EXPENSES, 'id', expObj.id, expObj);
      return jsonResponse({ status: 'success', message: 'Beban operasional dicatat' });
    }

    // G. Save Customer (CRM)
    if (action === 'saveCustomer') {
      var cust = payload.data;
      var custObj = {
        id: cust.id || '',
        name: cust.name || '',
        phone: cust.phone || '',
        email: cust.email || '',
        address: cust.address || '',
        tier: cust.tier || 'Regular',
        total_spent: cust.total_spent || 0,
        total_orders: cust.total_orders || 0,
        outstanding_balance: cust.outstanding_balance || 0,
        notes: cust.notes || '',
        created_at: cust.created_at || new Date().toISOString()
      };
      upsertObjectRow(ss, SHEETS.CUSTOMERS, 'id', custObj.id, custObj);
      return jsonResponse({ status: 'success', message: 'Data pelanggan tersimpan di Sheets' });
    }

    // G2. Save / Update User Profile (Profil Akun & Karyawan)
    if (action === 'saveUser') {
      var u = payload.data;
      var userSheet = getOrCreateSheet(ss, SHEETS.USERS);
      var existingHeaders = userSheet.getLastRow() > 0
        ? userSheet.getRange(1, 1, 1, userSheet.getLastColumn()).getValues()[0]
        : [];
      var requiredUserHeaders = ['id', 'name', 'email', 'password', 'role', 'phone', 'status', 'avatar', 'created_at'];

      if (existingHeaders.length === 0) {
        userSheet.getRange(1, 1, 1, requiredUserHeaders.length).setValues([requiredUserHeaders]);
      } else {
        // Tambahkan kolom 'avatar' secara otomatis tanpa menghapus data user lama
        requiredUserHeaders.forEach(function(colName) {
          if (existingHeaders.indexOf(colName) === -1) {
            var nextCol = userSheet.getLastColumn() + 1;
            userSheet.getRange(1, nextCol).setValue(colName);
            existingHeaders.push(colName);
          }
        });
      }

      var userObj = {
        id: u.id || '',
        name: u.name || '',
        email: u.email || '',
        password: u.password || '',
        role: u.role || 'karyawan',
        phone: u.phone || '',
        status: u.status || 'active',
        avatar: u.avatar || '',
        created_at: u.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      upsertObjectRow(ss, SHEETS.USERS, 'id', userObj.id, userObj);
      return jsonResponse({ status: 'success', message: 'Profil pengguna berhasil diperbarui di Google Sheets!' });
    }

    // H. Full Sync All Tables from DimzzERP
    if (action === 'syncAll') {
      var tables = payload.tables;
      if (tables) {
        if (tables.users) replaceSheetRows(ss, SHEETS.USERS, ['id', 'name', 'email', 'password', 'role', 'phone', 'status', 'avatar', 'created_at'], tables.users);
        if (tables.products) replaceSheetRows(ss, SHEETS.PRODUCTS, ['sku', 'name', 'category', 'unit', 'stock', 'min_stock', 'buy_price', 'hpp', 'sell_price', 'barcode', 'image_url', 'card_color', 'tag', 'desc', 'updated_at'], tables.products);
        if (tables.purchases) replaceSheetRows(ss, SHEETS.PURCHASES, ['id', 'date', 'supplier', 'invoice_no', 'items_json', 'total', 'payment_status', 'notes', 'created_by', 'created_at'], tables.purchases);
        if (tables.sales) replaceSheetRows(ss, SHEETS.SALES, ['id', 'invoice_no', 'date', 'customer_id', 'customer_name', 'items_json', 'subtotal', 'discount', 'tax', 'total', 'pay_amount', 'change', 'pay_method', 'payment_status', 'notes', 'cashier', 'created_at'], tables.sales);
        if (tables.stock_opname) replaceSheetRows(ss, SHEETS.STOCK_OPNAME, ['id', 'date', 'sku', 'product_name', 'system_stock', 'physical_stock', 'diff', 'diff_value', 'reason', 'notes', 'user', 'created_at'], tables.stock_opname);
        if (tables.expenses) replaceSheetRows(ss, SHEETS.EXPENSES, ['id', 'date', 'category', 'description', 'amount', 'user', 'created_at'], tables.expenses);
        if (tables.customers) replaceSheetRows(ss, SHEETS.CUSTOMERS, ['id', 'name', 'phone', 'email', 'address', 'tier', 'total_spent', 'total_orders', 'outstanding_balance', 'notes', 'created_at'], tables.customers);
      }
      return jsonResponse({ status: 'success', message: 'Semua data DimzzERP berhasil disinkronkan ke Google Sheets!' });
    }

    // I. Perbaiki & Rapikan Struktur Header & Baris Bergeser di Google Sheets (Tanpa Hapus Data)
    if (action === 'fixStructure') {
      var prodSheet = getOrCreateSheet(ss, SHEETS.PRODUCTS);
      var targetHeaders = ['sku', 'name', 'category', 'unit', 'stock', 'min_stock', 'buy_price', 'hpp', 'sell_price', 'barcode', 'image_url', 'card_color', 'tag', 'desc', 'updated_at'];
      prodSheet.getRange(1, 1, 1, targetHeaders.length).setValues([targetHeaders]);

      var pData = prodSheet.getDataRange().getValues();
      var fixedCount = 0;
      for (var r = 1; r < pData.length; r++) {
        var row = pData[r];
        var imgVal = String(row[10] || '');
        if (imgVal.indexOf('T') !== -1 && imgVal.indexOf(':') !== -1) {
          var skuVal = row[0] || ('BRG-' + r);
          prodSheet.getRange(r + 1, 11).setValue('https://lh3.googleusercontent.com/d/product_' + String(skuVal).toLowerCase());
          prodSheet.getRange(r + 1, 15).setValue(imgVal);
          fixedCount++;
        }
      }

      // Pastikan sheet Users juga memiliki kolom 'avatar'
      var uSheet = getOrCreateSheet(ss, SHEETS.USERS);
      if (uSheet.getLastRow() > 0) {
        var uHeaders = uSheet.getRange(1, 1, 1, uSheet.getLastColumn()).getValues()[0];
        if (uHeaders.indexOf('avatar') === -1) {
          uSheet.getRange(1, uSheet.getLastColumn() + 1).setValue('avatar');
        }
      }

      return jsonResponse({ status: 'success', message: 'Struktur Google Sheets berhasil dirapikan (' + fixedCount + ' baris diperbaiki, semua data lama aman)!' });
    }

    return jsonResponse({ status: 'error', message: 'Action POST tidak dikenal' }, 400);

  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() }, 500);
  }
}

/**
 * HELPER: Baca seluruh data sheet sebagai array of objects
 */
function readSheetData(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];

  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  var headers = values[0];
  var results = [];

  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (row.join('').trim() === '') continue;

    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      var key = headers[j];
      var val = row[j];
      if (key === 'items_json' && typeof val === 'string' && val.trim() !== '') {
        try {
          obj['items'] = JSON.parse(val);
        } catch (e) {
          obj['items'] = [];
        }
      }
      obj[key] = val;
    }
    results.push(obj);
  }
  return results;
}

/**
 * HELPER: Ambil sheet atau buat baru jika tidak ada
 */
function getOrCreateSheet(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

/**
 * HELPER: Insert or update satu baris berdasarkan nama header kolom (Aman dari kolom bergeser)
 */
function upsertObjectRow(ss, sheetName, keyColumnName, keyValue, objectData) {
  var sheet = getOrCreateSheet(ss, sheetName);
  var data = sheet.getDataRange().getValues();
  if (data.length === 0) return;

  var headers = data[0];
  var rowValues = headers.map(function(h) {
    if (h === 'updated_at') {
      return objectData.updated_at || new Date().toISOString();
    }
    var val = objectData[h];
    return val !== undefined && val !== null ? val : '';
  });

  var keyColIndex = headers.indexOf(keyColumnName);
  if (keyColIndex !== -1) {
    for (var r = 1; r < data.length; r++) {
      if (String(data[r][keyColIndex]) === String(keyValue)) {
        sheet.getRange(r + 1, 1, 1, rowValues.length).setValues([rowValues]);
        return;
      }
    }
  }
  sheet.appendRow(rowValues);
}

/**
 * HELPER: Replace seluruh isi sheet (kecuali header) saat Full Sync
 */
function replaceSheetRows(ss, sheetName, headers, objectsArray) {
  var sheet = getOrCreateSheet(ss, sheetName);
  sheet.clearContents();
  sheet.appendRow(headers);
  if (!objectsArray || objectsArray.length === 0) return;

  var rows = objectsArray.map(function(item) {
    return headers.map(function(h) {
      var val = item[h];
      if (h === 'items_json') {
        if (typeof val === 'string' && val.trim() !== '') return val;
        return JSON.stringify(item.items || []);
      }
      if (h === 'change' && (val === undefined || val === null)) {
        return item.change_amount || 0;
      }
      if (h === 'cashier' && !val) {
        return item.created_by || 'Kasir';
      }
      return val !== undefined && val !== null ? val : '';
    });
  });

  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
}

/**
 * HELPER: JSON Response dengan header CORS
 */
function jsonResponse(data, status) {
  var output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}
