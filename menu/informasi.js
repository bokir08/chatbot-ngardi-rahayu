// ====== /menu/informasi.js (Final) ======

// Fungsi ini akan diekspor dan dipanggil dari app.js
async function handleInformasi(msg, client) {
    const userId = msg.from;

    const infoText = `🏢 *Informasi KSP Ngardi Rahayu Bali*

Berikut adalah informasi kontak kami:
- *Alamat:* Jl. Srikandi No 12 A, Banjar Penyarikan
- *Lokasi Google Maps:* https://maps.app.goo.gl/67WMC7hUJ2NQczTB9
- *Telepon:* 081237788456
- *Jam Operasional:* Senin - Jumat: 08:00 - 15:00 WITA
  Sabtu: 08:00 - 12:00 WITA

Ada lagi yang bisa dibantu? Ketik *Menu* untuk kembali ke pilihan utama.`;

    await client.sendMessage(userId, infoText);
    
    // Tidak perlu ada logika sesi di sini karena ini adalah pesan satu arah
}

module.exports = handleInformasi;