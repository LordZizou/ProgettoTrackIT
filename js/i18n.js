/**
 * BinarioLive - Modulo Internazionalizzazione (i18n)
 *
 * Gestisce le traduzioni IT/EN dell'interfaccia.
 * Ogni stringa dell'app è identificata da una chiave e tradotta
 * in base alla lingua corrente.
 */

const I18N = {
    // Lingua corrente (default: italiano)
    currentLang: 'it',

    // Dizionario traduzioni
    translations: {
        it: {
            // Header
            appTitle: 'BinarioLive',
            appSubtitle: 'Monitoraggio Treni in Tempo Reale',
            searchPlaceholder: 'Cerca stazione...',
            trainSearchPlaceholder: 'Cerca numero treno...',

            // Navigazione
            tabPartenze: 'Partenze',
            tabArrivi: 'Arrivi',
            tabDettaglio: 'Dettaglio Treno',
            tabMappa: 'Mappa',

            // Tabella treni
            colTreno: 'Treno',
            colDestinazione: 'Destinazione',
            colOrigine: 'Origine',
            colOrario: 'Orario',
            colRitardo: 'Ritardo',
            colBinario: 'Binario',
            colStato: 'Stato',
            inOrario: 'In orario',
            ritardoMin: 'min di ritardo',
            soppresso: 'Soppresso',
            nonPartito: 'Non partito',
            binarioNonDisponibile: '--',

            // Dettaglio treno
            percorsoTreno: 'Percorso del treno',
            fermata: 'Fermata',
            arrivo: 'Arrivo',
            partenza: 'Partenza',
            ritardoFermata: 'Ritardo',
            binario: 'Binario',
            statoFermata: 'Stato',
            fermataSoppressa: 'Soppressa',
            fermataRegolare: 'Regolare',
            fermataEffettuata: 'Effettuata',
            fermataNonEffettuata: 'Da effettuare',
            treniDa: 'Treni da',

            // Statistiche
            statistiche: 'Statistiche',
            treniCircolanti: 'Treni in circolazione',
            aggiornaStatistiche: 'Aggiorna',
            ultimoAggiornamento: 'Ultimo aggiornamento',

            // Meteo
            meteo: 'Meteo',
            temperatura: 'Temperatura',
            condizioni: 'Condizioni',

            // Stazioni recenti
            stazioniRecenti: 'Stazioni Recenti',
            nessunaRicerca: 'Nessuna ricerca recente',
            cancellaCronologia: 'Cancella cronologia',

            // Mappa
            mappa: 'Mappa Percorso',
            mostraMappa: 'Mostra mappa',

            // Messaggi
            nessunRisultato: 'Nessun risultato trovato',
            erroreRicerca: 'Errore durante la ricerca',
            erroreCaricamento: 'Errore nel caricamento dei dati',
            caricamento: 'Caricamento...',
            selezionaStazione: 'Seleziona una stazione per iniziare',
            cercaTrenoMsg: 'Inserisci il numero del treno per cercarlo',

            // Tema
            temaChiaro: 'Tema Chiaro',
            temaScuro: 'Tema Scuro',

            // Footer
            footerCredits: 'Dati forniti da ViaggiaTreno - Trenitalia',
            footerDisclaimer: 'Progetto didattico - Non affiliato con Trenitalia',
        },

        en: {
            // Header
            appTitle: 'BinarioLive',
            appSubtitle: 'Real-Time Train Monitoring',
            searchPlaceholder: 'Search station...',
            trainSearchPlaceholder: 'Search train number...',

            // Navigation
            tabPartenze: 'Departures',
            tabArrivi: 'Arrivals',
            tabDettaglio: 'Train Detail',
            tabMappa: 'Map',

            // Train table
            colTreno: 'Train',
            colDestinazione: 'Destination',
            colOrigine: 'Origin',
            colOrario: 'Time',
            colRitardo: 'Delay',
            colBinario: 'Platform',
            colStato: 'Status',
            inOrario: 'On time',
            ritardoMin: 'min delay',
            soppresso: 'Cancelled',
            nonPartito: 'Not departed',
            binarioNonDisponibile: '--',

            // Train detail
            percorsoTreno: 'Train Route',
            fermata: 'Stop',
            arrivo: 'Arrival',
            partenza: 'Departure',
            ritardoFermata: 'Delay',
            binario: 'Platform',
            statoFermata: 'Status',
            fermataSoppressa: 'Cancelled',
            fermataRegolare: 'Regular',
            fermataEffettuata: 'Completed',
            fermataNonEffettuata: 'Upcoming',
            treniDa: 'Trains from',

            // Statistics
            statistiche: 'Statistics',
            treniCircolanti: 'Trains running',
            aggiornaStatistiche: 'Refresh',
            ultimoAggiornamento: 'Last update',

            // Weather
            meteo: 'Weather',
            temperatura: 'Temperature',
            condizioni: 'Conditions',

            // Recent stations
            stazioniRecenti: 'Recent Stations',
            nessunaRicerca: 'No recent searches',
            cancellaCronologia: 'Clear history',

            // Map
            mappa: 'Route Map',
            mostraMappa: 'Show map',

            // Messages
            nessunRisultato: 'No results found',
            erroreRicerca: 'Search error',
            erroreCaricamento: 'Error loading data',
            caricamento: 'Loading...',
            selezionaStazione: 'Select a station to begin',
            cercaTrenoMsg: 'Enter a train number to search',

            // Theme
            temaChiaro: 'Light Theme',
            temaScuro: 'Dark Theme',

            // Footer
            footerCredits: 'Data provided by ViaggiaTreno - Trenitalia',
            footerDisclaimer: 'Educational project - Not affiliated with Trenitalia',
        }
    },

    /**
     * Inizializza la lingua dall'ultimo salvataggio o dal browser
     */
    init() {
        const saved = localStorage.getItem('binarioLive_lang');
        if (saved && this.translations[saved]) {
            this.currentLang = saved;
        } else {
            // Rileva la lingua del browser
            const browserLang = navigator.language.substring(0, 2);
            this.currentLang = this.translations[browserLang] ? browserLang : 'it';
        }
        this.applyTranslations();
    },

    /**
     * Cambia la lingua corrente
     * @param {string} lang - Codice lingua ('it' o 'en')
     */
    setLang(lang) {
        if (!this.translations[lang]) return;
        this.currentLang = lang;
        localStorage.setItem('binarioLive_lang', lang);
        this.applyTranslations();
    },

    /**
     * Ottieni una stringa tradotta per chiave
     * @param {string} key - Chiave della traduzione
     * @returns {string} Testo tradotto o la chiave stessa come fallback
     */
    t(key) {
        return this.translations[this.currentLang]?.[key] ?? key;
    },

    /**
     * Applica le traduzioni a tutti gli elementi con attributo data-i18n
     */
    applyTranslations() {
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            const text = this.t(key);

            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                el.placeholder = text;
            } else {
                el.textContent = text;
            }
        });

        // Aggiorna anche i placeholder con data-i18n-placeholder
        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            const key = el.getAttribute('data-i18n-placeholder');
            el.placeholder = this.t(key);
        });

        // Aggiorna attributo lang dell'HTML
        document.documentElement.lang = this.currentLang;
    }
};
