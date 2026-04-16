/**
 * BinarioLive - Applicazione Principale
 *
 * Gestisce l'interfaccia utente, gli eventi e il coordinamento
 * tra i vari moduli (API, i18n, Map).
 */

const App = {
    // Stato corrente dell'applicazione
    state: {
        stazioneCorrente: null,   // {codice, nome, regione, lat, lon}
        tabCorrente: 'partenze',  // 'partenze' | 'arrivi'
        tema: 'light',
        timerStats: null,         // Intervallo aggiornamento statistiche
        timerBoard: null,         // Intervallo aggiornamento tabellone
    },

    /**
     * Inizializzazione dell'app al caricamento della pagina
     */
    init() {
        // Carica tema salvato
        this.loadTheme();
        // Inizializza traduzioni
        I18N.init();
        // Collega eventi UI
        this.bindEvents();
        // Carica stazioni recenti da localStorage
        this.renderRecentStations();
        // Avvia contatore statistiche
        this.loadStats();
        this.state.timerStats = setInterval(() => this.loadStats(), 60000);
    },

    // ==========================================================
    // TEMA CHIARO / SCURO
    // ==========================================================

    loadTheme() {
        const saved = localStorage.getItem('binarioLive_theme') || 'light';
        this.setTheme(saved);
    },

    setTheme(theme) {
        this.state.tema = theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('binarioLive_theme', theme);
        const toggle = document.getElementById('themeToggle');
        if (toggle) toggle.checked = (theme === 'dark');
    },

    toggleTheme() {
        this.setTheme(this.state.tema === 'light' ? 'dark' : 'light');
    },

    // ==========================================================
    // EVENTI UI
    // ==========================================================

    bindEvents() {
        // Tema
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.addEventListener('change', () => this.toggleTheme());
        }

        // Lingua
        const langBtns = document.querySelectorAll('[data-lang]');
        langBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                I18N.setLang(btn.dataset.lang);
                langBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                // Ricarica dati con nuova lingua se c'è una stazione
                if (this.state.stazioneCorrente) {
                    this.loadBoard();
                }
            });
        });

        // Ricerca stazione con autocompletamento
        const searchInput = document.getElementById('searchStation');
        if (searchInput) {
            let debounceTimer = null;
            searchInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    this.handleStationSearch(searchInput.value);
                }, 300);
            });
            // Chiudi dropdown cliccando fuori
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.search-wrapper')) {
                    this.hideDropdown('stationDropdown');
                }
            });
        }

        // Ricerca treno
        const trainInput = document.getElementById('searchTrain');
        if (trainInput) {
            let debounceTimer = null;
            trainInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    this.handleTrainSearch(trainInput.value);
                }, 300);
            });
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.search-wrapper-train')) {
                    this.hideDropdown('trainDropdown');
                }
            });
        }

        // Tab partenze/arrivi
        document.querySelectorAll('[data-tab]').forEach(tab => {
            tab.addEventListener('click', () => {
                this.switchTab(tab.dataset.tab);
            });
        });

        // Pulsante aggiorna statistiche
        const refreshStats = document.getElementById('refreshStats');
        if (refreshStats) {
            refreshStats.addEventListener('click', () => this.loadStats());
        }

        // Pulsante cancella cronologia
        const clearHistory = document.getElementById('clearHistory');
        if (clearHistory) {
            clearHistory.addEventListener('click', () => {
                localStorage.removeItem('binarioLive_recentStations');
                this.renderRecentStations();
            });
        }
    },

    // ==========================================================
    // AUTOCOMPLETAMENTO STAZIONE
    // ==========================================================

    async handleStationSearch(query) {
        const dropdown = document.getElementById('stationDropdown');
        if (!dropdown) return;

        if (query.length < 2) {
            this.hideDropdown('stationDropdown');
            return;
        }

        try {
            const results = await API.cercaStazione(query);
            if (!results || results.length === 0) {
                dropdown.innerHTML = `<div class="dropdown-item no-result">${I18N.t('nessunRisultato')}</div>`;
            } else {
                dropdown.innerHTML = results.map(s => `
                    <div class="dropdown-item" data-codice="${s.codice}" data-nome="${s.nome}">
                        <span class="station-icon">🚉</span>
                        <span class="station-name">${s.nome}</span>
                        <span class="station-code">${s.codice}</span>
                    </div>
                `).join('');

                // Click su un risultato
                dropdown.querySelectorAll('.dropdown-item[data-codice]').forEach(item => {
                    item.addEventListener('click', () => {
                        this.selectStation(item.dataset.codice, item.dataset.nome);
                        this.hideDropdown('stationDropdown');
                    });
                });
            }
            dropdown.classList.add('show');
        } catch (err) {
            dropdown.innerHTML = `<div class="dropdown-item error">${I18N.t('erroreRicerca')}</div>`;
            dropdown.classList.add('show');
        }
    },

    // ==========================================================
    // AUTOCOMPLETAMENTO TRENO
    // ==========================================================

    async handleTrainSearch(query) {
        const dropdown = document.getElementById('trainDropdown');
        if (!dropdown) return;

        if (query.length < 1) {
            this.hideDropdown('trainDropdown');
            return;
        }

        try {
            const results = await API.cercaTreno(query);
            if (!results || results.length === 0) {
                dropdown.innerHTML = `<div class="dropdown-item no-result">${I18N.t('nessunRisultato')}</div>`;
            } else {
                dropdown.innerHTML = results.map(t => `
                    <div class="dropdown-item" data-treno="${t.numeroTreno}" data-origine="${t.codOrigine}">
                        <span class="train-icon">🚆</span>
                        <span class="train-desc">${t.descrizione}</span>
                    </div>
                `).join('');

                dropdown.querySelectorAll('.dropdown-item[data-treno]').forEach(item => {
                    item.addEventListener('click', () => {
                        this.loadTrainDetail(item.dataset.treno, item.dataset.origine);
                        this.hideDropdown('trainDropdown');
                        document.getElementById('searchTrain').value = item.dataset.treno;
                    });
                });
            }
            dropdown.classList.add('show');
        } catch (err) {
            dropdown.innerHTML = `<div class="dropdown-item error">${I18N.t('erroreRicerca')}</div>`;
            dropdown.classList.add('show');
        }
    },

    hideDropdown(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('show');
    },

    // ==========================================================
    // SELEZIONE STAZIONE
    // ==========================================================

    async selectStation(codice, nome) {
        // Aggiorna stato
        this.state.stazioneCorrente = { codice, nome };

        // Aggiorna UI
        document.getElementById('searchStation').value = nome;
        const title = document.getElementById('boardTitle');
        if (title) title.textContent = `${I18N.t('treniDa')} ${nome}`;

        // Mostra la sezione del tabellone
        document.getElementById('boardSection')?.classList.add('visible');

        // Salva nelle stazioni recenti (localStorage)
        this.saveRecentStation(codice, nome);

        // Salva ricerca nel DB (fire and forget)
        API.salvaRicerca(codice, nome).catch(() => {});

        // Carica partenze/arrivi
        this.loadBoard();

        // Carica dettaglio stazione per la mappa e il meteo
        try {
            const dettaglio = await API.dettaglioStazione(codice);
            this.state.stazioneCorrente = {
                ...this.state.stazioneCorrente,
                ...dettaglio,
            };

            // Mostra stazione sulla mappa
            if (typeof TrainMap !== 'undefined') {
                TrainMap.init('mapContainer');
                TrainMap.showStation({
                    nome: nome,
                    codice: codice,
                    lat: dettaglio.lat,
                    lon: dettaglio.lon,
                });
            }

            // Carica meteo per la regione della stazione
            if (dettaglio.regione) {
                this.loadWeather(dettaglio.regione);
            }
        } catch (err) {
            console.warn('Dettaglio stazione non disponibile:', err);
        }
    },

    // ==========================================================
    // TABELLONE PARTENZE / ARRIVI
    // ==========================================================

    switchTab(tab) {
        this.state.tabCorrente = tab;
        document.querySelectorAll('[data-tab]').forEach(t => {
            t.classList.toggle('active', t.dataset.tab === tab);
        });
        this.loadBoard();
    },

    async loadBoard() {
        const stazione = this.state.stazioneCorrente;
        if (!stazione) return;

        const tableBody = document.getElementById('trainTableBody');
        if (!tableBody) return;

        // Mostra caricamento
        tableBody.innerHTML = `<tr><td colspan="6" class="loading-cell">${I18N.t('caricamento')}</td></tr>`;

        try {
            const treni = this.state.tabCorrente === 'partenze'
                ? await API.partenze(stazione.codice)
                : await API.arrivi(stazione.codice);

            if (!treni || treni.length === 0) {
                tableBody.innerHTML = `<tr><td colspan="6" class="empty-cell">${I18N.t('nessunRisultato')}</td></tr>`;
                return;
            }

            // Aggiorna intestazioni tabella in base al tab
            this.updateTableHeaders();

            tableBody.innerHTML = treni.map(t => this.renderTrainRow(t)).join('');

            // Click sulla riga per vedere il dettaglio
            tableBody.querySelectorAll('tr[data-treno]').forEach(row => {
                row.addEventListener('click', () => {
                    this.loadTrainDetail(
                        row.dataset.treno,
                        row.dataset.origine,
                        row.dataset.datapartenza
                    );
                });
            });
        } catch (err) {
            tableBody.innerHTML = `<tr><td colspan="6" class="error-cell">${I18N.t('erroreCaricamento')}</td></tr>`;
        }
    },

    updateTableHeaders() {
        const isPartenze = this.state.tabCorrente === 'partenze';
        const thDest = document.getElementById('thDestOrigin');
        const thOrario = document.getElementById('thOrario');
        if (thDest) thDest.textContent = I18N.t(isPartenze ? 'colDestinazione' : 'colOrigine');
        if (thOrario) thOrario.textContent = I18N.t('colOrario');
    },

    renderTrainRow(treno) {
        const isPartenze = this.state.tabCorrente === 'partenze';
        const orario = isPartenze
            ? (treno.compOrarioPartenza || '--')
            : (treno.compOrarioArrivo || '--');
        const destinazioneOrigine = isPartenze ? treno.destinazione : treno.origine;
        const ritardo = treno.ritardo || 0;
        const binProgrammato = treno.binarioProgrammato || '--';
        const binEffettivo = treno.binarioEffettivo || '--';
        const binario = binEffettivo !== '--' ? binEffettivo : binProgrammato;

        // Stato del treno
        let statoClass = 'status-ontime';
        let statoText = I18N.t('inOrario');
        if (ritardo > 0) {
            statoClass = 'status-delayed';
            statoText = `+${ritardo} ${I18N.t('ritardoMin')}`;
        } else if (ritardo < 0) {
            statoClass = 'status-early';
            statoText = `${ritardo} min`;
        }
        if (treno.subTitle && treno.subTitle.toLowerCase().includes('sopp')) {
            statoClass = 'status-cancelled';
            statoText = I18N.t('soppresso');
        }

        // Badge categoria treno
        const catClass = this.getCategoryClass(treno.categoria);

        return `
        <tr data-treno="${treno.numeroTreno}"
            data-origine="${treno.codOrigine || ''}"
            data-datapartenza="${treno.dataPartenzaTreno || ''}">
            <td>
                <span class="train-badge ${catClass}">${treno.categoria || ''}</span>
                <span class="train-number">${treno.numeroTreno || ''}</span>
            </td>
            <td class="dest-cell">${destinazioneOrigine || '--'}</td>
            <td>${orario}</td>
            <td><span class="${statoClass}">${statoText}</span></td>
            <td class="platform-cell">
                <span class="platform-num">${binario}</span>
            </td>
        </tr>`;
    },

    getCategoryClass(cat) {
        const c = (cat || '').toUpperCase();
        if (c.includes('FR') || c.includes('AV')) return 'cat-av';
        if (c.includes('IC') || c.includes('EC')) return 'cat-ic';
        if (c.includes('REG') || c.includes('RV')) return 'cat-reg';
        return 'cat-other';
    },

    // ==========================================================
    // DETTAGLIO TRENO
    // ==========================================================

    async loadTrainDetail(numero, codOrigine, dataPartenza) {
        const detailSection = document.getElementById('detailSection');
        const detailBody = document.getElementById('detailBody');
        if (!detailSection || !detailBody) return;

        detailSection.classList.add('visible');
        detailBody.innerHTML = `<div class="loading">${I18N.t('caricamento')}</div>`;

        try {
            const dettaglio = await API.dettaglioTreno(numero, codOrigine, dataPartenza);

            if (!dettaglio || !dettaglio.fermate) {
                detailBody.innerHTML = `<div class="empty">${I18N.t('nessunRisultato')}</div>`;
                return;
            }

            // Header del dettaglio
            const cat = dettaglio.categoria || '';
            const catClass = this.getCategoryClass(cat);
            let html = `
            <div class="detail-header">
                <span class="train-badge ${catClass} big">${cat}</span>
                <span class="detail-train-number">${dettaglio.numeroTreno || numero}</span>
                <span class="detail-route">
                    ${dettaglio.origine || ''} → ${dettaglio.destinazione || ''}
                </span>
            </div>
            <div class="stops-timeline">`;

            // Lista fermate come timeline
            dettaglio.fermate.forEach((f, i) => {
                const isFirst = i === 0;
                const isLast = i === dettaglio.fermate.length - 1;
                const ritArr = f.ritardoArrivo || 0;
                const ritPar = f.ritardoPartenza || 0;
                const ritardo = ritArr || ritPar;

                const arrProg = f.arrivoTeorico
                    ? new Date(f.arrivoTeorico).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
                    : '--';
                const parProg = f.partenzaTeorica
                    ? new Date(f.partenzaTeorica).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
                    : '--';
                const arrEff = f.arrivoReale
                    ? new Date(f.arrivoReale).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
                    : null;
                const parEff = f.partenzaReale
                    ? new Date(f.partenzaReale).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
                    : null;

                const binario = f.binarioEffettivoPartenzaDescrizione
                    || f.binarioProgrammatoPartenzaDescrizione || '--';

                let stopClass = 'stop-upcoming';
                if (f.actualFermataType === 1) stopClass = 'stop-done';
                if (f.actualFermataType === 0) stopClass = 'stop-cancelled';

                let statusIcon = '○';
                if (f.actualFermataType === 1) statusIcon = ritardo > 0 ? '⚠' : '✓';
                if (f.actualFermataType === 0) statusIcon = '✕';

                html += `
                <div class="stop-item ${stopClass} ${isFirst ? 'first' : ''} ${isLast ? 'last' : ''}">
                    <div class="stop-line">
                        <div class="stop-dot">${statusIcon}</div>
                    </div>
                    <div class="stop-info">
                        <div class="stop-station">${f.stazione || ''}</div>
                        <div class="stop-times">
                            ${!isFirst ? `<span class="time-label">Arr:</span> <span>${arrProg}</span>
                             ${arrEff ? `<span class="time-real">(${arrEff})</span>` : ''}` : ''}
                            ${!isLast ? `<span class="time-label">Par:</span> <span>${parProg}</span>
                             ${parEff ? `<span class="time-real">(${parEff})</span>` : ''}` : ''}
                        </div>
                        <div class="stop-meta">
                            ${ritardo > 0 ? `<span class="delay-badge">+${ritardo}'</span>` : ''}
                            ${ritardo === 0 && f.actualFermataType === 1 ? '<span class="ontime-badge">OK</span>' : ''}
                            <span class="platform-badge">Bin. ${binario}</span>
                        </div>
                    </div>
                </div>`;
            });

            html += '</div>';
            detailBody.innerHTML = html;

            // Mostra il percorso sulla mappa
            if (typeof TrainMap !== 'undefined') {
                TrainMap.init('mapContainer');
                TrainMap.showTrainRoute(dettaglio);
            }
            document.getElementById('mapSection')?.classList.add('visible');
            TrainMap.resize();

        } catch (err) {
            detailBody.innerHTML = `<div class="error">${I18N.t('erroreCaricamento')}</div>`;
            console.error('Errore dettaglio treno:', err);
        }
    },

    // ==========================================================
    // STATISTICHE TRENI CIRCOLANTI
    // ==========================================================

    async loadStats() {
        const container = document.getElementById('statsValue');
        const timeEl = document.getElementById('statsTime');
        if (!container) return;

        try {
            const data = await API.statistiche();
            // L'endpoint potrebbe restituire diversi formati
            if (typeof data === 'object') {
                // Cerca il campo con il conteggio
                const count = data.trpiena || data.trpienaRV || data.totale
                    || data.count || data.raw || JSON.stringify(data);
                container.textContent = typeof count === 'number'
                    ? count.toLocaleString('it-IT')
                    : count;
            } else {
                container.textContent = data;
            }
            if (timeEl) {
                timeEl.textContent = new Date().toLocaleTimeString('it-IT');
            }
        } catch (err) {
            container.textContent = '--';
            console.warn('Statistiche non disponibili:', err);
        }
    },

    // ==========================================================
    // METEO
    // ==========================================================

    async loadWeather(regione) {
        const container = document.getElementById('weatherInfo');
        if (!container) return;

        try {
            const data = await API.meteo(regione);
            if (data && typeof data === 'object') {
                // Mostra le info meteo disponibili
                let html = '<div class="weather-data">';
                if (data.datimeteo && Array.isArray(data.datimeteo)) {
                    data.datimeteo.forEach(m => {
                        html += `
                        <div class="weather-item">
                            <span class="weather-icon">${this.getWeatherIcon(m.descrizione || m.condizione || '')}</span>
                            <span class="weather-desc">${m.descrizione || m.condizione || ''}</span>
                            ${m.temperatura ? `<span class="weather-temp">${m.temperatura}°C</span>` : ''}
                        </div>`;
                    });
                } else {
                    // Formato generico: mostra i dati disponibili
                    const desc = data.descrizione || data.condizione || data.raw || '';
                    html += `
                    <div class="weather-item">
                        <span class="weather-icon">${this.getWeatherIcon(desc)}</span>
                        <span class="weather-desc">${desc || I18N.t('meteo')}</span>
                    </div>`;
                }
                html += '</div>';
                container.innerHTML = html;
            } else {
                container.innerHTML = '<span class="weather-na">N/A</span>';
            }
        } catch (err) {
            container.innerHTML = '<span class="weather-na">N/A</span>';
        }
    },

    getWeatherIcon(desc) {
        const d = (desc || '').toLowerCase();
        if (d.includes('sole') || d.includes('sereno') || d.includes('sun') || d.includes('clear')) return '☀️';
        if (d.includes('nuvol') || d.includes('cloud') || d.includes('coperto')) return '☁️';
        if (d.includes('pioggia') || d.includes('rain') || d.includes('piov')) return '🌧️';
        if (d.includes('tempor') || d.includes('thunder') || d.includes('storm')) return '⛈️';
        if (d.includes('neve') || d.includes('snow')) return '❄️';
        if (d.includes('nebbia') || d.includes('fog')) return '🌫️';
        if (d.includes('vento') || d.includes('wind')) return '💨';
        return '🌡️';
    },

    // ==========================================================
    // STAZIONI RECENTI (localStorage)
    // ==========================================================

    saveRecentStation(codice, nome) {
        let recenti = JSON.parse(localStorage.getItem('binarioLive_recentStations') || '[]');
        // Rimuovi se già presente
        recenti = recenti.filter(s => s.codice !== codice);
        // Aggiungi in cima
        recenti.unshift({ codice, nome, timestamp: Date.now() });
        // Mantieni max 8 stazioni
        recenti = recenti.slice(0, 8);
        localStorage.setItem('binarioLive_recentStations', JSON.stringify(recenti));
        this.renderRecentStations();
    },

    renderRecentStations() {
        const container = document.getElementById('recentStations');
        if (!container) return;

        const recenti = JSON.parse(localStorage.getItem('binarioLive_recentStations') || '[]');

        if (recenti.length === 0) {
            container.innerHTML = `<p class="empty-recent">${I18N.t('nessunaRicerca')}</p>`;
            return;
        }

        container.innerHTML = recenti.map(s => `
            <button class="recent-btn" data-codice="${s.codice}" data-nome="${s.nome}">
                <span class="recent-icon">🕐</span>
                <span class="recent-name">${s.nome}</span>
            </button>
        `).join('');

        container.querySelectorAll('.recent-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectStation(btn.dataset.codice, btn.dataset.nome);
            });
        });
    }
};

// Avvia l'app quando il DOM è pronto
document.addEventListener('DOMContentLoaded', () => App.init());
