export const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'EN — English' },
  { value: 'el', label: 'EL — Ελληνικά' },
  { value: 'sl', label: 'SL — Slovenščina' },
  { value: 'ro', label: 'RO — Română' },
];

const UI_STRINGS = {
  en: {
    newChat: 'New chat',
    myFarm: 'My Farm',
    recentChats: 'Recent',
    dataSources: 'Data sources',
    viewSources: 'View sources',
    sourcesTitle: 'Sources & Data Audit',
    welcomeGreeting: 'How can I help on the farm today?',
    composerPlaceholder: 'Ask about your fields, water, crops, or weather…',
    listeningPlaceholder: 'Listening… speak your question now',
    myFarmSubtitle: 'A quick look at your fields, alerts, and local conditions.',
    statusGood: 'Looks good',
    statusCheck: 'Needs check',
    statusAlert: 'Needs attention',
    statusChecking: 'Checking…',
    statusNotChecked: 'Not checked yet',
    askAboutThis: 'Ask about this',
    refreshData: 'Refresh',
    scanning: 'Checking…',
    mapTitle: 'Field map',
    alertsTitle: 'Farm alerts',
    fieldStatusTitle: 'Field status',
    noAlertsTitle: 'Everything looks good',
    noAlertsBody: 'No sensor issues or unusual field readings right now.',
    askTodaysSummary: "Ask for today's farm summary",
    noGeoData: 'Field map locations will appear here once your sources load.',
    noOffersYet: 'No farm data sources are connected yet.',
    loadingStep1: 'Checking your farm data…',
    loadingStep2: 'Organizing the latest readings…',
    loadingStep3: 'Writing a clear answer…',
    statusLive: 'Connected',
    statusMock: 'Sample Data',
    statusPreview: 'Preview',
    statusOffline: 'Offline',
    languageLabel: 'Language',
    alertsWord: 'alerts',
    exportLabel: 'Export',
    exportMarkdown: 'Markdown (.md)',
    exportCsv: 'Data table (.csv)',
    exportPrint: 'Print / Save PDF',
    fieldMapTitle: 'Field & Station Map',
    regionalOverview: 'Regional overview',
    mappedStations: 'mapped stations',
    actionChecklistTitle: 'Field Action Checklist',
    doneWord: 'done',
    urgencyNow: 'Now',
    urgencyToday: 'Today',
    urgencyMonitor: 'Monitor',
    speakQuestion: 'Speak your question',
    stopVoice: 'Stop voice input',
    sendMessage: 'Send message',
    refreshConnection: 'Refresh connection',
  },
  el: {
    newChat: 'Νέα συνομιλία',
    myFarm: 'Το Αγρόκτημά μου',
    recentChats: 'Πρόσφατες',
    dataSources: 'Πηγές δεδομένων',
    viewSources: 'Προβολή πηγών',
    sourcesTitle: 'Πηγές & Έλεγχος Δεδομένων',
    welcomeGreeting: 'Πώς μπορώ να βοηθήσω στο χωράφι σήμερα;',
    composerPlaceholder: 'Ρωτήστε για τα χωράφια, το νερό, τις καλλιέργειες ή τον καιρό…',
    listeningPlaceholder: 'Ακούω… πείτε την ερώτησή σας',
    myFarmSubtitle: 'Μια γρήγορη ματιά στα χωράφια, τις ειδοποιήσεις και τις συνθήκες.',
    statusGood: 'Όλα καλά',
    statusCheck: 'Θέλει έλεγχο',
    statusAlert: 'Χρειάζεται προσοχή',
    statusChecking: 'Έλεγχος…',
    statusNotChecked: 'Δεν ελέγχθηκε',
    askAboutThis: 'Ρωτήστε σχετικά',
    refreshData: 'Ανανέωση',
    scanning: 'Έλεγχος…',
    mapTitle: 'Χάρτης αγρών',
    alertsTitle: 'Ειδοποιήσεις αγρού',
    fieldStatusTitle: 'Κατάσταση πηγών',
    noAlertsTitle: 'Όλα φαίνονται καλά',
    noAlertsBody: 'Δεν υπάρχουν προβλήματα αισθητήρων ή ασυνήθιστες ενδείξεις αυτή τη στιγμή.',
    askTodaysSummary: 'Ζητήστε τη σημερινή σύνοψη αγρού',
    noGeoData: 'Οι τοποθεσίες του χάρτη θα εμφανιστούν μόλις φορτώσουν οι πηγές.',
    noOffersYet: 'Δεν υπάρχουν συνδεδεμένες πηγές δεδομένων ακόμη.',
    loadingStep1: 'Έλεγχος δεδομένων αγρού…',
    loadingStep2: 'Οργάνωση των τελευταίων μετρήσεων…',
    loadingStep3: 'Σύνταξη καθαρής απάντησης…',
    statusLive: 'Συνδεδεμένο',
    statusMock: 'Δείγμα Δεδομένων',
    statusPreview: 'Προεπισκόπηση',
    statusOffline: 'Εκτός σύνδεσης',
    languageLabel: 'Γλώσσα',
    alertsWord: 'ειδοποιήσεις',
    exportLabel: 'Εξαγωγή',
    exportMarkdown: 'Markdown (.md)',
    exportCsv: 'Πίνακας δεδομένων (.csv)',
    exportPrint: 'Εκτύπωση / Αποθήκευση PDF',
    fieldMapTitle: 'Χάρτης αγρών & σταθμών',
    regionalOverview: 'Περιφερειακή επισκόπηση',
    mappedStations: 'χαρτογραφημένοι σταθμοί',
    actionChecklistTitle: 'Λίστα ενεργειών αγρού',
    doneWord: 'έγιναν',
    urgencyNow: 'Τώρα',
    urgencyToday: 'Σήμερα',
    urgencyMonitor: 'Παρακολούθηση',
    speakQuestion: 'Πείτε την ερώτησή σας',
    stopVoice: 'Διακοπή φωνητικής εισόδου',
    sendMessage: 'Αποστολή μηνύματος',
    refreshConnection: 'Ανανέωση σύνδεσης',
  },
  sl: {
    newChat: 'Nov pogovor',
    myFarm: 'Moja kmetija',
    recentChats: 'Nedavno',
    dataSources: 'Viri podatkov',
    viewSources: 'Prikaži vire',
    sourcesTitle: 'Viri in pregled podatkov',
    welcomeGreeting: 'Kako vam lahko danes pomagam na kmetiji?',
    composerPlaceholder: 'Vprašajte o poljih, vodi, pridelkih ali vremenu…',
    listeningPlaceholder: 'Poslušam… povejte svoje vprašanje',
    myFarmSubtitle: 'Hiter pregled vaših polj, opozoril in razmer.',
    statusGood: 'Vse v redu',
    statusCheck: 'Potreben pregled',
    statusAlert: 'Potrebuje pozornost',
    statusChecking: 'Preverjanje…',
    statusNotChecked: 'Še nepreverjeno',
    askAboutThis: 'Vprašaj o tem',
    refreshData: 'Osveži',
    scanning: 'Preverjanje…',
    mapTitle: 'Zemljevid polj',
    alertsTitle: 'Opozorila na kmetiji',
    fieldStatusTitle: 'Stanje polj',
    noAlertsTitle: 'Vse je videti dobro',
    noAlertsBody: 'Trenutno ni težav s senzorji ali nenavadnih odčitkov.',
    askTodaysSummary: 'Vprašaj za današnji povzetek kmetije',
    noGeoData: 'Lokacije na zemljevidu se bodo prikazale po nalaganju virov.',
    noOffersYet: 'Noben vir podatkov še ni povezan.',
    loadingStep1: 'Preverjanje podatkov s kmetije…',
    loadingStep2: 'Urejanje zadnjih meritev…',
    loadingStep3: 'Priprava jasnega odgovora…',
    statusLive: 'Povezano',
    statusMock: 'Vzorčni podatki',
    statusPreview: 'Predogled',
    statusOffline: 'Brez povezave',
    languageLabel: 'Jezik',
    alertsWord: 'opozoril',
    exportLabel: 'Izvozi',
    exportMarkdown: 'Markdown (.md)',
    exportCsv: 'Tabela podatkov (.csv)',
    exportPrint: 'Natisni / Shrani PDF',
    fieldMapTitle: 'Zemljevid polj in postaj',
    regionalOverview: 'Regionalni pregled',
    mappedStations: 'prikazanih postaj',
    actionChecklistTitle: 'Seznam opravil na polju',
    doneWord: 'opravljeno',
    urgencyNow: 'Zdaj',
    urgencyToday: 'Danes',
    urgencyMonitor: 'Spremljanje',
    speakQuestion: 'Povejte svoje vprašanje',
    stopVoice: 'Ustavi glasovni vnos',
    sendMessage: 'Pošlji sporočilo',
    refreshConnection: 'Osveži povezavo',
  },
  ro: {
    newChat: 'Conversație nouă',
    myFarm: 'Ferma mea',
    recentChats: 'Recente',
    dataSources: 'Surse de date',
    viewSources: 'Vezi sursele',
    sourcesTitle: 'Surse și verificare date',
    welcomeGreeting: 'Cu ce te pot ajuta la fermă astăzi?',
    composerPlaceholder: 'Întreabă despre câmpuri, apă, culturi sau vreme…',
    listeningPlaceholder: 'Ascult… rostește întrebarea ta',
    myFarmSubtitle: 'O privire rapidă asupra câmpurilor, alertelor și condițiilor.',
    statusGood: 'Arată bine',
    statusCheck: 'Necesită verificare',
    statusAlert: 'Necesită atenție',
    statusChecking: 'Se verifică…',
    statusNotChecked: 'Neverificat încă',
    askAboutThis: 'Întreabă despre asta',
    refreshData: 'Reîmprospătează',
    scanning: 'Se verifică…',
    mapTitle: 'Harta câmpurilor',
    alertsTitle: 'Alerte fermă',
    fieldStatusTitle: 'Starea câmpurilor',
    noAlertsTitle: 'Totul arată bine',
    noAlertsBody: 'Nu există probleme la senzori sau valori neobișnuite acum.',
    askTodaysSummary: 'Cere rezumatul fermei de astăzi',
    noGeoData: 'Locațiile pe hartă vor apărea după încărcarea surselor.',
    noOffersYet: 'Nu există surse de date conectate încă.',
    loadingStep1: 'Se verifică datele fermei…',
    loadingStep2: 'Se organizează ultimele măsurători…',
    loadingStep3: 'Se pregătește un răspuns clar…',
    statusLive: 'Conectat',
    statusMock: 'Date mostră',
    statusPreview: 'Previzualizare',
    statusOffline: 'Deconectat',
    languageLabel: 'Limbă',
    alertsWord: 'alerte',
    exportLabel: 'Exportă',
    exportMarkdown: 'Markdown (.md)',
    exportCsv: 'Tabel de date (.csv)',
    exportPrint: 'Printează / Salvează PDF',
    fieldMapTitle: 'Harta câmpurilor și stațiilor',
    regionalOverview: 'Vedere regională',
    mappedStations: 'stații pe hartă',
    actionChecklistTitle: 'Lista de acțiuni pe câmp',
    doneWord: 'finalizate',
    urgencyNow: 'Acum',
    urgencyToday: 'Astăzi',
    urgencyMonitor: 'Monitorizare',
    speakQuestion: 'Rostește întrebarea ta',
    stopVoice: 'Oprește microfonul',
    sendMessage: 'Trimite mesaj',
    refreshConnection: 'Reîmprospătează conexiunea',
  },
};

