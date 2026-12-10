# README FACILE — cosa abbiamo fatto in questa sessione

Spiegazione semplice, passo passo, di **tutto** il lavoro dall'inizio alla fine.
Niente parole difficili: se serve un termine tecnico, lo spiego subito dopo.

---

## 1. Da dove siamo partiti

Il progetto si chiamava **“Equine Calm”**: un programma che genera musica con
l'intelligenza artificiale (tramite Google Lyria) per le scuderie.

Diceva cose come:

- “musica lenta a 56 BPM” (battiti al minuto),
- “note pentatoniche” (una scala musicale semplice e dolce),
- “rilassa e calma i cavalli”, “effetto parasimpatico” (cioè: calma il sistema nervoso).

La tua richiesta iniziale è stata:

> “Esamina tutto il progetto, parti dall'analisi scientifica degli effetti
> dell'audio sui cavalli, approfondisci la ricerca e crea un rapporto da dottorato.
> Poi suggerisci modifiche. Prima crea uno sciame di agenti per organizzare tutto
> e fermati per la mia approvazione.”

Quindi prima ho organizzato, ho chiesto approvazione, **poi** ho lavorato.
Nessun codice è stato cambiato senza il tuo via libera.

---

## 2. Lo “sciame di agenti” (5 aiutanti in parallelo)

Ho lanciato 5 agenti che hanno lavorato in parallelo, ognuno su un pezzo diverso:

1. **Revisore del codice** — ha letto tutto il programma e ha trovato dove sono
   scritte le promesse (56 BPM, pentatonico, “sicuro per cavalli” ecc.).
2. **Esperto di scienza sui cavalli** — ha cercato negli studi veri:
   come sentono i cavalli, cosa succede quando ascoltano musica o rumori.
3. **Esperto di audio/sicurezza** — ha controllato i filtri e i limiti del suono:
   volumi, picchi improvvisi, rimbombo, ecc.
4. **Esperto di esperimenti** — ha progettato come si potrebbe studiare la cosa
   su cavalli veri (misure, tempi, etica, sicurezza animale).
5. **Esperto di prodotto** — ha criticato l'interfaccia: troppi pulsanti,
   pensata per un musicista, non per chi lavora in scuderia con i guanti.

Tu hai corretto il percorso (7 domande, risposte tue):

- **Concept scelto: A — solo “Studio”** (strumento per musicisti, nessuna promessa di cura).
- **Rapporto completo da dottorato**, non un riassunto.
- **Audio “congelato”** (file fissi) per qualsiasi prova scientifica futura.
- **Extra:** acustica della scuderia + misure di volume (SPL) da includere.

---

## 3. Cosa ha scoperto l'analisi scientifica

### Sul cavallo (scienza vera, da articoli)

