import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

const app = express();
app.use(express.json());
const PORT = 3000;

// Local Persistence Store File
const DATA_DIR = path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "bsmt_store.json");

// Initialize Supabase Client
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "https://biqkfvbzpxuulseqelcn.supabase.co";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "sb_publishable_UBSBwLFn2BGCWtuknELtuw_P6wRgxxR";

let supabase: any = null;
let isSupabaseOnline = false;

if (supabaseUrl && supabaseServiceKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false
      }
    });
  } catch {
    // Gracefully handle Supabase init error
  }
}



// BSMT Fixed Calendar Data
let CALENDAR_DATA = {
  inizioLezioni: "14/09/2026",
  fineLezioni: "31/05/2027",
  settimane: 26,
  stopLezioni: [
    { inizio: "25/10/2026", fine: "30/10/2026", motivo: "Stop lezioni regolari autunnale" },
    { inizio: "15/02/2027", fine: "20/02/2027", motivo: "Stop lezioni regolari invernale" }
  ],
  vacanze: [
    { inizio: "23/12/2026", fine: "07/01/2027", motivo: "Vacanze di Natale" },
    { inizio: "25/03/2027", fine: "31/03/2027", motivo: "Vacanze di Pasqua" }
  ],
  sessioneEsami: { inizio: "27/04/2027", fine: "07/05/2027" },
  proveSpettacolo: { inizio: "10/05/2027", fine: "27/06/2027" },
  orari: "Lunedì - Sabato, dalle 08:30 alle 20:00. Pausa pranzo obbligatoria di 50 minuti / 1 ora per gli studenti.",
  aule: [
    { id: 1, nome: "Aula 1 (Danza)", caratteristiche: "Pianoforte. Idonea per Danza Classica e Moderna. Non idonea per Tip Tap." },
    { id: 2, nome: "Aula 2 (Danza)", caratteristiche: "Pianoforte. Idonea per Danza Classica e Moderna. Non idonea per Tip Tap." },
    { id: 3, nome: "Aula 3 (Danza)", caratteristiche: "Pianoforte. Idonea per Danza Classica e Moderna. Non idonea per Tip Tap." },
    { id: 4, nome: "Aula 4 (Tip Tap)", caratteristiche: "Pianoforte. Idonea ESCLUSIVAMENTE per Tip Tap. Non idonea per Danza Classica." },
    { id: 5, nome: "Aula 5 (Danza)", caratteristiche: "Pianoforte. Idonea per Danza Classica e Moderna. Non idonea per Tip Tap." },
    { id: 6, nome: "Aula 6 (Danza)", caratteristiche: "Pianoforte. Idonea per Danza Classica e Moderna. Non idonea per Tip Tap." }
  ],
  whitelistRegola: "Accesso privato esclusivo per email con dominio @bsmt.it autorizzate dalla Segreteria.",
  dateChiave: [
    { id: "kc_1", titolo: "Lezioni Regolari", periodo: "14 Settembre 2026 — 31 Maggio 2027", nota: "Durata lezioni: 26 settimane totali", tipo: "chiave" },
    { id: "kc_2", titolo: "Orario Apertura Sede", periodo: "Lunedì — Sabato | 08:30 — 20:00", nota: "Pausa pranzo obbligatoria studenti: 50 min/1 ora", tipo: "chiave" },
    { id: "kc_3", titolo: "Sessione d'Esame", periodo: "27 Aprile 2027 — 07 Maggio 2027", nota: "Verifiche finali pratiche e teoriche", tipo: "chiave" },
    { id: "kc_4", titolo: "Prove & Spettacolo Finale", periodo: "10 Maggio 2027 — 27 Giugno 2027", nota: "Periodo interamente dedicato all'allestimento", tipo: "chiave" },
    { id: "kc_5", titolo: "🎄 Vacanze di Natale", periodo: "23 Dicembre 2026 — 07 Gennaio 2027", nota: "Istituti e aule chiuse per festività", tipo: "vacanza" },
    { id: "kc_6", titolo: "🐣 Vacanze di Pasqua", periodo: "25 Marzo 2027 — 31 Marzo 2027", nota: "Istituti e aule chiuse", tipo: "vacanza" },
    { id: "kc_7", titolo: "Stop Didattico Autunnale", periodo: "25 Ottobre 2026 — 30 Ottobre 2026", nota: "Sospensione lezioni regolari", tipo: "stop" },
    { id: "kc_8", titolo: "Stop Didattico Invernale", periodo: "15 Febbraio 2027 — 20 Febbraio 2027", nota: "Sospensione lezioni regolari", tipo: "stop" }
  ]
};

// In-Memory Database State
let whitelistEntries = [
  { email: "direzione@bsmt.it", canChat: true, categoria: "Segreteria" },
  { email: "segreteria@bsmt.it", canChat: true, categoria: "Segreteria" },
  { email: "mario.rossi@bsmt.it", canChat: true, categoria: "Docente" },
  { email: "elena.bianchi@bsmt.it", canChat: true, categoria: "Docente" },
  { email: "docente.danza@bsmt.it", canChat: true, categoria: "Docente" },
  { email: "studente.musical@bsmt.it", canChat: true, categoria: "1°A" },
  { email: "francesca.neri@bsmt.it", canChat: true, categoria: "2°A" },
  { email: "marco.verdi@bsmt.it", canChat: true, categoria: "1°A" }
];

let announcements = [
  {
    id: "ann_1",
    data: "14/07/2026",
    titolo: "Regola Pausa Pranzo",
    contenuto: "Si ricorda a tutti gli allievi che la pausa pranzo di almeno 50 minuti è obbligatoria. È fondamentale garantire il riposo tra le sessioni di danza mattutine e pomeridiane.",
    destinatari: "Tutti gli Allievi",
    autore: "Segreteria Didattica",
    urgente: false,
    categoria: "Generale"
  },
  {
    id: "ann_2",
    data: "12/07/2026",
    titolo: "Restrizione Aula 4 (Tip Tap)",
    contenuto: "L'Aula 4 dispone di una pavimentazione specifica per il Tip Tap. È severamente vietato svolgere lezioni di danza classica in quest'aula per preservare le scarpe e il pavimento, e viceversa.",
    destinatari: "Docenti e Allievi",
    autore: "Coordinamento Artistico",
    urgente: true,
    categoria: "Aule"
  },
  {
    id: "ann_3",
    data: "10/07/2026",
    titolo: "Inizio Anno Accademico 2026/2027",
    contenuto: "Le lezioni per il nuovo anno accademico inizieranno ufficialmente Lunedì 14 Settembre 2026. Gli orari delle singole classi verranno pubblicati nei primi giorni di settembre.",
    destinatari: "Tutti",
    autore: "Direzione BSMT",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_4",
    data: "18/07/2026",
    titolo: "Audizioni Spettacolo di Fine Anno",
    contenuto: "Sono aperte le iscrizioni alle audizioni per i ruoli principali dello spettacolo e produzione di fine anno. Preparare due brani cantati a scelta ed un monologo brillante.",
    destinatari: "Allievi del 2° e 3° Anno",
    autore: "Ufficio Produzioni BSMT",
    urgente: true,
    categoria: "Spettacoli e Produzioni"
  },
  {
    id: "ann_5",
    data: "17/07/2026",
    titolo: "Incontro conoscitivo BSMT Singers",
    contenuto: "Tutti i membri del coro dei BSMT Singers, e coloro interessati a farne parte, sono convocati per l'incontro preliminare con il Direttore Musicale per definire il repertorio pop/jazz di quest'anno.",
    destinatari: "BSMT Singers e Interessati",
    autore: "Coordinatore Coro",
    urgente: false,
    categoria: "BSMT Singers"
  },
  {
    id: "ann_6",
    data: "16/07/2026",
    titolo: "Masterclass di Recitazione con Ospite Internazionale",
    contenuto: "Siamo orgogliosi di ospitare una masterclass esclusiva con un performer d'eccezione proveniente direttamente dal West End di Londra. Dettagli iscrizioni e costi in segreteria.",
    destinatari: "Tutti (Allievi e Docenti)",
    autore: "Ufficio Eventi BSMT",
    urgente: false,
    categoria: "Attività extra ed eventi"
  },
  {
    id: "ann_7",
    data: "15/07/2026",
    titolo: "Preparazione Open Day Autunnale",
    contenuto: "Inizia la pianificazione per l'Open House e Open Day di presentazione dell'offerta formativa. Gli studenti del 3° anno interessati a partecipare come tutor/guide possono lasciare il proprio nominativo.",
    destinatari: "Allievi del 3° Anno",
    autore: "Direzione BSMT",
    urgente: false,
    categoria: "OpenDay/Open House"
  },
  {
    id: "ann_8",
    data: "08/07/2026",
    titolo: "Propedeutica e Preparazione Vocale",
    contenuto: "Incontro obbligatorio per l'assegnazione dei brani di repertorio per il primo semestre. Si prega di verificare la propria cartella su Drive.",
    destinatari: "Allievi del 1° Anno",
    autore: "Coordinamento Canto",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_9",
    data: "05/07/2026",
    titolo: "Syllabus Recitazione - Aggiornato",
    contenuto: "È stato pubblicato il syllabus dettagliato con i testi teatrali di riferimento per il corso di Recitazione del Prof. Rossi. Fotocopie disponibili in segreteria.",
    destinatari: "Allievi del 2° Anno",
    autore: "Prof. Rossi (Recitazione)",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_10",
    data: "02/07/2026",
    titolo: "Regolamento Esami e Frequenza",
    contenuto: "Si ricorda che per accedere alle sessioni d'esame è necessaria la frequenza di almeno l'80% delle ore complessive di ciascuna materia. Controllare le proprie presenze.",
    destinatari: "Tutti gli Studenti",
    autore: "Direzione BSMT",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_11",
    data: "28/06/2026",
    titolo: "Dispense di Storia del Musical",
    contenuto: "Le dispense relative al modulo del primo Novecento sono state caricate nella sezione didattica. Gli studenti sono pregati di stamparle o scaricarle prima del modulo.",
    destinatari: "Tutti gli Studenti",
    autore: "Docente Storia del Musical",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_12",
    data: "25/06/2026",
    titolo: "Esercitazioni di Solfeggio e Teoria",
    contenuto: "Il docente di Teoria Musicale terrà delle ore di recupero e tutorato pomeridiane per tutti gli studenti che necessitano di chiarimenti sul solfeggio ritmico.",
    destinatari: "Interessati",
    autore: "Prof. Teoria Musicale",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_13",
    data: "20/06/2026",
    titolo: "Pianificazione Esami di Canto Individuale",
    contenuto: "Sono aperte le liste di prenotazione per gli esami di canto individuale del modulo estivo. Scegliere la propria fascia oraria sui fogli affissi in bacheca fisica.",
    destinatari: "Allievi di Canto",
    autore: "Segreteria Didattica",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_14",
    data: "15/06/2026",
    titolo: "Laboratorio Scrittura Creativa e Libretto",
    contenuto: "Inizio del laboratorio facoltativo sulla scrittura di libretti e adattamenti in italiano per il musical. Iscrizioni via email entro fine settimana.",
    destinatari: "Allievi del 3° Anno",
    autore: "Coordinatore Didattico",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_15",
    data: "10/06/2026",
    titolo: "Verifica Intermedia di Danza Classica",
    contenuto: "La verifica tecnica di fine modulo per la classe di danza classica si terrà in Aula 1. Abbigliamento regolamentare richiesto.",
    destinatari: "Allievi del 1° Anno",
    autore: "Docente Danza Classica",
    urgente: true,
    categoria: "Didattica"
  },
  {
    id: "ann_16",
    data: "05/06/2026",
    titolo: "Seminario di Anatomia per Danzatori",
    contenuto: "Un fisioterapista specializzato terrà una lezione speciale di prevenzione infortuni e postura per i performer di musical. Presenza caldamente consigliata.",
    destinatari: "Tutti gli Studenti",
    autore: "Ufficio Didattico",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_17",
    data: "01/06/2026",
    titolo: "Incontro Orientamento Professionale",
    contenuto: "Incontro informativo sul mercato del lavoro teatrale in Italia, contratti e agenzie di spettacolo. Consigli pratici per la preparazione del curriculum.",
    destinatari: "Allievi del 3° Anno",
    autore: "Direzione BSMT",
    urgente: false,
    categoria: "Didattica"
  },
  {
    id: "ann_18",
    data: "25/05/2026",
    titolo: "Scadenza Consegna Schede di Valutazione",
    contenuto: "I docenti sono invitati a consegnare le schede di valutazione intermedie del mese di Maggio alla segreteria didattica entro e non oltre la fine della settimana.",
    destinatari: "Docenti",
    autore: "Segreteria Didattica",
    urgente: false,
    categoria: "Didattica"
  }
];