export function getUiStrings(language) {
  return UI_STRINGS[language] || UI_STRINGS.en;
}

const METRIC_LABELS = {
  el: {
    Rainfall: 'Βροχόπτωση',
    Sunlight: 'Ηλιοφάνεια',
    Wind: 'Άνεμος',
    'Wind Direction': 'Κατεύθυνση ανέμου',
    'Air Humidity': 'Υγρασία αέρα',
    'Soil Moisture': 'Υγρασία εδάφους',
    'Air Temp': 'Θερμοκρασία αέρα',
    'Soil Temp': 'Θερμοκρασία εδάφους',
    'Leaf Wetness': 'Υγρασία φύλλων',
    'Field Size': 'Έκταση αγρού',
    'Yield Rate': 'Απόδοση',
    'Total Harvest': 'Συνολική συγκομιδή',
    'Fine Dust (PM2.5)': 'Λεπτή σκόνη (PM2.5)',
    'Coarse Dust (PM10)': 'Χονδρή σκόνη (PM10)',
    'Water Efficiency': 'Αποδοτικότητα νερού',
  },
  sl: {
    Rainfall: 'Padavine',
    Sunlight: 'Sončno sevanje',
    Wind: 'Veter',
    'Wind Direction': 'Smer vetra',
    'Air Humidity': 'Vlažnost zraka',
    'Soil Moisture': 'Vlažnost tal',
    'Air Temp': 'Temp. zraka',
    'Soil Temp': 'Temp. tal',
    'Leaf Wetness': 'Vlažnost listov',
    'Field Size': 'Velikost polja',
    'Yield Rate': 'Donos',
    'Total Harvest': 'Skupni pridelek',
    'Fine Dust (PM2.5)': 'Fini delci (PM2.5)',
    'Coarse Dust (PM10)': 'Grobi delci (PM10)',
    'Water Efficiency': 'Učinkovitost vode',
  },
  ro: {
    Rainfall: 'Precipitații',
    Sunlight: 'Lumină solară',
    Wind: 'Vânt',
    'Wind Direction': 'Direcția vântului',
    'Air Humidity': 'Umiditatea aerului',
    'Soil Moisture': 'Umiditatea solului',
    'Air Temp': 'Temp. aerului',
    'Soil Temp': 'Temp. solului',
    'Leaf Wetness': 'Umiditatea frunzelor',
    'Field Size': 'Suprafața câmpului',
    'Yield Rate': 'Randament',
    'Total Harvest': 'Recoltă totală',
    'Fine Dust (PM2.5)': 'Praf fin (PM2.5)',
    'Coarse Dust (PM10)': 'Praf grosier (PM10)',
    'Water Efficiency': 'Eficiența apei',
  },
};

