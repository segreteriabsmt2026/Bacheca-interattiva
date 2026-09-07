# BSMT Coordinatore Didattico Virtuale

Piattaforma di coordinamento didattico, gestione avvisi e comunicazione interna per la **Bernstein School of Musical Theater (BSMT)** di Bologna.

---

## 1. Configurazione Supabase (Database Permanente)

Per abilitare il database cloud permanente e consentire la sincronizzazione istantanea di avvisi, chat, whitelist e calendario:

1. Accedi alla tua dashboard su [Supabase](https://supabase.com/dashboard).
2. Seleziona il tuo progetto.
3. Clicca su **SQL Editor** nella barra laterale sinistra.
4. Apri il file `supabase_schema.sql` presente in questo repository, copia l'intero contenuto, incollalo nell'editor SQL di Supabase e premi **RUN**.
5. Le 5 tabelle necessarie (`whitelist_entries`, `announcements`, `chat_messages`, `detected_modifications`, `calendar_date_chiave`) verranno create e popolate istantaneamente.

---

## 2. Sincronizzazione con GitHub

Se stai lavorando nell'ambiente Google AI Studio:

1. Le modifiche effettuate nella chat dell'AI vengono salvate direttamente nel contenitore dell'applicazione.
2. Per aggiornare il tuo repository GitHub personale:
   - Clicca sull'icona delle impostazioni / menu in alto a destra in Google AI Studio.
   - Seleziona **Export to GitHub** (oppure **Download ZIP** per un archivio locale).
   - In alternativa, se utilizzi il terminale git collegato a un tuo remote:
     ```bash
     git push origin main
     ```

---

## 3. Variabili d'Ambiente (.env)

Il progetto supporta le seguenti variabili:

* `SUPABASE_URL`: URL del progetto Supabase (es. `https://xxxx.supabase.co`)
* `SUPABASE_SERVICE_ROLE_KEY`: Chiave Service Role di Supabase per le operazioni server-side.
* `VITE_SUPABASE_URL`: URL pubblico Supabase per il frontend.
* `VITE_SUPABASE_ANON_KEY`: Chiave Anon pubblica Supabase.
* `GEMINI_API_KEY`: *(Opzionale)* Chiave API di Google Gemini per il motore AI avanzato. In sua assenza, l'applicazione utilizza il motore di fallback locale integrato.
