> **Historical reference — not the current specification.** This JanB+Miles manual (124–128 BPM, vocalization, percussion/sub-bass) describes a predecessor techno style. It does **not** describe the current Abyssal Motion defaults (56 BPM setpoint, pentatonic-prompted, percussion/vocals avoided by prompt+DSP defaults). See `README.md` and `docs/PHD_REPORT_Equine_Audio_Studio.md`.

# **Manuale Operativo per il Sistema Generativo JanB+Miles: Integrazione e Prompting su Google DeepMind Lyria**

L'avvento di modelli di fondazione per l'audio di alta qualità come Lyria di Google DeepMind rappresenta una pietra miliare nell'evoluzione della produzione musicale assistita dall'intelligenza artificiale. Lyria non è semplicemente un generatore di suoni, ma un sofisticato navigatore di spazi latenti musicali, addestrato per comprendere le intricate relazioni tra timbro, melodia e struttura ritmica attraverso descrizioni testuali complesse.1 Il presente manuale si focalizza sulla creazione di un'estetica ibrida specifica, denominata JanB+Miles, che sintetizza l'eredità emotiva e melodica del dream trance di Robert Miles con le architetture sonore organiche e moderne del melodic techno di Jan Blomqvist. Attraverso l'uso di Lyria 2 e Lyria RealTime, questo documento delinea le strategie di prompting, i parametri tecnici e le fondamenta teoriche necessarie per guidare il modello verso una produzione di livello professionale a 48kHz.3

## **Architettura Tecnica di Google DeepMind Lyria**

Il modello Lyria si articola in diverse varianti, ognuna ottimizzata per specifici flussi di lavoro creativi. Lyria 2 è progettato principalmente per la generazione offline di alta fedeltà, capace di catturare sfumature strumentali complesse in clip di circa 32,8 secondi.2 Al contrario, Lyria RealTime opera secondo il principio della "musica come verbo", stabilendo una connessione bidirezionale persistente tramite WebSocket che produce un flusso audio stereo continuo.4 Questa architettura si basa su un sistema di autoregressione a blocchi, dove il modello genera segmenti di due secondi analizzando il contesto precedente per mantenere il "groove" ritmico, mentre proietta le direttive dell'utente verso il futuro musicale.6  
L'efficacia della generazione dipende in gran parte dalla configurazione dei parametri di sistema, che agiscono come interfacce macroscopiche sullo spazio latente del modello. I parametri fondamentali includono la densità, la brillantezza, il tempo (BPM) e la scala musicale, ognuno dei quali deve essere calibrato per riflettere l'equilibrio tra l'energia del dream trance e la raffinatezza del melodic techno.3

### **Parametri di Controllo e Configurazioni Generative**

La manipolazione dei parametri in Lyria RealTime avviene attraverso messaggi di configurazione che alterano il comportamento del modello in tempo reale. È fondamentale comprendere che cambiamenti strutturali come il BPM o la scala richiedono un ripristino del contesto (reset\_context()), poiché rappresentano modifiche alla memoria a breve termine del modello.3

| Parametro | Intervallo | Descrizione Tecnica e Applicazione nello Stile JanB+Miles |
| :---- | :---- | :---- |
| **Guidance** | 0.0 \- 6.0 | Determina l'aderenza rigorosa al prompt. Un valore di 4.0 è standard, ma per lo stile JanB+Miles si consiglia 4.5 per garantire la fedeltà ai motivi pianistici complessi.3 |
| **BPM** | 60 \- 200 | Il battito cardiaco della traccia. Per l'ibrido, si consiglia un intervallo di 124-126 BPM, mediando tra i 137 BPM di Miles e i 120 BPM di Blomqvist.8 |
| **Density** | 0.0 \- 1.0 | Regola la "congestione" delle note. Per le intro sognanti si utilizza 0.2; per i drop carichi di percussioni JanB, si sale a 0.8.6 |
| **Brightness** | 0.0 \- 1.0 | Qualità tonale dello spettro. Un valore di 0.7 enfatizza i transienti dei pianoforti e dei piatti, mentre 0.3 è ideale per atmosfere cupe e filtrate.6 |
| **Temperature** | 0.0 \- 1.0 | Controlla la "caos" o l'imprevedibilità del campionamento. Valori bassi (0.3-0.5) mantengono la coerenza melodica essenziale per Miles.7 |