export function translateMetricLabel(label, language) {
  return METRIC_LABELS[language]?.[label] || label;
}

function cleanSourceLabel(ds) {
  return String(ds?.name || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\bData\b/gi, '')
    .trim();
}

const SUGGESTION_COPY = {
  en: {
    water: (name) => ({
      label: 'Should I water my fields today?',
      prompt: `Based on ${name}, should I water my fields today? Keep it simple.`,
    }),
    crop: (name) => ({
      label: 'Which crops produced the best yield?',
      prompt: `Looking at ${name}, which crops gave the best harvest per hectare?`,
    }),
    air: (name) => ({
      label: 'Is the outside air safe for field workers?',
      prompt: `Check ${name} and tell me if the air quality is safe for farm workers.`,
    }),
    generic: (name) => ({
      label: `Give me a simple update on ${name}`,
      prompt: `Give me a simple, plain-language summary of ${name} and flag anything I should check.`,
    }),
    compare: (a, b) => ({
      label: 'Compare field conditions and water use',
      prompt: `Compare ${a} and ${b} in plain language—what stands out?`,
    }),
  },
  el: {
    water: (name) => ({
      label: 'Χρειάζονται πότισμα τα χωράφια σήμερα;',
      prompt: `Με βάση το ${name}, πρέπει να ποτίσω σήμερα; Πες το απλά.`,
    }),
    crop: (name) => ({
      label: 'Ποιες καλλιέργειες έδωσαν την καλύτερη απόδοση;',
      prompt: `Σύμφωνα με το ${name}, ποιες καλλιέργειες είχαν την καλύτερη σοδειά ανά εκτάριο;`,
    }),
    air: (name) => ({
      label: 'Είναι ασφαλής ο αέρας για εργασία στο χωράφι;',
      prompt: `Έλεγξε το ${name} και πες μου αν ο αέρας είναι ασφαλής για τους εργάτες.`,
    }),
    generic: (name) => ({
      label: `Απλή ενημέρωση για: ${name}`,
      prompt: `Δώσε μου μια απλή σύνοψη για το ${name} και πες μου αν θέλει κάτι έλεγχο.`,
    }),
    compare: (a, b) => ({
      label: 'Σύγκριση συνθηκών και χρήσης νερού',
      prompt: `Σύγκρινε με απλά λόγια το ${a} και το ${b}—τι ξεχωρίζει;`,
    }),
  },
  sl: {
    water: (name) => ({
      label: 'Ali moram danes zalivati polja?',
      prompt: `Ali moram glede na ${name} danes zalivati polja? Odgovori preprosto.`,
    }),
    crop: (name) => ({
      label: 'Kateri pridelki so dali najboljši pridelek?',
      prompt: `Kateri pridelki v ${name} so imeli največji pridelek na hektar?`,
    }),
    air: (name) => ({
      label: 'Ali je zrak zunaj varen za delo na polju?',
      prompt: `Preveri ${name} in povej, ali je kakovost zraka varna za delavce na polju.`,
    }),
    generic: (name) => ({
      label: `Preprost pregled za ${name}`,
      prompt: `Pripravi preprost povzetek za ${name} in izpostavi, če je treba kaj preveriti.`,
    }),
    compare: (a, b) => ({
      label: 'Primerjaj razmere na polju in porabo vode',
      prompt: `Preprosto primerjaj ${a} in ${b} — kaj najbolj izstopa?`,
    }),
  },
  ro: {
    water: (name) => ({
      label: 'Ar trebui să ud câmpurile astăzi?',
      prompt: `Pe baza datelor din ${name}, ar trebui să irig astăzi? Explică simplu.`,
    }),
    crop: (name) => ({
      label: 'Ce culturi au dat cea mai bună recoltă?',
      prompt: `Uitându-ne la ${name}, ce culturi au avut cel mai bun randament la hectar?`,
    }),
    air: (name) => ({
      label: 'Este aerul de afară sigur pentru lucrători?',
      prompt: `Verifică ${name} și spune-mi dacă aerul este sigur pentru lucrătorii din câmp.`,
    }),
    generic: (name) => ({
      label: `Rezumat simplu pentru ${name}`,
      prompt: `Oferă un rezumat simplu pentru ${name} și spune-mi dacă trebuie verificat ceva.`,
    }),
    compare: (a, b) => ({
      label: 'Compară condițiile din câmp și apa folosită',
      prompt: `Compară pe scurt ${a} și ${b} — ce iese în evidență?`,
    }),
  },
};