let chatMessages = [
  {
    id: "msg_1",
    mittente: "elena.bianchi@bsmt.it",
    nome: "Prof.ssa Elena Bianchi",
    ruolo: "Docente",
    orario: "09:15",
    testo: "Buongiorno a tutti, ricordo che le lezioni iniziano regolarmente il 14 settembre 2026. Prepariamo le scarpette!",
    approvato: true,
    motivoRejection: "",
    canale: "Docente"
  },
  {
    id: "msg_2",
    mittente: "studente.musical@bsmt.it",
    nome: "Marco Verdi (1° Anno)",
    ruolo: "Allievo",
    orario: "10:30",
    testo: "Scusate ma l'Aula 4 ha il pianoforte? E possiamo fare danza classica lì dentro?",
    approvato: true,
    motivoRejection: "",
    canale: "1°A"
  },
  {
    id: "msg_3",
    mittente: "segreteria@bsmt.it",
    nome: "Segreteria BSMT",
    ruolo: "Segreteria",
    orario: "10:45",
    testo: "Ciao Marco! Sì, tutte e 6 le aule hanno il pianoforte. Però l'Aula 4 è specifica per Tip Tap e non è idonea per danza classica.",
    approvato: true,
    motivoRejection: "",
    canale: "1°A"
  }
];

let detectedModifications = [
  {
    id: "mod_1",
    dataRilevamento: "14/07/2026",
    docente: "Prof.ssa Elena Bianchi",
    materia: "Danza Classica",
    dataOraVecchia: "Giovedì ore 09:00",
    dataOraNuova: "Giovedì ore 11:30",
    aula: "Aula 2",
    messaggioOriginale: "Sposto la lezione di classica di giovedì dalle 9 a dopo, facciamo alle 11:30 in Aula 2.",
    applicata: false
  }
];

// Local Storage Persistence Functions
function initLocalStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed) {
        if (Array.isArray(parsed.whitelist) && parsed.whitelist.length > 0) whitelistEntries = parsed.whitelist;
        if (Array.isArray(parsed.announcements)) announcements = parsed.announcements;
        if (Array.isArray(parsed.chatMessages)) chatMessages = parsed.chatMessages;
        if (Array.isArray(parsed.detectedModifications)) detectedModifications = parsed.detectedModifications;
        if (Array.isArray(parsed.dateChiave)) CALENDAR_DATA.dateChiave = parsed.dateChiave;
        return;
      }
    }
    saveLocalStore();
  } catch {
    // Graceful fallback to initial values
  }
}

function saveLocalStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const payload = {
      whitelist: whitelistEntries,
      announcements,
      chatMessages,
      detectedModifications,
      dateChiave: CALENDAR_DATA.dateChiave
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(payload, null, 2), "utf-8");
  } catch {
    // Graceful error ignore
  }
}

let supabaseErrorDetail = "";

async function checkSupabaseHealth(): Promise<boolean> {
  if (!supabase) {
    supabaseErrorDetail = "Credenziali Supabase non configurate nelle variabili d'ambiente";
    return false;
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const { error } = await supabase
      .from("whitelist_entries")
      .select("count", { count: "exact", head: true })
      .abortSignal(controller.signal);
    clearTimeout(timeout);
    if (!error) {
      isSupabaseOnline = true;
      supabaseErrorDetail = "";
      return true;
    } else {
      supabaseErrorDetail = error.message || error.code || "Tabelle Supabase non trovate";
    }
  } catch (err: any) {
    supabaseErrorDetail = err?.message || "Timeout o errore di connessione";
  }
  isSupabaseOnline = false;
  return false;
}

// Sync Helpers with Primary In-Memory/Local Store and Optional Supabase Cloud Sync
async function fetchWhitelist() {
  if (!supabase || !isSupabaseOnline) return whitelistEntries;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const { data, error } = await supabase.from("whitelist_entries").select("*").abortSignal(controller.signal);
    clearTimeout(timeout);
    if (error) {
      return whitelistEntries;
    }
    if (data && data.length > 0) {
      whitelistEntries = data.map((item: any) => ({
        email: item.email,
        canChat: item.can_chat,
        categoria: item.categoria
      }));
      saveLocalStore();
    } else if (data && data.length === 0 && whitelistEntries.length > 0) {
      // Auto-populate Supabase with current whitelist
      try {
        const mapped = whitelistEntries.map((w: any) => ({
          email: w.email,
          can_chat: w.canChat,
          categoria: w.categoria || "1°A"
        }));
        await supabase.from("whitelist_entries").upsert(mapped);
      } catch {}
    }
  } catch {
    // Keep local whitelist
  }
  return whitelistEntries;
}

async function fetchAnnouncements() {
  if (!supabase || !isSupabaseOnline) return announcements;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const { data, error } = await supabase.from("announcements").select("*").abortSignal(controller.signal);
    clearTimeout(timeout);
    if (error) {
      return announcements;
    }
    if (data && data.length > 0) {
      announcements = data.map((item: any) => ({
        id: item.id,
        data: item.data,
        titolo: item.titolo,
        contenuto: item.contenuto,
        destinatari: item.destinatari,
        autore: item.autore,
        urgente: item.urgente,
        categoria: item.categoria
      }));
      saveLocalStore();
    } else if (data && data.length === 0 && announcements.length > 0) {
      // Auto-populate Supabase with current announcements
      try {
        const mapped = announcements.map((a: any) => ({
          id: a.id,
          data: a.data,
          titolo: a.titolo,
          contenuto: a.contenuto,
          destinatari: a.destinatari,
          autore: a.autore,
          urgente: a.urgente,
          categoria: a.categoria || "Generale"
        }));
        await supabase.from("announcements").upsert(mapped);
      } catch {}
    }
  } catch {
    // Keep local announcements
  }
  return announcements;
}