Il controllo della densità e della brillantezza permette di simulare tecniche di missaggio classiche, come l'apertura progressiva di filtri passa-basso (low-pass sweeps), fondamentali sia nel trance che nel techno melodico per creare tensione e rilascio.9

## **L'Eredità del Dream Trance: L'Architettura di Robert Miles**

Per istruire correttamente Lyria sull'estetica di Robert Miles, è necessario deconcentrare il suo capolavoro, "Children", analizzandone i componenti spettrali e armonici. Il dream trance di Miles nacque come risposta sociologica alle pressioni dei rave italiani degli anni '90, cercando di offrire un paesaggio sonoro etereo, calmo e riflessivo.8 Questo stile è caratterizzato da melodie di pianoforte iconiche e una grancassa (kick) costante in 4/4.13

### **Analisi Spettrale e Strumentale di "Children"**

La traccia originale è composta in Fa minore (Fm) a 137 BPM.8 L'elemento centrale è un pianoforte acustico reale, registrato con un uso generoso di riverbero e delay, ma privo di frequenze sotto i 200 Hz per evitare conflitti con la sezione ritmica.8 La base ritmica è supportata da un organo percussivo, tipicamente un preset del Korg M1, che fornisce un attacco ritmico alle melodie.8

| Componente | Caratteristica Tecnica | Funzione Estetica |
| :---- | :---- | :---- |
| **Kick Drum** | Sintetizzato, punchy, picco a 60 Hz, passa-basso a 1 kHz.8 | Fornisce l'urgenza cinetica senza saturare lo spettro medio.8 |
| **Bass Line** | Onde a dente di sega (saw) filtrate, fondamentale a 80-90 Hz.8 | Crea il supporto armonico sulle ottave inferiori.8 |
| **Bass Hum** | Saw detuned, sub-frequenze a 42-45 Hz.8 | Aggiunge profondità e un senso di "spazio infinito".8 |
| **Strings** | Pad eterei, evolutivi, ampi nel campo stereo.8 | Avvolgono l'ascoltatore in un bozzolo di nostalgia e serenità.16 |

Le melodie di Miles spesso utilizzano accordi di nona minore e progressioni che enfatizzano l'emotività rispetto all'energia pura, invitando l'ascoltatore a un viaggio introspettivo.16 Questi elementi devono essere trasposti nei prompt di Lyria utilizzando termini come "melancholic piano riff", "airy dream house soundscape" e "detuned saw sub-bass".1

## **La Modernità del Melodic Techno: L'Estetica di Jan Blomqvist**

Jan Blomqvist rappresenta l'evoluzione contemporanea di questo filone, dove la precisione digitale si fonde con il tocco umano. Il suo stile, spesso associato ad etichette come Anjunadeep, si distingue per l'uso di linee di basso Moog sostenute, percussioni organiche e voci maschili sussurrate.18 A differenza della velocità del trance anni '90, Blomqvist opera in un range di 120-125 BPM, privilegiando il groove e lo storytelling sonoro.10

### **Sound Design e Firma Sonora di Blomqvist**

La produzione di Blomqvist è meticolosa nell'uso dei sintetizzatori, in particolare del Moog Subsequent 37 per i bassi e di Serum per i plucks modulati da LFO.18 Il "groovy low end" è ottenuto non solo tramite il kick, ma integrando tom filtrati che aggiungono movimento ritmico.18

