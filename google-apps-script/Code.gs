/**
 * ==============================================================================
 * DimzzERP - Google Apps Script Backend & Google Sheets Database
 * Web App Mini ERP: Pembelian, Penjualan, Stok, HPP, Invoice, Lap. Keuangan, CRM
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
 * 1. FUNGSI SETUP DATABASE OTOMATIS (Jalankan 1x di Script Editor)
 * Membuat seluruh sheet, memberi warna header, freeze baris, dan isi data awal.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  var definitions = [
    {
      name: SHEETS.USERS,
      color: '#102a71',
      headers: ['id', 'name', 'email', 'password', 'role', 'phone', 'status', 'created_at'],
      sample: [
        ['USR-001', 'Dimas Prasetyo (Owner)', 'owner@dimzzerp.com', 'dimzz123', 'owner', '081234567890', 'active', new Date().toISOString()],
        ['USR-002', 'Siti Rahma (Kasir/Staff)', 'kasir@dimzzerp.com', 'kasir123', 'karyawan', '089876543210', 'active', new Date().toISOString()]
      ]
    },
    {
      name: SHEETS.PRODUCTS,
      color: '#0d9488',
      headers: ['sku', 'name', 'category', 'unit', 'stock', 'min_stock', 'buy_price', 'hpp', 'sell_price', 'barcode', 'image_url', 'card_color', 'tag', 'desc', 'updated_at'],
      sample: [
        ['BRG-001', 'Kopi Arabika Gayo 250g', 'Bahan Baku', 'Pcs', 45, 10, 35000, 35000, 55000, '8991001', 'https://lh3.googleusercontent.com/d/1gayo_arabika_beans_dimzz_001', 'crypto-card-1', 'Bestseller', 'Biji kopi pilihan single origin Gayo Aceh', new Date().toISOString()],
        ['BRG-002', 'Susu UHT Full Cream 1L', 'Bahan Baku', 'Kotak', 28, 8, 18000, 18000, 26000, '8991002', 'https://lh3.googleusercontent.com/d/1espresso_dark_roast_dimzz_002', 'crypto-card-2', 'Signature', 'Susu fresh milk creamy lembut', new Date().toISOString()],
        ['BRG-003', 'Sirup Vanilla Premium 750ml', 'Sirup & Perisa', 'Botol', 14, 5, 65000, 65000, 95000, '8991003', 'https://lh3.googleusercontent.com/d/1matcha_latte_green_dimzz_003', 'crypto-card-3', 'Favorit', 'Sirup rasa vanilla murni', new Date().toISOString()]
      ]
    },
    {
      name: SHEETS.PURCHASES,
      color: '#ea580c',
      headers: ['id', 'date', 'supplier', 'invoice_no', 'items_json', 'total', 'payment_status', 'notes', 'created_by', 'created_at'],
      sample: [
        ['PO-20261101-001', '2026-11-01', 'PT Sumber Kopi Nusantara', 'SUP-INV-8821', 
         JSON.stringify([{sku: 'BRG-001', name: 'Kopi Arabika Gayo 250g', qty: 20, price: 35000, subtotal: 700000}]), 
         700000, 'Lunas', 'Pembelian rutin awal bulan', 'Dimas Prasetyo', new Date().toISOString()]
      ]
    },
    {
      name: SHEETS.SALES,
      color: '#2563eb',
      headers: ['id', 'invoice_no', 'date', 'customer_id', 'customer_name', 'items_json', 'subtotal', 'discount', 'tax', 'total', 'pay_amount', 'change', 'pay_method', 'payment_status', 'notes', 'cashier', 'created_at'],
      sample: [
        ['SLS-20261102-001', 'INV/20261102/0001', '2026-11-02', 'CUST-001', 'Budi Santoso', 
         JSON.stringify([{sku: 'BRG-001', name: 'Kopi Arabika Gayo 250g', qty: 2, price: 55000, subtotal: 110000}]), 
         110000, 0, 0, 110000, 120000, 10000, 'Tunai', 'Lunas', 'Pesanan dine-in', 'Siti Rahma', new Date().toISOString()]
      ]
    },
    {
      name: SHEETS.STOCK_OPNAME,
      color: '#4f46e5',
      headers: ['id', 'date', 'sku', 'product_name', 'system_stock', 'physical_stock', 'diff', 'diff_value', 'reason', 'notes', 'user', 'created_at'],
      sample: []
    },
    {
      name: SHEETS.EXPENSES,
      color: '#dc2626',
      headers: ['id', 'date', 'category', 'description', 'amount', 'user', 'created_at'],
      sample: [
        ['EXP-20261101-001', '2026-11-01', 'Operasional Toko', 'Beli token listrik toko', 250000, 'Dimas Prasetyo', new Date().toISOString()],
        ['EXP-20261101-002', '2026-11-01', 'Operasional Toko', 'Air galon & kebersihan', 85000, 'Siti Rahma', new Date().toISOString()]
      ]
    },
    {
      name: SHEETS.CUSTOMERS,
      color: '#7c3aed',
      headers: ['id', 'name', 'phone', 'email', 'address', 'tier', 'total_spent', 'total_orders', 'outstanding_balance', 'notes', 'created_at'],
      sample: [
        ['CUST-001', 'Budi Santoso', '081298765432', 'budi@gmail.com', 'Jl. Merdeka No. 45, Jakarta', 'Gold', 1850000, 8, 0, 'Langganan kopi mingguan', new Date().toISOString()],
        ['CUST-002', 'Kedai Kopi Senja (B2B)', '082155443322', 'kopisenja@gmail.com', 'Ruko Sunset Blok B3, Bandung', 'VIP', 7450000, 14, 500000, 'Customer grosir beans, tempo 7 hari', new Date().toISOString()],
        ['CUST-003', 'Anita Wijaya', '087711223344', 'anita.w@gmail.com', 'Jl. Dahlia Indah No. 12, Surabaya', 'Silver', 650000, 4, 0, 'Suka varian syrup vanilla', new Date().toISOString()]
      ]
    },
    {
      name: SHEETS.ACCOUNTS,
      color: '#059669',
      headers: ['code', 'name', 'category', 'balance', 'updated_at'],
      sample: [
        ['1001', 'Kas Tunai Toko', 'Aset Lancar', 4250000, new Date().toISOString()],
        ['1002', 'Bank BCA Operasional', 'Aset Lancar', 28500000, new Date().toISOString()],
        ['1003', 'Bank Mandiri Usaha', 'Aset Lancar', 15200000, new Date().toISOString()],
        ['1004', 'Piutang Usaha Pelanggan', 'Aset Lancar', 500000, new Date().toISOString()],
        ['2001', 'Hutang Usaha Supplier', 'Kewajiban', 0, new Date().toISOString()],
        ['3001', 'Modal Awal Disetor', 'Ekuitas', 45000000, new Date().toISOString()]
      ]
    },
    {
      name: SHEETS.SETTINGS,
      color: '#334155',
      headers: ['key', 'value'],
      sample: [
        ['company_name', 'Dimzz Coffee & Roastery'],
        ['company_address', 'Jl. Gatot Subroto No. 88, Jakarta Selatan'],
        ['company_phone', '0812-3456-7890'],
        ['company_email', 'hello@dimzzerp.com'],
        ['invoice_footer', 'Terima kasih atas kepercayaan Anda berbisnis dengan DimzzERP!'],
        ['currency', 'IDR'],
        ['tax_rate', '0'],
        ['sync_time', new Date().toISOString()]
      ]
    }
  ];

  definitions.forEach(function(def) {
    var sheet = ss.getSheetByName(def.name);
    if (!sheet) {
      sheet = ss.insertSheet(def.name);
    } else {
      sheet.clear();
    }
    
    // Set headers
    sheet.appendRow(def.headers);
    
    // Style headers
    var headerRange = sheet.getRange(1, 1, 1, def.headers.length);
    headerRange.setBackground(def.color);
    headerRange.setFontColor('#FFFFFF');
    headerRange.setFontWeight('bold');
    headerRange.setHorizontalAlignment('center');
    sheet.setFrozenRows(1);
    
    // Append sample data
    if (def.sample && def.sample.length > 0) {
      def.sample.forEach(function(row) {
        sheet.appendRow(row);
      });
    }
    
    // Auto-fit columns
    for (var i = 1; i <= def.headers.length; i++) {
      sheet.autoResizeColumn(i);
    }
  });

  // Hapus 'Sheet1' default jika ada
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1) {
    try { ss.deleteSheet(defaultSheet); } catch(e) {}
  }

  Logger.log('✅ Setup DimzzERP Database berhasil!');
  return 'Database DimzzERP Berhasil Dibuat!';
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
        message: 'DimzzERP Google Sheets Backend API is Online & Connected!',
        timestamp: new Date().toISOString(),
        sheets: ss.getSheets().map(function(s) { return s.getName(); })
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

    // Ambil data sheet tertentu
    var sheetName = e.parameter.sheet;
    if (sheetName) {
      var data = readSheetData(ss, sheetName);
      return jsonResponse({
        status: 'success',
        sheet: sheetName,
        data: data
      });
    }

    return jsonResponse({ status: 'error', message: 'Action tidak dikenal' }, 400);

  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() }, 500);
  }
}

/**
 * 3. ENDPOINT POST (Menyimpan data / sinkronisasi dari DimzzERP)
 */