- Il cavallo sente all'incirca da **50 Hz a 33.000 Hz**: sente **meno in basso**
  dei bassi profondi rispetto all'uomo, ma **molto di più in alto**.
  (1 Hz è un'unità di frequenza del suono: più è alto il numero, più il suono è acuto.)
- **Non localizza bene i suoni**: sbaglia posizione di circa 22 gradi.
  Quindi “stereo preciso” o “piazza la cassa a sinistra/hemi… calma” non ha base.
- **I suoni improvvisi e quelli che non conosce lo mettono in allarme**:
  alza la testa, orecchie dritte, cuore più veloce. Questo è consolidato.
- Il rumore continuo tipo traffico (54–71 decibel) **riduce il tempo che passa
  mangiando e aumenta vigilanza e battito** in pochi giorni.
- La musica a volume alto (**80 decibel**) **aumenta** il battito nei primi minuti:
  “musica = sempre calma” è falso.

### Sulla musica per cavalli (studi esistenti)

- Alcuni studi piccoli dicono che la musica “classica/tranquilla” è un po' meno
  stressante del silenzio o del rumore — ma sono pochi cavalli, senza controlli
  veri (cassa spenta finta, osservatori ciechi), quindi **prove deboli**.
- Lo studio più serio sul **tempo (BPM)** (Oliveira 2024) **non ha trovato differenze**
  tra tempi lenti e medi. Il numero **56 BPM non è speciale per i cavalli**:
  è un numero da cuore umano a riposo. Il cavallo a riposo ha circa 28–44 battiti/min.
- **Nessuno studio** prova che la scala pentatonica, l'arpa, il violoncello o il
  pianofeltro calmino i cavalli più di altri suoni.
- **Nessuna prova** che la musica faccia “entrare in modalità parasimpatica”
  (calma del sistema nervoso) misurata bene, né che i cavalli sincronizzino
  il respiro con un ritmo esterno (il “respiro guidato” del programma
  resta un'idea umana senza prove sui cavalli).

**In breve:** evitare suoni forti e improvvisi è sensato.
Ma “56 BPM pentatonico = cavallo calmo” **non è dimostrato**.

### Cosa c'era di sbagliato nel programma (codice)

- **56 BPM non veniva davvero usato:** sotto 60 BPM il programma mandava “60”
  al generatore e sperava che il testo del prompt (“mezzo tempo”) facesse il resto.
  Il tempo reale del suono non veniva mai misurato.
- **Pentatonico solo a parole:** il vero accordo/scala inviato al generatore era
  “Do maggiore / La minore”. Le note pentatoniche vere esistevano solo in un
  tastierino separato (oscillatori), non nella musica generata.
- **Nessun controllo del volume reale:** niente misurazione in decibel all'orecchio,
  niente volume principale nell'app. Il volume dipendeva solo dal telefono/PC.
- **“Limiter” che non limita:** un compressore con attacco lento (15–45 millisecondi)
  lascia passare i picchi veloci; niente tetto massimo vero.
- **Stop brutale:** fermare il programma tagliava il suono senza dissolvenza.
- **Misuratore sbagliato:** guardava il suono *prima* dei filtri, non quello che si sente davvero.
- **Filtro “anti-transiente” che non è un anti-transiente:** un semplice filtro
  passa-basso (taglia gli acuti) non ferma gli attacchi improvvisi.
- **Rimbombo inventato:** il “riverbero da stalla” era rumore filtrato casuale,
  non una stalla vera misurata.
- **Respiro guidato confuso:** i numeri “4-2-6” erano battiti, non secondi:
  a 56 BPM un ciclo dura ~12,9 secondi (~4,7 respiri/min), cioè un ritmo da
  respirazione lenta umana. Per i cavalli (8–16 respiri/min) non c'è giustificazione.
- **Nessun registro degli esperimenti:** nessun ID cavallo, date solo come orario
  locale, log che sparivano ricaricando la pagina, nessun file audio salvato.
- **Codice vecchio rimasto:** nomi “Abyssal Motion”, documenti techno
  (cassa, sub-basso, drop — il contrario di “niente percussioni”) ancora nel progetto.
- **Zero test automatici.**

---

## 4. Il rapporto da dottorato (PhD report)

Ho creato **`docs/PHD_REPORT_Equine_Audio_Studio.md`** — il documento completo:

- Riassunto di tutto: codice + scienza sui cavalli + sicurezza audio.
- Tabella “promessa per promessa”: cosa è **provato / suggerito / inventato**.
- 7 pacchetti di ricerca futuri (WP1–WP7), ad esempio:
  - WP1: misurare bene l'udito dei cavalli (anche età/razza/molti sordi anziani);
  - WP2: misurare le stalle vere (rimbombo, rumori di fondo, dove mettere la cassa);
  - WP3: esperimento vero — stesso cavallo prova silenzio finto, musica, rumore
    rosa, in ordine casuale; osservatori non sanno cosa sta suonando;
  - WP4: provare separatamente tempo, scala e “aria” del respiro;
  - WP6: provare se il respiro del cavallo segue davvero il ritmo esterno.
- Disegno consigliato: ogni cavallo è “se stesso come controllo”,
  misura principale = variabilità del battito cardiaco (RMSSD, un segno di calma),
  più video osservato da persone che non sanno quale suono è in corso.
- Numeri onesti: prima un **pilota con 12–16 cavalli**, poi servono ~32–40.
- Etica: veterinario responsabile, criteri per fermare subito se il cavallo
  è in stress, il cavallo deve potersi allontanare dalla cassa, logo di volume prudente.
- Bibliografia con “semafori” di verifica: cosa ho letto davvero ([V]),
  cosa ho solo visto il titolo ([B]), cosa è di seconda mano ([S]).

E il piano modifiche separato: **`docs/MODIFICATION_PLAN_Studio_Frozen.md`**
(5 livelli: parole → sicurezza → audio congelato → registro studi → pulizia codice).

---

## 5. Le modifiche al programma, livello per livello

### Livello 0 — Parole oneste (copy)
- Nuovo nome in tutto il progetto: **Abyssal Motion** (pacchetto, titolo, interfaccia).
- Tolte tutte le frasi tipo “calma parasimpatica”, “terapia del suono”, “sicuro per cavalli”,
  “locked”, “bodywork/myofascial”.
- Preset rinominati in modo musicale, non medico:
  `Sparse Strings`, `Warm Interplay`, `Low Density`, `Timber Twilight`, `Sustained Bed`.
- Scritte ovunque le due righe di verità su tempo/scala
  (“il generatore riceve ≥60 BPM; tempo reale non misurato”,
  “pentatonico è solo un suggerimento nel testo”).
- Avviso cavalli in README e nell'interfaccia:
  “effetti non valutati, non è una terapia veterinaria; se usato vicino a un cavallo:
  volume basso, cassa fuori portata, animale libero di allontanarsi, ferma se vedi stress”.
- Documenti vecchi marcati “storico” (non cancellati): manuale JanB, `esayON.md`, ecc.

### Livello 1 — Sicurezza del suono
- **Un'unica tabella dei parametri** (`utils/Safety.ts`): valori e min/max usati da
  interfaccia, motore audio e server. Prima erano diversi ovunque.
- **Tetto digitale anti-picchi:** ogni pezzo di audio generato passa un limiter
  con “guardare avanti” (lookahead) a −1 dB: taglia i picchi *prima* che arrivino.
  Attenzione: è un tetto digitale, **non** un limite di volume in stalla.
- **Dissolvenze:** stop con fade-out (niente “click”), pausa pulita,
  pezzi incollati con 10 ms di sovrapposizione per togliere i clic tra un blocco e l'altro.
- **Se l'audio arriva in ritardo (underrun)**: prima il pezzo veniva buttato e
  c'erano 2,2 secondi di silenzio; ora riparte subito con dissolvenza e lo registra.
- **Volume principale** nell'app (prima mancava), salvato tra una visita e l'altra.
- **Misuratore dopo i filtri** (vede ciò che si sente davvero), più statistiche limiter.
- **Calibrazione:** pulsante “tono di riferimento 1 kHz” + inserisci la misura
  del fonometro a 1 metro; resta salvata come riferimento.
  **Nessun volume automatico inventato** finché un veterinario non fissa un obiettivo.
- **Bug di avvio corretti:** valori EQ all'avvio = valori mostrati;
  guadagni del riverbero allineati (prima cambiavano al primo movimento).

### Livello 2 — Audio “congelato” (per studi veri)
- Pulsante **“Freeze current output”**: registra 30 o 60 secondi e scarica:
  - un file **WAV** (audio vero),
  - un file **manifest.json** con “impronta digitale” **SHA-256**
    (una specie di impronta unica del file: se cambia 1 byte, l'impronta cambia),
    impostazioni usate, volume al momento della registrazione,
    e la scritta “tempo/scala **NON misurati**”.
- **Lettore bloccato:** carichi un WAV e lo ascolti con la stessa catena audio
  (limiter + volume). Finché suona il file congelato, il generatore live è bloccato:
  così non si mescolano le due cose.
- Il **rig di verifica** (vedi sotto) può analizzare qualsiasi WAV:
  picchi, volume medio, bande di frequenza, perfino “che nota è” (croma).

### Livello 3 — Registro per studi scientifici
- Pannello **Study Session Log**: ID cavallo inventato (pseudonimo, niente nomi privati),
  ID operatore, codice condizione (consigliati codici ciechi tipo `BLINDED-A`).
- Ogni evento viene salvato con **data/ora ISO + tempo interno crescente**:
  play/stop, preset, ogni manopola (con scritto se è arrivata da MIDI, mouse, rotella, tastiera),
  testi dei prompt, respiro, timer, volume, freeze/play con impronta, note di osservazione.
- I dati vanno al server in file **JSONL** (una riga per evento) in `data/study-logs/`
  (cartella ignorata da git). Se il server non risponde, gli eventi restano in attesa nel browser.
- **Sync marker:** schermo bianco lampeggiante + suono: serve a sincronizzare
  video, sensore cuore e fonometro entro 1 secondo.
- **Importa log del fonometro:** salva riassunto + impronta del file.
- **Esporta JSON/CSV** con un clic (prima il pulsante download esisteva ma era scollegato).
- Durante una sessione di studio: **AI che riscrive i prompt e “semi” sono bloccati**
  e il tentativo viene registrato come deviazione. Così lo stimolo resta pulito.
- L'audio “renderizzato” della sessione = il freeze fatto durante la sessione (impronta nel registro).

### Livello 4 — Pulizia e salute del codice
- **Throttle con coda (trailing):** prima l'ultimo movimento di una manopola poteva
  essere perso; ora arriva sempre.
- **Tutti i blocchi audio vengono suonati in ordine** (prima solo il primo di ogni
  messaggio; gli altri sparivano). Gli errori di decodifica ora si vedono nei log.
- **Codice morto in quarantena:** vecchi componenti mai usati spostati in `legacy/components/`.
- Rimossi ascoltatori di eventi senza pulsanti (codice fantasma), tipi vecchi inutilizzati,
  funzioni mai chiamate.
- **Dettagli eventi tipizzati** per i percorsi principali (meno errori silenziosi).
- **Server più sicuro:** token opzionale (`STUDY_TOKEN`) per API e WebSocket,
  limiti di richieste per IP (anti-abuso), endpoint **`/api/health`** che dichiara
  i nomi esatti dei modelli usati.
- **Un comando solo per tutto:** `npm run ci` = controlli + test + build.

---

## 6. Il “rig di verifica” (il collaudatore automatico)

Cartella `scripts/verification-rig/`, comando: `npm run verify:rig` (o `npm test`).

È un programma di prova che **non sente nulla e non usa cavalli**: lavora sui file.

Controlla:

1. Che le formule audio nel codice (`utils/Safety.ts`) diano i numeri giusti
   (es. compressore a 0,85: soglia −29,3 dB, attacco 19,5 ms…).
2. Che il limiter funzioni davvero: un segnale costante troppo forte viene
   portato al tetto −1 dB; un salto da silenzio a forte viene frenato *prima*.
3. Che i segnali di prova (note da 30 Hz, 50 Hz, 1 kHz, 6 kHz, rumori,
   scoppi con salite da 1/5/20/50 ms…) vengano analizzati bene.
4. Che il codificatore WAV “congelato” scriva file corretti e che l'impronta SHA-256 torni.
5. Che il registro studi salvi eventi in ordine e li esporti in JSON/CSV.
6. Che il throttle tenga l'ultimo valore.
7. Che **non restino frasi vietate** (“parasympathetic rest”, “equine-safe”…) nel codice vero.
8. Fatti statici: tetto presente, volume presente, taratura presente, stop con fade,
   misuratore post-filtri, unico elenco parametri, gate anti-voce sul server, ecc.

Genera il rapporto in `docs/VERIFICATION_RIG_REPORT.md`.
Ultimo esito: **PASS**.

**Telefono come cassa riproduttrice (WP2):** nel rig c'è una banda “presunta”
(180 Hz–8 kHz) per segnalare i contenuti che un telefono forse riproduce male
(es. 30 Hz = 100% sotto 70 Hz). È scritta in grande: **ipotesi da misurare**,
non un fatto. A un telefono mancano quasi sempre i bassi profondi:
quindi alcuni controlli (HPF basso, fondamenta del violoncello) potrebbero
essere quasi inaudibili. Da verificare con microfono + fonometro vero.

---

## 7. La prova nel browser (smoke test)

Guida completa in **`docs/BROWSER_SMOKE_GUIDE.md`** (sezioni A–F).

Fatta automaticamente nel tuo Chrome, con server locale:

- ✅ Titolo Abyssal Motion, preset nuovi, pannelli Frozen e Study presenti,
  slider volume principale e pulsanti calibrazione presenti,
  pulsante Export nei log presente.
- ✅ **Flusso studio completo**: sessione `SMOKE-001` avviata → marker di
  sincronizzazione → osservazione scritta → stop ed export.
  Il file JSONL sul server conteneva tutti i 7 tipi di evento attesi, in ordine.
- ⏳ **NON fatto (serve una persona):** ascoltare davvero Play (fade-in),
  misuratore che si muove col volume, stop morbido, freeze → verifica → replay bloccato,
  tono di calibrazione. Serve `GEMINI_API_KEY` nel server + orecchie umane.
  Non ho sparato suoni nel tuo browser senza che tu fossi presente.

---

## 8. GitHub: la branch `equinevolut`

- Branch creata: **`equinevolut`**
- Commit: `666ab6f` — *“Tier 0-4: Abyssal Motion rebrand, equine claims audit
  (PhD report), safety DSP, frozen audio, study logging, code health”*
  (41 file, ~3108 righe aggiunte, 352 tolte; i 5 componenti morti sono rinomine in `legacy/`).
- Push fatto su `origin` (repository `CarlSamma/equinsounds`), branch tracciata.
- Link per eventuale Pull Request:
  https://github.com/CarlSamma/equinsounds/pull/new/equinevolut

Prima del push ho rieseguito `npm run ci`: **tutto PASS** (controlli Tipi + collaudatore + build).

---

## 9. Cosa manca ancora (onestamente)

1. **Prova d'ascolto nel browser** (sezioni B/C/E della guida smoke):
   serve la chiave API e le tue orecchie. Se senti click, salti o rumori strani,
   annota “sezione B: stop click” ecc. e lo aggiusto.
2. **WP2 — misurare un telefono vero in una stalla vuota:**
   risposta della cassa, decibel a varie distanze e volumi del telefono,
   rimbombo della stalla. Poi un veterinario/acustico fissa un tetto di volume sensato.
3. **Nessuna prova con cavalli** è stata fatta o è autorizzata da questo lavoro:
   prima servono freeze verificati, calibrazione SPL, approvazione etica
   e un veterinario responsabile (disegno WP3 nel rapporto).
4. Debiti minori rimasti (scritti nel rapporto): la maggior parte degli eventi
  vecchi usa ancora “nomi stringa” (tipizzati solo i percorsi nuovi);
  il parametro `velvet` resta emesso ma inutilizzato; gli eventi studio sono
  inviati uno alla volta (nessun pacchetto batch); il collaudatore usa
  `--experimental-strip-types` (Node ≥ 22.6).

---

## 10. In una frase

**Prima:** un generatore musicale con promesse da terapia per cavalli, non dimostrate
e in parte scritte ma non vere nel codice.
**Ora:** lo stesso strumento, ribattezzato Abyssal Motion, con parole oneste,
limiti audio veri, audio congelato verificabile, registro per studi seri,
test automatici — e un rapporto scientifico completo che dice cosa è provato,
cosa no, e come studiarlo in futuro senza fare del male a nessun cavallo.