| Elemento di Produzione | Dettaglio Tecnico | Impatto sul Prompt di Lyria |
| :---- | :---- | :---- |
| **Sustained Bass** | Layer di Moog, uso di quinte, mono e portamento.18 | Descrivere come "sustained analog mono bass with glide".18 |
| **Drums** | Layer di clap dispersi, hi-hat in sedicesimi costanti.12 | Utilizzare "layered dispersed claps, tight 16th note hi-hats".18 |
| **Atmospheric Plucks** | Una singola nota con LFO, riverbero ampio.18 | Specificare "one-note modulated plucks, atmospheric depth".18 |
| **Vocals** | Voce maschile eterea, sussurrata, processata con delay cristallini.20 | Prompt: "airy melancholic male vocals, breathy vocal textures".21 |

Il melodic techno di Blomqvist è caratterizzato da una progressione dinamica sottile, dove l'automazione del cutoff del filtro e l'uso di saturazione morbida (soft saturation) conferiscono calore e profondità al mix.9 Questi dettagli sono cruciali per Lyria, che risponde con maggiore accuratezza a descrizioni che specificano non solo lo strumento, ma anche il suo trattamento post-produzione.23

## **Sintesi JanB+Miles: Creazione di un'Identità Ibrida su Lyria**

L'obiettivo del manuale JanB+Miles è la fusione di questi due mondi: la nostalgia melodica di Miles e l'architettura sonora organica di Blomqvist. Questa sinergia crea un genere che potremmo definire "Organic Dream Techno". Per ottenere questo risultato, è necessario utilizzare il sistema di Weighted Prompts di Lyria RealTime, che permette di bilanciare diverse influenze testuali contemporaneamente.3

### **Ingegneria dei Prompt per l'Ibrido**

La strategia di prompting deve integrare i descrittori di genere, l'atmosfera emotiva, la strumentazione specifica e le qualità della produzione.1 Un prompt efficace per Lyria non dovrebbe essere una semplice lista di strumenti, ma un paragrafo descrittivo che "dipinge" il quadro sonoro.1

* **Prompt Primario (Struttura):** "Melodic techno track in F minor at 124 BPM, featuring a driving but soft 4/4 electronic drum kit with groovy toms and layered claps. High-quality professional mix with analog warmth".9  
* **Prompt Secondario (Melodia Miles):** "Iconic melancholic piano melodies with high-pass filtering and spacious reverb, reminiscent of 90s dream house. Introspective and nostalgic mood".1  
* **Prompt Terziario (Texture Blomqvist):** "Sustained Moog-style bassline with subtle portamento, airy breathy male vocalizations used as a textural instrument, and evolving synth pads".18

Utilizzando pesi (weights) differenziati, l'utente può decidere se la traccia debba essere più orientata verso il dancefloor (maggiore peso alla sezione ritmica JanB) o verso l'ascolto immersivo (maggiore peso alle melodie Miles).3

## **Controllo della Scala Musicale e Teoria Armonica per l'AI**

La scelta della scala è il fondamento emotivo di ogni generazione in Lyria. Poiché sia Miles che Blomqvist utilizzano toni minori per evocare malinconia e introspezione, la selezione del parametro scale deve essere precisa.10 Lyria offre un insieme di valori Enum che forzano il modello a utilizzare note specifiche di una tonalità.3

### **Tabella di Corrispondenza delle Scale**

| Valore Enum Lyria | Chiave / Modo | Applicazione JanB+Miles |
| :---- | :---- | :---- |
| A\_FLAT\_MAJOR\_F\_MINOR | Fa Minore | La scala originale di "Children". Massima nostalgia.3 |
| D\_MAJOR\_B\_MINOR | Si Minore | Standard per il deep house e melodic techno moderno.3 |
| G\_MAJOR\_E\_MINOR | Mi Minore | Ottima risposta dei bassi per i sistemi subwoofer dei club.3 |
| B\_FLAT\_MAJOR\_G\_MINOR | Sol Minore | Un equilibrio tra oscurità e urgenza cinetica.3 |
| SCALE\_UNSPECIFIED | Default | Il modello decide in base al contesto del prompt.3 |

È importante notare che, sebbene le scale maggiori siano incluse nell'Enum, lo stile JanB+Miles richiede quasi esclusivamente le modalità minori correlate per mantenere l'integrità del genere.12

