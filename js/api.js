/**
 * BinarioLive - Client API
 *
 * Modulo che gestisce tutte le chiamate fetch verso il backend PHP.
 * Ogni metodo restituisce una Promise con i dati JSON.
 */

const API = {
    // Path base delle API PHP (relativo alla root del sito)
    basePath: 'api',

    /**
     * Effettua una richiesta GET generica
     * @param {string} endpoint - File PHP da chiamare (es. 'stazioni.php')
     * @param {object} params   - Parametri query string
     * @returns {Promise<any>} Dati della risposta JSON
     */
    async get(endpoint, params = {}) {
        const url = new URL(`${this.basePath}/${endpoint}`, window.location.origin);
        Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== null) {
                url.searchParams.set(k, v);
            }
        });

        try {
            const response = await fetch(url.toString());
            if (!response.ok) {
                const errData = await response.json().catch(() => null);
                throw new Error(errData?.messaggio || `Errore HTTP ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error(`[API] Errore in GET ${endpoint}:`, error);
            throw error;
        }
    },

    /**
     * Effettua una richiesta POST generica
     * @param {string} endpoint - File PHP
     * @param {object} body     - Dati da inviare come JSON
     * @returns {Promise<any>}
     */
    async post(endpoint, body = {}) {
        const url = `${this.basePath}/${endpoint}`;

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            if (!response.ok) {
                const errData = await response.json().catch(() => null);
                throw new Error(errData?.messaggio || `Errore HTTP ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error(`[API] Errore in POST ${endpoint}:`, error);
            throw error;
        }
    },

    // ==========================================================
    // STAZIONI
    // ==========================================================

    /**
     * Autocompletamento stazioni
     * @param {string} query - Testo parziale (min 2 caratteri)
     * @returns {Promise<Array<{nome: string, codice: string}>>}
     */
    async cercaStazione(query) {
        return this.get('stazioni.php', { action: 'autocomplete', q: query });
    },

    /**
     * Dettaglio completo di una stazione
     * @param {string} codice - Codice stazione (es. 'S01700')
     * @returns {Promise<object>}
     */
    async dettaglioStazione(codice) {
        return this.get('stazioni.php', { action: 'dettaglio', codice });
    },

    /**
     * ID regione di una stazione
     * @param {string} codice
     * @returns {Promise<{regione: number}>}
     */
    async regioneStazione(codice) {
        return this.get('stazioni.php', { action: 'regione', codice });
    },

    /**
     * Salva una ricerca nel DB (per statistiche)
     * @param {string} codice - Codice stazione
     * @param {string} nome   - Nome stazione
     */
    async salvaRicerca(codice, nome) {
        return this.post('stazioni.php?action=salva_ricerca', { codice, nome });
    },

    /**
     * Stazioni più cercate
     * @returns {Promise<Array>}
     */
    async stazioniRecenti() {
        return this.get('stazioni.php', { action: 'recenti' });
    },

    // ==========================================================
    // TRENI
    // ==========================================================

    /**
     * Treni in partenza da una stazione
     * @param {string} codiceStazione
     * @param {number} [timestamp] - Timestamp in ms (default: ora corrente)
     * @returns {Promise<Array>}
     */
    async partenze(codiceStazione, timestamp = null) {
        const params = { action: 'partenze', stazione: codiceStazione };
        if (timestamp) params.timestamp = timestamp;
        return this.get('treni.php', params);
    },

    /**
     * Treni in arrivo a una stazione
     * @param {string} codiceStazione
     * @param {number} [timestamp]
     * @returns {Promise<Array>}
     */
    async arrivi(codiceStazione, timestamp = null) {
        const params = { action: 'arrivi', stazione: codiceStazione };
        if (timestamp) params.timestamp = timestamp;
        return this.get('treni.php', params);
    },

    /**
     * Dettaglio percorso di un treno (fermate, ritardi, ecc.)
     * @param {string} numeroTreno
     * @param {string} [codOrigine] - Se omesso, verrà cercato automaticamente
     * @param {number} [dataPartenza] - Timestamp in ms
     * @returns {Promise<object>}
     */
    async dettaglioTreno(numeroTreno, codOrigine = null, dataPartenza = null) {
        const params = { action: 'dettaglio', treno: numeroTreno };
        if (codOrigine) params.origine = codOrigine;
        if (dataPartenza) params.data = dataPartenza;
        return this.get('treni.php', params);
    },

    /**
     * Cerca un treno per numero (trova la stazione di origine)
     * @param {string} numero
     * @returns {Promise<Array<{descrizione: string, numeroTreno: string, codOrigine: string}>>}
     */
    async cercaTreno(numero) {
        return this.get('treni.php', { action: 'cerca', numero });
    },

    // ==========================================================
    // STATISTICHE
    // ==========================================================

    /**
     * Statistiche treni circolanti in tempo reale
     * @param {number} [timestamp] - default: ora corrente
     * @returns {Promise<object>}
     */
    async statistiche(timestamp = null) {
        const params = {};
        if (timestamp) params.timestamp = timestamp;
        return this.get('statistiche.php', params);
    },

    // ==========================================================
    // METEO
    // ==========================================================

    /**
     * Dati meteo per una regione
     * @param {number} [regione=0] - 0 = tutta Italia
     * @returns {Promise<object>}
     */
    async meteo(regione = 0) {
        return this.get('meteo.php', { regione });
    },

    // ==========================================================
    // LINGUA
    // ==========================================================

    /**
     * Traduzioni da ViaggiaTreno
     * @param {string} lang - 'it' o 'en'
     * @returns {Promise<object>}
     */
    async traduzioni(lang = 'it') {
        return this.get('lingua.php', { lang });
    }
};
