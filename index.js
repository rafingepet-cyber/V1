const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    delay, 
    makeCacheableSignalKeyStore,
    DisconnectReason,
    fetchLatestBaileysVersion
} = require("@whiskeysockets/baileys");
const TelegramBot = require('node-telegram-bot-api');
const pino = require("pino");
const axios = require("axios");
const fs = require("fs");
const { Boom } = require("@hapi/boom");
const readline = require('readline');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

// --- DATABASE & CONFIG ---
let userDb = fs.existsSync("./database.json") ? JSON.parse(fs.readFileSync("./database.json")) : {};
const saveDb = () => fs.writeFileSync("./database.json", JSON.stringify(userDb, null, 2));

const CONFIG = {
    dev: "Rafi Official Owner S☆B",
    engineName: "S☆B Cyber Core",
    fotoMenu: "https://files.catbox.moe/o97g2c.png", //
    rapidKey: "97dacbb656mshc98b72a9423b002p15c47bjsn2a1bddc98c52"
};

// --- 1. LOGIN SYSTEM ---
const loginSystem = () => {
    console.clear();
    console.log("\x1b[36m┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓");
    console.log("┃       ⚙️  S☆B CYBER SYSTEM LOGIN        ┃");
    console.log("┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛\x1b[0m");
    rl.question("👤 Username yang di kasih rafi: ", (user) => {
        rl.question("🔑 Password nya goblok: ", async (pass) => {
            if (user === "admin" && pass === "1") { 
                console.log("\n\x1b[32m[ SUCCESS ] Hallo Monyett\x1b[0m"); 
                await delay(500);
                mainMenu();
            } else {
                console.log("\x1b[31m❌ Password Salah goblok!\x1b[0m");
                loginSystem();
            }
        });
    });
};

const mainMenu = () => {
    console.clear();
    console.log(`\x1b[36m=== ${CONFIG.engineName} panel by rafi===\x1b[0m`);
    console.log("[1] Konekin bot wa");
    console.log("[2] Konekin bot tele");
    console.log("[3] Keluar");
    rl.question("\n➔ Pilih: ", (p) => {
        if (p === "1") startWA();
        else if (p === "2") startTele();
        else process.exit();
    });
};

// --- 2. WHATSAPP FAST PAIRING (KUNCI ANTI-DELAY) ---
async function startWA() {
    console.clear();
    rl.question("👉 Masukan Nomer WA (Contoh 62857xxx): ", async (phoneNumber) => {
        const num = phoneNumber.replace(/[^0-9]/g, '');
        // Menggunakan session dinamis biar gak bentrok di Ubuntu
        const { state, saveCreds } = await useMultiFileAuthState(`session_wa_${num}`);
        const { version } = await fetchLatestBaileysVersion();

        const sock = makeWASocket({
            version,
            logger: pino({ level: 'fatal' }), // Silent log biar cepet
            auth: { 
                creds: state.creds, 
                keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'fatal' })) 
            },
            printQRInTerminal: false,
            browser: ["Ubuntu", "Chrome", "20.0.04"]
        });

        if (!sock.authState.creds.registered) {
            console.log(`\n\x1b[33m⏳ Memulai Fast Pairing untuk ${num}...\x1b[0m`);
            
            // Jeda 5 detik di Ubuntu sangat disarankan agar socket stabil
            await delay(5000); 

            try {
                let code = await sock.requestPairingCode(num);
                code = code?.match(/.{1,4}/g)?.join('-') || code;
                console.log("\n\x1b[32m" + "=".repeat(35));
                console.log(`✅ KODE PAIRING LU: ${code}`);
                console.log("=".repeat(35) + "\x1b[0m");
                console.log("👉 Buka WA > Perangkat Tertaut > Tautkan Dengan Nomor.");
            } catch (err) {
                console.log("\x1b[31m❌ Gagal! Hapus folder session lalu coba lagi.\x1b[0m");
                await delay(2000);
                return mainMenu();
            }
        }

        sock.ev.on('creds.update', saveCreds);
        sock.ev.on('connection.update', (update) => {
            const { connection, lastDisconnect } = update;
            if (connection === 'open') {
                console.log("\x1b[32m\n✅ WA CONNECTED!\x1b[0m");
                rl.once('line', () => mainMenu());
            }
            if (connection === 'close') {
                const shouldReconnect = (lastDisconnect.error instanceof Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
                if (shouldReconnect) startWA();
            }
        });
    });
}

// --- 3. TELEGRAM BOT (FIXED FEATURES) ---
async function startTele() {
    console.clear();
    rl.question("👉 Token Bot Tele: ", (token) => {
        const bot = new TelegramBot(token, { polling: true });
        console.log("✅ Tele Bot Aktif!");

        bot.onText(/\/start/, (msg) => {
            const userId = msg.from.id;
            if (!userDb[userId]) { userDb[userId] = { points: 0 }; saveDb(); } //
            const caption = `「 【 **${CONFIG.engineName}** 】 」\n\n💰 Points: ${userDb[userId].points}\n\n• /daily - Klaim 200 point\n• /dl [link] - TikTok Downloader`; //
            bot.sendPhoto(msg.chat.id, CONFIG.fotoMenu, {
                caption: caption,
                parse_mode: 'Markdown',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: "🔴 Channel Xaza (Merah)", callback_data: "x" }], 
                        [{ text: "🔵 All Menu (Biru)", callback_data: "m" }]
                    ]
                }
            });
        });

        bot.onText(/\/daily/, (msg) => {
            userDb[msg.from.id].points += 200; saveDb();
            bot.sendMessage(msg.chat.id, "✅ Gacor bi! Lu dapet 200 point."); //
        });

        rl.once('line', () => mainMenu());
    });
}

loginSystem();