## **Dinamiche Temporali e Gestione del Tempo (BPM)**

Il tempo è il motore che definisce l'energia della traccia. Mentre il dream house originale di Miles spingeva verso i 137-140 BPM, il melodic techno di Blomqvist è più pacato, stabilizzandosi intorno ai 123 BPM.8 Per l'AI Generator JanB+Miles, il range ideale è tra 122 e 128 BPM.10  
L'equazione per la sincronia ritmica in Lyria RealTime è gestita internamente, ma descrivere il carattere del ritmo nel prompt aiuta il modello a posizionare correttamente gli elementi percussivi.

* **Rhythm Prompting:** "Driving 4/4 beat", "hypnotic repetitive groove", "laid-back danceable tempo", "syncopated electronic percussion".1

In termini di Sound Design AI, l'uso di ![][image1] inferiori permette una maggiore articolazione delle melodie pianistiche, dando loro spazio per "respirare" all'interno del mix, un concetto caro alla filosofia di Jan Blomqvist.10

## **Progettazione delle Voci e Vocalizzazione AI**

Una delle sfide più affascinanti nel generare musica stile JanB+Miles è la gestione della voce. Lyria produce principalmente musica strumentale, ma la modalità VOCALIZATION permette al modello di includere suoni vocali trattati come strumenti.3 Questo si allinea perfettamente con l'uso che Blomqvist fa della voce: un elemento timbrico, spesso sussurrato o processato, che non sovrasta la composizione.12

### **Descrittori Vocali Avanzati**

Per ottenere l'effetto "JanB", il prompting deve concentrarsi sulla texture più che sul contenuto lirico.

* **Texture Vocali:** "Airy vocals", "breathy tones", "ethereal whispered textures", "soft-pitched male voice", "worldless choirs", "ghostlike vocal echoes".21  
* **Post-Processing Vocale:** "Processed with delay and cavernous reverb", "vocal fragments manipulated into ambient textures", "robotic otherworldly vocoder textures".11

L'applicazione di questi descrittori permette a Lyria di generare "fratture vocali" (vocal chops) o tappeti corali che aggiungono uno strato di vulnerabilità umana alla base elettronica fredda e precisa.2

## **Tecniche di Steering e Transizioni Fluide**

Il punto di forza di Lyria RealTime è la capacità di "sterzare" (steer) la musica mentre viene suonata. Questo processo è fondamentale per creare una struttura di canzone coerente, con intro, build-up, drop e outro.4

### **La Strategia del "Crossfading" dei Prompt**

Invece di cambiare drasticamente il prompt, che potrebbe causare artefatti o transizioni brusche, si raccomanda di utilizzare cambiamenti graduali nei pesi dei WeightedPrompt.3

> 1. **Fase di Intro (Focus Miles):** Pianoforte solista, pad eterei. Prompt\_Piano (Weight 1.0), Prompt\_Drums (Weight 0.1).  
> 2. **Fase di Build (Integrazione):** Aggiunta graduale di bassi e hi-hat. Prompt\_Piano (Weight 0.7), Prompt\_Bass\_Moog (Weight 0.5), Prompt\_Drums (Weight 0.4).  
> 3. **Fase di Drop (Focus JanB):** Ritmo pieno, basso dominante. Prompt\_Piano (Weight 0.3), Prompt\_Bass\_Moog (Weight 1.0), Prompt\_Drums (Weight 1.0).

Questo approccio permette a Lyria di mantenere una coerenza armonica mentre evolve timbricamente, simulando il lavoro di un DJ o di un produttore che manipola i canali di un mixer.6

## **Gestione del Sound Design: Transienti e Code di Riverbero**

La qualità "professionale" del suono JanB+Miles dipende dalla gestione delle frequenze e dei transienti. Sebbene Lyria sia un modello end-to-end, l'inclusione di termini tecnici di produzione nel prompt guida il modello verso certe scelte di "missaggio" algoritmico.23

### **Termini di Produzione per Lyria**