async function saveAnnouncement(ann: any) {
  saveLocalStore();
  if (!supabase || !isSupabaseOnline) return;
  try {
    const payload = {
      id: ann.id,
      data: ann.data,
      titolo: ann.titolo,
      contenuto: ann.contenuto,
      destinatari: ann.destinatari,
      autore: ann.autore,
      urgente: ann.urgente,
      categoria: ann.categoria
    };
    await supabase.from("announcements").upsert(payload);
  } catch {
    isSupabaseOnline = false;
  }
}

async function deleteAnnouncementFromDb(id: string) {
  saveLocalStore();
  if (!supabase || !isSupabaseOnline) return;
  try {
    await supabase.from("announcements").delete().eq("id", id);
  } catch {
    isSupabaseOnline = false;
  }
}

async function fetchChatMessages() {
  if (!supabase || !isSupabaseOnline) return chatMessages;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const { data, error } = await supabase.from("chat_messages").select("*").abortSignal(controller.signal);
    clearTimeout(timeout);
    if (error) {
      return chatMessages;
    }
    if (data && data.length > 0) {
      const sorted = [...data].sort((a: any, b: any) => {
        const idA = parseInt(a.id.replace("msg_", "")) || 0;
        const idB = parseInt(b.id.replace("msg_", "")) || 0;
        return idA - idB;
      });
      chatMessages = sorted.map((item: any) => ({
        id: item.id,
        mittente: item.mittente,
        nome: item.nome,
        ruolo: item.ruolo,
        orario: item.orario,
        testo: item.testo,
        approvato: item.approvato,
        motivoRejection: item.motivo_rejection,
        canale: item.canale
      }));
      saveLocalStore();
    }
  } catch {
    // Keep local chat messages
  }
  return chatMessages;
}

async function saveChatMessage(msg: any) {
  saveLocalStore();
  if (!supabase || !isSupabaseOnline) return;
  try {
    await supabase.from("chat_messages").insert({
      id: msg.id,
      mittente: msg.mittente,
      nome: msg.nome,
      ruolo: msg.ruolo,
      orario: msg.orario,
      testo: msg.testo,
      approvato: msg.approvato,
      motivo_rejection: msg.motivoRejection,
      canale: msg.canale
    });
  } catch {
    isSupabaseOnline = false;
  }
}

async function fetchDetectedModifications() {
  if (!supabase || !isSupabaseOnline) return detectedModifications;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const { data, error } = await supabase.from("detected_modifications").select("*").abortSignal(controller.signal);
    clearTimeout(timeout);
    if (error) {
      return detectedModifications;
    }
    if (data && data.length > 0) {
      detectedModifications = data.map((item: any) => ({
        id: item.id,
        dataRilevamento: item.data_rilevamento,
        docente: item.docente,
        materia: item.materia,
        dataOraVecchia: item.data_ora_vecchia,
        dataOraNuova: item.data_ora_nuova,
        aula: item.aula,
        messaggioOriginale: item.messaggio_originale,
        applicata: item.applicata
      }));
      saveLocalStore();
    }
  } catch {
    // Keep local
  }
  return detectedModifications;
}

async function saveDetectedModification(mod: any) {
  saveLocalStore();
  if (!supabase || !isSupabaseOnline) return;
  try {
    await supabase.from("detected_modifications").upsert({
      id: mod.id,
      data_rilevamento: mod.dataRilevamento,
      docente: mod.docente,
      materia: mod.materia,
      data_ora_vecchia: mod.dataOraVecchia,
      data_ora_nuova: mod.dataOraNuova,
      aula: mod.aula,
      messaggio_originale: mod.messaggioOriginale,
      applicata: mod.applicata
    });
  } catch {
    isSupabaseOnline = false;
  }
}

async function fetchCalendarDateChiave() {
  if (!supabase || !isSupabaseOnline) return CALENDAR_DATA.dateChiave;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const { data, error } = await supabase.from("calendar_date_chiave").select("*").abortSignal(controller.signal);
    clearTimeout(timeout);
    if (error) {
      return CALENDAR_DATA.dateChiave;
    }
    if (data && data.length > 0) {
      CALENDAR_DATA.dateChiave = data.map((item: any) => ({
        id: item.id,
        titolo: item.titolo,
        periodo: item.periodo,
        nota: item.nota,
        tipo: item.tipo
      }));
      saveLocalStore();
    } else if (data && data.length === 0 && CALENDAR_DATA.dateChiave.length > 0) {
      // Auto-populate Supabase with key calendar dates
      try {
        const mapped = CALENDAR_DATA.dateChiave.map((d: any) => ({
          id: d.id,
          titolo: d.titolo,
          periodo: d.periodo,
          nota: d.nota || "",
          tipo: d.tipo || "chiave"
        }));
        await supabase.from("calendar_date_chiave").upsert(mapped);
      } catch {}
    }
  } catch {
    // Keep local
  }
  return CALENDAR_DATA.dateChiave;
}

async function saveCalendarDateChiave(d: any) {
  saveLocalStore();
  if (!supabase || !isSupabaseOnline) return;
  try {
    await supabase.from("calendar_date_chiave").upsert({
      id: d.id,
      titolo: d.titolo,
      periodo: d.periodo,
      nota: d.nota,
      tipo: d.tipo
    });
  } catch {
    isSupabaseOnline = false;
  }
}

async function deleteCalendarDateChiaveFromDb(id: string) {
  saveLocalStore();
  if (!supabase || !isSupabaseOnline) return;
  try {
    await supabase.from("calendar_date_chiave").delete().eq("id", id);
  } catch {
    isSupabaseOnline = false;
  }
}

async function resetSupabaseData() {
  saveLocalStore();
  if (!supabase || !isSupabaseOnline) return;
  try {
    await supabase.from("whitelist_entries").delete().neq("email", "");
    await supabase.from("announcements").delete().neq("id", "");
    await supabase.from("chat_messages").delete().neq("id", "");
    await supabase.from("detected_modifications").delete().neq("id", "");
    await supabase.from("calendar_date_chiave").delete().neq("id", "");
  } catch {
    isSupabaseOnline = false;
  }
}

// Lazy Gemini Initialization
let ai: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (ai) return ai;
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === "MY_GEMINI_API_KEY") {
    console.log("GEMINI_API_KEY non ancora configurata o rimasta a valore di esempio. Si utilizzerà il motore di fallback locale.");
    return null;
  }
  try {
    ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    return ai;
  } catch (err) {
    console.error("Errore inizializzazione client Gemini:", err);
    return null;
  }
}

