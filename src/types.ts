export interface Aula {
  id: number;
  nome: string;
  caratteristiche: string;
}

export interface StopLezione {
  inizio: string;
  fine: string;
  motivo: string;
}

export interface Vacanza {
  inizio: string;
  fine: string;
  motivo: string;
}

export interface SessioneEsami {
  inizio: string;
  fine: string;
}

export interface ProveSpettacolo {
  inizio: string;
  fine: string;
}

export interface KeyDate {
  id: string;
  titolo: string;
  periodo: string;
  nota?: string;
  tipo: "chiave" | "vacanza" | "stop";
}

export interface CalendarData {
  inizioLezioni: string;
  fineLezioni: string;
  settimane: number;
  stopLezioni: StopLezione[];
  vacanze: Vacanza[];
  sessioneEsami: SessioneEsami;
  proveSpettacolo: ProveSpettacolo;
  orari: string;
  aule: Aula[];
  whitelistRegola: string;
  dateChiave: KeyDate[];
}

export interface Announcement {
  id: string;
  data: string;
  titolo: string;
  contenuto: string;
  destinatari: string;
  autore: string;
  urgente: boolean;
  categoria: string;
}

export interface ChatMessage {
  id: string;
  mittente: string;
  nome: string;
  ruolo: string;
  orario: string;
  testo: string;
  approvato: boolean;
  motivoRejection: string;
  canale?: string;
}

export interface DetectedModification {
  id: string;
  dataRilevamento: string;
  docente: string;
  materia: string;
  dataOraVecchia: string;
  dataOraNuova: string;
  aula: string;
  messaggioOriginale: string;
  applicata: boolean;
}

export interface WhitelistEntry {
  email: string;
  canChat: boolean;
  categoria?: string;
}

export interface SupabaseStatus {
  configured: boolean;
  connected: boolean;
  errorDetail: string;
}

export interface BsmtAppData {
  calendar: CalendarData;
  whitelist: WhitelistEntry[];
  announcements: Announcement[];
  messages: ChatMessage[];
  detectedModifications: DetectedModification[];
  supabaseStatus?: SupabaseStatus;
  hasGeminiKey?: boolean;
}
