// ====== bot.js (UNTUK DIJALANKAN SECARA TERPISAH, BUKAN DI FIREBASE FUNCTIONS) ======

// ====== Import Library ======
const { Client, LocalAuth } = require('whatsapp-web.js');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const qrcode = require('qrcode-terminal');

// ====== Import Modul Menu ======
const handlePinjaman = require('./menu/pinjaman');
const handleInformasi = require('./menu/informasi');

// ====== Inisialisasi Firebase ======
const serviceAccount_b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
if (!serviceAccount_b64) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 environment variable not set.");
}
const serviceAccount = JSON.parse(Buffer.from(serviceAccount_b64, 'base64').toString('ascii'));

initializeApp({
  credential: cert(serviceAccount)
});
const db = getFirestore();
console.log('🔥 Bot Berhasil terhubung ke Firebase Firestore!');

// ====== Inisialisasi WhatsApp Client ======
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

client.on('qr', (qr) => {
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    console.log('🎉 Client WhatsApp sudah siap dan terhubung!');
});

// ... (Salin semua sisa kode dari app.js lama Anda ke sini) ...
// Mulai dari fungsi sendMainMenu(userId) sampai akhir client.on('message', ...)

// Fungsi untuk menampilkan menu utama
function sendMainMenu(userId) {
    const menuText = `Selamat datang di KSP Ngardi Rahayu Bali! 🙏

Silakan pilih layanan yang Anda butuhkan:
*1.* 📝 Pengajuan Pinjaman
*2.* ℹ️ Informasi & Kontak
*3.* 💬 Hubungi Admin

Ketik angka pilihan Anda.
Ketik *Batal* kapan saja untuk mengakhiri sesi pengajuan.`;
    client.sendMessage(userId, menuText);
}

// ====== Logika Utama Chatbot (Router) ======
client.on('message', async (msg) => {
    // Abaikan pesan dari grup atau status broadcast
    const chat = await msg.getChat();
    if (chat.isGroup || msg.from === 'status@broadcast') return;

    const contact = await msg.getContact();
    const userMessage = msg.body.trim();
    const userId = msg.from;

    console.log(`[Pesan Masuk] Dari: ${contact.pushname} (${userId}) | Pesan: "${userMessage}"`);

    // Ambil sesi pengguna dari Firestore
    const sessionRef = db.collection('user_sessions').doc(userId);
    const sessionDoc = await sessionRef.get();
    let sessionData = sessionDoc.exists ? sessionDoc.data() : null;

    // --- Tombol Reset Universal untuk sesi pengajuan ---
    if (userMessage.toLowerCase() === 'batal') {
        if (sessionDoc.exists && sessionData.active_module !== 'admin_chat') {
            await sessionRef.delete();
            await client.sendMessage(userId, "Sesi pengajuan Anda telah dibatalkan. Ketik *Menu* untuk memulai lagi.");
            return;
        }
    }
    
    // --- Logika Router Berdasarkan Sesi ---
    if (sessionData && sessionData.active_module) {
        if (sessionData.active_module === 'admin_chat') {
            if (userMessage.toLowerCase() === 'menu') {
                await sessionRef.delete();
                await client.sendMessage(userId, "Sesi chat dengan admin telah berakhir.");
                sendMainMenu(userId);
            }
            return; 
        }

        switch (sessionData.active_module) {
            case 'pinjaman':
                handlePinjaman(msg, sessionData, client, db);
                break;
            default:
                await sessionRef.delete();
                sendMainMenu(userId);
                break;
        }
    } else {
        switch (userMessage.toLowerCase()) {
            case '1':
            case 'pengajuan pinjaman':
                const newSession = {
                    active_module: 'pinjaman',
                    state: 'awaiting_product_choice',
                    applicationData: {},
                    lastUpdate: new Date()
                };
                await sessionRef.set(newSession);
                
                const menuPinjaman = `Anda memilih *Pengajuan Pinjaman*.

Silakan pilih produk kredit yang Anda inginkan:
*1.* Kredit Multiguna
*2.* Kredit Modal Usaha

Ketik angka pilihan Anda.
Ketik *Batal* kapan saja untuk membatalkan proses pengajuan.`;
                await client.sendMessage(userId, menuPinjaman);
                break;

            case '2':
            case 'informasi & kontak':
                 await handleInformasi(msg, client);
                 break;

            case '3':
            case 'hubungi admin':
                 await sessionRef.set({
                     active_module: 'admin_chat',
                     lastUpdate: new Date()
                 });
                 const adminNotif = `🔔 *Anda sekarang terhubung dengan Admin.*

Silakan ketik pertanyaan atau keluhan Anda di bawah ini. Admin kami akan segera merespons.

Ketik *Menu* untuk kembali ke menu utama dan mengakhiri sesi chat ini.`;
                 await client.sendMessage(userId, adminNotif);
                 break;

            default:
                sendMainMenu(userId);
                break;
        }
    }
});


// Mulai koneksi bot
client.initialize();