// Fallback logic for when Gemini API is not configured
function localFallbackTask(task: number, input: string): any {
  console.log(`[LOCAL FALLBACK ENGINE] Elaborazione Task ${task}`);
  const lowercaseInput = input.toLowerCase();

  if (task === 1) {
    // Generazione avvisi
    const isUrgente = lowercaseInput.includes("urgente") || lowercaseInput.includes("subito") || lowercaseInput.includes("importante");
    const prefix = isUrgente ? "[🔴 AVVISO URGENTE]\n\n" : "";
    
    let avviso = `${prefix}Gentili Allievi e Docenti,\n\nSi comunica la seguente variazione organizzativa:\n\n`;
    avviso += `📢 **COSA CAMBIA**: ${input}\n`;
    
    // Proviamo ad estrarre destinatari
    let coinvolti = "Tutti i corsi";
    if (lowercaseInput.includes("1 anno") || lowercaseInput.includes("primo anno") || lowercaseInput.includes("1° anno")) coinvolti = "Allievi del 1° Anno";
    else if (lowercaseInput.includes("docenti") || lowercaseInput.includes("insegnanti")) coinvolti = "Corpo Docenti";
    
    avviso += `👥 **CHI È COINVOLTO**: ${coinvolti}\n`;
    avviso += `📅 **QUANDO**: Con decorrenza immediata o come da indicazioni\n`;
    avviso += `✏️ **COSA FARE**: Si prega di prenderne nota e adeguare la propria presenza in istituto.\n\n`;
    avviso += `Rimaniamo a disposizione per qualsiasi chiarimento.\n\nCordiali saluti,\nLa Segreteria BSMT Bologna`;
    return avviso;
  }
  
  if (task === 2) {
    // Tutor FAQ & Calendario
    if (lowercaseInput.includes("inizio") || lowercaseInput.includes("comincia")) {
      return `Le lezioni dell'Anno Accademico 2026/2027 iniziano ufficialmente il **14 Settembre 2026** e termineranno il **31 Maggio 2027** (per un totale di 26 settimane di lezione). Per dettagli specifici sul proprio orario personale si invita a consultare la bacheca studenti.`;
    }
    if (lowercaseInput.includes("fine") || lowercaseInput.includes("termina")) {
      return `Le lezioni dell'Anno Accademico termineranno il **31 Maggio 2027**. Subito dopo, dal 27 Aprile al 7 Maggio avremo la sessione esami, seguita dalle prove e spettacolo dal 10 Maggio al 27 Giugno 2027.`;
    }
    if (lowercaseInput.includes("natale") || lowercaseInput.includes("pasqua") || lowercaseInput.includes("vacanze") || lowercaseInput.includes("feste") || lowercaseInput.includes("chiusura")) {
      return `Le vacanze accademiche con chiusura della scuola per l'A.A. 2026/2027 sono:\n- **Natale**: dal 23/12/2026 al 07/01/2027 compresi.\n- **Pasqua**: dal 25/03/2027 al 31/03/2027 compresi.`;
    }
    if (lowercaseInput.includes("stop") || lowercaseInput.includes("pausa lezioni") || lowercaseInput.includes("interruzione")) {
      return `Sono previsti due periodi di stop delle lezioni regolari durante l'anno accademico:\n- **Autunno**: dal 25 al 30 Ottobre 2026\n- **Inverno**: dal 15 al 20 Febbraio 2027.`;
    }
    if (lowercaseInput.includes("esam") || lowercaseInput.includes("sessione")) {
      return `La sessione d'esame per l'A.A. 2026/2027 è fissata dal **27 Aprile 2027** al **7 Maggio 2027**.`;
    }
    if (lowercaseInput.includes("spettacolo") || lowercaseInput.includes("prove")) {
      return `Il periodo dedicato alle prove e agli spettacoli di fine anno si terrà dal **10 Maggio 2027** al **27 Giugno 2027**.`;
    }
    if (lowercaseInput.includes("orari") || lowercaseInput.includes("apertura") || lowercaseInput.includes("sabato")) {
      return `La BSMT è aperta dal **Lunedì al Sabato, dalle 08:30 alle 20:00**. Ricordiamo inoltre che per tutti gli studenti è prevista una pausa pranzo obbligatoria di almeno 50 minuti / 1 ora.`;
    }
    if (lowercaseInput.includes("tip tap") || lowercaseInput.includes("tiptap") || lowercaseInput.includes("aula 4")) {
      return `L'**Aula 4** è l'unica aula della BSMT adibita specificamente al Tip Tap. Attenzione: non è idonea per la danza classica e, viceversa, le altre aule di danza non sono idonee al Tip Tap per salvaguardare i pavimenti. Tutte le aule dispongono comunque di pianoforte.`;
    }
    if (lowercaseInput.includes("classica") || lowercaseInput.includes("danza classica") || lowercaseInput.includes("aula")) {
      return `La BSMT dispone di **6 aule di danza**, ciascuna dotata di pianoforte. Tutte le aule tranne l'Aula 4 (specifica per Tip Tap) sono perfettamente idonee per lo studio della danza classica e moderna.`;
    }
    if (lowercaseInput.includes("whitelist") || lowercaseInput.includes("accesso") || lowercaseInput.includes("registra") || lowercaseInput.includes("entrare")) {
      return `L'accesso alla piattaforma BSMT è riservato ed estremamente sicuro. È consentito registrarsi solo con email con dominio **@bsmt.it** e previa inclusione dell'indirizzo email nella **whitelist** rigida gestita dalla Segreteria Didattica. Se il tuo indirizzo non è abilitato, contatta la segreteria.`;
    }
    
    return `L'informazione richiesta non è presente nel database del calendario dell'A.A. 2026/2027. Ti invito a contattare la Segreteria scrivendo a segreteria@bsmt.it o recandoti di persona presso l'ufficio coordinamento.`;
  }

  if (task === 3) {
    // Moderazione e rilevamento modifiche
    let status_tono = "APPROVED";
    let motivo_rejection = "";
    
    // Lista semplice di parole non permesse per simulare moderazione
    const badWords = ["cazzo", "vaffanculo", "stronzo", "merda", "coglione", "idiota", "scemo"];
    for (const word of badWords) {
      if (lowercaseInput.includes(word)) {
        status_tono = "REJECTED";
        motivo_rejection = `Presenza di linguaggio non consono o espressione volgare ("${word}") non consentita sulla piattaforma BSMT.`;
        break;
      }
    }

    let modifica_calendario_rilevata = false;
    let dettagli_modifica = { docente: "", materia: "", data_ora_vecchia: "", data_ora_nuova: "", aula: "" };

    if (lowercaseInput.includes("sposto") || lowercaseInput.includes("spostare") || lowercaseInput.includes("cambio") || lowercaseInput.includes("recupero") || lowercaseInput.includes("lezione del") || lowercaseInput.includes("rimandata")) {
      modifica_calendario_rilevata = true;
      
      // Proviamo ad estrarre qualcosa
      let docente = "Docente non specificato";
      if (lowercaseInput.includes("bianchi")) docente = "Prof.ssa Elena Bianchi";
      else if (lowercaseInput.includes("rossi")) docente = "Prof. Mario Rossi";
      
      let materia = "Lezione/Materia";
      if (lowercaseInput.includes("classica")) materia = "Danza Classica";
      else if (lowercaseInput.includes("tip tap") || lowercaseInput.includes("tiptap")) materia = "Tip Tap";
      else if (lowercaseInput.includes("canto")) materia = "Canto";

      let aula = "";
      const aulaMatch = lowercaseInput.match(/aula\s+(\d+)/);
      if (aulaMatch) {
        aula = `Aula ${aulaMatch[1]}`;
      }

      dettagli_modifica = {
        docente: docente,
        materia: materia,
        data_ora_vecchia: "Da orario regolare",
        data_ora_nuova: "Come indicato nel messaggio",
        aula: aula || "Aula da confermare"
      };
    }

    return {
      status_tono,
      motivo_rejection,
      modifica_calendario_rilevata,
      dettagli_modifica
    };
  }

  if (task === 4) {
    // Daily Summarizer
    return `🔴 **VARIAZIONI ORARI/AULE**
• Spostamento classico: Giovedì lezioni ore 11:30 in Aula 2 invece che Aula 1 (Elena Bianchi).
• Nota aule: Confermata Aula 4 riservata esclusivamente per Tip Tap.

📢 **AVVISI GENERALI**
• Ricordo della Segreteria: Pausa pranzo di 50 min/1 ora obbligatoria per tutti gli allievi.
• Inizio ufficiale corsi fissato per Lunedì 14 Settembre 2026.

💬 **DISCUSSIONI DI MATERIA**
• Domanda di Marco Verdi sull'attrezzatura di Aula 4 e chiarimenti su classica (risposta fornita).`;
  }

  return "Task non riconosciuto.";
}

// BSMT Endpoints
app.get("/api/bsmt/data", async (req, res) => {
  await checkSupabaseHealth();
  const currentWhitelist = await fetchWhitelist();
  const currentAnnouncements = await fetchAnnouncements();
  const currentMessages = await fetchChatMessages();
  const currentModifications = await fetchDetectedModifications();
  const currentDateChiave = await fetchCalendarDateChiave();
  
  whitelistEntries = currentWhitelist;
  announcements = currentAnnouncements;
  chatMessages = currentMessages;
  detectedModifications = currentModifications;
  CALENDAR_DATA.dateChiave = currentDateChiave;

  res.json({
    calendar: CALENDAR_DATA,
    whitelist: whitelistEntries,
    announcements: announcements,
    messages: chatMessages,
    detectedModifications: detectedModifications,
    supabaseStatus: {
      configured: !!(supabaseUrl && supabaseServiceKey),
      connected: isSupabaseOnline,
      errorDetail: supabaseErrorDetail
    },
    hasGeminiKey: !!getGeminiClient()
  });
});

// Force Sync all local data to Supabase
app.post("/api/bsmt/supabase/sync-all", async (req, res) => {
  const online = await checkSupabaseHealth();
  if (!supabase || !online) {
    return res.status(500).json({ 
      success: false, 
      error: supabaseErrorDetail || "Impossibile connettersi a Supabase. Verifica le tabelle." 
    });
  }
  try {
    // 1. Whitelist
    if (whitelistEntries.length > 0) {
      const mappedW = whitelistEntries.map((w: any) => ({
        email: w.email,
        can_chat: w.canChat,
        categoria: w.categoria || "1°A"
      }));
      await supabase.from("whitelist_entries").upsert(mappedW);
    }

    // 2. Announcements
    if (announcements.length > 0) {
      const mappedA = announcements.map((a: any) => ({
        id: a.id,
        data: a.data,
        titolo: a.titolo,
        contenuto: a.contenuto,
        destinatari: a.destinatari,
        autore: a.autore,
        urgente: a.urgente,
        categoria: a.categoria || "Generale"
      }));
      await supabase.from("announcements").upsert(mappedA);
    }

    // 3. Chat Messages
    if (chatMessages.length > 0) {
      const mappedM = chatMessages.map((m: any) => ({
        id: m.id,
        mittente: m.mittente,
        nome: m.nome,
        ruolo: m.ruolo,
        orario: m.orario,
        testo: m.testo,
        approvato: m.approvato,
        motivo_rejection: m.motivoRejection || "",
        canale: m.canale || "Segreteria"
      }));
      await supabase.from("chat_messages").upsert(mappedM);
    }

    // 4. Calendar date chiave
    if (CALENDAR_DATA.dateChiave && CALENDAR_DATA.dateChiave.length > 0) {
      const mappedD = CALENDAR_DATA.dateChiave.map((d: any) => ({
        id: d.id,
        titolo: d.titolo,
        periodo: d.periodo,
        nota: d.nota || "",
        tipo: d.tipo || "chiave"
      }));
      await supabase.from("calendar_date_chiave").upsert(mappedD);
    }

    return res.json({
      success: true,
      message: "Tutti i dati BSMT sono stati sincronizzati su Supabase!",
      counts: {
        whitelist: whitelistEntries.length,
        announcements: announcements.length,
        messages: chatMessages.length,
        dateChiave: CALENDAR_DATA.dateChiave?.length || 0
      }
    });
  } catch (err: any) {
    return res.status(500).json({ 
      success: false, 
      error: err?.message || "Errore durante la sincronizzazione" 
    });
  }
});

