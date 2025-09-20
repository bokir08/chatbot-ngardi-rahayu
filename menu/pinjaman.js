// ====== /menu/pinjaman.js (Diperbarui dengan Alur Jaminan Detail) ======

const { v4: uuidv4 } = require('uuid');

async function handlePinjaman(msg, sessionData, client, db) {
    const userMessage = msg.body.trim();
    const userId = msg.from;
    const sessionRef = db.collection('user_sessions').doc(userId);

    let currentState = sessionData.state;
    let nextState = currentState;
    let responseMessage = "";
    const appData = sessionData.applicationData;

    // Inisialisasi data jaminan jika belum ada
    if (!appData.agunan) {
        appData.agunan = [];
    }

    // State machine untuk menanyakan semua data dari formulir
    switch (currentState) {
        case 'awaiting_product_choice':
            appData.produkKredit = userMessage === '1' ? 'Kredit Multiguna' : 'Kredit Modal Usaha';
            responseMessage = "Baik. Selanjutnya, mohon isi data diri Anda.\n\nSiapakah *nama lengkap* Anda sesuai KTP?";
            nextState = 'awaiting_name';
            break;

        case 'awaiting_name':
            appData.namaPemohon = userMessage;
            responseMessage = "Baik, selanjutnya mohon masukkan *Nomor Anggota* Anda (jika ada, ketik '-' jika tidak ada).";
            nextState = 'awaiting_member_id';
            break;

        case 'awaiting_member_id':
            appData.noAnggota = userMessage;
            responseMessage = "Mohon ketik *alamat lengkap* Anda sesuai KTP.";
            nextState = 'awaiting_address_ktp';
            break;

        case 'awaiting_address_ktp':
            appData.alamatKTP = userMessage;
            responseMessage = "Berapa *nomor HP aktif* yang bisa dihubungi?";
            nextState = 'awaiting_phone';
            break;

        case 'awaiting_phone':
            appData.noHP = userMessage;
            responseMessage = "Sekarang, mohon masukkan *alamat email* aktif Anda. Jika tidak punya, ketik *-*.";
            nextState = 'awaiting_email';
            break;

        case 'awaiting_email':
            if (userMessage === '-') {
                appData.email = 'Tidak Ada';
                responseMessage = "Baik. Apakah alamat domisili Anda saat ini sama dengan alamat KTP?\n\nKetik *YA* atau *TIDAK*.";
                nextState = 'awaiting_domicile_check';
            } else if (userMessage.includes('@') && userMessage.includes('.')) {
                appData.email = userMessage;
                responseMessage = "Apakah alamat domisili Anda saat ini sama dengan alamat KTP?\n\nKetik *YA* atau *TIDAK*.";
                nextState = 'awaiting_domicile_check';
            } else {
                responseMessage = "Format email tidak valid. Mohon masukkan email yang benar, atau ketik *-* jika tidak memiliki email.";
            }
            break;

        case 'awaiting_domicile_check':
            if (userMessage.toLowerCase() === 'ya') {
                appData.alamatDomisili = appData.alamatKTP;
                responseMessage = "Apa *status tempat tinggal* Anda saat ini?\n1. Milik Sendiri\n2. Sewa";
                nextState = 'awaiting_residence_status';
            } else if (userMessage.toLowerCase() === 'tidak') {
                responseMessage = "Mohon ketik *alamat domisili* Anda saat ini.";
                nextState = 'awaiting_domicile_address';
            } else {
                responseMessage = "Pilihan tidak valid. Ketik *YA* atau *TIDAK*.";
            }
            break;
            
        case 'awaiting_domicile_address':
            appData.alamatDomisili = userMessage;
            responseMessage = "Baik. Apa *status tempat tinggal* Anda saat ini?\n1. Milik Sendiri\n2. Sewa";
            nextState = 'awaiting_residence_status';
            break;

        case 'awaiting_residence_status':
            if (userMessage === '1') {
                appData.statusTempatTinggal = 'Milik Sendiri';
                responseMessage = "Apa *pekerjaan* Anda saat ini?";
                nextState = 'awaiting_occupation';
            } else if (userMessage === '2') {
                appData.statusTempatTinggal = 'Sewa';
                responseMessage = "Siapa *nama pemilik tempat tinggal* yang Anda sewa?";
                nextState = 'awaiting_owner_name';
            } else {
                responseMessage = "Pilihan tidak valid. Ketik *1* atau *2*.";
            }
            break;

        case 'awaiting_owner_name':
            appData.namaPemilikTempatTinggal = userMessage;
            responseMessage = "Berapa *nomor HP pemilik tempat tinggal*?";
            nextState = 'awaiting_owner_phone';
            break;
            
        case 'awaiting_owner_phone':
            appData.noHPPemilikTempatTinggal = userMessage;
            responseMessage = "Baik. Sekarang, apa *pekerjaan* Anda saat ini?";
            nextState = 'awaiting_occupation';
            break;

        case 'awaiting_occupation':
            appData.pekerjaan = userMessage;
            responseMessage = "Di mana *alamat kantor* Anda?";
            nextState = 'awaiting_office_address';
            break;
            
        case 'awaiting_office_address':
            appData.alamatKantor = userMessage;
            responseMessage = "Berapa *jumlah pinjaman* yang Anda ajukan? (Contoh: 500000000)";
            nextState = 'awaiting_plafon';
            break;
            
        case 'awaiting_plafon':
            appData.jumlahPinjaman = parseInt(userMessage.replace(/\D/g, ''), 10);
            responseMessage = "Apa *tujuan pinjaman* Anda?";
            nextState = 'awaiting_purpose';
            break;

        case 'awaiting_purpose':
            appData.tujuanPinjaman = userMessage;
            responseMessage = "Berapa *penghasilan per bulan* Anda? (Contoh: 15000000)";
            nextState = 'awaiting_monthly_income';
            break;
            
        case 'awaiting_monthly_income':
            appData.penghasilanPerbulan = parseInt(userMessage.replace(/\D/g, ''), 10);
            responseMessage = "Berapa *kesanggupan Anda mengangsur* per bulan?";
            nextState = 'awaiting_installment_ability';
            break;

        case 'awaiting_installment_ability':
            appData.kesanggupanMengangsur = parseInt(userMessage.replace(/\D/g, ''), 10);
            responseMessage = "Berapa lama durasi angsuran (dalam bulan)?";
            nextState = 'awaiting_duration';
            break;
        
        case 'awaiting_duration':
            appData.durasiBulan = parseInt(userMessage, 10);
            // --- PERUBAHAN 1: Memulai alur jaminan ---
            responseMessage = "Berapa *jumlah jaminan* yang akan Anda ajukan? (Ketik angka, contoh: 2)";
            nextState = 'awaiting_collateral_count';
            break;

        // ====== ALUR BARU UNTUK JAMINAN ======
        case 'awaiting_collateral_count':
            const count = parseInt(userMessage, 10);
            if (isNaN(count) || count < 0) {
                responseMessage = "Jumlah tidak valid. Mohon masukkan angka saja (contoh: 1).";
            } else if (count === 0) {
                appData.agunan = [];
                responseMessage = "Baik, Anda tidak mengajukan jaminan. Siapa nama *Suami/Istri/Orang Tua* Anda?";
                nextState = 'awaiting_guarantor_kin_name';
            } else {
                sessionData.collateral_count = count;
                sessionData.collateral_index = 0;
                responseMessage = `Baik. Untuk jaminan ke-1, silakan pilih jenis jaminan:\n1. Bergerak (Contoh: Kendaraan)\n2. Tidak Bergerak (Contoh: Tanah/Bangunan)\n3. Simpanan`;
                nextState = 'awaiting_collateral_type';
            }
            break;
        
        case 'awaiting_collateral_type':
            const currentIdx = sessionData.collateral_index;
            appData.agunan[currentIdx] = {}; // Inisialisasi objek untuk jaminan saat ini
            if (userMessage === '1') {
                appData.agunan[currentIdx].jenis = 'Bergerak';
                responseMessage = `(Jaminan ${currentIdx + 1}: Bergerak)\n\nApa *nama/jenis kendaraan*?`;
                nextState = 'awaiting_bergerak_nama';
            } else if (userMessage === '2') {
                appData.agunan[currentIdx].jenis = 'Tidak Bergerak';
                responseMessage = `(Jaminan ${currentIdx + 1}: Tdk Bergerak)\n\nApa *jenis sertifikat*?\n1. SHM (Sertifikat Hak Milik)\n2. SHGB (Sertifikat Hak Guna Bangunan)`;
                nextState = 'awaiting_tidakbergerak_sertifikat';
            } else if (userMessage === '3') {
                appData.agunan[currentIdx].jenis = 'Simpanan';
                responseMessage = `(Jaminan ${currentIdx + 1}: Simpanan)\n\nMasukkan *Nomor Simpanan Sukarela* (jika ada, '-' jika tidak).`;
                nextState = 'awaiting_simpanan_sukarela';
            } else {
                responseMessage = "Pilihan tidak valid. Mohon pilih *1*, *2*, atau *3*.";
            }
            break;

        // --- Sub-alur Jaminan Bergerak ---
        case 'awaiting_bergerak_nama':
            appData.agunan[sessionData.collateral_index].namaKendaraan = userMessage;
            responseMessage = "Tahun berapa kendaraan tersebut dibuat?";
            nextState = 'awaiting_bergerak_tahun';
            break;
        case 'awaiting_bergerak_tahun':
            appData.agunan[sessionData.collateral_index].tahun = userMessage;
            responseMessage = "Apa warna kendaraan tersebut?";
            nextState = 'awaiting_bergerak_warna';
            break;
        case 'awaiting_bergerak_warna':
            appData.agunan[sessionData.collateral_index].warna = userMessage;
            responseMessage = "Pilih kelengkapan surat (bisa pilih lebih dari satu, pisahkan dengan koma. Contoh: 1,2):\n1. BPKB\n2. STNK\n3. Faktur";
            nextState = 'awaiting_bergerak_surat';
            break;
        case 'awaiting_bergerak_surat':
            appData.agunan[sessionData.collateral_index].kelengkapanSurat = userMessage;
            responseMessage = "Berapa *Nomor Rangka* kendaraan?";
            nextState = 'awaiting_bergerak_norangka';
            break;
        case 'awaiting_bergerak_norangka':
            appData.agunan[sessionData.collateral_index].noRangka = userMessage;
            responseMessage = "Berapa *Nomor Mesin* kendaraan?";
            nextState = 'awaiting_bergerak_nomesin';
            break;
        case 'awaiting_bergerak_nomesin':
            appData.agunan[sessionData.collateral_index].noMesin = userMessage;
            // Pindah ke jaminan selanjutnya atau ke langkah akhir
            nextState = 'check_next_collateral';
            break;
            
        // --- Sub-alur Jaminan Tidak Bergerak ---
        case 'awaiting_tidakbergerak_sertifikat':
            appData.agunan[sessionData.collateral_index].jenisSertifikat = (userMessage === '1' ? 'SHM' : 'SHGB');
            responseMessage = "Atas nama siapa sertifikat tersebut?";
            nextState = 'awaiting_tidakbergerak_nama';
            break;
        case 'awaiting_tidakbergerak_nama':
            appData.agunan[sessionData.collateral_index].namaPemilik = userMessage;
            responseMessage = "Berapa *NIB* (Nomor Induk Bidang)?";
            nextState = 'awaiting_tidakbergerak_nib';
            break;
        case 'awaiting_tidakbergerak_nib':
            appData.agunan[sessionData.collateral_index].nib = userMessage;
            responseMessage = "Kapan *pajak terakhir* dibayarkan (Tahun)?";
            nextState = 'awaiting_tidakbergerak_pajak';
            break;
        case 'awaiting_tidakbergerak_pajak':
            appData.agunan[sessionData.collateral_index].pajakTerakhir = userMessage;
            responseMessage = "Di mana *lokasi* tanah/bangunan?";
            nextState = 'awaiting_tidakbergerak_lokasi';
            break;
        case 'awaiting_tidakbergerak_lokasi':
            appData.agunan[sessionData.collateral_index].lokasi = userMessage;
            responseMessage = "Berapa *luas* tanah/bangunan (dalam m²)?";
            nextState = 'awaiting_tidakbergerak_luas';
            break;
        case 'awaiting_tidakbergerak_luas':
            appData.agunan[sessionData.collateral_index].luas = userMessage;
            responseMessage = "Berapa *harga NJOP*?";
            nextState = 'awaiting_tidakbergerak_njop';
            break;
        case 'awaiting_tidakbergerak_njop':
            appData.agunan[sessionData.collateral_index].hargaNJOP = userMessage;
            responseMessage = "Berapa perkiraan *harga pasar* saat ini?";
            nextState = 'awaiting_tidakbergerak_pasar';
            break;
        case 'awaiting_tidakbergerak_pasar':
            appData.agunan[sessionData.collateral_index].hargaPasar = userMessage;
            responseMessage = "Apa *jenis tanah*?\n1. Tanah Kosong\n2. Ada Bangunan";
            nextState = 'awaiting_tidakbergerak_jenistanah';
            break;
        case 'awaiting_tidakbergerak_jenistanah':
            appData.agunan[sessionData.collateral_index].jenisTanah = (userMessage === '1' ? 'Tanah Kosong' : 'Ada Bangunan');
             // Pindah ke jaminan selanjutnya atau ke langkah akhir
            nextState = 'check_next_collateral';
            break;
            
        // --- Sub-alur Jaminan Simpanan ---
        case 'awaiting_simpanan_sukarela':
            appData.agunan[sessionData.collateral_index].noSimpananSukarela = userMessage;
            responseMessage = "Masukkan *Nomor Simpanan Berjangka* (jika ada, '-' jika tidak).";
            nextState = 'awaiting_simpanan_berjangka';
            break;
        case 'awaiting_simpanan_berjangka':
            appData.agunan[sessionData.collateral_index].noSimpananBerjangka = userMessage;
            // Pindah ke jaminan selanjutnya atau ke langkah akhir
            nextState = 'check_next_collateral';
            break;

        // --- Logika Pindah Jaminan / Lanjut ---
        case 'check_next_collateral':
            sessionData.collateral_index++;
            if (sessionData.collateral_index < sessionData.collateral_count) {
                const nextIdx = sessionData.collateral_index + 1;
                responseMessage = `Jaminan sebelumnya tersimpan. Lanjut ke jaminan ke-${nextIdx}.\n\nSilakan pilih jenis jaminan:\n1. Bergerak\n2. Tidak Bergerak\n3. Simpanan`;
                nextState = 'awaiting_collateral_type';
            } else {
                responseMessage = "Semua data jaminan telah disimpan. Siapa nama *Suami/Istri/Orang Tua* Anda?";
                nextState = 'awaiting_guarantor_kin_name';
            }
            // Jalankan switch lagi untuk langsung mengirim pesan
            currentState = nextState; 
            break;

        case 'awaiting_guarantor_kin_name':
            appData.namaPasanganOrtu = userMessage;
            responseMessage = "Berapa *nomor HP Suami/Istri/Orang Tua* tersebut?";
            nextState = 'awaiting_guarantor_kin_phone';
            break;

        case 'awaiting_guarantor_kin_phone':
            appData.noHPPasanganOrtu = userMessage;
            
            // --- PROSES FINALISASI ---
            const appId = `KSP-NRB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${uuidv4().slice(0, 4).toUpperCase()}`;
            appData.status = 'DATA_COLLECTED';
            
            await db.collection('credit_applications').doc(appId).set({
                nomorPengajuan: appId,
                tanggalPengajuan: new Date(),
                nomorWhatsapp: userId,
                dataLengkap: appData
            });

            await sessionRef.delete();
            
            const formLink = `https://chatbot-wa-1b69b.web.app/signature.html?id=${appId}`;

            const closingMessage = `✅ *Data Berhasil Disimpan!*

Pengajuan Anda dengan nomor referensi *${appId}* telah dicatat.

Langkah terakhir, silakan klik link di bawah ini untuk memeriksa dan menandatangani formulir secara digital.
👇👇👇
${formLink}

Terima kasih.`;

            await client.sendMessage(userId, closingMessage);
            return; // Hentikan eksekusi setelah ini
    }

    // Untuk state check_next_collateral, kita perlu langsung memproses state selanjutnya
    if (nextState === 'check_next_collateral') {
        sessionData.state = nextState;
        return handlePinjaman({ ...msg, body: '' }, sessionData, client, db); // Rekursi untuk langsung proses
    }

    if (responseMessage) {
        await client.sendMessage(userId, responseMessage);
    }
    await sessionRef.set({ ...sessionData, state: nextState, applicationData: appData, lastUpdate: new Date() });
}

module.exports = handlePinjaman;