| Concetto di Produzione | Termine da Inserire nel Prompt | Effetto Atteso |
| :---- | :---- | :---- |
| **Saturazione** | "Warm analog saturation", "soft tape distortion" | Aggiunge armoniche ai bassi Moog e calore ai sintetizzatori.12 |
| **Sidechain** | "Pumping sidechain compression", "rhythmic volume ducking" | Crea lo spazio per il kick drum, essenziale per il groove techno.8 |
| **Spazialità** | "Spacious mix", "cavernous reverb tails", "wide stereo image" | Definisce l'estetica "dream" espandendo il suono oltre i diffusori.1 |
| **Filtering** | "Evolving filter sweeps", "resonant low-pass filter modulation" | Crea movimento e dinamismo nelle texture dei pad.9 |

L'uso del termine "High-fidelity 48kHz stereo audio" all'interno del prompt è spesso raccomandato per assicurarsi che il modello operi ai limiti superiori delle sue capacità di campionamento.2

## **Architettura dei Prompt Negativi: Cosa Escludere**

Per affinare lo stile JanB+Miles, è altrettanto importante definire cosa l'AI *non* deve generare. Lyria supporta i "Negative Prompts", che agiscono come filtri di esclusione per elementi indesiderati.5

* **Esclusioni per lo Stile Ibrido:** "Vocals, singing, harsh distortion, dissonant harmonies, heavy metal, fast tempo, chaotic noise, distorted guitars, 8-bit sounds".1  
* **Perché queste esclusioni?** Lo stile JanB+Miles è intrinsecamente armonico e pulito. Distorsioni eccessive o velocità frenetiche distruggerebbero l'atmosfera "dreamy" e introspettiva richiesta.12

L'uso intelligente dei prompt negativi aiuta a mantenere il modello all'interno dei confini del melodic techno, evitando incursioni accidentali in generi più aggressivi come l'industrial techno o il trance commerciale moderno.9

## **Utilizzo del Music AI Sandbox per lo Sviluppo di Idee**

Google fornisce strumenti come il Music AI Sandbox per permettere ai musicisti di esplorare queste possibilità in modo interattivo. Il Sandbox integra Lyria 2 e offre funzioni come "Create" ed "Extend".2

### **Funzioni Chiave per il Progetto JanB+Miles**

* **Create Tool:** Permette di generare campioni multipli basandosi su descrizioni di genere, mood e strumenti. È ideale per trovare il "riff di pianoforte perfetto" o il "basso Moog ideale" prima di passare alla generazione real-time.30  
* **Extend Feature:** Fondamentale per la costruzione della struttura JanB+Miles. Se il modello genera un'introduzione eccellente di 30 secondi, la funzione "Extend" può essere utilizzata per generare la continuazione, magari introducendo il drop ritmico.30  
* **Lyric-to-Timeline:** Anche se lo stile è prevalentemente strumentale, questa funzione può essere usata per posizionare vocalizzi specifici in punti precisi della traccia, garantendo che l'elemento "Blomqvist" appaia esattamente dove necessario.30

L'approccio Sandbox è collaborativo: il musicista fornisce la visione e il "tocco umano", mentre Lyria esplora le ramificazioni sonore possibili.30

## **Conclusione: Il Futuro dell'Ibrido JanB+Miles con Lyria**

Il manuale JanB+Miles non è solo una guida tecnica, ma una mappa per navigare l'intersezione tra la nostalgia dei pionieri del dream trance e la raffinatezza dei maestri del melodic techno contemporaneo. Lyria di Google DeepMind, con la sua architettura a 48kHz e il controllo granulare tramite prompt pesati, offre agli artisti la possibilità di ridare vita ad atmosfere emotive profonde attraverso strumenti tecnologici all'avanguardia.2  
Attraverso la calibrazione meticolosa di parametri come la densità e la brillantezza, e la formulazione di prompt ricchi di dettagli spettrali e armonici, è possibile generare musica che non è solo una sequenza di suoni, ma un'esperienza immersiva. Il sistema JanB+Miles celebra la capacità dell'intelligenza artificiale di agire come un partner creativo, capace di "improvvisare" insieme all'utente, trasformando la composizione in un atto dinamico, fluido e profondamente umano.4 In questo nuovo paradigma, il prompt diventa lo spartito del ventunesimo secolo, e Lyria l'orchestra infinita capace di eseguirlo.