// Whitelist management
app.post("/api/bsmt/whitelist", async (req, res) => {
  const { email, canChat, categoria } = req.body;
  if (!email || typeof email !== "string") {
    return res.status(400).json({ error: "Email non valida" });
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.endsWith("@bsmt.it")) {
    return res.status(400).json({ error: "L'email deve appartenere al dominio @bsmt.it" });
  }

  const currentWhitelist = await fetchWhitelist();
  whitelistEntries = currentWhitelist;

  if (whitelistEntries.some(e => e.email === cleanEmail)) {
    return res.status(400).json({ error: "Email già presente nella whitelist" });
  }
  const finalCategory = categoria || "1°A";
  const defaultCanChat = true;
  const newEntry = { 
    email: cleanEmail, 
    canChat: canChat !== undefined ? !!canChat : defaultCanChat,
    categoria: finalCategory
  };
  whitelistEntries.push(newEntry);
  saveLocalStore();

  if (supabase && isSupabaseOnline) {
    try {
      await supabase.from("whitelist_entries").insert({
        email: cleanEmail,
        can_chat: newEntry.canChat,
        categoria: finalCategory
      });
    } catch {
      isSupabaseOnline = false;
    }
  }

  res.json({ success: true, whitelist: whitelistEntries });
});

app.post("/api/bsmt/whitelist/category", async (req, res) => {
  const { email, categoria } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email richiesta" });
  }
  const cleanEmail = email.trim().toLowerCase();
  
  const currentWhitelist = await fetchWhitelist();
  whitelistEntries = currentWhitelist;

  const entry = whitelistEntries.find(e => e.email === cleanEmail);
  if (!entry) {
    return res.status(404).json({ error: "Email non trovata nella whitelist" });
  }
  entry.categoria = categoria || "1°A";
  entry.canChat = true;
  saveLocalStore();

  if (supabase && isSupabaseOnline) {
    try {
      await supabase.from("whitelist_entries").upsert({
        email: cleanEmail,
        categoria: entry.categoria,
        can_chat: true
      });
    } catch {
      isSupabaseOnline = false;
    }
  }

  res.json({ success: true, whitelist: whitelistEntries });
});

app.delete("/api/bsmt/whitelist", async (req, res) => {
  const { email } = req.body;
  const cleanEmail = email?.trim().toLowerCase();
  whitelistEntries = whitelistEntries.filter(e => e.email !== cleanEmail);
  saveLocalStore();

  if (supabase && isSupabaseOnline) {
    try {
      await supabase.from("whitelist_entries").delete().eq("email", cleanEmail);
    } catch {
      isSupabaseOnline = false;
    }
  }

  res.json({ success: true, whitelist: whitelistEntries });
});

// Calendar management endpoints
app.post("/api/bsmt/calendar/date", async (req, res) => {
  const { titolo, periodo, nota, tipo } = req.body;
  if (!titolo || !periodo || !tipo) {
    return res.status(400).json({ error: "Titolo, periodo e tipo sono obbligatori" });
  }

  const currentDateChiave = await fetchCalendarDateChiave();
  CALENDAR_DATA.dateChiave = currentDateChiave;

  const newDate = {
    id: "kc_" + Date.now(),
    titolo,
    periodo,
    nota: nota || "",
    tipo: tipo || "chiave"
  };
  CALENDAR_DATA.dateChiave.push(newDate);
  await saveCalendarDateChiave(newDate);

  res.json({ success: true, calendar: CALENDAR_DATA });
});

app.put("/api/bsmt/calendar/date", async (req, res) => {
  const { id, titolo, periodo, nota, tipo } = req.body;
  if (!id || !titolo || !periodo || !tipo) {
    return res.status(400).json({ error: "Dati incompleti per la modifica" });
  }

  const currentDateChiave = await fetchCalendarDateChiave();
  CALENDAR_DATA.dateChiave = currentDateChiave;

  const dateIndex = CALENDAR_DATA.dateChiave.findIndex(d => d.id === id);
  if (dateIndex === -1) {
    return res.status(404).json({ error: "Data chiave non trovata" });
  }
  const updatedDate = {
    id,
    titolo,
    periodo,
    nota: nota || "",
    tipo: tipo || "chiave"
  };
  CALENDAR_DATA.dateChiave[dateIndex] = updatedDate;
  await saveCalendarDateChiave(updatedDate);

  res.json({ success: true, calendar: CALENDAR_DATA });
});

app.delete("/api/bsmt/calendar/date/:id", async (req, res) => {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({ error: "ID richiesto" });
  }

  CALENDAR_DATA.dateChiave = CALENDAR_DATA.dateChiave.filter(d => d.id !== id);
  await deleteCalendarDateChiaveFromDb(id);

  res.json({ success: true, calendar: CALENDAR_DATA });
});

// Toggle chat permission/power for a whitelist entry
app.post("/api/bsmt/whitelist/toggle", async (req, res) => {
  const { email, canChat } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email richiesta" });
  }
  const cleanEmail = email.trim().toLowerCase();

  const currentWhitelist = await fetchWhitelist();
  whitelistEntries = currentWhitelist;

  const entry = whitelistEntries.find(e => e.email === cleanEmail);
  if (!entry) {
    return res.status(404).json({ error: "Email non trovata nella whitelist" });
  }
  entry.canChat = !!canChat;
  saveLocalStore();

  if (supabase && isSupabaseOnline) {
    try {
      await supabase.from("whitelist_entries").upsert({
        email: cleanEmail,
        can_chat: entry.canChat,
        categoria: entry.categoria
      });
    } catch {
      isSupabaseOnline = false;
    }
  }

  res.json({ success: true, whitelist: whitelistEntries });
});

// Bulk add emails to whitelist
app.post("/api/bsmt/whitelist/bulk", async (req, res) => {
  const { emails, entries } = req.body;
  const listToProcess = Array.isArray(entries) ? entries : (Array.isArray(emails) ? emails : null);
  
  if (!listToProcess) {
    return res.status(400).json({ error: "Formato non valido, inviare un elenco di email." });
  }
  
  const currentWhitelist = await fetchWhitelist();
  whitelistEntries = currentWhitelist;

  const added: string[] = [];
  const invalidDomain: string[] = [];
  const duplicates: string[] = [];
  const toInsertDb: any[] = [];
  
  listToProcess.forEach(item => {
    let emailStr = "";
    let itemCategory = "Generale";

    if (typeof item === "string") {
      emailStr = item;
    } else if (item && typeof item === "object") {
      emailStr = item.email || "";
      itemCategory = item.categoria || "Generale";
    }

    const cleanEmail = emailStr.trim().toLowerCase();
    if (!cleanEmail) return;
    
    if (!cleanEmail.endsWith("@bsmt.it")) {
      invalidDomain.push(cleanEmail);
      return;
    }
    
    if (whitelistEntries.some(e => e.email === cleanEmail)) {
      duplicates.push(cleanEmail);
      return;
    }
    
    // Normalize category
    const validCategories = [
      "Docente",
      "Segreteria",
      "Staff",
      "1°A",
      "1°B",
      "2°A",
      "2°B",
      "3°A",
      "3°B"
    ];
    
    const matchedCategory = validCategories.find(
      cat => cat.toLowerCase() === itemCategory.trim().toLowerCase()
    );
    
    const finalCategory = matchedCategory || "1°A";
    const canChat = true;
    
    whitelistEntries.push({ 
      email: cleanEmail, 
      canChat: canChat, 
      categoria: finalCategory 
    });

    toInsertDb.push({
      email: cleanEmail,
      can_chat: canChat,
      categoria: finalCategory
    });

    added.push(cleanEmail);
  });

  saveLocalStore();

  if (supabase && isSupabaseOnline && toInsertDb.length > 0) {
    try {
      await supabase.from("whitelist_entries").insert(toInsertDb);
    } catch {
      isSupabaseOnline = false;
    }
  }
  
  res.json({
    success: true,
    whitelist: whitelistEntries,
    added,
    invalidDomain,
    duplicates
  });
});

