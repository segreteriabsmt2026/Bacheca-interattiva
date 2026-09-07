import React, { useState, useEffect, useMemo } from "react";
import { 
  Calendar, 
  Users, 
  Megaphone, 
  MessageSquare, 
  Cpu, 
  AlertTriangle, 
  Clock, 
  CheckCircle, 
  Plus, 
  Trash2, 
  HelpCircle, 
  UserCheck, 
  Mail, 
  Music, 
  Sparkles, 
  ArrowRight, 
  Shield, 
  RefreshCw, 
  Check, 
  X, 
  BookOpen, 
  Info,
  CalendarDays,
  Edit,
  Archive,
  Search,
  Database,
  Copy,
  ExternalLink
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { CalendarData, Announcement, ChatMessage, DetectedModification, WhitelistEntry } from "./types";
import { BSMT_SUPABASE_SQL } from "./sqlSchema";

const CATEGORY_FILTERS = [
  "Tutti",
  "Generale",
  "Didattica",
  "Aule",
  "Variazioni",
  "Spettacoli e Produzioni",
  "BSMT Singers",
  "Attività extra ed eventi",
  "OpenDay/Open House"
];

const WHITELIST_CATEGORIES = [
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

const CATEGORY_EMOJIS: { [key: string]: string } = {
  "Tutti": "✨",
  "Segreteria": "💼",
  "Docente": "🎓",
  "Staff": "🛠️",
  "1°A": "🎒",
  "1°B": "🎒",
  "2°A": "🎒",
  "2°B": "🎒",
  "3°A": "🎒",
  "3°B": "🎒"
};

const parseDate = (dateStr: string): Date => {
  if (!dateStr) return new Date();
  const parts = dateStr.split("/");
  if (parts.length === 3) {
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // 0-indexed
    const year = parseInt(parts[2], 10);
    return new Date(year, month, day);
  }
  return new Date(dateStr); // fallback
};

const getRecentAnnouncements = (allAnns: Announcement[]): Announcement[] => {
  const sorted = [...allAnns].sort((a, b) => parseDate(b.data).getTime() - parseDate(a.data).getTime());
  const categoryCounts: { [key: string]: number } = {};
  const recent: Announcement[] = [];
  for (const ann of sorted) {
    const cat = ann.categoria;
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    if (categoryCounts[cat] <= 10) {
      recent.push(ann);
    }
  }
  return recent;
};

const getArchivedAnnouncements = (allAnns: Announcement[]): Announcement[] => {
  const recent = getRecentAnnouncements(allAnns);
  const recentIds = new Set(recent.map(r => r.id));
  
  const referenceDate = new Date();
  const limitDate = new Date(referenceDate);
  limitDate.setMonth(limitDate.getMonth() - 2);
  
  return allAnns.filter(ann => {
    const isNotRecent = !recentIds.has(ann.id);
    const annDate = parseDate(ann.data);
    const isWithinTwoMonths = annDate >= limitDate && annDate <= referenceDate;
    return isNotRecent && isWithinTwoMonths;
  }).sort((a, b) => parseDate(b.data).getTime() - parseDate(a.data).getTime());
};

export default function App() {
  // Navigation & Active States
  const [activeTab, setActiveTab] = useState<"sandbox" | "bacheca" | "chat" | "calendar" | "whitelist">("sandbox");
  const [userRole, setUserRole] = useState<"Segreteria" | "Docente" | "Allievo">("Segreteria");
  const [currentUserEmail, setCurrentUserEmail] = useState("segreteria@bsmt.it");
  
  // App Data (fetched from server)
  const [calendar, setCalendar] = useState<CalendarData | null>(null);
  const [whitelist, setWhitelist] = useState<WhitelistEntry[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [detectedModifications, setDetectedModifications] = useState<DetectedModification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("Tutti");
  const [editingAnnouncementId, setEditingAnnouncementId] = useState<string | null>(null);
  const [showArchive, setShowArchive] = useState<boolean>(false);
  const [editForm, setEditForm] = useState({
    titolo: "",
    contenuto: "",
    destinatari: "Tutti gli Allievi",
    categoria: "Generale",
    urgente: false
  });

  // Task Sandbox Inputs and Outputs
  const [selectedTask, setSelectedTask] = useState<number>(1);
  const [sandboxInput, setSandboxInput] = useState("");
  const [sandboxOutput, setSandboxOutput] = useState<any>(null);
  const [sandboxLoading, setSandboxLoading] = useState(false);
  const [sandboxIsFallback, setSandboxIsFallback] = useState(false);

  // Forms states
  const [newAnnouncement, setNewAnnouncement] = useState({
    titolo: "",
    contenuto: "",
    destinatari: "Tutti gli Allievi",
    categoria: "Generale",
    urgente: false
  });
  const [supabaseStatus, setSupabaseStatus] = useState<{ configured: boolean; connected: boolean; errorDetail: string } | null>(null);
  const [hasGeminiKey, setHasGeminiKey] = useState<boolean>(false);
  const [showSupabaseModal, setShowSupabaseModal] = useState<boolean>(false);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState<boolean>(false);
  const [copiedSql, setCopiedSql] = useState<boolean>(false);
  const [selectedDestinatari, setSelectedDestinatari] = useState<string[]>(WHITELIST_CATEGORIES);
  const [newWhitelistEmail, setNewWhitelistEmail] = useState("");
  const [newWhitelistCategory, setNewWhitelistCategory] = useState("1°A");
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [whitelistSearchQuery, setWhitelistSearchQuery] = useState("");
  const [activeChannel, setActiveChannel] = useState("Segreteria");

  // Calendar Event Modal states
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [calendarModalTab, setCalendarModalTab] = useState<"calendar" | "announcement">("calendar");
  const [calendarModalMode, setCalendarModalMode] = useState<"add" | "edit">("add");
  const [editingCalendarId, setEditingCalendarId] = useState<string | null>(null);
  const [calendarForm, setCalendarForm] = useState({
    titolo: "",
    periodo: "",
    nota: "",
    tipo: "chiave" as "chiave" | "vacanza" | "stop"
  });
  const [calendarAnnForm, setCalendarAnnForm] = useState({
    titolo: "",
    contenuto: "",
    categoria: "Generale",
    urgente: false
  });
  const [calendarAnnDest, setCalendarAnnDest] = useState<string[]>(WHITELIST_CATEGORIES);

  // Filter announcements based on current user's category (Requirement 2)
  const userFilteredAnnouncements = useMemo(() => {
    if (userRole === "Segreteria" || currentUserEmail === "segreteria@bsmt.it" || currentUserEmail === "direzione@bsmt.it") {
      return announcements;
    }
    const entry = whitelist.find(e => e.email === currentUserEmail);
    const userCat = entry?.categoria;
    if (!userCat) {
      return announcements;
    }
    
    return announcements.filter(a => {
      if (!a.destinatari) return true;
      const destList = a.destinatari.split(",").map(d => d.trim().toLowerCase());
      const lowerCat = userCat.toLowerCase();
      
      // Direct category match
      if (destList.includes(lowerCat)) return true;
      
      // Generic / legacy matches
      if (destList.includes("tutti") || destList.includes("tutti gli allievi") || destList.includes("tutti i docenti") || destList.includes("tutti (allievi e docenti)") || destList.includes("docenti e allievi") || destList.includes("allievi interessati") || destList.includes("interessati")) {
        return true;
      }
      
      const isStudent = ["1°a", "1°b", "2°a", "2°b", "3°a", "3°b"].includes(lowerCat);
      if (isStudent) {
        if (destList.includes("allievi") || destList.includes("studenti") || destList.includes("tutti gli studenti") || destList.includes("allievi di canto")) {
          return true;
        }
        if (lowerCat.startsWith("1°") && destList.includes("allievi del 1° anno")) return true;
        if (lowerCat.startsWith("2°") && destList.includes("allievi del 2° anno")) return true;
        if (lowerCat.startsWith("3°") && destList.includes("allievi del 3° anno")) return true;
        if ((lowerCat.startsWith("2°") || lowerCat.startsWith("3°")) && destList.includes("allievi del 2° e 3° anno")) return true;
      }
      
      if (lowerCat === "docente") {
        if (destList.includes("docenti") || destList.includes("insegnanti")) return true;
      }
      
      return false;
    });
  }, [announcements, userRole, currentUserEmail, whitelist]);

  // Available chat channels for current user (Requirement 3)
  const availableChannels = useMemo(() => {
    return WHITELIST_CATEGORIES;
  }, []);

  const effectiveChannel = availableChannels.includes(activeChannel) ? activeChannel : (availableChannels[0] || "Segreteria");

  // Success / Error alerts
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);

  // Check if simulated current user has chat power
  const currentUserEntry = whitelist.find(e => e.email === currentUserEmail);
  const userCanChat = currentUserEntry ? currentUserEntry.canChat : true; // default to true if whitelist is loading

  // Fetch all initial data
  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/bsmt/data");
      if (res.ok) {
        const data = await res.json();
        setCalendar(data.calendar);
        setWhitelist(data.whitelist);
        setAnnouncements(data.announcements);
        setMessages(data.messages);
        setDetectedModifications(data.detectedModifications);
        if (data.supabaseStatus) {
          setSupabaseStatus(data.supabaseStatus);
        }
        if (data.hasGeminiKey !== undefined) {
          setHasGeminiKey(data.hasGeminiKey);
        }
      }
    } catch (err) {
      showToast("Impossibile connettersi al server locale.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForceSyncSupabase = async () => {
    setIsSyncingSupabase(true);
    try {
      const res = await fetch("/api/bsmt/supabase/sync-all", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        showToast(`Sincronizzazione completata! ${data.counts?.announcements || 0} avvisi e ${data.counts?.whitelist || 0} account salvati su Supabase`, "success");
        await loadData();
      } else {
        showToast(data.error || "Errore durante la sincronizzazione su Supabase", "error");
      }
    } catch {
      showToast("Errore di connessione durante la sincronizzazione su Supabase", "error");
    } finally {
      setIsSyncingSupabase(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (userRole !== "Segreteria" && (activeTab === "sandbox" || activeTab === "whitelist")) {
      setActiveTab("bacheca");
    }
  }, [userRole, activeTab]);

  const showToast = (message: string, type: "success" | "error" | "info" = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // Helper to change current role
  const handleRoleChange = (role: "Segreteria" | "Docente" | "Allievo") => {
    setUserRole(role);
    if (role === "Segreteria") {
      setCurrentUserEmail("segreteria@bsmt.it");
    } else if (role === "Docente") {
      setCurrentUserEmail("docente.danza@bsmt.it");
    } else {
      setCurrentUserEmail("studente.musical@bsmt.it");
    }
    showToast(`Ruolo simulato impostato su: ${role}`, "info");
  };

  // Preset templates for testing Sandbox Tasks
  const presets: { [key: number]: { label: string; text: string }[] } = {
    1: [
      {
        label: "Spostamento urgente lezioni",
        text: "domani spostare tip tap aula 4 ore 11 urgente per classe primo anno b con prof rossi per via delle prove in teatro"
      },
      {
        label: "Pianificazione Spettacoli",
        text: "ricordare a tutti i docenti che dal 10 maggio iniziano le prove e gli spettacoli di fine anno che si terranno fino al 27 giugno. le aule vanno liberate entro le 20:00"
      },
      {
        label: "Pausa pranzo obbligatoria",
        text: "avvisare gli allievi che la pausa pranzo di almeno 50 minuti è obbligatoria e non si può rimanere in aula senza docente a mangiare"
      }
    ],
    2: [
      {
        label: "Inizio e fine lezioni",
        text: "Quando iniziano e quando finiscono le lezioni dell'anno accademico?"
      },
      {
        label: "Vacanze scolastiche",
        text: "Quali sono le date delle vacanze di Natale e Pasqua? La scuola è aperta a Capodanno?"
      },
      {
        label: "Danza Classica in Aula Tip Tap",
        text: "Posso fare lezione di danza classica nell'aula 4 di pomeriggio?"
      },
      {
        label: "Regole di registrazione",
        text: "Posso registrarmi con la mia email personale giovanni@gmail.com?"
      },
      {
        label: "Dettaglio assente",
        text: "A che ora fa lezione il docente di recitazione domani mattina?"
      }
    ],
    3: [
      {
        label: "Messaggio Docente (Modifica Rilevata)",
        text: "Ragazzi sono la Prof.ssa Elena Bianchi. Domani spostiamo la lezione di Danza Classica dalle 09:00 alle 11:30 in Aula 2 anziché Aula 1. Grazie!"
      },
      {
        label: "Linguaggio inappropriato (Rejected)",
        text: "Ma che cazzo succede con la bacheca oggi? Nessuno mi risponde, andate a cagare tutti."
      },
      {
        label: "Messaggio Regolare (Approved)",
        text: "Ciao ragazzi, qualcuno ha visto una borraccia d'acciaio blu dimenticata in Aula 3 ieri sera?"
      }
    ],
    4: [
      {
        label: "Simulazione messaggi quotidiani",
        text: "- Prof.ssa Elena Bianchi: Ricordo lo spostamento di Danza Classica a giovedì ore 11:30 in Aula 2.\n- Segreteria BSMT: Ricordo a tutti gli studenti che è obbligatorio fare almeno 50 minuti di pausa pranzo.\n- Marco Verdi (1° Anno): Ho dimenticato le scarpette nuove in Aula 4, qualcuno le ha viste?\n- Direzione BSMT: Lunedì 14 Settembre iniziano ufficialmente i corsi 2026/2027!"
      }
    ]
  };

  // Submit task in Sandbox
  const runSandboxTask = async () => {
    if (!sandboxInput.trim()) {
      showToast("Inserisci un testo per elaborare il task", "error");
      return;
    }
    setSandboxLoading(true);
    setSandboxOutput(null);
    try {
      const res = await fetch("/api/bsmt/task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: selectedTask, input: sandboxInput })
      });
      if (res.ok) {
        const data = await res.json();
        setSandboxOutput(data.result);
        setSandboxIsFallback(!!data.fallback);
        showToast("Task elaborato con successo dal Motore Didattico!", "success");
      } else {
        const errorData = await res.json();
        showToast(errorData.error || "Errore durante l'elaborazione del task", "error");
      }
    } catch (err) {
      showToast("Errore di connessione con il server.", "error");
    } finally {
      setSandboxLoading(false);
    }
  };

  // Add email to whitelist
  const addEmailToWhitelist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWhitelistEmail.trim()) return;
    try {
      const res = await fetch("/api/bsmt/whitelist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: newWhitelistEmail, categoria: newWhitelistCategory })
      });
      const data = await res.json();
      if (res.ok) {
        setWhitelist(data.whitelist);
        setNewWhitelistEmail("");
        showToast("Email aggiunta con successo alla whitelist!", "success");
      } else {
        showToast(data.error || "Impossibile aggiungere l'email", "error");
      }
    } catch (err) {
      showToast("Errore di connessione.", "error");
    }
  };

  // Update whitelist entry category (Requirement 2)
  const updateEmailCategory = async (email: string, categoria: string) => {
    try {
      const res = await fetch("/api/bsmt/whitelist/category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, categoria })
      });
      const data = await res.json();
      if (res.ok) {
        setWhitelist(data.whitelist);
        showToast(`Categoria aggiornata per ${email}`, "success");
      } else {
        showToast(data.error || "Impossibile aggiornare la categoria", "error");
      }
    } catch (err) {
      showToast("Errore di connessione.", "error");
    }
  };

  // Remove email from whitelist
  const removeEmailFromWhitelist = async (email: string) => {
    try {
      const res = await fetch("/api/bsmt/whitelist", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (res.ok) {
        setWhitelist(data.whitelist);
        showToast("Email rimossa dalla whitelist", "success");
      }
    } catch (err) {
      showToast("Errore durante l'operazione.", "error");
    }
  };

  // Toggle chat permission/power for a specific email
  const toggleEmailChatPower = async (email: string, canChat: boolean) => {
    try {
      const res = await fetch("/api/bsmt/whitelist/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, canChat })
      });
      const data = await res.json();
      if (res.ok) {
        setWhitelist(data.whitelist);
        showToast(`Abilitazione chat aggiornata per ${email}`, "success");
      } else {
        showToast(data.error || "Impossibile aggiornare i poteri dell'account", "error");
      }
    } catch (err) {
      showToast("Errore di connessione.", "error");
    }
  };

  // Parse file and upload email address list in bulk
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      if (!text) {
        showToast("Il file caricato è vuoto.", "error");
        return;
      }

      const lines = text.split(/\r?\n/);
      const parsedEntries: Array<{ email: string; categoria?: string }> = [];

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        // Determine if there is a primary column delimiter
        let columns: string[] = [];
        let isSpaceDelimited = false;

        if (trimmed.includes(",") || trimmed.includes(";") || trimmed.includes("\t") || trimmed.includes("|")) {
          columns = trimmed.split(/[,;\t|]+/).map(c => c.trim()).filter(Boolean);
        } else {
          // No standard delimiter, check if there is a space separating the email from the category
          const firstSpaceIndex = trimmed.search(/\s/);
          if (firstSpaceIndex !== -1) {
            const emailPart = trimmed.substring(0, firstSpaceIndex).trim();
            const categoryPart = trimmed.substring(firstSpaceIndex).trim();
            columns = [emailPart, categoryPart];
            isSpaceDelimited = true;
          } else {
            columns = [trimmed];
          }
        }

        if (columns.length === 0) continue;

        const firstCol = columns[0];
        // Check if there are multiple emails in this line (e.g. comma-separated emails list)
        const hasMultipleEmailsInLine = !isSpaceDelimited && columns.length > 1 && columns.some((col, idx) => idx > 0 && col.toLowerCase().includes("@bsmt.it"));

        if (hasMultipleEmailsInLine) {
          for (const col of columns) {
            if (col.toLowerCase().includes("@bsmt.it")) {
              parsedEntries.push({
                email: col,
                categoria: "1°A"
              });
            }
          }
        } else {
          if (firstCol.toLowerCase().includes("@bsmt.it")) {
            const category = columns[1] ? columns[1] : "1°A";
            parsedEntries.push({
              email: firstCol,
              categoria: category
            });
          }
        }
      }

      if (parsedEntries.length === 0) {
        showToast("Nessun indirizzo email valido trovato nel file.", "error");
        return;
      }

      try {
        const res = await fetch("/api/bsmt/whitelist/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entries: parsedEntries })
        });
        const data = await res.json();
        if (res.ok) {
          setWhitelist(data.whitelist);
          
          const addedCount = data.added?.length || 0;
          const invalidCount = data.invalidDomain?.length || 0;
          const duplicateCount = data.duplicates?.length || 0;
          
          let summaryMessage = `Caricati con successo: ${addedCount} nuovi indirizzi.`;
          if (invalidCount > 0) summaryMessage += ` ${invalidCount} non validi scartati.`;
          if (duplicateCount > 0) summaryMessage += ` ${duplicateCount} già presenti.`;
          
          showToast(summaryMessage, addedCount > 0 ? "success" : "info");
        } else {
          showToast(data.error || "Errore nel caricamento dell'elenco.", "error");
        }
      } catch (err) {
        showToast("Errore di connessione durante l'importazione.", "error");
      }
    };
    reader.readAsText(file);
  };

  // Create Announcement
  const createAnnouncementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnnouncement.titolo.trim() || !newAnnouncement.contenuto.trim()) {
      showToast("Titolo e contenuto sono richiesti", "error");
      return;
    }
    if (selectedDestinatari.length === 0) {
      showToast("Seleziona almeno un destinatario per l'avviso", "error");
      return;
    }
    try {
      const res = await fetch("/api/bsmt/announce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newAnnouncement,
          destinatari: selectedDestinatari.join(", "),
          autore: userRole === "Segreteria" ? "Segreteria BSMT" : `Prof. ${userRole}`
        })
      });
      const data = await res.json();
      if (res.ok) {
        setAnnouncements(data.announcements);
        setNewAnnouncement({
          titolo: "",
          contenuto: "",
          destinatari: "Tutti gli Allievi",
          categoria: "Generale",
          urgente: false
        });
        setSelectedDestinatari(WHITELIST_CATEGORIES);
        showToast("Nuovo avviso pubblicato in bacheca!", "success");
        setActiveTab("bacheca");
      }
    } catch (err) {
      showToast("Errore di pubblicazione.", "error");
    }
  };

  // Delete Announcement
  const deleteAnnouncement = async (id: string) => {
    try {
      const res = await fetch(`/api/bsmt/announce/${id}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (res.ok) {
        setAnnouncements(data.announcements);
        showToast("Avviso rimosso correttamente", "success");
      }
    } catch (err) {
      showToast("Errore durante l'eliminazione.", "error");
    }
  };

  // Update Announcement
  const updateAnnouncementSubmit = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editForm.titolo.trim() || !editForm.contenuto.trim()) {
      showToast("Titolo e contenuto sono richiesti", "error");
      return;
    }
    try {
      const res = await fetch(`/api/bsmt/announce/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm)
      });
      const data = await res.json();
      if (res.ok) {
        setAnnouncements(data.announcements);
        setEditingAnnouncementId(null);
        showToast("Avviso modificato con successo!", "success");
      } else {
        showToast(data.error || "Errore durante la modifica.", "error");
      }
    } catch (err) {
      showToast("Errore di connessione.", "error");
    }
  };

  // Calendar CRUD helper functions
  const openCalendarModal = (
    mode: "add" | "edit",
    defaultTipo: "chiave" | "vacanza" | "stop",
    dateObj?: any
  ) => {
    setCalendarModalMode(mode);
    setCalendarModalTab("calendar");
    if (mode === "edit" && dateObj) {
      setEditingCalendarId(dateObj.id);
      setCalendarForm({
        titolo: dateObj.titolo,
        periodo: dateObj.periodo,
        nota: dateObj.nota || "",
        tipo: dateObj.tipo
      });
    } else {
      setEditingCalendarId(null);
      setCalendarForm({
        titolo: "",
        periodo: "",
        nota: "",
        tipo: defaultTipo
      });
    }
    setIsCalendarModalOpen(true);
  };

  const handleSaveCalendarDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calendarForm.titolo || !calendarForm.periodo) {
      showToast("Titolo e periodo sono richiesti", "error");
      return;
    }
    try {
      const isEdit = calendarModalMode === "edit";
      const url = "/api/bsmt/calendar/date";
      const method = isEdit ? "PUT" : "POST";
      const body = isEdit ? { id: editingCalendarId, ...calendarForm } : calendarForm;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        const data = await res.json();
        setCalendar(data.calendar);
        showToast(isEdit ? "Data modificata con successo!" : "Data aggiunta con successo!", "success");
        setIsCalendarModalOpen(false);
      } else {
        const data = await res.json();
        showToast(data.error || "Errore nel salvataggio della data", "error");
      }
    } catch (err) {
      showToast("Errore di rete durante il salvataggio", "error");
    }
  };

  const deleteCalendarDate = async (id: string) => {
    if (!confirm("Sei sicuro di voler eliminare questa data dal calendario?")) {
      return;
    }
    try {
      const res = await fetch(`/api/bsmt/calendar/date/${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        const data = await res.json();
        setCalendar(data.calendar);
        showToast("Data eliminata con successo!", "success");
      } else {
        const data = await res.json();
        showToast(data.error || "Errore durante l'eliminazione", "error");
      }
    } catch (err) {
      showToast("Errore di rete durante l'eliminazione", "error");
    }
  };

  const handleSaveCalendarAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calendarAnnForm.titolo.trim() || !calendarAnnForm.contenuto.trim()) {
      showToast("Titolo e contenuto sono richiesti", "error");
      return;
    }
    if (calendarAnnDest.length === 0) {
      showToast("Seleziona almeno un destinatario per l'avviso", "error");
      return;
    }
    try {
      const res = await fetch("/api/bsmt/announce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...calendarAnnForm,
          destinatari: calendarAnnDest.join(", "),
          autore: userRole === "Segreteria" ? "Segreteria BSMT" : `Prof. ${userRole}`
        })
      });

      if (res.ok) {
        const data = await res.json();
        setAnnouncements(data.announcements);
        showToast("Nuovo avviso pubblicato in bacheca!", "success");
        setIsCalendarModalOpen(false);
        // Reset announcement form
        setCalendarAnnForm({
          titolo: "",
          contenuto: "",
          categoria: "Generale",
          urgente: false
        });
        setCalendarAnnDest(WHITELIST_CATEGORIES);
        setActiveTab("bacheca");
      } else {
        const data = await res.json();
        showToast(data.error || "Errore durante la pubblicazione", "error");
      }
    } catch (err) {
      showToast("Errore di rete durante la pubblicazione", "error");
    }
  };

  // Send message in simulated chat (runs background moderation Task 3)
  const sendChatMessage = async (e: React.FormEvent) => {
    if (!chatInput.trim()) return;
    e.preventDefault();
    setChatLoading(true);
    try {
      const res = await fetch("/api/bsmt/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testomessaggio: chatInput,
          mittente: currentUserEmail,
          nome: userRole === "Segreteria" ? "Segreteria BSMT" : userRole === "Docente" ? "Prof.ssa Elena Bianchi" : "Marco Verdi (1° Anno)",
          ruolo: userRole,
          canale: effectiveChannel
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessages(data.messages);
        setDetectedModifications(data.detectedModifications);
        setChatInput("");
        
        if (data.message.approvato) {
          if (data.moderation.modifica_calendario_rilevata) {
            showToast("Messaggio pubblicato! ⚠️ Rilevata proposta di modifica calendario!", "info");
          } else {
            showToast("Messaggio inviato e approvato dal moderatore!", "success");
          }
        } else {
          showToast(`Messaggio rifiutato: ${data.message.motivoRejection}`, "error");
        }
      }
    } catch (err) {
      showToast("Errore durante l'invio del messaggio.", "error");
    } finally {
      setChatLoading(false);
    }
  };

  // Approve a detected calendar change and publish it as announcement
  const applyModification = async (id: string) => {
    try {
      const res = await fetch("/api/bsmt/apply-modification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (res.ok) {
        setDetectedModifications(data.detectedModifications);
        setAnnouncements(data.announcements);
        showToast("Modifica approvata e convertita in avviso ufficiale!", "success");
        setActiveTab("bacheca");
      }
    } catch (err) {
      showToast("Errore durante l'approvazione.", "error");
    }
  };

  // Reset demo data to default state
  const resetDemoData = async () => {
    if (confirm("Sei sicuro di voler ripristinare i dati di simulazione della piattaforma?")) {
      try {
        const res = await fetch("/api/bsmt/reset", { method: "POST" });
        if (res.ok) {
          showToast("Piattaforma resettata con successo!", "success");
          loadData();
        }
      } catch (err) {
        showToast("Errore nel reset.", "error");
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col selection:bg-bsmt-red selection:text-white" id="bsmt-main-container">
      
      {/* Toast Alert */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 border text-sm font-medium ${
              toast.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" :
              toast.type === "error" ? "bg-rose-50 border-rose-200 text-rose-800" :
              "bg-amber-50 border-amber-200 text-amber-800"
            }`}
            id="global-toast-alert"
          >
            {toast.type === "success" && <CheckCircle className="w-4 h-4 text-emerald-600" />}
            {toast.type === "error" && <AlertTriangle className="w-4 h-4 text-rose-600" />}
            {toast.type === "info" && <Info className="w-4 h-4 text-amber-600" />}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Brand Banner */}
      <header className="bg-bsmt-red text-white shadow-md border-b border-rose-950/20" id="bsmt-header">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-white text-bsmt-red px-2.5 py-1 rounded font-bold text-sm tracking-wider shadow-sm" id="bsmt-logo-box">
              BSMT
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-sans text-base md:text-lg font-extrabold tracking-tight text-white uppercase">
                  BACHECA VIRTUALE INTERATTIVA
                </h1>
              </div>
              <p className="text-[11px] text-white/90 font-medium mt-0.5">
                The Bernstein School of Musical Theater - Bologna
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Supabase Status Pill */}
            <button
              id="btn-supabase-status"
              onClick={() => setShowSupabaseModal(true)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition border shadow-xs cursor-pointer ${
                supabaseStatus?.connected
                  ? "bg-emerald-500/20 text-emerald-100 border-emerald-400/40 hover:bg-emerald-500/30"
                  : supabaseStatus?.configured
                  ? "bg-amber-500/25 text-amber-100 border-amber-400/50 hover:bg-amber-500/35 animate-pulse"
                  : "bg-white/10 text-white/80 border-white/15 hover:bg-white/20"
              }`}
              title="Clicca per visualizzare lo stato di Supabase e sincronizzazione GitHub"
            >
              <Database className="w-3.5 h-3.5" />
              <span>
                {supabaseStatus?.connected 
                  ? "Supabase Connesso" 
                  : supabaseStatus?.configured 
                  ? "Supabase: Tabelle Mancanti" 
                  : "Database Locale"}
              </span>
              <span className={`w-2 h-2 rounded-full ${
                supabaseStatus?.connected 
                  ? "bg-emerald-400" 
                  : supabaseStatus?.configured 
                  ? "bg-amber-400" 
                  : "bg-slate-300"
              }`} />
            </button>

            {/* AI Engine Status Pill */}
            <div 
              id="badge-ai-status"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 text-white/90 border border-white/15"
              title={hasGeminiKey ? "Modello Gemini attivo" : "Motore di fallback locale integrato attivo"}
            >
              <Cpu className="w-3.5 h-3.5 text-white/80" />
              <span>{hasGeminiKey ? "Gemini AI" : "AI Locale (Fallback)"}</span>
            </div>

            {/* Simulation Role Selector */}
            <div className="bg-white/10 px-3 py-1.5 rounded-lg border border-white/10 text-xs flex items-center gap-2">
              <span className="text-white/80 font-medium">Ruolo:</span>
              <div className="flex gap-1">
                {(["Segreteria", "Docente", "Allievo"] as const).map((role) => (
                  <button
                    key={role}
                    onClick={() => handleRoleChange(role)}
                    className={`px-2 py-0.5 rounded transition font-medium ${
                      userRole === role 
                        ? "bg-white text-bsmt-red shadow-sm" 
                        : "text-white hover:bg-white/10"
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-4 gap-6" id="bsmt-grid">
        
        {/* Left Navigation Sidebar */}
        <div className="lg:col-span-1 flex flex-col gap-5">
          
          {/* Quick Identity Card */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-[0_1px_3px_rgba(0,0,0,0.05)]" id="id-card-component">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-bsmt-red/10 flex items-center justify-center text-bsmt-red border border-bsmt-red/10 font-bold">
                {userRole === "Segreteria" ? "SG" : userRole === "Docente" ? "DC" : "AL"}
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 text-sm">
                  {userRole === "Segreteria" ? "Segreteria Didattica" : userRole === "Docente" ? "Prof.ssa Elena Bianchi" : "Marco Verdi"}
                </h3>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 font-mono">
                  <Mail className="w-3 h-3" />
                  {currentUserEmail}
                </p>
              </div>
            </div>
            
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span className="flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-bsmt-red" /> Whitelist:
              </span>
              <span className="bg-emerald-50 text-emerald-700 font-medium px-2 py-0.5 rounded border border-emerald-200 text-[10px]">
                CONVALIDATO
              </span>
            </div>
          </div>

          {/* Navigation Menu */}
          <nav className="bg-white rounded-xl border border-slate-200 shadow-[0_1px_3px_rgba(0,0,0,0.05)] overflow-hidden flex flex-col" id="sidebar-navigation">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 text-[10px] font-mono tracking-wider text-slate-400 uppercase font-bold">
              Sezioni Console
            </div>
            
            {userRole === "Segreteria" && (
              <button
                onClick={() => setActiveTab("sandbox")}
                className={`flex items-center gap-3 px-4 py-3.5 text-left text-sm font-medium transition border-l-4 ${
                  activeTab === "sandbox"
                    ? "bg-slate-50/50 text-bsmt-red border-bsmt-red"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-transparent"
                }`}
              >
                <Cpu className={`w-4 h-4 ${activeTab === "sandbox" ? "text-bsmt-red" : "text-slate-400"}`} />
                <div className="flex-1">
                  <div className="font-semibold">Motore Sandbox</div>
                  <div className="text-[10px] text-slate-400 font-normal">Test dei 4 Task con AI</div>
                </div>
              </button>
            )}

            <button
              onClick={() => setActiveTab("bacheca")}
              className={`flex items-center gap-3 px-4 py-3.5 text-left text-sm font-medium transition border-l-4 ${
                activeTab === "bacheca"
                  ? "bg-slate-50/50 text-bsmt-red border-bsmt-red"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-transparent"
              }`}
            >
              <Megaphone className={`w-4 h-4 ${activeTab === "bacheca" ? "text-bsmt-red" : "text-slate-400"}`} />
              <div className="flex-1">
                <div className="flex items-center justify-between font-semibold">
                  <span>Bacheca Avvisi</span>
                  {announcements.filter(a => a.urgente).length > 0 && (
                    <span className="bg-red-600 text-white font-bold text-[9px] px-1.5 py-0.5 rounded-full">
                      {announcements.filter(a => a.urgente).length} URG
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 font-normal">Output ufficiale Task 1</div>
              </div>
            </button>

            <button
              onClick={() => setActiveTab("chat")}
              className={`flex items-center gap-3 px-4 py-3.5 text-left text-sm font-medium transition border-l-4 ${
                activeTab === "chat"
                  ? "bg-slate-50/50 text-bsmt-red border-bsmt-red"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-transparent"
              }`}
            >
              <MessageSquare className={`w-4 h-4 ${activeTab === "chat" ? "text-bsmt-red" : "text-slate-400"}`} />
              <div className="flex-1">
                <div className="flex items-center justify-between font-semibold">
                  <span>Canale Chat & Moderazione</span>
                  {detectedModifications.filter(m => !m.applicata).length > 0 && (
                    <span className="bg-amber-500 text-slate-950 font-bold text-[9px] px-1.5 py-0.5 rounded-full animate-pulse">
                      {detectedModifications.filter(m => !m.applicata).length} Ril
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 font-normal">Background Task 3 & 4</div>
              </div>
            </button>

            <button
              onClick={() => setActiveTab("calendar")}
              className={`flex items-center gap-3 px-4 py-3.5 text-left text-sm font-medium transition border-l-4 ${
                activeTab === "calendar"
                  ? "bg-slate-50/50 text-bsmt-red border-bsmt-red"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-transparent"
              }`}
            >
              <Calendar className={`w-4 h-4 ${activeTab === "calendar" ? "text-bsmt-red" : "text-slate-400"}`} />
              <div className="flex-1">
                <div className="font-semibold">Calendario Accademico</div>
                <div className="text-[10px] text-slate-400 font-normal">Dati Fissi A.A. 2026/2027</div>
              </div>
            </button>

            {userRole === "Segreteria" && (
              <button
                onClick={() => setActiveTab("whitelist")}
                className={`flex items-center gap-3 px-4 py-3.5 text-left text-sm font-medium transition border-l-4 ${
                  activeTab === "whitelist"
                    ? "bg-slate-50/50 text-bsmt-red border-bsmt-red"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-transparent"
                }`}
              >
                <Users className={`w-4 h-4 ${activeTab === "whitelist" ? "text-bsmt-red" : "text-slate-400"}`} />
                <div className="flex-1">
                  <div className="font-semibold">Student Whitelist</div>
                  <div className="text-[10px] text-slate-400 font-normal">Sicurezza e Accesso @bsmt.it</div>
                </div>
              </button>
            )}
          </nav>

          {/* Quick Info Box removed */}

        </div>

        {/* Central Display Content Area (Dynamic Tabs) */}
        <div className="lg:col-span-3 flex flex-col gap-6" id="dashboard-central-stage">
          
          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center min-h-[350px] bg-white rounded-xl border border-slate-200 shadow-sm" id="loading-state-card">
              <RefreshCw className="w-10 h-10 text-bsmt-red animate-spin" />
              <p className="text-sm text-slate-500 mt-3 font-medium">Inizializzazione del Coordinatore Virtuale BSMT...</p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              
              {/* TAB 1: SMART ENGINE SANDBOX */}
              {activeTab === "sandbox" && (
                <motion.div
                  key="sandbox-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-6"
                >
                  {/* Explanation card */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex gap-3">
                      <div className="p-3 bg-red-50/50 text-bsmt-red rounded-lg h-fit border border-red-100/50">
                        <Cpu className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="font-sans text-lg font-bold text-slate-800">
                          Motore Didattico Virtuale & Console di Test
                        </h2>
                        <p className="text-xs text-slate-500 leading-relaxed mt-1">
                          Testa i 4 compiti accademici del Co-Coordinatore Virtuale. Seleziona un task, scegli un template o scrivi un testo libero e lancia l'elaborazione intelligente.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Sandbox Operations Block */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    
                    {/* Left Task Picker column */}
                    <div className="md:col-span-1 bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-2.5">
                      <h3 className="font-semibold text-slate-800 text-sm mb-1.5">Scegli il Compito (Task)</h3>
                      
                      {[
                        { id: 1, title: "Task 1: Genera Avviso", desc: "Trasforma appunti veloci in comunicati ufficiali" },
                        { id: 2, title: "Task 2: Tutor FAQ & Calendario", desc: "Risponde a domande basate solo sul calendario reale" },
                        { id: 3, title: "Task 3: Moderazione & Cambi", desc: "Controlla il tono dei messaggi e rileva modifiche" },
                        { id: 4, title: "Task 4: Daily Summarizer", desc: "Riassume le discussioni della giornata" },
                      ].map((task) => (
                        <button
                          key={task.id}
                          onClick={() => {
                            setSelectedTask(task.id);
                            setSandboxInput("");
                            setSandboxOutput(null);
                          }}
                          className={`w-full p-3 text-left rounded-lg border transition flex flex-col text-xs font-medium gap-0.5 ${
                            selectedTask === task.id
                              ? "bg-bsmt-red text-white border-bsmt-red shadow-sm"
                              : "bg-slate-50 hover:bg-slate-100/70 border-slate-200 text-slate-700"
                          }`}
                        >
                          <span className="font-semibold">{task.title}</span>
                          <span className={`text-[10px] font-normal ${selectedTask === task.id ? "text-rose-100" : "text-slate-400"}`}>
                            {task.desc}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Right Input and Processor column */}
                    <div className="md:col-span-2 flex flex-col gap-4">
                      
                      {/* Presets and free text input */}
                      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-4">
                        <div className="flex justify-between items-center">
                          <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
                            Input dell'utente
                          </label>
                          <span className="text-[10px] bg-red-50 text-bsmt-red px-2 py-0.5 rounded font-mono font-semibold border border-red-100/50">
                            {selectedTask === 1 ? "Input Segreteria" : selectedTask === 2 ? "Domanda Studente/Docente" : selectedTask === 3 ? "Messaggio Chat" : "Cronologia Chat"}
                          </span>
                        </div>

                        {/* Presets buttons */}
                        <div className="flex flex-wrap gap-2">
                          <span className="text-[10px] text-slate-400 font-medium self-center">Template rapidi:</span>
                          {presets[selectedTask]?.map((preset, idx) => (
                            <button
                              key={idx}
                              onClick={() => setSandboxInput(preset.text)}
                              className="text-[11px] bg-slate-50 hover:bg-red-50/50 hover:text-bsmt-red border border-slate-200 hover:border-red-200 px-2.5 py-1 rounded text-slate-600 transition"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        <textarea
                          rows={5}
                          value={sandboxInput}
                          onChange={(e) => setSandboxInput(e.target.value)}
                          placeholder={
                            selectedTask === 1 ? "Esempio: domani lezione classica 1 anno posticipata alle 12 in aula 3 prof bianchi urgente..." :
                            selectedTask === 2 ? "Esempio: Posso fare danza classica in aula 4? Quali sono le ferie di Natale?" :
                            selectedTask === 3 ? "Scrivi un messaggio per testare la moderazione e l'estrazione..." :
                            "Incolla o digita un elenco di messaggi per generare il bollettino della bacheca digitale..."
                          }
                          className="w-full text-sm p-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-bsmt-red focus:bg-white transition"
                        />

                        <button
                          onClick={runSandboxTask}
                          disabled={sandboxLoading}
                          className="w-full bg-bsmt-red hover:bg-bsmt-red-hover disabled:bg-slate-200 disabled:text-slate-400 text-white font-medium py-2.5 px-4 rounded-lg shadow-sm transition flex items-center justify-center gap-2 text-sm"
                        >
                          {sandboxLoading ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              <span>Elaborazione intelligente in corso...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4 text-white/90" />
                              <span>Esegui con Coordinatore Virtuale</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Output section */}
                      <AnimatePresence>
                        {sandboxOutput !== null && (
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-4"
                          >
                            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                              <h4 className="font-sans font-bold text-bsmt-red text-sm flex items-center gap-1.5">
                                <CheckCircle className="w-4 h-4 text-emerald-600" /> Risposta Elaborata
                              </h4>
                              {sandboxIsFallback ? (
                                <span className="text-[10px] bg-slate-100 text-slate-600 font-mono px-2 py-0.5 rounded border border-slate-200">
                                  Motore Fallback Locale
                                </span>
                              ) : (
                                <span className="text-[10px] bg-red-50 text-bsmt-red font-mono px-2 py-0.5 rounded border border-red-100/50 flex items-center gap-1">
                                  <Sparkles className="w-3 h-3 text-bsmt-red" /> Gemini Pro AI Active
                                </span>
                              )}
                            </div>

                            {/* Render different output formats based on task */}
                            {selectedTask === 1 && (
                              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-sm whitespace-pre-wrap font-sans text-slate-800 leading-relaxed">
                                {sandboxOutput}
                              </div>
                            )}

                            {selectedTask === 2 && (
                              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-sm text-slate-800 leading-relaxed font-sans">
                                {sandboxOutput}
                              </div>
                            )}

                            {selectedTask === 3 && (
                              <div className="flex flex-col gap-3">
                                <div className="grid grid-cols-2 gap-3">
                                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex flex-col gap-1">
                                    <span className="text-[10px] font-mono uppercase text-slate-400">Stato Tono</span>
                                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full w-fit mt-1 ${
                                      sandboxOutput.status_tono === "APPROVED" 
                                        ? "bg-emerald-50 border border-emerald-200 text-emerald-800" 
                                        : "bg-rose-50 border border-rose-200 text-rose-800"
                                    }`}>
                                      {sandboxOutput.status_tono}
                                    </span>
                                  </div>

                                  {sandboxOutput.status_tono === "REJECTED" && (
                                    <div className="bg-rose-50/50 p-3 rounded-lg border border-rose-200 flex flex-col gap-1">
                                      <span className="text-[10px] font-mono uppercase text-rose-500 font-bold">Motivo Rejection</span>
                                      <span className="text-xs text-rose-800">{sandboxOutput.motivo_rejection}</span>
                                    </div>
                                  )}

                                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex flex-col gap-1">
                                    <span className="text-[10px] font-mono uppercase text-slate-400">Variazione Calendario</span>
                                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full w-fit mt-1 ${
                                      sandboxOutput.modifica_calendario_rilevata 
                                        ? "bg-amber-50 border border-amber-200 text-amber-800" 
                                        : "bg-slate-100 border border-slate-200 text-slate-500"
                                    }`}>
                                      {sandboxOutput.modifica_calendario_rilevata ? "RILEVATA" : "NESSUNA"}
                                    </span>
                                  </div>
                                </div>

                                {sandboxOutput.modifica_calendario_rilevata && sandboxOutput.dettagli_modifica && (
                                  <div className="bg-amber-50/30 border border-amber-200 p-4 rounded-lg flex flex-col gap-2">
                                    <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider font-mono">Dettagli della Variazione Rilevata</span>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs mt-1">
                                      <div>
                                        <span className="text-slate-400 block">Docente:</span>
                                        <strong className="text-slate-800">{sandboxOutput.dettagli_modifica.docente || "N/D"}</strong>
                                      </div>
                                      <div>
                                        <span className="text-slate-400 block">Materia:</span>
                                        <strong className="text-slate-800">{sandboxOutput.dettagli_modifica.materia || "N/D"}</strong>
                                      </div>
                                      <div>
                                        <span className="text-slate-400 block">Aula:</span>
                                        <strong className="text-slate-800">{sandboxOutput.dettagli_modifica.aula || "N/D"}</strong>
                                      </div>
                                      <div>
                                        <span className="text-slate-400 block">Orario Precedente:</span>
                                        <strong className="text-slate-800">{sandboxOutput.dettagli_modifica.data_ora_vecchia || "Regolare"}</strong>
                                      </div>
                                      <div>
                                        <span className="text-slate-400 block">Nuovo Orario:</span>
                                        <strong className="text-amber-900">{sandboxOutput.dettagli_modifica.data_ora_nuova || "N/D"}</strong>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {selectedTask === 4 && (
                              <div className="bg-slate-900 text-slate-200 p-5 rounded-lg border border-slate-800 shadow-inner font-mono">
                                <div className="flex items-center gap-2 border-b border-slate-800 pb-3 mb-4 justify-between">
                                  <div className="flex items-center gap-2">
                                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                                    <span className="text-xs text-slate-400 tracking-wider font-bold">DIGITAL SIGNAGE: BACHECA SALA DANZA</span>
                                  </div>
                                  <span className="text-[10px] bg-bsmt-red text-white px-2 py-0.5 rounded font-bold uppercase">DAILY SUMMARY</span>
                                </div>
                                <div className="whitespace-pre-wrap text-slate-200 text-xs leading-relaxed" id="digital-signage-content">
                                  {sandboxOutput}
                                </div>
                              </div>
                            )}

                          </motion.div>
                        )}
                      </AnimatePresence>

                    </div>

                  </div>
                </motion.div>
              )}

              {/* TAB 2: BACHECA AVVISI */}
              {activeTab === "bacheca" && (
                <motion.div
                  key="bacheca-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex flex-col gap-6"
                >
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div>
                      <h2 className="font-sans text-lg font-bold text-slate-800 flex items-center gap-2">
                        <Megaphone className="w-5 h-5 text-bsmt-red" /> Bacheca Comunicati Ufficiali
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        Consulta gli avvisi per allievi e docenti. La segreteria e i coordinatori possono pubblicare nuovi avvisi.
                      </p>
                    </div>

                    {userRole === "Segreteria" && (
                      <span className="bg-emerald-50 text-emerald-800 text-[10px] border border-emerald-200 px-2.5 py-1 rounded-full font-mono font-bold flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5" /> Abilitato alla Scrittura
                      </span>
                    )}
                  </div>

                  {/* Form to post new announcement (only Segreteria or Docenti simulate) */}
                  {(userRole === "Segreteria" || userRole === "Docente") && (
                    <form onSubmit={createAnnouncementSubmit} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-4">
                      <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                        <Plus className="w-4 h-4 text-bsmt-red" />
                        <h3 className="font-sans text-sm font-bold text-slate-800">Pubblica un nuovo Avviso Ufficiale</h3>
                      </div>

                      <div className="grid grid-cols-1 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-700">Titolo Avviso</label>
                          <input
                            type="text"
                            required
                            placeholder="es. Variazione Orario Esami o Nuove Regole Spogliatoio"
                            value={newAnnouncement.titolo}
                            onChange={(e) => setNewAnnouncement({ ...newAnnouncement, titolo: e.target.value })}
                            className="text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-bsmt-red focus:bg-white transition"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                            <span>Destinatari (Seleziona una o più categorie)</span>
                            <div className="flex gap-2 text-[10px]">
                              <button
                                type="button"
                                onClick={() => setSelectedDestinatari(WHITELIST_CATEGORIES)}
                                className="text-bsmt-red hover:underline font-semibold"
                              >
                                Tutti
                              </button>
                              <span className="text-slate-300">|</span>
                              <button
                                type="button"
                                onClick={() => setSelectedDestinatari(["1°A", "1°B", "2°A", "2°B", "3°A", "3°B"])}
                                className="text-bsmt-red hover:underline font-semibold"
                              >
                                Solo Allievi
                              </button>
                              <span className="text-slate-300">|</span>
                              <button
                                type="button"
                                onClick={() => setSelectedDestinatari(["Docente"])}
                                className="text-bsmt-red hover:underline font-semibold"
                              >
                                Solo Docenti
                              </button>
                              <span className="text-slate-300">|</span>
                              <button
                                type="button"
                                onClick={() => setSelectedDestinatari([])}
                                className="text-slate-500 hover:underline font-semibold"
                              >
                                Deseleziona tutto
                              </button>
                            </div>
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                            {WHITELIST_CATEGORIES.map((cat) => {
                              const isChecked = selectedDestinatari.includes(cat);
                              return (
                                <label key={cat} className="flex items-center gap-2 cursor-pointer select-none text-xs text-slate-700">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedDestinatari([...selectedDestinatari, cat]);
                                      } else {
                                        setSelectedDestinatari(selectedDestinatari.filter(d => d !== cat));
                                      }
                                    }}
                                    className="rounded text-bsmt-red focus:ring-bsmt-red w-4 h-4 cursor-pointer"
                                  />
                                  <span>{cat}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-slate-700">Contenuto dell'Avviso</label>
                        <textarea
                          rows={3}
                          required
                          placeholder="Scrivi il contenuto dell'avviso. Puoi usare i moduli Sandbox per perfezionare il testo!"
                          value={newAnnouncement.contenuto}
                          onChange={(e) => setNewAnnouncement({ ...newAnnouncement, contenuto: e.target.value })}
                          className="text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-bsmt-red focus:bg-white transition"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-1.5">
                            <label className="text-xs font-semibold text-slate-700">Categoria:</label>
                            <select
                              value={newAnnouncement.categoria}
                              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, categoria: e.target.value })}
                              className="text-xs p-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-bsmt-red transition"
                            >
                              <option>Generale</option>
                              <option>Didattica</option>
                              <option>Aule</option>
                              <option>Variazioni</option>
                              <option>Spettacoli e Produzioni</option>
                              <option>BSMT Singers</option>
                              <option>Attività extra ed eventi</option>
                              <option>OpenDay/Open House</option>
                            </select>
                          </div>

                          <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={newAnnouncement.urgente}
                              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, urgente: e.target.checked })}
                              className="rounded text-bsmt-red focus:ring-bsmt-red w-4 h-4 cursor-pointer"
                            />
                            <span className="text-xs font-semibold text-rose-900 flex items-center gap-1">
                              Avviso Urgente 🔴 (Notifica push immediata)
                            </span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          className="bg-bsmt-red hover:bg-bsmt-red-hover text-white text-xs font-medium py-2 px-4 rounded-lg shadow-sm transition flex items-center gap-1"
                        >
                          <Megaphone className="w-3.5 h-3.5" /> Pubblica Comunicato
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Selector for Recent vs Archive database */}
                  <div className="flex bg-slate-100 p-1.5 rounded-xl border border-slate-200 shadow-xs self-start gap-1 w-full md:w-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setShowArchive(false);
                        setSelectedCategoryFilter("Tutti");
                      }}
                      className={`flex-1 md:flex-initial px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition ${
                        !showArchive
                          ? "bg-white text-slate-800 shadow-xs border border-slate-200"
                          : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      <Megaphone className="w-3.5 h-3.5 text-bsmt-red" />
                      <span>Avvisi Recenti (Max 10 per Cat.)</span>
                      <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                        !showArchive ? "bg-red-50 text-bsmt-red" : "bg-slate-200 text-slate-500"
                      }`}>
                        {getRecentAnnouncements(userFilteredAnnouncements).length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowArchive(true);
                        setSelectedCategoryFilter("Tutti");
                      }}
                      className={`flex-1 md:flex-initial px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition ${
                        showArchive
                          ? "bg-white text-slate-800 shadow-xs border border-slate-200"
                          : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      <Archive className="w-3.5 h-3.5 text-slate-500" />
                      <span>Archivio Storico (Meno Recenti - Ultimi 2 Mesi)</span>
                      <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                        showArchive ? "bg-slate-100 text-slate-700 border border-slate-200" : "bg-slate-200 text-slate-500"
                      }`}>
                        {getArchivedAnnouncements(userFilteredAnnouncements).length}
                      </span>
                    </button>
                  </div>

                  {/* Filter bar for announcement categories */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">
                        Filtra Comunicati per Categoria
                      </span>
                      {selectedCategoryFilter !== "Tutti" && (
                        <button
                          type="button"
                          onClick={() => setSelectedCategoryFilter("Tutti")}
                          className="text-[10px] text-bsmt-red hover:underline font-semibold font-mono"
                        >
                          Azzera Filtro
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {CATEGORY_FILTERS.map((cat) => {
                        const isSelected = selectedCategoryFilter === cat;
                        const currentPool = showArchive 
                          ? getArchivedAnnouncements(userFilteredAnnouncements)
                          : getRecentAnnouncements(userFilteredAnnouncements);
                        const count = cat === "Tutti" 
                          ? currentPool.length 
                          : currentPool.filter(a => a.categoria === cat).length;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategoryFilter(cat)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs border ${
                              isSelected
                                ? "bg-bsmt-red text-white border-bsmt-red font-bold"
                                : "bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200"
                            }`}
                          >
                            <span>{CATEGORY_EMOJIS[cat] || "📢"}</span>
                            <span>{cat}</span>
                            <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono ${
                              isSelected 
                                ? "bg-white/20 text-white" 
                                : "bg-slate-200/80 text-slate-500"
                            }`}>
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* List of active announcements */}
                  <div className="flex flex-col gap-4">
                    {(() => {
                      const currentPool = showArchive 
                        ? getArchivedAnnouncements(userFilteredAnnouncements)
                        : getRecentAnnouncements(userFilteredAnnouncements);
                      const filtered = selectedCategoryFilter === "Tutti"
                        ? currentPool
                        : currentPool.filter(ann => ann.categoria === selectedCategoryFilter);
                      
                      if (filtered.length === 0) {
                        return (
                          <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400 text-sm">
                            {selectedCategoryFilter === "Tutti" 
                              ? "Nessun avviso in bacheca al momento per la sezione selezionata." 
                              : `Nessun avviso nella categoria "${selectedCategoryFilter}" per la sezione selezionata.`
                            }
                          </div>
                        );
                      }

                      return filtered.map((ann) => (
                        <div
                          key={ann.id}
                          className={`bg-white p-5 rounded-xl border shadow-sm transition relative ${
                            ann.urgente 
                              ? "border-red-500/30 bg-gradient-to-r from-white to-red-50/5" 
                              : "border-slate-200"
                          }`}
                        >
                          {editingAnnouncementId === ann.id ? (
                            <form onSubmit={(e) => updateAnnouncementSubmit(e, ann.id)} className="flex flex-col gap-4">
                              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                                <Edit className="w-4 h-4 text-bsmt-red" />
                                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">Modifica Avviso</span>
                              </div>
                              <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-bold text-slate-600 font-mono">Titolo dell'Avviso</label>
                                <input
                                  type="text"
                                  value={editForm.titolo}
                                  onChange={(e) => setEditForm({ ...editForm, titolo: e.target.value })}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-hidden focus:border-bsmt-red focus:bg-white transition"
                                  placeholder="Inserisci titolo"
                                  required
                                />
                              </div>

                              <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-bold text-slate-600 font-mono">Contenuto</label>
                                <textarea
                                  value={editForm.contenuto}
                                  onChange={(e) => setEditForm({ ...editForm, contenuto: e.target.value })}
                                  rows={4}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-hidden focus:border-bsmt-red focus:bg-white transition"
                                  placeholder="Scrivi l'avviso qui..."
                                  required
                                />
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="md:col-span-2 flex flex-col gap-1.5">
                                  <label className="text-xs font-bold text-slate-600 font-mono">Destinatari (Seleziona una o più categorie)</label>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                                    {WHITELIST_CATEGORIES.map((cat) => {
                                      const editDestArray = editForm.destinatari ? editForm.destinatari.split(",").map(d => d.trim()) : [];
                                      const isChecked = editDestArray.includes(cat);
                                      return (
                                        <label key={cat} className="flex items-center gap-2 cursor-pointer select-none text-xs text-slate-700">
                                          <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={(e) => {
                                              let newDests = [...editDestArray];
                                              if (e.target.checked) {
                                                if (!newDests.includes(cat)) {
                                                  newDests.push(cat);
                                                }
                                              } else {
                                                newDests = newDests.filter(d => d !== cat);
                                              }
                                              setEditForm({ ...editForm, destinatari: newDests.join(", ") });
                                            }}
                                            className="rounded text-bsmt-red focus:ring-bsmt-red w-4 h-4 cursor-pointer"
                                          />
                                          <span>{cat}</span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                  <label className="text-xs font-bold text-slate-600 font-mono">Categoria</label>
                                  <select
                                    value={editForm.categoria}
                                    onChange={(e) => setEditForm({ ...editForm, categoria: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-hidden focus:border-bsmt-red focus:bg-white transition h-fit"
                                  >
                                    {CATEGORY_FILTERS.filter(cat => cat !== "Tutti").map(cat => (
                                      <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                                <label className="flex items-center gap-2 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={editForm.urgente}
                                    onChange={(e) => setEditForm({ ...editForm, urgente: e.target.checked })}
                                    className="rounded text-bsmt-red focus:ring-bsmt-red w-4 h-4 cursor-pointer"
                                  />
                                  <span className="text-xs font-semibold text-rose-950">
                                    Contrassegna come URGENTE 🔴
                                  </span>
                                </label>

                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingAnnouncementId(null)}
                                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition flex items-center gap-1.5"
                                  >
                                    <X className="w-3.5 h-3.5" /> Annulla
                                  </button>
                                  <button
                                    type="submit"
                                    className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-bsmt-red hover:bg-bsmt-red/90 transition flex items-center gap-1.5"
                                  >
                                    <Check className="w-3.5 h-3.5" /> Salva Modifiche
                                  </button>
                                </div>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex flex-col gap-1.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {ann.urgente && (
                                      <span className="bg-bsmt-red text-white font-bold text-[9px] px-2 py-0.5 rounded tracking-wider animate-pulse flex items-center gap-1">
                                        <AlertTriangle className="w-2.5 h-2.5" /> URGENTE
                                      </span>
                                    )}
                                    <span className="bg-slate-50 text-slate-500 text-[10px] font-mono px-2 py-0.5 rounded border border-slate-200">
                                      {ann.categoria}
                                    </span>
                                    <span className="text-xs text-slate-400 font-mono">{ann.data}</span>
                                  </div>
                                  <h3 className="font-sans text-base font-bold text-slate-800 mt-1">
                                    {ann.titolo}
                                  </h3>
                                </div>

                                <div className="flex items-center gap-1">
                                  {userRole === "Segreteria" && (
                                    <>
                                      <button
                                        onClick={() => {
                                          setEditingAnnouncementId(ann.id);
                                          setEditForm({
                                            titolo: ann.titolo,
                                            contenuto: ann.contenuto,
                                            destinatari: ann.destinatari,
                                            categoria: ann.categoria,
                                            urgente: ann.urgente
                                          });
                                        }}
                                        className="text-slate-400 hover:text-blue-600 p-1.5 rounded-lg hover:bg-slate-50 transition"
                                        title="Modifica avviso"
                                      >
                                        <Edit className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => deleteAnnouncement(ann.id)}
                                        className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-slate-50 transition"
                                        title="Elimina avviso"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>

                              <p className="text-sm text-slate-600 mt-3 leading-relaxed whitespace-pre-wrap">
                                {ann.contenuto}
                              </p>

                              <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-xs text-slate-400">
                                <span>Destinatari: <strong className="text-slate-600 font-medium">{ann.destinatari}</strong></span>
                                <span>Autore: <strong className="text-slate-600 font-medium">{ann.autore}</strong></span>
                              </div>
                            </>
                          )}
                        </div>
                      ));
                    })()}
                  </div>
                </motion.div>
              )}

              {/* TAB 3: LIVE CHAT & CHAT MODERATOR */}
              {activeTab === "chat" && (
                <motion.div
                  key="chat-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex flex-col gap-6"
                >
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h2 className="font-sans text-lg font-bold text-slate-800 flex items-center gap-2">
                        <MessageSquare className="w-5 h-5 text-bsmt-red" /> Canale Chat di Coordinamento Interno
                      </h2>
                    </div>

                    <div className="bg-red-50 border border-red-100/50 rounded-lg px-3 py-1.5 text-[11px] text-bsmt-red flex items-center gap-1.5 h-fit font-semibold">
                      <Sparkles className="w-3.5 h-3.5 text-bsmt-red animate-pulse" />
                      <span>Moderazione AI Attiva</span>
                    </div>
                  </div>

                  {/* Detected Schedule Changes Widget (Interactive link between Task 3 and Task 1) */}
                  {detectedModifications.filter(m => !m.applicata).length > 0 && (
                    <div className="bg-red-50/20 border border-red-200/50 p-4 rounded-xl flex flex-col gap-3">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-bsmt-red" />
                        <div>
                          <h4 className="font-sans font-bold text-slate-800 text-sm">
                            Variazioni Calendario Intercettate dall'AI ({detectedModifications.filter(m => !m.applicata).length})
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Il motore ha rilevato variazioni proposte nei messaggi. Come segreteria, puoi confermare e pubblicarle in Bacheca con un click.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        {detectedModifications.filter(m => !m.applicata).map((mod) => (
                          <div key={mod.id} className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                            <div className="text-xs flex flex-col gap-1 flex-1">
                              <div>
                                <span className="bg-red-50 text-bsmt-red px-1.5 py-0.5 rounded font-bold font-mono text-[9px] mr-2">DOCENTE: {mod.docente}</span>
                                <span className="font-semibold text-slate-800">{mod.materia}</span>
                              </div>
                              <p className="text-slate-500 mt-1">
                                Spostamento: <strong className="text-slate-700">{mod.dataOraVecchia}</strong> &rarr; <strong className="text-bsmt-red font-semibold">{mod.dataOraNuova}</strong> | Aula: <strong className="text-slate-700">{mod.aula}</strong>
                              </p>
                              <p className="text-[10px] text-slate-400 italic mt-1 font-light bg-slate-50 p-1.5 rounded border border-slate-100">
                                Messaggio originale: &ldquo;{mod.messaggioOriginale}&rdquo;
                              </p>
                            </div>

                            <button
                              onClick={() => applyModification(mod.id)}
                              className="bg-bsmt-red hover:bg-bsmt-red-hover text-white text-xs font-semibold py-1.5 px-3 rounded-lg shadow-sm transition flex items-center gap-1 self-end md:self-auto"
                            >
                              <Check className="w-3.5 h-3.5" /> Approva & Pubblica
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Chat interface */}
                  <div className="bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col h-[500px]">
                    
                    {/* Chat Header */}
                    <div className="bg-slate-50 p-3 border-b border-slate-200 flex flex-col sm:flex-row justify-between sm:items-center gap-2 text-xs font-mono">
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-400">Coordinamento Interno</span>
                        <span className="text-slate-200">|</span>
                        <span className="text-slate-700 font-bold bg-slate-200 px-2 py-0.5 rounded uppercase text-[10px] tracking-wider font-sans">
                          {effectiveChannel}
                        </span>
                      </div>
                      <span className="text-slate-400">Messaggi totali canale: {messages.filter(m => (m.canale || "Generale") === effectiveChannel).length}</span>
                    </div>

                    {/* Channel Switcher Tabs (Requirement 3) */}
                    <div className="bg-slate-100/50 border-b border-slate-200 p-2 flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider font-mono px-2">
                        Canali Attivi:
                      </span>
                      {availableChannels.map((cat) => {
                        const isSelected = effectiveChannel === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setActiveChannel(cat)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                              isSelected
                                ? "bg-bsmt-red text-white shadow-sm font-bold"
                                : "bg-white hover:bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            <span>{CATEGORY_EMOJIS[cat] || "💬"}</span>
                            <span>{cat}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Chat Messages Stream */}
                    <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3.5 animate-once">
                      {(() => {
                        const filteredMessages = messages.filter(msg => (msg.canale || "Generale") === effectiveChannel);
                        if (filteredMessages.length === 0) {
                          return (
                            <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-400 py-12">
                              <span>{CATEGORY_EMOJIS[effectiveChannel] || "💬"}</span>
                              <p className="text-xs font-semibold mt-1">Canale #{effectiveChannel} vuoto</p>
                              <p className="text-[10px] text-slate-400 mt-0.5 max-w-[250px]">Scrivi un messaggio qui sotto per iniziare il coordinamento di questa categoria!</p>
                            </div>
                          );
                        }
                        return filteredMessages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`flex flex-col max-w-[85%] ${
                              msg.mittente === currentUserEmail ? "self-end items-end" : "self-start items-start"
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium mb-1 px-1">
                              <span className="font-semibold text-slate-700">{msg.nome}</span>
                              <span className="bg-slate-100 text-slate-500 px-1.5 py-0.2 rounded text-[9px] tracking-wide">
                                {msg.ruolo}
                              </span>
                              <span className="text-slate-400 font-light font-mono">{msg.orario}</span>
                            </div>

                            <div
                              className={`p-3 rounded-xl text-sm leading-relaxed ${
                                msg.mittente === currentUserEmail
                                  ? "bg-bsmt-red text-white rounded-tr-none"
                                  : "bg-slate-50 text-slate-700 rounded-tl-none border border-slate-200/50"
                              }`}
                            >
                              {msg.testo}
                            </div>
                          </div>
                        ));
                      })()}
                    </div>

                    {/* Chat input form */}
                    {!userCanChat ? (
                      <div className="p-4 border-t border-slate-200 bg-red-50 text-center text-xs font-semibold text-bsmt-red flex items-center justify-center gap-2 rounded-b-xl">
                        <AlertTriangle className="w-4 h-4 text-bsmt-red shrink-0" />
                        <span>Il tuo account ({currentUserEmail}) non ha l'abilitazione all'invio di messaggi in questa chat. Puoi riattivarlo nella scheda Whitelist.</span>
                      </div>
                    ) : (
                      <form onSubmit={sendChatMessage} className="p-3 border-t border-slate-200 bg-slate-50 rounded-b-xl flex gap-2">
                        <div className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 flex items-center gap-1.5 text-slate-400 font-mono font-medium shrink-0">
                          <span>Mittente:</span>
                          <strong className="text-slate-600">{userRole}</strong>
                        </div>

                        <input
                          type="text"
                          required
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Invia un messaggio... (Prova a scrivere insulti o a proporre cambi orario!)"
                          className="flex-1 bg-white border border-slate-200 text-sm rounded-lg px-3 focus:outline-none focus:ring-1 focus:ring-bsmt-red transition"
                        />

                        <button
                          type="submit"
                          disabled={chatLoading}
                          className="bg-bsmt-red hover:bg-bsmt-red-hover disabled:bg-slate-200 text-white rounded-lg px-4 py-2 text-xs font-semibold shadow-sm transition flex items-center gap-1"
                        >
                          {chatLoading ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <span>Invia</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </form>
                    )}

                  </div>

                  {/* Suggestion for Chat removed */}

                </motion.div>
              )}

              {/* TAB 4: CALENDAR INFORMATION */}
              {activeTab === "calendar" && calendar && (
                <motion.div
                  key="calendar-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex flex-col gap-6"
                >
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
                    <div className="p-3 bg-red-50/50 text-bsmt-red rounded-lg h-fit border border-red-100/50">
                      <CalendarDays className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="font-sans text-lg font-bold text-slate-800">
                        Calendario Didattico Accademico A.A. 2026/2027
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        Questa bacheca mostra i dati fissi strutturati inseriti nel sistema.
                      </p>
                    </div>
                  </div>

                  {/* Primary Grid with calendar metrics */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    
                    {/* General info and core dates */}
                    <div className="md:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-4">
                      <h3 className="font-sans font-bold text-sm text-slate-800 pb-2 border-b border-slate-100">
                        Date Chiave del Ciclo Accademico
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {(calendar.dateChiave || []).filter(d => d.tipo === "chiave").map((date) => (
                          <div
                            key={date.id}
                            id={`key-date-${date.id}`}
                            className="relative group p-3 bg-slate-50 rounded-lg border border-slate-200/50 flex flex-col gap-1 text-xs text-slate-600 shadow-sm"
                          >
                            <div className="flex justify-between items-start">
                              <span className="text-slate-400 uppercase font-mono text-[9px] tracking-wider">{date.titolo}</span>
                              {userRole === "Segreteria" && (
                                <div className="flex items-center gap-1 sm:opacity-0 group-hover:opacity-100 transition absolute top-2 right-2 bg-slate-50/90 pl-1.5 py-0.5 rounded-l flex-row shadow-sm">
                                  <button
                                    id={`btn-edit-calendar-date-${date.id}`}
                                    onClick={() => openCalendarModal("edit", "chiave", date)}
                                    className="text-slate-400 hover:text-bsmt-red p-0.5 transition font-medium"
                                    title="Modifica"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    id={`btn-delete-calendar-date-${date.id}`}
                                    onClick={() => deleteCalendarDate(date.id)}
                                    className="text-slate-400 hover:text-red-600 p-0.5 transition font-medium"
                                    title="Rimuovi"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                            <span className="font-semibold text-slate-800">{date.periodo}</span>
                            {date.nota && <span className="text-[10px] text-slate-500 font-light mt-0.5">{date.nota}</span>}
                          </div>
                        ))}

                        {userRole === "Segreteria" && (
                          <button
                            id="btn-add-calendar-key-date"
                            onClick={() => openCalendarModal("add", "chiave")}
                            className="p-3 bg-slate-50 hover:bg-slate-100 text-slate-500 border border-dashed border-slate-300 hover:border-slate-400 cursor-pointer flex flex-col items-center justify-center rounded-lg transition min-h-[90px] gap-1 shadow-sm font-medium"
                          >
                            <Plus className="w-5 h-5 text-bsmt-red" />
                            <span className="text-[11px] font-semibold text-slate-600">Nuova Data / Avviso</span>
                          </button>
                        )}
                      </div>

                      {/* Breaks and shutdowns list */}
                      <div className="mt-2 flex flex-col gap-3">
                        <h4 className="font-bold text-slate-700 text-xs uppercase tracking-wider font-mono">Vacanze e Sospensioni</h4>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          {(calendar.dateChiave || []).filter(d => d.tipo === "vacanza" || d.tipo === "stop").map((date) => {
                            const isVacation = date.tipo === "vacanza";
                            const bgClass = isVacation ? "bg-red-50/20 border-red-200/30" : "bg-amber-50/20 border-amber-200/40";
                            const textClass = isVacation ? "text-bsmt-red" : "text-amber-900";
                            return (
                              <div
                                key={date.id}
                                id={`vacation-date-${date.id}`}
                                className={`relative group p-3 rounded-lg border flex flex-col gap-1 shadow-sm ${bgClass}`}
                              >
                                <div className="flex justify-between items-start">
                                  <span className={`font-semibold text-xs flex items-center gap-1.5 ${textClass}`}>
                                    {date.titolo}
                                  </span>
                                  {userRole === "Segreteria" && (
                                    <div className="flex items-center gap-1 sm:opacity-0 group-hover:opacity-100 transition absolute top-2 right-2 bg-white/95 p-0.5 rounded-md flex-row shadow-sm border border-slate-100">
                                      <button
                                        id={`btn-edit-vacation-${date.id}`}
                                        onClick={() => openCalendarModal("edit", date.tipo, date)}
                                        className="text-slate-400 hover:text-bsmt-red p-0.5 transition font-medium"
                                        title="Modifica"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        id={`btn-delete-vacation-${date.id}`}
                                        onClick={() => deleteCalendarDate(date.id)}
                                        className="text-slate-400 hover:text-red-600 p-0.5 transition font-medium"
                                        title="Rimuovi"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                                <span className="text-slate-700 text-xs">{date.periodo}</span>
                                {date.nota && <span className="text-[10px] text-slate-500 font-light mt-0.5">{date.nota}</span>}
                              </div>
                            );
                          })}

                          {userRole === "Segreteria" && (
                            <button
                              id="btn-add-calendar-vacation-date"
                              onClick={() => openCalendarModal("add", "vacanza")}
                              className="p-3 bg-slate-50 hover:bg-slate-100 text-slate-500 border border-dashed border-slate-300 hover:border-slate-400 cursor-pointer flex flex-col items-center justify-center rounded-lg transition min-h-[90px] gap-1 shadow-sm font-medium"
                            >
                              <Plus className="w-5 h-5 text-bsmt-red" />
                              <span className="text-[11px] font-semibold text-slate-600">Nuova Vacanza / Stop</span>
                            </button>
                          )}
                        </div>
                      </div>

                    </div>

                    {/* Classrooms List Column */}
                    <div className="md:col-span-1 bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-4">
                      <h3 className="font-sans font-bold text-sm text-slate-800 pb-2 border-b border-slate-100">
                        Disponibilità Aule (6 Aule)
                      </h3>

                      <div className="flex flex-col gap-2.5">
                        {calendar.aule.map((aula) => (
                          <div
                            key={aula.id}
                            className={`p-3 rounded-lg border flex flex-col gap-1 ${
                              aula.id === 4 
                                ? "bg-amber-50/20 border-amber-200/40 text-amber-900" 
                                : "bg-slate-50 border-slate-200/50"
                            }`}
                          >
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold text-slate-800">{aula.nome}</span>
                              <span className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded ${
                                aula.id === 4 ? "bg-amber-100 text-amber-950 border border-amber-200" : "bg-slate-200 text-slate-600"
                              }`}>
                                {aula.id === 4 ? "Tip Tap Only" : "Klassica & Mod"}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-light mt-0.5 leading-relaxed">
                              {aula.caratteristiche}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>
                </motion.div>
              )}

              {/* TAB 5: WHITELIST MANAGEMENT */}
              {activeTab === "whitelist" && (
                <motion.div
                  key="whitelist-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex flex-col gap-6"
                >
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h2 className="font-sans text-lg font-bold text-slate-800 flex items-center gap-2">
                        <Shield className="w-5 h-5 text-bsmt-red" /> Whitelist Accesso Utenti
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        Gestisci gli indirizzi email esplicitamente autorizzati a registrarsi ed accedere al sistema. Solo email con suffisso <strong>@bsmt.it</strong>.
                      </p>
                    </div>

                    <span className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg font-mono text-xs text-slate-600">
                      Contatti abilitati: <strong className="text-slate-800">{whitelist.length}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    
                    {/* Add new email widget */}
                    <div className="md:col-span-1 flex flex-col gap-4">
                      
                      {/* Form block */}
                      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-4">
                        <div className="flex items-center gap-1.5 pb-2 border-b border-slate-100">
                          <UserCheck className="w-4 h-4 text-bsmt-red" />
                          <h3 className="font-sans text-sm font-bold text-slate-800">Abilita Nuovo Indirizzo</h3>
                        </div>

                        <form onSubmit={addEmailToWhitelist} className="flex flex-col gap-3">
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-slate-700">Email Accademica</label>
                            <input
                              type="email"
                              required
                              placeholder="nome.cognome@bsmt.it"
                              value={newWhitelistEmail}
                              onChange={(e) => setNewWhitelistEmail(e.target.value)}
                              className="text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-bsmt-red focus:bg-white transition"
                            />
                            <span className="text-[10px] text-slate-400">Deve terminare rigorosamente con @bsmt.it</span>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-slate-700">Categoria</label>
                            <select
                              value={newWhitelistCategory}
                              onChange={(e) => setNewWhitelistCategory(e.target.value)}
                              className="text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-bsmt-red focus:bg-white transition"
                            >
                              {WHITELIST_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                            <span className="text-[10px] text-slate-400">Gli account "Segreteria" abilitano automaticamente la chat, gli altri default "NO".</span>
                          </div>

                          <button
                            type="submit"
                            className="bg-bsmt-red hover:bg-bsmt-red-hover text-white font-medium py-2.5 px-4 rounded-lg text-xs shadow-sm transition flex items-center justify-center gap-1"
                          >
                            <Plus className="w-4 h-4" /> Abilita Email
                          </button>
                        </form>
                      </div>

                      {/* Bulk File Upload Block */}
                      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-4">
                        <div className="flex items-center gap-1.5 pb-2 border-b border-slate-100">
                          <Users className="w-4 h-4 text-bsmt-red" />
                          <h3 className="font-sans text-sm font-bold text-slate-800">Carica Elenco Email</h3>
                        </div>
                        
                        <p className="text-[11px] text-slate-500 leading-normal">
                          Carica un file elenco (.txt, .csv) contenente gli indirizzi email e le relative categorie. Nel file .csv, inserisci nella <strong>colonna a sinistra</strong> gli indirizzi email, mentre in quella <strong>a destra</strong> inserisci la categoria. Lo stesso vale per i file .txt, con l'indirizzo email a sinistra e la categoria a destra (separati da virgola, punto e virgola, tab o spazio). Solo indirizzi validi <strong>@bsmt.it</strong> saranno aggiunti.
                        </p>

                        <div className="border-2 border-dashed border-slate-200 hover:border-bsmt-red/40 rounded-lg p-5 transition text-center bg-slate-50/50 relative group cursor-pointer">
                          <input
                            type="file"
                            accept=".txt,.csv,.json"
                            onChange={handleFileUpload}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                          <div className="flex flex-col items-center gap-2">
                            <Plus className="w-6 h-6 text-slate-400 group-hover:text-bsmt-red transition" />
                            <div className="text-xs font-semibold text-slate-700">Trascina qui il file o fai click</div>
                            <div className="text-[10px] text-slate-400">Supporta .csv (email a sx, categoria a dx) o .txt</div>
                          </div>
                        </div>
                      </div>

                      {/* Rule block removed */}

                    </div>

                    {/* Whitelisted address list */}
                    <div className="md:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-3">
                      <div className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div>
                          <h3 className="font-sans font-bold text-sm text-slate-800">
                            Indirizzi Email Autorizzati e Poteri
                          </h3>
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">
                            Totale: {whitelist.length}
                          </span>
                        </div>

                        {/* Whitelist Search Input (Requirement 2) */}
                        <div className="relative w-full sm:w-64">
                          <input
                            type="text"
                            placeholder="Cerca email..."
                            value={whitelistSearchQuery}
                            onChange={(e) => setWhitelistSearchQuery(e.target.value)}
                            className="w-full text-xs pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-bsmt-red focus:bg-white transition"
                          />
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[600px] overflow-y-auto pr-1">
                        {(() => {
                          const filtered = whitelist.filter(entry => 
                            entry.email.toLowerCase().includes(whitelistSearchQuery.toLowerCase())
                          );
                          if (filtered.length === 0) {
                            return (
                              <div className="col-span-full py-8 text-center text-slate-400 text-xs">
                                Nessun indirizzo email corrisponde alla ricerca.
                              </div>
                            );
                          }
                          return filtered.map((entry) => (
                            <div
                              key={entry.email}
                              className="bg-slate-50/50 p-3.5 rounded-lg border border-slate-200/60 flex flex-col gap-2.5 text-xs shadow-sm transition hover:border-slate-300"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span className="font-mono text-slate-700 truncate font-semibold">{entry.email}</span>
                                
                                {/* Prohibit removing default segreteria mail */}
                                {entry.email !== "segreteria@bsmt.it" ? (
                                  <button
                                    onClick={() => removeEmailFromWhitelist(entry.email)}
                                    className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-slate-200/50 transition shrink-0"
                                    title="Elimina autorizzazione"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <span className="text-[9px] bg-red-50 text-bsmt-red border border-red-100 font-mono font-bold px-1.5 py-0.5 rounded shrink-0">
                                    ROOT
                                  </span>
                                )}
                              </div>

                              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 mt-1 items-center">
                                {/* Categoria Selector/Badge (Requirement 3) */}
                                <div className="flex flex-col gap-1">
                                  <span className="text-[10px] text-slate-500 font-medium">Categoria:</span>
                                  {userRole === "Segreteria" ? (
                                    <select
                                      value={entry.categoria || "1°A"}
                                      onChange={(e) => updateEmailCategory(entry.email, e.target.value)}
                                      className="bg-white border border-slate-200 rounded px-1.5 py-1 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-bsmt-red"
                                    >
                                      {WHITELIST_CATEGORIES.map((cat) => (
                                        <option key={cat} value={cat}>
                                          {cat}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span className="self-start inline-flex bg-slate-100 text-slate-700 font-semibold px-1.5 py-0.5 rounded border border-slate-200 text-[9px] uppercase font-mono">
                                      {entry.categoria || "1°A"}
                                    </span>
                                  )}
                                </div>

                                {/* Chat Authorization Toggle */}
                                <div className="flex flex-col gap-1 items-end">
                                  <span className="text-[10px] text-slate-500 font-medium">Abilitazione Chat:</span>
                                  <label className="relative inline-flex items-center cursor-pointer select-none mt-0.5">
                                    <input 
                                      type="checkbox" 
                                      checked={entry.canChat} 
                                      onChange={(e) => toggleEmailChatPower(entry.email, e.target.checked)}
                                      className="sr-only peer"
                                      disabled={entry.email === "segreteria@bsmt.it"} // Root segreteria can always chat
                                    />
                                    <div className="w-8 h-4 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                                    <span className={`ml-1.5 text-[10px] font-bold font-mono ${entry.canChat ? "text-emerald-600" : "text-slate-400"}`}>
                                      {entry.canChat ? "SI" : "NO"}
                                    </span>
                                  </label>
                                </div>
                              </div>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>

                  </div>
                </motion.div>
              )}

            </AnimatePresence>
          )}

          {/* CALENDAR ADD/EDIT MODAL */}
          <AnimatePresence>
            {isCalendarModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  id="calendar-management-modal"
                  className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
                >
                  {/* Header */}
                  <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                    <h3 className="font-sans font-bold text-slate-800 text-base">
                      {calendarModalMode === "edit" ? "Modifica Data Calendario" : "Aggiungi al Calendario / Bacheca"}
                    </h3>
                    <button
                      id="btn-close-calendar-modal"
                      onClick={() => setIsCalendarModalOpen(false)}
                      className="p-1 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Tabs (only for "add" mode) */}
                  {calendarModalMode === "add" && (
                    <div className="flex border-b border-slate-200 bg-slate-50/50">
                      <button
                        id="tab-btn-add-calendar"
                        onClick={() => setCalendarModalTab("calendar")}
                        className={`flex-1 py-3 text-xs font-semibold border-b-2 transition ${
                          calendarModalTab === "calendar"
                            ? "border-bsmt-red text-bsmt-red bg-white"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        📅 Data Calendario
                      </button>
                      <button
                        id="tab-btn-add-announcement"
                        onClick={() => setCalendarModalTab("announcement")}
                        className={`flex-1 py-3 text-xs font-semibold border-b-2 transition ${
                          calendarModalTab === "announcement"
                            ? "border-bsmt-red text-bsmt-red bg-white"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        📢 Nuovo Avviso Bacheca
                      </button>
                    </div>
                  )}

                  {/* Content */}
                  <div className="p-5 max-h-[70vh] overflow-y-auto">
                    {calendarModalTab === "calendar" ? (
                      <form onSubmit={handleSaveCalendarDate} className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-slate-600">Titolo / Nome Evento *</label>
                          <input
                            type="text"
                            required
                            id="calendar-input-titolo"
                            placeholder="es. Lezioni Regolari, Vacanze di Pasqua"
                            value={calendarForm.titolo}
                            onChange={(e) => setCalendarForm({ ...calendarForm, titolo: e.target.value })}
                            className="bg-white border border-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-bsmt-red transition text-slate-800"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-slate-600">Periodo / Data / Orario *</label>
                          <input
                            type="text"
                            required
                            id="calendar-input-periodo"
                            placeholder="es. 14 Settembre 2026 — 31 Maggio 2027"
                            value={calendarForm.periodo}
                            onChange={(e) => setCalendarForm({ ...calendarForm, periodo: e.target.value })}
                            className="bg-white border border-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-bsmt-red transition text-slate-800"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-slate-600">Nota / Descrizione Aggiuntiva</label>
                          <input
                            type="text"
                            id="calendar-input-nota"
                            placeholder="es. Sospensione lezioni regolari, durata 26 settimane"
                            value={calendarForm.nota}
                            onChange={(e) => setCalendarForm({ ...calendarForm, nota: e.target.value })}
                            className="bg-white border border-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-bsmt-red transition text-slate-800"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-slate-600">Tipologia Posizionamento</label>
                          <select
                            id="calendar-select-tipo"
                            value={calendarForm.tipo}
                            onChange={(e) => setCalendarForm({ ...calendarForm, tipo: e.target.value as any })}
                            className="bg-white border border-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-bsmt-red transition text-slate-800"
                          >
                            <option value="chiave">Data Chiave (Ciclo Accademico)</option>
                            <option value="vacanza">Vacanza (Chiusura Sede)</option>
                            <option value="stop">Sospensione Didattica (No Lezioni)</option>
                          </select>
                        </div>

                        <div className="mt-4 pt-4 border-t border-slate-100 flex gap-2 justify-end">
                          <button
                            type="button"
                            id="btn-cancel-calendar-date"
                            onClick={() => setIsCalendarModalOpen(false)}
                            className="px-4 py-2 border border-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-50 transition text-slate-600"
                          >
                            Annulla
                          </button>
                          <button
                            type="submit"
                            id="btn-submit-calendar-date"
                            className="px-4 py-2 bg-bsmt-red text-white text-xs font-semibold rounded-lg hover:bg-bsmt-red-hover transition shadow-sm"
                          >
                            {calendarModalMode === "edit" ? "Salva Modifiche" : "Aggiungi Data"}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form onSubmit={handleSaveCalendarAnnouncement} className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-slate-600">Titolo Avviso *</label>
                          <input
                            type="text"
                            required
                            id="calendar-ann-input-titolo"
                            placeholder="es. Spostamento lezioni di canto"
                            value={calendarAnnForm.titolo}
                            onChange={(e) => setCalendarAnnForm({ ...calendarAnnForm, titolo: e.target.value })}
                            className="bg-white border border-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-bsmt-red transition text-slate-800"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-slate-600">Contenuto *</label>
                          <textarea
                            required
                            rows={3}
                            id="calendar-ann-input-contenuto"
                            placeholder="Scrivi il contenuto dettagliato dell'avviso..."
                            value={calendarAnnForm.contenuto}
                            onChange={(e) => setCalendarAnnForm({ ...calendarAnnForm, contenuto: e.target.value })}
                            className="bg-white border border-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-bsmt-red transition resize-none text-slate-800"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="flex flex-col gap-1">
                            <label className="text-xs font-semibold text-slate-600">Categoria</label>
                            <select
                              id="calendar-ann-select-categoria"
                              value={calendarAnnForm.categoria}
                              onChange={(e) => setCalendarAnnForm({ ...calendarAnnForm, categoria: e.target.value })}
                              className="bg-white border border-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-bsmt-red transition text-slate-800"
                            >
                              {CATEGORY_FILTERS.filter(f => f !== "Tutti").map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-2 pt-6">
                            <input
                              type="checkbox"
                              id="calendar-ann-input-urgente"
                              checked={calendarAnnForm.urgente}
                              onChange={(e) => setCalendarAnnForm({ ...calendarAnnForm, urgente: e.target.checked })}
                              className="w-4 h-4 text-bsmt-red border-slate-300 rounded focus:ring-bsmt-red"
                            />
                            <label htmlFor="calendar-ann-input-urgente" className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5 text-bsmt-red animate-pulse" />
                              <span>Contrassegna come Urgente</span>
                            </label>
                          </div>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-slate-600">Destinatari (Seleziona le Classi/Ruoli)</label>
                          <div className="grid grid-cols-3 gap-2 mt-1">
                            {WHITELIST_CATEGORIES.map(dest => {
                              const isChecked = calendarAnnDest.includes(dest);
                              return (
                                <button
                                  type="button"
                                  key={dest}
                                  id={`btn-select-dest-${dest}`}
                                  onClick={() => {
                                    if (isChecked) {
                                      setCalendarAnnDest(calendarAnnDest.filter(d => d !== dest));
                                    } else {
                                      setCalendarAnnDest([...calendarAnnDest, dest]);
                                    }
                                  }}
                                  className={`px-2 py-1 text-[11px] font-medium rounded-md border transition flex items-center justify-between ${
                                    isChecked
                                      ? "bg-red-50 text-bsmt-red border-red-200 font-bold"
                                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                  }`}
                                >
                                  <span>{dest}</span>
                                  {isChecked && <Check className="w-3 h-3 text-bsmt-red" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="mt-4 pt-4 border-t border-slate-100 flex gap-2 justify-end">
                          <button
                            type="button"
                            id="btn-cancel-calendar-announcement"
                            onClick={() => setIsCalendarModalOpen(false)}
                            className="px-4 py-2 border border-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-50 transition text-slate-600"
                          >
                            Annulla
                          </button>
                          <button
                            type="submit"
                            id="btn-submit-calendar-announcement"
                            className="px-4 py-2 bg-bsmt-red text-white text-xs font-semibold rounded-lg hover:bg-bsmt-red-hover transition shadow-sm"
                          >
                            Pubblica Avviso
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* SUPABASE & GITHUB SYNC MODAL */}
          <AnimatePresence>
            {showSupabaseModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  id="supabase-status-modal"
                  className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
                >
                  {/* Modal Header */}
                  <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200">
                        <Database className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-800 text-base">
                          Stato Supabase Cloud & Sincronizzazione GitHub
                        </h3>
                        <p className="text-xs text-slate-500">
                          Diagnostica della persistenza dati e gestione del repository
                        </p>
                      </div>
                    </div>
                    <button
                      id="btn-close-supabase-modal"
                      onClick={() => setShowSupabaseModal(false)}
                      className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Modal Body */}
                  <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs leading-relaxed text-slate-600">
                    
                    {/* Database Status Alert */}
                    <div className="space-y-2">
                      <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                        <Database className="w-4 h-4 text-bsmt-red" />
                        1. Stato del Database (Persistenza)
                      </h4>

                      {supabaseStatus?.connected ? (
                        <div className="space-y-3">
                          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-start gap-2.5">
                            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                            <div className="flex-1">
                              <div className="flex items-center justify-between flex-wrap gap-2">
                                <p className="font-semibold text-emerald-900">Supabase Cloud è Connesso e Operativo!</p>
                                <a
                                  href="https://supabase.com/dashboard/project/biqkfvbzpxuulseqelcn/editor"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 underline"
                                >
                                  Apri Table Editor su Supabase <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                              <p className="text-[11px] mt-0.5 text-emerald-700">
                                Database ID: <span className="font-mono font-medium">biqkfvbzpxuulseqelcn</span>. Le 5 tabelle didattiche sono collegate con successo.
                              </p>
                            </div>
                          </div>

                          {/* Live Table Counts */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-center">
                              <span className="block text-slate-400 text-[10px] uppercase font-bold tracking-wider">Avvisi Cloud</span>
                              <span className="text-base font-extrabold text-slate-800">{announcements.length}</span>
                            </div>
                            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-center">
                              <span className="block text-slate-400 text-[10px] uppercase font-bold tracking-wider">Whitelist</span>
                              <span className="text-base font-extrabold text-slate-800">{whitelist.length}</span>
                            </div>
                            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-center">
                              <span className="block text-slate-400 text-[10px] uppercase font-bold tracking-wider">Messaggi</span>
                              <span className="text-base font-extrabold text-slate-800">{messages.length}</span>
                            </div>
                            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-center">
                              <span className="block text-slate-400 text-[10px] uppercase font-bold tracking-wider">Date Chiave</span>
                              <span className="text-base font-extrabold text-slate-800">{calendar.dateChiave?.length || 0}</span>
                            </div>
                          </div>

                          {/* Quick Manual Sync Button */}
                          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg">
                            <div>
                              <p className="font-semibold text-slate-800 text-[11px]">Vuoi forzare un salvataggio manuale di tutti i dati?</p>
                              <p className="text-[10px] text-slate-500">Invia e consolida tutti gli avvisi, whitelist e calendario direttamente su Supabase.</p>
                            </div>
                            <button
                              id="btn-sync-all-supabase-body"
                              onClick={handleForceSyncSupabase}
                              disabled={isSyncingSupabase}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                            >
                              {isSyncingSupabase ? (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  <span>Sincronizzazione...</span>
                                </>
                              ) : (
                                <>
                                  <Database className="w-3.5 h-3.5" />
                                  <span>Sincronizza Ora</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      ) : supabaseStatus?.configured ? (
                        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 flex items-start gap-2.5">
                          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-semibold text-amber-950">Credenziali Configurate, ma Tabelle Mancanti su Supabase</p>
                            <p className="text-[11px] mt-1 text-amber-800">
                              L&apos;URL e la chiave Supabase sono stati inseriti correttamente, ma nel tuo database non sono ancora state create le tabelle necessarie.
                            </p>
                            {supabaseStatus?.errorDetail && (
                              <p className="text-[11px] font-mono mt-1 bg-amber-100/70 p-1.5 rounded text-amber-900">
                                Diagnostica: {supabaseStatus.errorDetail}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="p-3.5 bg-slate-100 border border-slate-200 rounded-lg text-slate-700 flex items-start gap-2.5">
                          <Info className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-semibold text-slate-800">Modalità Locale Attiva</p>
                            <p className="text-[11px] mt-0.5 text-slate-600">
                              L&apos;applicazione sta salvando i dati nella memoria del server locale. Per collegare Supabase, inserisci SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nelle variabili d&apos;ambiente.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* How to activate Supabase Tables */}
                    {!supabaseStatus?.connected && (
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                            Come creare le tabelle su Supabase in 30 secondi:
                          </span>
                          <a 
                            href="https://supabase.com/dashboard" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-bsmt-red hover:underline flex items-center gap-1 font-semibold text-[11px]"
                          >
                            Apri Supabase Dashboard <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>

                        <ol className="list-decimal list-inside space-y-1 text-slate-600 text-[11px]">
                          <li>Accedi alla tua dashboard su Supabase e seleziona il tuo progetto.</li>
                          <li>Clicca su <strong className="text-slate-800">SQL Editor</strong> nella barra laterale sinistra.</li>
                          <li>Incolla lo script sottostante e clicca sul pulsante verde <strong className="text-emerald-700">RUN</strong> in basso a destra.</li>
                        </ol>

                        {/* SQL Copy Box */}
                        <div className="relative">
                          <div className="bg-slate-900 text-slate-200 font-mono text-[10px] p-3 rounded-lg max-h-36 overflow-y-auto leading-relaxed border border-slate-800">
                            {BSMT_SUPABASE_SQL}
                          </div>
                          <button
                            id="btn-copy-supabase-sql"
                            onClick={() => {
                              navigator.clipboard.writeText(BSMT_SUPABASE_SQL);
                              setCopiedSql(true);
                              setTimeout(() => setCopiedSql(false), 3000);
                            }}
                            className="absolute top-2 right-2 px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded text-[11px] font-medium flex items-center gap-1.5 transition cursor-pointer backdrop-blur-xs"
                          >
                            {copiedSql ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-emerald-300">Copiato!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copia Script SQL</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* GitHub Explanation */}
                    <div className="space-y-2 pt-2 border-t border-slate-200">
                      <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-bsmt-red" />
                        2. Perché non hai file da sincronizzare su GitHub?
                      </h4>
                      <p className="text-slate-600">
                        Google AI Studio lavora in un ambiente container isolato. Le modifiche scritte in questa chat <strong>non vengono inviate automaticamente via push</strong> al tuo account personale GitHub finché non effettui l&apos;esportazione.
                      </p>
                      <div className="bg-blue-50/70 border border-blue-200 p-3 rounded-lg text-blue-950 text-[11px] space-y-1.5">
                        <p className="font-semibold text-blue-900">Per aggiornare il tuo repository GitHub:</p>
                        <ul className="list-disc list-inside space-y-0.5 text-blue-800">
                          <li>In alto a destra nell&apos;interfaccia di AI Studio, clicca sul menu / impostazioni.</li>
                          <li>Scegli <strong>Export to GitHub</strong> per inviare tutti i file aggiornati al tuo branch.</li>
                          <li>Oppure scegli <strong>Download ZIP</strong> per scaricare l&apos;intero codice sorgente aggiornato.</li>
                        </ul>
                      </div>
                    </div>

                  </div>

                  {/* Modal Footer */}
                  <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
                    <button
                      id="btn-recheck-supabase"
                      onClick={() => {
                        loadData();
                        showToast("Verifica stato database in corso...", "info");
                      }}
                      className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Verifica Connessione Adesso
                    </button>
                    <button
                      id="btn-close-supabase-modal-footer"
                      onClick={() => setShowSupabaseModal(false)}
                      className="px-4 py-2 bg-bsmt-red hover:bg-bsmt-red-hover text-white text-xs font-semibold rounded-lg transition cursor-pointer"
                    >
                      Chiudi
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

        </div>

      </main>

      {/* Visual Footer */}
      <footer className="bg-slate-900 text-slate-400 py-6 border-t border-slate-800 mt-auto" id="bsmt-footer">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-sans text-sm font-bold text-slate-200">BSMT</span>
            <span className="text-slate-700">|</span>
            <span>email. info@bsmt.it - tel. 0513140192</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