#### **Bibliografia**

> 1. Lyria music generation prompt guide \- Google Cloud Documentation, accesso eseguito il giorno gennaio 6, 2026, [https\://docs.cloud.google.com/vertex-ai/generative-ai/docs/music/music-gen-prompt-guide](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/music/music-gen-prompt-guide)  
> 2. Lyria \- Google DeepMind, accesso eseguito il giorno gennaio 6, 2026, [https\://deepmind.google/models/lyria/](https://deepmind.google/models/lyria/)  
> 3. Music generation using Lyria RealTime \| Gemini API \- Google AI for Developers, accesso eseguito il giorno gennaio 6, 2026, [https\://ai.google.dev/gemini-api/docs/music-generation](https://ai.google.dev/gemini-api/docs/music-generation)  
> 4. Lyria RealTime \- Google DeepMind, accesso eseguito il giorno gennaio 6, 2026, [https\://deepmind.google/models/lyria/lyria-realtime/](https://deepmind.google/models/lyria/lyria-realtime/)  
> 5. Lyria \| AI Music Generator \| Generative AI on Vertex AI \- Google Cloud Documentation, accesso eseguito il giorno gennaio 6, 2026, [https\://docs.cloud.google.com/vertex-ai/generative-ai/docs/music/generate-music](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/music/generate-music)  
> 6. Lyria RealTime: The Developer's Guide to Infinite Music Streaming \- DEV Community, accesso eseguito il giorno gennaio 6, 2026, [https\://dev.to/googleai/lyria-realtime-the-developers-guide-to-infinite-music-streaming-4m1h](https://dev.to/googleai/lyria-realtime-the-developers-guide-to-infinite-music-streaming-4m1h)  
> 7. Introducing Lyria RealTime API \- Google Magenta, accesso eseguito il giorno gennaio 6, 2026, [https\://magenta.withgoogle.com/lyria-realtime](https://magenta.withgoogle.com/lyria-realtime)  
> 8. Case Study: Robert Miles – Children \- xavierblogsblog \- WordPress.com, accesso eseguito il giorno gennaio 6, 2026, [https\://xavierblogsblog.wordpress.com/2016/08/22/case-study-robert-miles-children/](https://xavierblogsblog.wordpress.com/2016/08/22/case-study-robert-miles-children/)  
> 9. How to Make Melodic Techno like CamelPhat in 5 Easy Steps \- EDMProd, accesso eseguito il giorno gennaio 6, 2026, [https\://www\.edmprod.com/how-to-make-melodic-techno/](https://www.edmprod.com/how-to-make-melodic-techno/)  
> 10. Understanding the Genre: A Deep Dive into Melodic House and Techno \- Medium, accesso eseguito il giorno gennaio 6, 2026, [https\://medium.com/@klangspotrecordings/understanding-the-genre-a-deep-dive-into-melodic-house-and-techno-a4680da1d67e](https://medium.com/@klangspotrecordings/understanding-the-genre-a-deep-dive-into-melodic-house-and-techno-a4680da1d67e)  
> 11. Music Generation Using Lyria RealTime: An Interactive Experience \| by Lince Mathew, accesso eseguito il giorno gennaio 6, 2026, [https\://medium.com/@linz07m/music-generation-using-lyria-realtime-an-interactive-experience-ad2bb0b8817b](https://medium.com/@linz07m/music-generation-using-lyria-realtime-an-interactive-experience-ad2bb0b8817b)  
> 12. Guide To Melodic Techno: What Is It & How To Make It \- Soundtrap Blog, accesso eseguito il giorno gennaio 6, 2026, [https\://blog.soundtrap.com/melodic-techno/](https://blog.soundtrap.com/melodic-techno/)  
> 13. Children (composition) \- Wikipedia, accesso eseguito il giorno gennaio 6, 2026, [https\://en.wikipedia.org/wiki/Children\_(composition)](https://en.wikipedia.org/wiki/Children_\(composition\))  
> 14. Song Key of Children (original Version) (Robert Miles) \- GetSongKEY, accesso eseguito il giorno gennaio 6, 2026, [https\://getsongkey.com/song/children-original-version/2RXEM](https://getsongkey.com/song/children-original-version/2RXEM)  
> 15. Classic 'deep' House Pads/Keys/Chords \- Sound Design Forum \- KVR Audio, accesso eseguito il giorno gennaio 6, 2026, [https\://www\.kvraudio.com/forum/viewtopic.php?t=491210](https://www.kvraudio.com/forum/viewtopic.php?t=491210)  
> 16. Some thoughts about Children (as it celebrates its 30th anniversary) and about "dream trance" in general \- Reddit, accesso eseguito il giorno gennaio 6, 2026, [https\://www\.reddit.com/r/trance/comments/1ozs34r/some\_thoughts\_about\_children\_as\_it\_celebrates\_its/](https://www.reddit.com/r/trance/comments/1ozs34r/some_thoughts_about_children_as_it_celebrates_its/)  
> 17. How do I sound design this House Synth/ Piano : r/sounddesign \- Reddit, accesso eseguito il giorno gennaio 6, 2026, [https\://www\.reddit.com/r/sounddesign/comments/1azmjgb/how\_do\_i\_sound\_design\_this\_house\_synth\_piano/](https://www.reddit.com/r/sounddesign/comments/1azmjgb/how_do_i_sound_design_this_house_synth_piano/)  
> 18. Style of: Jan Blomqvist \| Melodic House in Ableton & Serum, accesso eseguito il giorno gennaio 6, 2026, [https\://www\.productionmusiclive.com/blogs/news/style-of-jan-blomqvist-melodic-house-in-ableton-serum](https://www.productionmusiclive.com/blogs/news/style-of-jan-blomqvist-melodic-house-in-ableton-serum)  
> 19. 3 Melodic House & Techno presets from scratch with the Moog Subsequent 37 (Free Presets) \- YouTube, accesso eseguito il giorno gennaio 6, 2026, [https\://www\.youtube.com/watch?v=Yy\_D3sjL1fk](https://www.youtube.com/watch?v=Yy_D3sjL1fk)  
> 20. 100+ Music Prompts to Get Your Tracks Right—So They Don't Sound Like Trash\! : r/SunoAI, accesso eseguito il giorno gennaio 6, 2026, [https\://www\.reddit.com/r/SunoAI/comments/1i3ep5k/100\_music\_prompts\_to\_get\_your\_tracks\_rightso\_they/](https://www.reddit.com/r/SunoAI/comments/1i3ep5k/100_music_prompts_to_get_your_tracks_rightso_they/)  
> 21. Free airy vocals Music Generator Powered by AI, accesso eseguito il giorno gennaio 6, 2026, [https\://brev.ai/tag/airy-vocals](https://brev.ai/tag/airy-vocals)  
> 22. Free dreamy vocals Music Generator Powered by AI, accesso eseguito il giorno gennaio 6, 2026, [https\://brev.ai/tag/dreamy-vocals](https://brev.ai/tag/dreamy-vocals)  
> 23. Google Lyria 2: AI Music Generation Made Simple \| Scenario, accesso eseguito il giorno gennaio 6, 2026, [https\://help.scenario.com/en/articles/google-lyria-the-essentials/](https://help.scenario.com/en/articles/google-lyria-the-essentials/)  
> 24. 5 Key Elements of an Effective AI Music Prompt \- SendFame, accesso eseguito il giorno gennaio 6, 2026, [https\://sendfame.com/blog/ai-music-prompt](https://sendfame.com/blog/ai-music-prompt)  
> 25. How to Make Classic Deep House: The Ultimate Guide for Producers (2025) \- EDMProd, accesso eseguito il giorno gennaio 6, 2026, [https\://www\.edmprod.com/how-to-make-classic-deep-house/](https://www.edmprod.com/how-to-make-classic-deep-house/)  
> 26. How to Make Deep House Beats \+ 10 Invaluable Pro Tips \- Unison Audio, accesso eseguito il giorno gennaio 6, 2026, [https\://unison.audio/how-to-make-deep-house/](https://unison.audio/how-to-make-deep-house/)  
> 27. Free Vocal textures Music Generator Powered by AI, accesso eseguito il giorno gennaio 6, 2026, [https\://brev.ai/tag/vocal-textures](https://brev.ai/tag/vocal-textures)  
> 28. How To Make \- Melodic Techno with Christian Vance / 559 \- Sonic Academy Forums, accesso eseguito il giorno gennaio 6, 2026, [https\://forums.sonicacademy.com/t/how-to-make-melodic-techno-with-christian-vance-559/33924](https://forums.sonicacademy.com/t/how-to-make-melodic-techno-with-christian-vance-559/33924)  
> 29. Lyria 2 Music Generation \- Colab \- Google, accesso eseguito il giorno gennaio 6, 2026, [https\://colab.research.google.com/github/GoogleCloudPlatform/generative-ai/blob/main/audio/music/getting-started/lyria2\_music\_generation.ipynb](https://colab.research.google.com/github/GoogleCloudPlatform/generative-ai/blob/main/audio/music/getting-started/lyria2_music_generation.ipynb)  
> 30. Music AI Sandbox, now with new features and broader access \- Google DeepMind, accesso eseguito il giorno gennaio 6, 2026, [https\://deepmind.google/blog/music-ai-sandbox-now-with-new-features-and-broader-access/](https://deepmind.google/blog/music-ai-sandbox-now-with-new-features-and-broader-access/)

[image1]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADcAAAAVCAYAAADiv3Z7AAACtElEQVR4Xu2WzatOURTGH6F8XN83patIKAwkUVeYMDEgmUjKFAMjohi4AwamUkokSvkHSBj4mChiQka6yEdISijfnsfay7v3bu/jum4xOL96es85a6/z7rP2WmtvoKWl5V+yjHpMfY/0jnoWrr9S56i57hDRTV2FjXHfT9ST8EySfb47REymLqHj941anYxImUrdRWf8U2pFMqKBw9QHakn2fA71gLpPTc9szhrYHx7Mno+HBeYNtSizOfqgftjHbchszjBqF2wez6lZqbmZLuoKdQ+2GjmnYJNfmxsCe2F2fWTOHphNwSshu4LyNlyXWErtg83vMjU2NTejSCgiJ2FRivEP/0j1pqafjIKtTi2imnhpVcUI6ii1inoEC2KO/r8PNuY9yu9pZB1sAltzA9kIq50jsMnk9FAPUY7oBOoG6oGR72lYul9H+R1bqOWwudWyoxFFQxOQ47SgGdR+6gW1iRr+a3SKakb1kkdUGbA72HaG+xxN+hA6q3+TmhTZZ8NSVf+trKplRxVPu1ewFxwLOgHL8QOwxlDDa+oiOr7SHeoWtRLlDxPy9SZyHNZlvWmNhNWy7tUHhrzeZsI61G1YK87xiKsbqi37qksTo3ElvN7mhXt9qGpqcbhXFq0P13o25PUmvFOWct3rTfUyLjX9Fq8399MK+v8okH2w1RODrrfa/iZGUxdQ32C93mptvgmvt/j+M7UNlo4LwnNl0xn8Rb3V9jelmhqN6kljc3x/0+r/KUrDzdH9Qthep1PL9uj5oOtN+f4aFpm43tSdlAKqJR151DlzfFXl73UzUHT0Oo80W1Sn2uuuwbYQx1d0wPWmFdGLFHVJ+5g6lc6Y+v0Cq6UdsI+ImQKLrs6Q7q9rBWhMNK6EfDV595POwvyUGWpOfl5Uyr/MxvbDzsItLS3/CT8ASwqy5mYMamwAAAAASUVORK5CYII=>