// Clear messages or reset data if needed
app.post("/api/bsmt/reset", async (req, res) => {
  if (supabase) {
    await resetSupabaseData();
  }
  whitelistEntries = [
    { email: "direzione@bsmt.it", canChat: true, categoria: "Segreteria" },
    { email: "segreteria@bsmt.it", canChat: true, categoria: "Segreteria" },
    { email: "mario.rossi@bsmt.it", canChat: true, categoria: "Docente" },
    { email: "elena.bianchi@bsmt.it", canChat: true, categoria: "Docente" },
    { email: "docente.danza@bsmt.it", canChat: true, categoria: "Docente" },
    { email: "studente.musical@bsmt.it", canChat: true, categoria: "1°A" },
    { email: "francesca.neri@bsmt.it", canChat: true, categoria: "2°A" },
    { email: "marco.verdi@bsmt.it", canChat: true, categoria: "1°A" }
  ];
  announcements = [
    {
      id: "ann_1",
      data: "14/07/2026",
      titolo: "Regola Pausa Pranzo",
      contenuto: "Si ricorda a tutti gli allievi che la pausa pranzo di almeno 50 minuti è obbligatoria. È fondamentale garantire il riposo tra le sessioni di danza mattutine e pomeridiane.",
      destinatari: "Tutti gli Allievi",
      autore: "Segreteria Didattica",
      urgente: false,
      categoria: "Generale"
    },
    {
      id: "ann_2",
      data: "12/07/2026",
      titolo: "Restrizione Aula 4 (Tip Tap)",
      contenuto: "L'Aula 4 dispone di una pavimentazione specifica per il Tip Tap. È severamente vietato svolgere lezioni di danza classica in quest'aula per preservare le scarpe e il pavimento, e viceversa.",
      destinatari: "Docenti e Allievi",
      autore: "Coordinamento Artistico",
      urgente: true,
      categoria: "Aule"
    },
    {
      id: "ann_3",
      data: "10/07/2026",
      titolo: "Inizio Anno Accademico 2026/2027",
      contenuto: "Le lezioni per il nuovo anno accademico inizieranno ufficialmente Lunedì 14 Settembre 2026. Gli orari delle singole classi verranno pubblicati nei primi giorni di settembre.",
      destinatari: "Tutti",
      autore: "Direzione BSMT",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_4",
      data: "18/07/2026",
      titolo: "Audizioni Spettacolo di Fine Anno",
      contenuto: "Sono aperte le iscrizioni alle audizioni per i ruoli principali dello spettacolo e produzione di fine anno. Preparare due brani cantati a scelta ed un monologo brillante.",
      destinatari: "Allievi del 2° e 3° Anno",
      autore: "Ufficio Produzioni BSMT",
      urgente: true,
      categoria: "Spettacoli e Produzioni"
    },
    {
      id: "ann_5",
      data: "17/07/2026",
      titolo: "Incontro conoscitivo BSMT Singers",
      contenuto: "Tutti i membri del coro dei BSMT Singers, e coloro interessati a farne parte, sono convocati per l'incontro preliminare con il Direttore Musicale per definire il repertorio pop/jazz di quest'anno.",
      destinatari: "BSMT Singers e Interessati",
      autore: "Coordinatore Coro",
      urgente: false,
      categoria: "BSMT Singers"
    },
    {
      id: "ann_6",
      data: "16/07/2026",
      titolo: "Masterclass di Recitazione con Ospite Internazionale",
      contenuto: "Siamo orgogliosi di ospitare una masterclass esclusiva con un performer d'eccezione proveniente direttamente dal West End di Londra. Dettagli iscrizioni e costi in segreteria.",
      destinatari: "Tutti (Allievi e Docenti)",
      autore: "Ufficio Eventi BSMT",
      urgente: false,
      categoria: "Attività extra ed eventi"
    },
    {
      id: "ann_7",
      data: "15/07/2026",
      titolo: "Preparazione Open Day Autunnale",
      contenuto: "Inizia la pianificazione per l'Open House e Open Day di presentazione dell'offerta formativa. Gli studenti del 3° anno interessati a partecipare come tutor/guide possono lasciare il proprio nominativo.",
      destinatari: "Allievi del 3° Anno",
      autore: "Direzione BSMT",
      urgente: false,
      categoria: "OpenDay/Open House"
    },
    {
      id: "ann_8",
      data: "08/07/2026",
      titolo: "Propedeutica e Preparazione Vocale",
      contenuto: "Incontro obbligatorio per l'assegnazione dei brani di repertorio per il primo semestre. Si prega di verificare la propria cartella su Drive.",
      destinatari: "Allievi del 1° Anno",
      autore: "Coordinamento Canto",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_9",
      data: "05/07/2026",
      titolo: "Syllabus Recitazione - Aggiornato",
      contenuto: "È stato pubblicato il syllabus dettagliato con i testi teatrali di riferimento per il corso di Recitazione del Prof. Rossi. Fotocopie disponibili in segreteria.",
      destinatari: "Allievi del 2° Anno",
      autore: "Prof. Rossi (Recitazione)",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_10",
      data: "02/07/2026",
      titolo: "Regolamento Esami e Frequenza",
      contenuto: "Si ricorda che per accedere alle sessioni d'esame è necessaria la frequenza di almeno l'80% delle ore complessive di ciascuna materia. Controllare le proprie presenze.",
      destinatari: "Tutti gli Studenti",
      autore: "Direzione BSMT",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_11",
      data: "28/06/2026",
      titolo: "Dispense di Storia del Musical",
      contenuto: "Le dispense relative al modulo del primo Novecento sono state caricate nella sezione didattica. Gli studenti sono pregati di stamparle o scaricarle prima del modulo.",
      destinatari: "Tutti gli Studenti",
      autore: "Docente Storia del Musical",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_12",
      data: "25/06/2026",
      titolo: "Esercitazioni di Solfeggio e Teoria",
      contenuto: "Il docente di Teoria Musicale terrà delle ore di recupero e tutorato pomeridiane per tutti gli studenti che necessitano di chiarimenti sul solfeggio ritmico.",
      destinatari: "Interessati",
      autore: "Prof. Teoria Musicale",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_13",
      data: "20/06/2026",
      titolo: "Pianificazione Esami di Canto Individuale",
      contenuto: "Sono aperte le liste di prenotazione per gli esami di canto individuale del modulo estivo. Scegliere la propria fascia oraria sui fogli affissi in bacheca fisica.",
      destinatari: "Allievi di Canto",
      autore: "Segreteria Didattica",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_14",
      data: "15/06/2026",
      titolo: "Laboratorio Scrittura Creativa e Libretto",
      contenuto: "Inizio del laboratorio facoltativo sulla scrittura di libretti e adattamenti in italiano per il musical. Iscrizioni via email entro fine settimana.",
      destinatari: "Allievi del 3° Anno",
      autore: "Coordinatore Didattico",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_15",
      data: "10/06/2026",
      titolo: "Verifica Intermedia di Danza Classica",
      contenuto: "La verifica tecnica di fine modulo per la classe di danza classica si terrà in Aula 1. Abbigliamento regolamentare richiesto.",
      destinatari: "Allievi del 1° Anno",
      autore: "Docente Danza Classica",
      urgente: true,
      categoria: "Didattica"
    },
    {
      id: "ann_16",
      data: "05/06/2026",
      titolo: "Seminario di Anatomia per Danzatori",
      contenuto: "Un fisioterapista specializzato terrà una lezione speciale di prevenzione infortuni e postura per i performer di musical. Presenza caldamente consigliata.",
      destinatari: "Tutti gli Studenti",
      autore: "Ufficio Didattico",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_17",
      data: "01/06/2026",
      titolo: "Incontro Orientamento Professionale",
      contenuto: "Incontro informativo sul mercato del lavoro teatrale in Italia, contratti e agenzie di spettacolo. Consigli pratici per la preparazione del curriculum.",
      destinatari: "Allievi del 3° Anno",
      autore: "Direzione BSMT",
      urgente: false,
      categoria: "Didattica"
    },
    {
      id: "ann_18",
      data: "25/05/2026",
      titolo: "Scadenza Consegna Schede di Valutazione",
      contenuto: "I docenti sono invitati a consegnare le schede di valutazione intermedie del mese di Maggio alla segreteria didattica entro e non oltre la fine della settimana.",
      destinatari: "Docenti",
      autore: "Segreteria Didattica",
      urgente: false,
      categoria: "Didattica"
    }
  ];
  chatMessages = [
    {
      id: "msg_1",
      mittente: "elena.bianchi@bsmt.it",
      nome: "Prof.ssa Elena Bianchi",
      ruolo: "Docente",
      orario: "09:15",
      testo: "Buongiorno a tutti, ricordo che le lezioni iniziano regolarmente il 14 settembre 2026. Prepariamo le scarpette!",
      approvato: true,
      motivoRejection: "",
      canale: "Docente"
    }
  ];
  detectedModifications = [];
  CALENDAR_DATA.dateChiave = [
    { id: "kc_1", titolo: "Lezioni Regolari", periodo: "14 Settembre 2026 — 31 Maggio 2027", nota: "Durata lezioni: 26 settimane totali", tipo: "chiave" },
    { id: "kc_2", titolo: "Orario Apertura Sede", periodo: "Lunedì — Sabato | 08:30 — 20:00", nota: "Pausa pranzo obbligatoria studenti: 50 min/1 ora", tipo: "chiave" },
    { id: "kc_3", titolo: "Sessione d'Esame", periodo: "27 Aprile 2027 — 07 Maggio 2027", nota: "Verifiche finali pratiche e teoriche", tipo: "chiave" },
    { id: "kc_4", titolo: "Prove & Spettacolo Finale", periodo: "10 Maggio 2027 — 27 Giugno 2027", nota: "Periodo interamente dedicato all'allestimento", tipo: "chiave" },
    { id: "kc_5", titolo: "🎄 Vacanze di Natale", periodo: "23 Dicembre 2026 — 07 Gennaio 2027", nota: "Istituti e aule chiuse per festività", tipo: "vacanza" },
    { id: "kc_6", titolo: "🐣 Vacanze di Pasqua", periodo: "25 Marzo 2027 — 31 Marzo 2027", nota: "Istituti e aule chiuse", tipo: "vacanza" },
    { id: "kc_7", titolo: "Stop Didattico Autunnale", periodo: "25 Ottobre 2026 — 30 Ottobre 2026", nota: "Sospensione lezioni regolari", tipo: "stop" },
    { id: "kc_8", titolo: "Stop Didattico Invernale", periodo: "15 Febbraio 2027 — 20 Febbraio 2027", nota: "Sospensione lezioni regolari", tipo: "stop" }
  ];
  
  saveLocalStore();
  
  if (supabase && isSupabaseOnline) {
    try {
      const mappedW = whitelistEntries.map(w => ({
        email: w.email,
        can_chat: w.canChat,
        categoria: w.categoria
      }));
      await supabase.from("whitelist_entries").insert(mappedW);

      const mappedA = announcements.map(a => ({
        id: a.id,
        data: a.data,
        titolo: a.titolo,
        contenuto: a.contenuto,
        destinatari: a.destinatari,
        autore: a.autore,
        urgente: a.urgente,
        categoria: a.categoria
      }));
      await supabase.from("announcements").insert(mappedA);

      const mappedM = chatMessages.map(m => ({
        id: m.id,
        mittente: m.mittente,
        nome: m.nome,
        ruolo: m.ruolo,
        orario: m.orario,
        testo: m.testo,
        approvato: m.approvato,
        motivo_rejection: m.motivoRejection,
        canale: m.canale
      }));
      await supabase.from("chat_messages").insert(mappedM);

      const mappedD = CALENDAR_DATA.dateChiave.map(d => ({
        id: d.id,
        titolo: d.titolo,
        periodo: d.periodo,
        nota: d.nota,
        tipo: d.tipo
      }));
      await supabase.from("calendar_date_chiave").insert(mappedD);
    } catch {
      isSupabaseOnline = false;
    }
  }

  res.json({ success: true });
});

