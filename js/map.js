/**
 * BinarioLive - Modulo Mappa (Leaflet.js)
 *
 * Gestisce la mappa interattiva per visualizzare:
 * - La posizione della stazione selezionata
 * - Il percorso di un treno con tutte le fermate
 * - Marker colorati in base allo stato (in orario, ritardo, ecc.)
 */

const TrainMap = {
    map: null,          // Istanza Leaflet
    markersLayer: null, // Layer group per i marker
    routeLayer: null,   // Layer group per la polyline del percorso
    isInitialized: false,

    // Coordinate default: centro Italia
    DEFAULT_CENTER: [41.9028, 12.4964],
    DEFAULT_ZOOM: 6,

    // Coordinate approssimative delle stazioni principali (cache locale)
    // Usate come fallback quando non sono disponibili lat/lon dal server
    stationCoords: {
        'S01700': [45.0610, 7.6783],   // Torino Porta Nuova
        'S01700': [45.0610, 7.6783],   // Torino PN
        'S08409': [45.4861, 9.2042],   // Milano Centrale
        'S09218': [45.4410, 10.9868],  // Verona Porta Nuova
        'S02581': [44.5353, 11.3422],  // Bologna Centrale
        'S09600': [45.4414, 12.3212],  // Venezia Santa Lucia
        'S06000': [44.1021, 9.8244],   // La Spezia Centrale
        'S05043': [43.7764, 11.2479],  // Firenze S.M.N.
        'S08217': [41.8932, 12.5012],  // Roma Termini
        'S09726': [40.8518, 14.2681],  // Napoli Centrale
        'S12210': [38.1037, 13.3622],  // Palermo Centrale
        'S11527': [39.2065, 9.1304],   // Cagliari
    },

    /**
     * Inizializza la mappa nel container specificato
     * @param {string} containerId - ID dell'elemento HTML container
     */
    init(containerId) {
        if (this.isInitialized) {
            // Se la mappa esiste già, ridimensiona
            this.map.invalidateSize();
            return;
        }

        const container = document.getElementById(containerId);
        if (!container) {
            console.warn('[Map] Container non trovato:', containerId);
            return;
        }

        // Crea la mappa Leaflet
        this.map = L.map(containerId, {
            zoomControl: true,
            scrollWheelZoom: true,
        }).setView(this.DEFAULT_CENTER, this.DEFAULT_ZOOM);

        // Tile layer OpenStreetMap
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 18,
        }).addTo(this.map);

        // Layer groups per marker e percorsi
        this.markersLayer = L.layerGroup().addTo(this.map);
        this.routeLayer = L.layerGroup().addTo(this.map);

        this.isInitialized = true;
    },

    /**
     * Pulisce tutti i marker e percorsi dalla mappa
     */
    clear() {
        if (this.markersLayer) this.markersLayer.clearLayers();
        if (this.routeLayer) this.routeLayer.clearLayers();
    },

    /**
     * Mostra una singola stazione sulla mappa
     * @param {object} stazione - {nome, codice, lat, lon}
     */
    showStation(stazione) {
        if (!this.isInitialized) return;
        this.clear();

        const coords = this.getCoords(stazione);
        if (!coords) return;

        // Marker della stazione con icona personalizzata
        const marker = L.marker(coords, {
            icon: this.createIcon('station'),
        }).addTo(this.markersLayer);

        marker.bindPopup(`
            <div class="map-popup">
                <strong>${stazione.nome || stazione.nomeLungo || ''}</strong><br>
                <small>Codice: ${stazione.codice || stazione.codStazione || ''}</small>
            </div>
        `).openPopup();

        this.map.setView(coords, 13);
    },

    /**
     * Mostra il percorso completo di un treno sulla mappa
     * @param {object} dettaglio - Dati da andamentoTreno con array 'fermate'
     */
    showTrainRoute(dettaglio) {
        if (!this.isInitialized || !dettaglio?.fermate) return;
        this.clear();

        const fermate = dettaglio.fermate;
        const routeCoords = [];

        fermate.forEach((fermata, index) => {
            const coords = this.getCoords({
                codice: fermata.id,
                lat: fermata.lat,
                lon: fermata.lon,
            });

            if (!coords) return;
            routeCoords.push(coords);

            // Determina il tipo di marker in base allo stato della fermata
            let iconType = 'upcoming';  // Default: fermata da effettuare
            if (fermata.actualFermataType === 0 || fermata.tipoFermata === 'S') {
                iconType = 'cancelled';   // Soppressa
            } else if (fermata.ritardoArrivo !== undefined && fermata.ritardoArrivo !== null &&
                       fermata.actualFermataType === 1) {
                iconType = fermata.ritardoArrivo > 0 ? 'delayed' : 'ontime';
            }

            // Prima e ultima fermata hanno icona diversa
            if (index === 0) iconType = 'origin';
            if (index === fermate.length - 1) iconType = 'destination';

            const marker = L.marker(coords, {
                icon: this.createIcon(iconType),
            }).addTo(this.markersLayer);

            // Popup con info fermata
            const orarioArr = fermata.arrivoReale
                ? new Date(fermata.arrivoReale).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
                : (fermata.programmata ? new Date(fermata.programmata).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '--');
            const ritardo = fermata.ritardoArrivo || fermata.ritardoPartenza || 0;

            marker.bindPopup(`
                <div class="map-popup">
                    <strong>${fermata.stazione || ''}</strong><br>
                    Orario: ${orarioArr}<br>
                    ${ritardo > 0 ? `<span class="delay">+${ritardo} min</span>` : '<span class="ontime">In orario</span>'}
                    ${fermata.binarioEffettivoPartenzaDescrizione ? '<br>Bin. ' + fermata.binarioEffettivoPartenzaDescrizione : ''}
                </div>
            `);
        });

        // Disegna la linea del percorso
        if (routeCoords.length > 1) {
            const polyline = L.polyline(routeCoords, {
                color: '#e63946',
                weight: 3,
                opacity: 0.8,
                dashArray: '10, 6',
            }).addTo(this.routeLayer);

            // Zoom per mostrare tutto il percorso
            this.map.fitBounds(polyline.getBounds(), { padding: [30, 30] });
        } else if (routeCoords.length === 1) {
            this.map.setView(routeCoords[0], 12);
        }
    },

    /**
     * Ricava le coordinate [lat, lon] da un oggetto stazione/fermata
     * @param {object} obj - Oggetto con possibili campi lat/lon/codice
     * @returns {Array|null} [lat, lon] o null
     */
    getCoords(obj) {
        if (obj.lat && obj.lon) {
            return [parseFloat(obj.lat), parseFloat(obj.lon)];
        }
        // Fallback: coordinate salvate localmente
        const code = obj.codice || obj.id || '';
        return this.stationCoords[code] || null;
    },

    /**
     * Crea un'icona DivIcon personalizzata per Leaflet
     * @param {string} type - Tipo: 'station', 'origin', 'destination', 'ontime', 'delayed', 'cancelled', 'upcoming'
     * @returns {L.DivIcon}
     */
    createIcon(type) {
        const colors = {
            station: '#1d3557',
            origin: '#2a9d8f',
            destination: '#e63946',
            ontime: '#2a9d8f',
            delayed: '#e9c46a',
            cancelled: '#6c757d',
            upcoming: '#457b9d',
        };

        const symbols = {
            station: '🚉',
            origin: '🟢',
            destination: '🏁',
            ontime: '✓',
            delayed: '⚠',
            cancelled: '✕',
            upcoming: '○',
        };

        const color = colors[type] || colors.upcoming;
        const symbol = symbols[type] || '○';

        return L.divIcon({
            className: 'custom-map-marker',
            html: `<div class="marker-pin" style="background-color:${color}">
                       <span>${symbol}</span>
                   </div>`,
            iconSize: [30, 40],
            iconAnchor: [15, 40],
            popupAnchor: [0, -40],
        });
    },

    /**
     * Ridimensiona la mappa (da chiamare quando il container cambia dimensione)
     */
    resize() {
        if (this.map) {
            setTimeout(() => this.map.invalidateSize(), 100);
        }
    }
};