export function buildDynamicFarmSuggestions(language, datasets = []) {
  const copy = SUGGESTION_COPY[language] || SUGGESTION_COPY.en;

  if (!Array.isArray(datasets) || datasets.length === 0) {
    return [
      {
        icon: 'compass',
        label: 'Check what farm sources are connected',
        prompt: 'What farm and weather information is currently connected?',
      },
    ];
  }

  const items = [];
  const usedLabels = new Set();

  datasets.forEach((ds) => {
    if (items.length >= 3) return;
    const labelName = cleanSourceLabel(ds) || 'your farm data';
    const textBlob = `${ds?.domain || ''} ${ds?.name || ''} ${ds?.description || ''}`.toLowerCase();

    let icon = 'compass';
    let built;

    if (/water|irrigat|moisture|soil/.test(textBlob)) {
      icon = 'water';
      built = copy.water(ds.name || labelName);
    } else if (/crop|yield|harvest/.test(textBlob)) {
      icon = 'sprout';
      built = copy.crop(ds.name || labelName);
    } else if (/air|environment|pm2|pm10/.test(textBlob)) {
      icon = 'wind';
      built = copy.air(ds.name || labelName);
    } else {
      icon = 'compass';
      built = copy.generic(labelName);
    }

    if (!usedLabels.has(built.label)) {
      usedLabels.add(built.label);
      items.push({ icon, ...built });
    }
  });

  if (datasets.length >= 2 && items.length < 4) {
    const a = datasets[0]?.name || cleanSourceLabel(datasets[0]);
    const b = datasets[1]?.name || cleanSourceLabel(datasets[1]);
    if (a && b) {
      const built = copy.compare(a, b);
      if (!usedLabels.has(built.label)) {
        items.push({ icon: 'compass', ...built });
      }
    }
  }

  return items.slice(0, 4);
}