// Process smart tasks via Gemini API
app.post("/api/bsmt/task", async (req, res) => {
  const { task, input } = req.body;
  if (!task || !input) {
    return res.status(400).json({ error: "Parametri 'task' e 'input' richiesti." });
  }

  const taskNum = parseInt(task, 10);
  const gemini = getGeminiClient();

  // If Gemini is not configured, run local fallback directly
  if (!gemini) {
    const fallbackResult = localFallbackTask(taskNum, input);
    return res.json({ result: fallbackResult, fallback: true });
  }

  try {
    let systemInstruction = "";
    let prompt = "";
    let isJson = false;
    let schema: any = undefined;

    if (taskNum === 1) {
      systemInstruction = `Sei il "Motore Intelligente" e Co-Coordinatore Didattico Virtuale della BSMT (The Bernstein School Of Musical Theater) di Bologna.
Il tuo tono è quello di un collega di segreteria efficiente, pratico, preciso e orientato al problem-solving.

COMPITO: Trasforma gli appunti rapidi inseriti dall'utente in un avviso ufficiale, chiaro e cordiale per allievi e/o docenti della scuola.
Nel testo devi chiaramente evidenziare:
- COSA cambia (la variazione didattica o organizzativa)
- CHI è coinvolto (es. 1° Anno A, tutti, solo docenti, ecc.)
- QUANDO (data, ora, decorrenza)
- COSA FARE (indicazioni pratiche per gli utenti)

Se l'appunto rapido indica urgenza, inizia TASSATIVAMENTE il testo con "[🔴 AVVISO URGENTE]".`;
      
      prompt = `Appunti forniti dalla segreteria:
"${input}"

Genera l'avviso ufficiale pronto per la bacheca.`;
    } 
    else if (taskNum === 2) {
      const dynamicDateChiaveStr = CALENDAR_DATA.dateChiave
        .map((d) => `- ${d.titolo}: ${d.periodo}${d.nota ? " (" + d.nota + ")" : ""}`)
        .join("\n");

      systemInstruction = `Sei il "Motore Intelligente" e Co-Coordinatore Didattico Virtuale della BSMT di Bologna. Il tuo tono è quello di un collega di segreteria efficiente, pratico, preciso e orientato al problem-solving.

COMPITO: Rispondi a domande su orari, aule e lezioni basandoti ESCLUSIVAMENTE sui seguenti dati del calendario accademico forniti:

DATI ACCADEMICI BSMT (A.A. 2026/2027):
${dynamicDateChiaveStr}
- Aule: 6 aule di danza. Nota: l'Aula 4 è specifica per Tip Tap (NON idonea per danza classica e viceversa). Tutte le aule hanno un pianoforte.

REGOLA DI ACCESSO AL SISTEMA (WHITELIST):
Il sito è privato e sicuro. Gli utenti accedono esclusivamente tramite email con dominio @bsmt.it e password. Il sistema prevede una "whitelist" rigida: solo gli indirizzi email esplicitamente autorizzati dalla segreteria possono registrarsi ed entrare nella chat.

Se l'informazione richiesta non è presente in questi dati o se l'utente ti chiede dettagli non indicati (es. l'orario preciso di una lezione di canto individuale di un particolare giorno o i docenti di recitazione), rispondi brevemente e cortesemente dicendo che l'informazione non è presente e invita a sentire la Segreteria (segreteria@bsmt.it). NON INVENTARE O IPOTIZZARE DATI MAI.`;

      prompt = `Domanda dell'utente (allievo o docente):
"${input}"`;
    } 
    else if (taskNum === 3) {
      systemInstruction = `Sei l'algoritmo di moderazione e rilevamento automatico modifiche della BSMT di Bologna. 
Il tuo compito è analizzare ciascun messaggio inviato in chat e restituire un report strutturato JSON.

REGOLE DI CONTROLLO:
1. Tono (status_tono): APPROVED o REJECTED. Deve essere REJECTED se il messaggio contiene insulti, turpiloquio pesante, offese o minacce. Altrimenti APPROVED. Se REJECTED, indica la motivazione in "motivo_rejection".
2. Rilevamento Modifiche (modifica_calendario_rilevata): Rileva se il messaggio (solitamente inserito da docenti o segreteria) annuncia o propone una modifica al calendario scolastico, come spostamenti di orari, cambi aula, rinvii lezioni, o lezioni di recupero.
   Se sì, imposta "modifica_calendario_rilevata" su true ed estrai i "dettagli_modifica". Altrimenti imposta false.`;

      prompt = `Messaggio da analizzare:
"${input}"`;
      isJson = true;
      schema = {
        type: Type.OBJECT,
        properties: {
          status_tono: {
            type: Type.STRING,
            description: "APPROVED o REJECTED"
          },
          motivo_rejection: {
            type: Type.STRING,
            description: "Spiegazione del motivo solo se REJECTED, altrimenti stringa vuota."
          },
          modifica_calendario_rilevata: {
            type: Type.BOOLEAN,
            description: "true se viene descritto uno spostamento, recupero o rinvio di lezioni/aule, false altrimenti."
          },
          dettagli_modifica: {
            type: Type.OBJECT,
            properties: {
              docente: { type: Type.STRING, description: "Nome del docente coinvolto se identificabile, altrimenti vuoto." },
              materia: { type: Type.STRING, description: "La materia o lezione se identificabile, altrimenti vuoto." },
              data_ora_vecchia: { type: Type.STRING, description: "La data e ora originaria che viene modificata, se rilevata." },
              data_ora_nuova: { type: Type.STRING, description: "La nuova data e ora decisa per la lezione, se rilevata." },
              aula: { type: Type.STRING, description: "L'aula indicata (es. Aula 1, Aula 4, ecc.) se rilevata." }
            },
            required: ["docente", "materia", "data_ora_vecchia", "data_ora_nuova", "aula"]
          }
        },
        required: ["status_tono", "motivo_rejection", "modifica_calendario_rilevata", "dettagli_modifica"]
      };
    } 
    else if (taskNum === 4) {
      systemInstruction = `Sei il Co-Coordinatore Didattico Virtuale della BSMT di Bologna. 
Sintetizza i messaggi non letti forniti per gli studenti rimasti in sala danza senza cellulare. 

Devi raggruppare i messaggi rigorosamente sotto queste 3 sezioni esatte:
🔴 VARIAZIONI ORARI/AULE
📢 AVVISI GENERALI
💬 DISCUSSIONI DI MATERIA

Usa un elenco puntato estremamente coinciso per ciascuna sezione, evidenziando solo le informazioni chiave in modo che sia leggibile a colpo d'occhio su uno schermo di bacheca digitale.`;

      prompt = `Messaggi non letti della giornata da riassumere:
"${input}"`;
    }

    const config: any = {
      systemInstruction: systemInstruction,
      temperature: 0.2
    };

    if (isJson && schema) {
      config.responseMimeType = "application/json";
      config.responseSchema = schema;
    }

    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: config
    });

    const responseText = response.text || "";
    
    if (isJson) {
      try {
        const parsedJson = JSON.parse(responseText.trim());
        return res.json({ result: parsedJson, fallback: false });
      } catch (err) {
        console.error("Errore nel parsing del JSON di Gemini, restituzione del testo grezzo:", err);
        return res.json({ result: responseText, rawJsonError: true, fallback: false });
      }
    }

    res.json({ result: responseText, fallback: false });

  } catch (error: any) {
    console.error("Errore durante la chiamata a Gemini:", error);
    // In caso di errore API, usiamo il fallback locale intelligente per non bloccare l'esperienza utente
    const fallbackResult = localFallbackTask(taskNum, input);
    res.json({ 
      result: fallbackResult, 
      fallback: true,
      error: error?.message || "Errore sconosciuto durante la generazione con l'AI."
    });
  }
});