function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var action = payload.action;
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (!action) {
      return jsonResponse({ status: 'error', message: 'Parameter action dibutuhkan' }, 400);
    }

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

    // B. Save Sale (Penjualan)
    if (action === 'saveSale') {
      var sale = payload.data;
      var sheet = getOrCreateSheet(ss, SHEETS.SALES);
      sheet.appendRow([
        sale.id,
        sale.invoice_no,
        sale.date,
        sale.customer_id,
        sale.customer_name,
        JSON.stringify(sale.items),
        sale.subtotal,
        sale.discount,
        sale.tax,
        sale.total,
        sale.pay_amount,
        sale.change,
        sale.pay_method,
        sale.payment_status,
        sale.notes,
        sale.cashier,
        new Date().toISOString()
      ]);
      return jsonResponse({ status: 'success', message: 'Penjualan berhasil dicatat ke Sheets', id: sale.id });
    }

    // C. Save Purchase (Pembelian)
    if (action === 'savePurchase') {
      var po = payload.data;
      var sheet = getOrCreateSheet(ss, SHEETS.PURCHASES);
      sheet.appendRow([
        po.id,
        po.date,
        po.supplier,
        po.invoice_no,
        JSON.stringify(po.items),
        po.total,
        po.payment_status,
        po.notes,
        po.created_by,
        new Date().toISOString()
      ]);
      return jsonResponse({ status: 'success', message: 'Pembelian berhasil dicatat ke Sheets', id: po.id });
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
        
        // Bersihkan prefix data URL jika ada
        if (base64Data.indexOf(';base64,') !== -1) {
          base64Data = base64Data.split(';base64,')[1];
        }

        var decoded = Utilities.base64Decode(base64Data);
        var blob = Utilities.newBlob(decoded, mimeType, fileName);

        // Buat atau buka folder penyimpanan di Google Drive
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
      var sheet = getOrCreateSheet(ss, SHEETS.STOCK_OPNAME);
      sheet.appendRow([
        opname.id, opname.date, opname.sku, opname.product_name, opname.system_stock,
        opname.physical_stock, opname.diff, opname.diff_value, opname.reason,
        opname.notes, opname.user, new Date().toISOString()
      ]);
      return jsonResponse({ status: 'success', message: 'Stok Opname dicatat di Sheets' });
    }

    // F. Save Expense (Beban Operasional)
    if (action === 'saveExpense') {
      var exp = payload.data;
      var sheet = getOrCreateSheet(ss, SHEETS.EXPENSES);
      sheet.appendRow([
        exp.id, exp.date, exp.category, exp.description, exp.amount, exp.user, new Date().toISOString()
      ]);
      return jsonResponse({ status: 'success', message: 'Beban operasional dicatat' });
    }

    // G. Save Customer (CRM)
    if (action === 'saveCustomer') {
      var cust = payload.data;
      upsertRow(ss, SHEETS.CUSTOMERS, 'id', cust.id, [
        cust.id, cust.name, cust.phone, cust.email, cust.address, cust.tier,
        cust.total_spent, cust.total_orders, cust.outstanding_balance, cust.notes, new Date().toISOString()
      ]);
      return jsonResponse({ status: 'success', message: 'Data pelanggan tersimpan di Sheets' });
    }

    // H. Full Sync All Tables from DimzzERP
    if (action === 'syncAll') {
      var tables = payload.tables; // { products: [...], sales: [...], ... }
      if (tables) {
        if (tables.products) replaceSheetRows(ss, SHEETS.PRODUCTS, ['sku', 'name', 'category', 'unit', 'stock', 'min_stock', 'buy_price', 'hpp', 'sell_price', 'barcode', 'image_url', 'card_color', 'tag', 'desc', 'updated_at'], tables.products);
        if (tables.purchases) replaceSheetRows(ss, SHEETS.PURCHASES, ['id', 'date', 'supplier', 'invoice_no', 'items_json', 'total', 'payment_status', 'notes', 'created_by', 'created_at'], tables.purchases);
        if (tables.sales) replaceSheetRows(ss, SHEETS.SALES, ['id', 'invoice_no', 'date', 'customer_id', 'customer_name', 'items_json', 'subtotal', 'discount', 'tax', 'total', 'pay_amount', 'change', 'pay_method', 'payment_status', 'notes', 'cashier', 'created_at'], tables.sales);
        if (tables.stock_opname) replaceSheetRows(ss, SHEETS.STOCK_OPNAME, ['id', 'date', 'sku', 'product_name', 'system_stock', 'physical_stock', 'diff', 'diff_value', 'reason', 'notes', 'user', 'created_at'], tables.stock_opname);
        if (tables.expenses) replaceSheetRows(ss, SHEETS.EXPENSES, ['id', 'date', 'category', 'description', 'amount', 'user', 'created_at'], tables.expenses);
        if (tables.customers) replaceSheetRows(ss, SHEETS.CUSTOMERS, ['id', 'name', 'phone', 'email', 'address', 'tier', 'total_spent', 'total_orders', 'outstanding_balance', 'notes', 'created_at'], tables.customers);
      }
      return jsonResponse({ status: 'success', message: 'Semua data DimzzERP berhasil disinkronkan ke Google Sheets!' });
    }

    // I. Perbaiki & Rapikan Struktur Header & Baris Bergeser di Google Sheets
    if (action === 'fixStructure') {
      var prodSheet = getOrCreateSheet(ss, SHEETS.PRODUCTS);
      var targetHeaders = ['sku', 'name', 'category', 'unit', 'stock', 'min_stock', 'buy_price', 'hpp', 'sell_price', 'barcode', 'image_url', 'card_color', 'tag', 'desc', 'updated_at'];
      
      // Update header baris 1
      prodSheet.getRange(1, 1, 1, targetHeaders.length).setValues([targetHeaders]);
      
      // Deteksi & perbaiki baris produk yang datanya bergeser (seperti tanggal di kolom image_url)
      var pData = prodSheet.getDataRange().getValues();
      var fixedCount = 0;
      for (var r = 1; r < pData.length; r++) {
        var row = pData[r];
        var imgVal = String(row[10] || ''); // Kolom K (image_url)
        if (imgVal.indexOf('T') !== -1 && imgVal.indexOf(':') !== -1) {
          // Nilai tanggal ISO yang nyasar ke image_url
          var skuVal = row[0] || ('BRG-' + r);
          prodSheet.getRange(r + 1, 11).setValue('https://lh3.googleusercontent.com/d/product_' + String(skuVal).toLowerCase());
          prodSheet.getRange(r + 1, 15).setValue(imgVal); // Pindahkan tanggal ke kolom O (updated_at)
          fixedCount++;
        }
      }
      return jsonResponse({ status: 'success', message: 'Struktur Google Sheets berhasil diperbaiki (' + fixedCount + ' baris dirapikan)!' });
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
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  
  var headers = data[0];
  var result = [];
  for (var r = 1; r < data.length; r++) {
    var row = data[r];
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var val = row[c];
      // Jika kolom items_json, parse kembali ke array
      if (headers[c] === 'items_json' && typeof val === 'string' && (val.startsWith('[') || val.startsWith('{'))) {
        try { val = JSON.parse(val); } catch(e) {}
      }
      obj[headers[c]] = val;
    }
    result.push(obj);
  }
  return result;
}

/**
 * HELPER: Ambil atau buat sheet jika belum ada
 */
function getOrCreateSheet(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  return sheet;
}

/**
 * HELPER: Insert or update satu baris berdasarkan primary key
 */
function upsertRow(ss, sheetName, keyColumnName, keyValue, rowValues) {
  var sheet = getOrCreateSheet(ss, sheetName);
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) {
    sheet.appendRow(rowValues);
    return;
  }
  var headers = data[0];
  var keyColIndex = headers.indexOf(keyColumnName);
  if (keyColIndex === -1) {
    sheet.appendRow(rowValues);
    return;
  }
  
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][keyColIndex]) === String(keyValue)) {
      sheet.getRange(r + 1, 1, 1, rowValues.length).setValues([rowValues]);
      return;
    }
  }
  sheet.appendRow(rowValues);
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
      if (h === 'items_json' && typeof val !== 'string') {
        return JSON.stringify(val || []);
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
