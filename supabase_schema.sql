-- ==========================================================
-- BSMT Coordinatore Didattico Virtuale - Supabase Schema
-- ==========================================================
-- ISTRUZIONI:
-- 1. Apri la tua Dashboard su Supabase (https://supabase.com/dashboard)
-- 2. Seleziona il tuo progetto
-- 3. Clicca su "SQL Editor" nel menu a sinistra
-- 4. Incolla questo script completo e premi "RUN"
-- ==========================================================

-- 1. Tabella: whitelist_entries
CREATE TABLE IF NOT EXISTS public.whitelist_entries (
  email TEXT PRIMARY KEY,
  can_chat BOOLEAN NOT NULL DEFAULT true,
  categoria TEXT NOT NULL DEFAULT '1°A',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabella: announcements
CREATE TABLE IF NOT EXISTS public.announcements (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  titolo TEXT NOT NULL,
  contenuto TEXT NOT NULL,
  destinatari TEXT NOT NULL DEFAULT 'Tutti',
  autore TEXT NOT NULL DEFAULT 'Segreteria',
  urgente BOOLEAN NOT NULL DEFAULT false,
  categoria TEXT NOT NULL DEFAULT 'Generale',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabella: chat_messages
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id TEXT PRIMARY KEY,
  mittente TEXT NOT NULL,
  nome TEXT NOT NULL,
  ruolo TEXT NOT NULL DEFAULT 'Allievo',
  orario TEXT NOT NULL,
  testo TEXT NOT NULL,
  approvato BOOLEAN NOT NULL DEFAULT true,
  motivo_rejection TEXT DEFAULT '',
  canale TEXT NOT NULL DEFAULT 'Segreteria',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabella: detected_modifications
CREATE TABLE IF NOT EXISTS public.detected_modifications (
  id TEXT PRIMARY KEY,
  data_rilevamento TEXT NOT NULL,
  docente TEXT NOT NULL,
  materia TEXT NOT NULL,
  data_ora_vecchia TEXT NOT NULL,
  data_ora_nuova TEXT NOT NULL,
  aula TEXT NOT NULL,
  messaggio_originale TEXT NOT NULL,
  applicata BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabella: calendar_date_chiave
CREATE TABLE IF NOT EXISTS public.calendar_date_chiave (
  id TEXT PRIMARY KEY,
  titolo TEXT NOT NULL,
  periodo TEXT NOT NULL,
  nota TEXT DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'chiave',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================================
-- Politiche di Sicurezza (Row Level Security - RLS)
-- Permettono la lettura e scrittura tramite API key (Anon e Service Role)
-- ==========================================================

ALTER TABLE public.whitelist_entries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access on whitelist_entries" ON public.whitelist_entries;
CREATE POLICY "Allow full access on whitelist_entries" ON public.whitelist_entries FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access on announcements" ON public.announcements;
CREATE POLICY "Allow full access on announcements" ON public.announcements FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access on chat_messages" ON public.chat_messages;
CREATE POLICY "Allow full access on chat_messages" ON public.chat_messages FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.detected_modifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access on detected_modifications" ON public.detected_modifications;
CREATE POLICY "Allow full access on detected_modifications" ON public.detected_modifications FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.calendar_date_chiave ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access on calendar_date_chiave" ON public.calendar_date_chiave;
CREATE POLICY "Allow full access on calendar_date_chiave" ON public.calendar_date_chiave FOR ALL USING (true) WITH CHECK (true);

-- ==========================================================
-- Dati Iniziali Predefiniti (Seed Data)
-- ==========================================================

INSERT INTO public.whitelist_entries (email, can_chat, categoria)
VALUES
  ('direzione@bsmt.it', true, 'Segreteria'),
  ('segreteria@bsmt.it', true, 'Segreteria'),
  ('mario.rossi@bsmt.it', true, 'Docente'),
  ('elena.bianchi@bsmt.it', true, 'Docente'),
  ('docente.danza@bsmt.it', true, 'Docente'),
  ('studente.musical@bsmt.it', true, '1°A'),
  ('francesca.neri@bsmt.it', true, '2°A'),
  ('marco.verdi@bsmt.it', true, '1°A')
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.announcements (id, data, titolo, contenuto, destinatari, autore, urgente, categoria)
VALUES
  ('ann_1', '14/07/2026', 'Regola Pausa Pranzo', 'Si ricorda a tutti gli allievi che la pausa pranzo di almeno 50 minuti è obbligatoria. È fondamentale garantire il riposo tra le sessioni di danza mattutine e pomeridiane.', 'Tutti gli Allievi', 'Segreteria Didattica', false, 'Generale'),
  ('ann_2', '12/07/2026', 'Restrizione Aula 4 (Tip Tap)', 'L''Aula 4 dispone di una pavimentazione specifica per il Tip Tap. È severamente vietato svolgere lezioni di danza classica in quest''aula per preservare le scarpe e il pavimento, e viceversa.', 'Docenti e Allievi', 'Coordinamento Artistico', true, 'Aule'),
  ('ann_3', '10/07/2026', 'Inizio Anno Accademico 2026/2027', 'Le lezioni per il nuovo anno accademico inizieranno ufficialmente Lunedì 14 Settembre 2026. Gli orari delle singole classi verranno pubblicati nei primi giorni di settembre.', 'Tutti', 'Direzione BSMT', false, 'Didattica'),
  ('ann_4', '18/07/2026', 'Audizioni Spettacolo di Fine Anno', 'Sono aperte le iscrizioni alle audizioni per i ruoli principali dello spettacolo e produzione di fine anno. Preparare due brani cantati a scelta ed un monologo brillante.', 'Allievi del 2° e 3° Anno', 'Ufficio Produzioni BSMT', true, 'Spettacoli e Produzioni'),
  ('ann_5', '17/07/2026', 'Incontro conoscitivo BSMT Singers', 'Tutti i membri del coro dei BSMT Singers, e coloro interessati a farne parte, sono convocati per l''incontro preliminare con il Direttore Musicale per definire il repertorio pop/jazz di quest''anno.', 'BSMT Singers e Interessati', 'Coordinatore Coro', false, 'BSMT Singers'),
  ('ann_6', '16/07/2026', 'Masterclass di Recitazione con Ospite Internazionale', 'Siamo orgogliosi di ospitare una masterclass esclusiva con un performer d''eccezione proveniente direttamente dal West End di Londra. Dettagli iscrizioni e costi in segreteria.', 'Tutti (Allievi e Docenti)', 'Ufficio Eventi BSMT', false, 'Attività extra ed eventi')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.calendar_date_chiave (id, titolo, periodo, nota, tipo)
VALUES
  ('kc_1', 'Lezioni Regolari', '14 Settembre 2026 — 31 Maggio 2027', 'Durata lezioni: 26 settimane totali', 'chiave'),
  ('kc_2', 'Orario Apertura Sede', 'Lunedì — Sabato | 08:30 — 20:00', 'Pausa pranzo obbligatoria studenti: 50 min/1 ora', 'chiave'),
  ('kc_3', 'Sessione d''Esame', '27 Aprile 2027 — 07 Maggio 2027', 'Verifiche finali pratiche e teoriche', 'chiave'),
  ('kc_4', 'Prove & Spettacolo Finale', '10 Maggio 2027 — 27 Giugno 2027', 'Periodo interamente dedicato all''allestimento', 'chiave'),
  ('kc_5', '🎄 Vacanze di Natale', '23 Dicembre 2026 — 07 Gennaio 2027', 'Istituti e aule chiuse per festività', 'vacanza'),
  ('kc_6', '🐣 Vacanze di Pasqua', '25 Marzo 2027 — 31 Marzo 2027', 'Istituti e aule chiuse', 'vacanza'),
  ('kc_7', 'Stop Didattico Autunnale', '25 Ottobre 2026 — 30 Ottobre 2026', 'Sospensione lezioni regolari', 'stop'),
  ('kc_8', 'Stop Didattico Invernale', '15 Febbraio 2027 — 20 Febbraio 2027', 'Sospensione lezioni regolari', 'stop')
ON CONFLICT (id) DO NOTHING;