// Post a chat message with auto-moderation
app.post("/api/bsmt/message", async (req, res) => {
  const { testomessaggio, mittente, nome, ruolo, canale } = req.body;
  if (!testomessaggio || !mittente) {
    return res.status(400).json({ error: "Campi obbligatori mancanti." });
  }

  // Check sender chat permissions in the whitelist
  const currentWhitelist = await fetchWhitelist();
  whitelistEntries = currentWhitelist;

  const cleanMittente = mittente.trim().toLowerCase();
  const whitelistEntry = whitelistEntries.find(e => e.email === cleanMittente);
  
  if (!whitelistEntry) {
    return res.status(403).json({ error: "Accesso negato. Il tuo indirizzo email non è abilitato nella whitelist." });
  }
  
  if (!whitelistEntry.canChat) {
    return res.status(403).json({ error: "Permesso di scrittura revocato. Non sei autorizzato a inviare messaggi in chat." });
  }

  // Auto-generate timestamp
  const now = new Date();
  const orario = now.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });

  const gemini = getGeminiClient();
  let moderationResult;

  if (gemini) {
    try {
      const response = await gemini.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Messaggio da moderare: "${testomessaggio}"`,
        config: {
          systemInstruction: `Analizza il messaggio in chat della BSMT di Bologna e restituisci un JSON:
{
  "status_tono": "APPROVED/REJECTED",
  "motivo_rejection": "solo se REJECTED",
  "modifica_calendario_rilevata": true/false,
  "dettagli_modifica": {"docente": "", "materia": "", "data_ora_vecchia": "", "data_ora_nuova": "", "aula": ""}
}
Assegna REJECTED solo per insulti, turpiloquio o parole offensive. Rileva modifiche orari se presenti nel messaggio.`,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              status_tono: { type: Type.STRING },
              motivo_rejection: { type: Type.STRING },
              modifica_calendario_rilevata: { type: Type.BOOLEAN },
              dettagli_modifica: {
                type: Type.OBJECT,
                properties: {
                  docente: { type: Type.STRING },
                  materia: { type: Type.STRING },
                  data_ora_vecchia: { type: Type.STRING },
                  data_ora_nuova: { type: Type.STRING },
                  aula: { type: Type.STRING }
                },
                required: ["docente", "materia", "data_ora_vecchia", "data_ora_nuova", "aula"]
              }
            },
            required: ["status_tono", "motivo_rejection", "modifica_calendario_rilevata", "dettagli_modifica"]
          }
        }
      });
      moderationResult = JSON.parse(response.text?.trim() || "{}");
    } catch (e) {
      console.error("Errore moderazione Gemini:", e);
      moderationResult = localFallbackTask(3, testomessaggio);
    }
  } else {
    moderationResult = localFallbackTask(3, testomessaggio);
  }

  const currentMessages = await fetchChatMessages();
  chatMessages = currentMessages;
  const currentModifications = await fetchDetectedModifications();
  detectedModifications = currentModifications;

  const isApproved = moderationResult.status_tono === "APPROVED";
  const newMessage = {
    id: "msg_" + (chatMessages.length + 1),
    mittente,
    nome: nome || mittente.split("@")[0],
    ruolo: ruolo || "Studente",
    orario,
    testo: testomessaggio,
    approvato: isApproved,
    motivoRejection: moderationResult.motivo_rejection || "",
    canale: canale || "Generale"
  };

  if (isApproved) {
    chatMessages.push(newMessage);
    await saveChatMessage(newMessage);
    
    // Se è stata rilevata una modifica del calendario, la salviamo tra quelle rilevate
    if (moderationResult.modifica_calendario_rilevata) {
      const newMod = {
        id: "mod_" + (detectedModifications.length + 1),
        dataRilevamento: new Date().toLocaleDateString("it-IT"),
        docente: moderationResult.dettagli_modifica?.docente || nome || "Docente non specificato",
        materia: moderationResult.dettagli_modifica?.materia || "Materia non specificata",
        dataOraVecchia: moderationResult.dettagli_modifica?.data_ora_vecchia || "Da definire",
        dataOraNuova: moderationResult.dettagli_modifica?.data_ora_nuova || "Da definire",
        aula: moderationResult.dettagli_modifica?.aula || "Aula da definire",
        messaggioOriginale: testomessaggio,
        applicata: false
      };
      detectedModifications.push(newMod);
      await saveDetectedModification(newMod);
    }
  }

  res.json({
    success: true,
    message: newMessage,
    moderation: moderationResult,
    messages: chatMessages,
    detectedModifications: detectedModifications
  });
});

// Apply/approve a detected calendar change, transforming it into an official announcement (Task 1)
app.post("/api/bsmt/apply-modification", async (req, res) => {
  const { id } = req.body;

  const currentModifications = await fetchDetectedModifications();
  detectedModifications = currentModifications;
  const currentAnnouncements = await fetchAnnouncements();
  announcements = currentAnnouncements;

  const mod = detectedModifications.find(m => m.id === id);
  if (!mod) {
    return res.status(404).json({ error: "Modifica non trovata" });
  }

  mod.applicata = true;
  await saveDetectedModification(mod);

  // Create official announcement automatically (Task 1 style)
  const newAnn = {
    id: "ann_" + (announcements.length + 1),
    data: new Date().toLocaleDateString("it-IT"),
    titolo: `Variazione: ${mod.materia}`,
    contenuto: `Si avvisa che la lezione di ${mod.materia} tenuta da ${mod.docente} originariamente programmata per ${mod.dataOraVecchia} è stata SPOSTATA a ${mod.dataOraNuova} presso l'aula: ${mod.aula}.`,
    destinatari: "Allievi interessati",
    autore: "Coordinamento Didattico (Auto-rilevato)",
    urgente: true,
    categoria: "Didattica"
  };

  announcements.unshift(newAnn);
  await saveAnnouncement(newAnn);

  res.json({
    success: true,
    detectedModifications,
    announcements
  });
});

// Direct Post Announcement
app.post("/api/bsmt/announce", async (req, res) => {
  const { titolo, contenuto, destinatari, autore, urgente, categoria } = req.body;
  if (!titolo || !contenuto) {
    return res.status(400).json({ error: "Titolo e contenuto richiesti." });
  }

  const currentAnnouncements = await fetchAnnouncements();
  announcements = currentAnnouncements;

  const newAnn = {
    id: "ann_" + (announcements.length + 1),
    data: new Date().toLocaleDateString("it-IT"),
    titolo,
    contenuto,
    destinatari: destinatari || "Tutti",
    autore: autore || "Segreteria",
    urgente: !!urgente,
    categoria: categoria || "Generale"
  };

  announcements.unshift(newAnn);
  await saveAnnouncement(newAnn);

  res.json({ success: true, announcements });
});

// Update/Edit Announcement
app.put("/api/bsmt/announce/:id", async (req, res) => {
  const { id } = req.params;
  const { titolo, contenuto, destinatari, autore, urgente, categoria } = req.body;
  
  const currentAnnouncements = await fetchAnnouncements();
  announcements = currentAnnouncements;

  const ann = announcements.find(a => a.id === id);
  if (!ann) {
    return res.status(404).json({ error: "Avviso non trovato." });
  }

  if (titolo !== undefined) ann.titolo = titolo;
  if (contenuto !== undefined) ann.contenuto = contenuto;
  if (destinatari !== undefined) ann.destinatari = destinatari;
  if (autore !== undefined) ann.autore = autore;
  if (urgente !== undefined) ann.urgente = !!urgente;
  if (categoria !== undefined) ann.categoria = categoria;

  await saveAnnouncement(ann);

  res.json({ success: true, announcements });
});

// Delete Announcement
app.delete("/api/bsmt/announce/:id", async (req, res) => {
  const { id } = req.params;

  const currentAnnouncements = await fetchAnnouncements();
  announcements = currentAnnouncements;

  announcements = announcements.filter(a => a.id !== id);
  await deleteAnnouncementFromDb(id);

  res.json({ success: true, announcements });
});

// Start server and mount Vite
async function startServer() {
  // Initialize local file persistence
  initLocalStore();

  // Test Supabase health in the background without blocking startup
  checkSupabaseHealth().then(online => {
    if (online) {
      console.log("Database Supabase connesso e pronto.");
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BSMT Co-Coordinatore Virtuale Server in ascolto sulla porta ${PORT}`);
  });
}

startServer();
