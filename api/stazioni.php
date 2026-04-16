<?php
/**
 * BinarioLive - API Stazioni
 *
 * Gestisce autocompletamento, dettagli stazione e storico ricerche.
 *
 * Endpoint:
 *   GET ?action=autocomplete&q=roma     → Autocompletamento stazione
 *   GET ?action=dettaglio&codice=S01700  → Dettaglio stazione
 *   GET ?action=regione&codice=S01700    → ID regione della stazione
 *   GET ?action=recenti                  → Stazioni più cercate
 *   POST ?action=salva_ricerca           → Salva una ricerca nel DB
 */

require_once __DIR__ . '/config.php';

$action = $_GET['action'] ?? '';

switch ($action) {

    // --------------------------------------------------
    // Autocompletamento: cerca stazioni per nome parziale
    // Usa l'endpoint cercaStazione (JSON) di ViaggiaTreno
    // --------------------------------------------------
    case 'autocomplete':
        $query = trim($_GET['q'] ?? '');
        if (strlen($query) < 2) {
            jsonResponse([]);
        }

        // Prova prima cercaStazione (JSON), poi autocompletaStazione (testo)
        $response = viaggiaTrenoRequest('cercaStazione/' . urlencode($query));

        if ($response !== false) {
            $data = json_decode($response, true);
            if (is_array($data)) {
                // Normalizza il formato di risposta
                $risultati = array_map(function ($s) {
                    return [
                        'nome'   => $s['nomeLungo'] ?? $s['nomeBreve'] ?? $s['nomeCitta'] ?? '',
                        'codice' => $s['id'] ?? '',
                    ];
                }, $data);
                jsonResponse($risultati);
            }
        }

        // Fallback: autocompletaStazione (formato testo pipe-separated)
        $response = viaggiaTrenoRequest('autocompletaStazione/' . urlencode($query));
        if ($response === false) {
            jsonError('Impossibile contattare ViaggiaTreno', 503);
        }

        $righe     = explode("\n", trim($response));
        $risultati = [];
        foreach ($righe as $riga) {
            $riga = trim($riga);
            if (empty($riga)) continue;
            // Formato: "NOME STAZIONE\tCODICE" oppure "NOME STAZIONE|CODICE"
            $parti = preg_split('/[\t|]/', $riga);
            if (count($parti) >= 2) {
                $risultati[] = [
                    'nome'   => trim($parti[0]),
                    'codice' => trim($parti[1]),
                ];
            }
        }

        jsonResponse($risultati);
        break;

    // --------------------------------------------------
    // Dettaglio stazione: informazioni complete
    // --------------------------------------------------
    case 'dettaglio':
        $codice = trim($_GET['codice'] ?? '');
        if (empty($codice)) {
            jsonError('Codice stazione mancante', 400);
        }

        // Prima ottieni la regione
        $regResponse = viaggiaTrenoRequest('regione/' . urlencode($codice));
        if ($regResponse === false) {
            jsonError('Impossibile ottenere la regione', 503);
        }
        $regione = intval(trim($regResponse));

        // Poi ottieni il dettaglio completo
        $detResponse = viaggiaTrenoRequest('dettaglioStazione/' . urlencode($codice) . '/' . $regione);
        if ($detResponse === false) {
            jsonError('Impossibile ottenere i dettagli della stazione', 503);
        }

        $dettaglio = json_decode($detResponse, true);
        if (!$dettaglio) {
            jsonError('Risposta non valida da ViaggiaTreno', 502);
        }

        // Salva/aggiorna la stazione nel DB (cache)
        $db = getDB();
        if ($db) {
            $stmt = $db->prepare(
                'INSERT INTO stazioni (codice, nome, regione, latitudine, longitudine)
                 VALUES (:codice, :nome, :regione, :lat, :lon)
                 ON DUPLICATE KEY UPDATE
                    nome = VALUES(nome),
                    regione = VALUES(regione),
                    latitudine = VALUES(latitudine),
                    longitudine = VALUES(longitudine)'
            );
            $stmt->execute([
                ':codice'  => $codice,
                ':nome'    => $dettaglio['nomeLungo'] ?? $dettaglio['nomeBreve'] ?? '',
                ':regione' => $regione,
                ':lat'     => $dettaglio['lat'] ?? null,
                ':lon'     => $dettaglio['lon'] ?? null,
            ]);
        }

        // Aggiungi la regione ai dati di risposta
        $dettaglio['regione'] = $regione;
        jsonResponse($dettaglio);
        break;

    // --------------------------------------------------
    // Regione: ottieni l'ID regione per un codice stazione
    // --------------------------------------------------
    case 'regione':
        $codice = trim($_GET['codice'] ?? '');
        if (empty($codice)) {
            jsonError('Codice stazione mancante', 400);
        }

        $response = viaggiaTrenoRequest('regione/' . urlencode($codice));
        if ($response === false) {
            jsonError('Impossibile ottenere la regione', 503);
        }

        jsonResponse(['regione' => intval(trim($response))]);
        break;

    // --------------------------------------------------
    // Salva ricerca: registra nel DB la stazione cercata
    // --------------------------------------------------
    case 'salva_ricerca':
        $input = json_decode(file_get_contents('php://input'), true);
        $codice = $input['codice'] ?? '';
        $nome   = $input['nome'] ?? '';

        if (empty($codice) || empty($nome)) {
            jsonError('Dati mancanti', 400);
        }

        $db = getDB();
        if ($db) {
            $stmt = $db->prepare(
                'INSERT INTO ricerche_stazioni (codice_stazione, nome_stazione, ip_utente)
                 VALUES (:codice, :nome, :ip)'
            );
            $stmt->execute([
                ':codice' => $codice,
                ':nome'   => $nome,
                ':ip'     => $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0',
            ]);
        }

        jsonResponse(['salvato' => true]);
        break;

    // --------------------------------------------------
    // Stazioni recenti / popolari: le più cercate
    // --------------------------------------------------
    case 'recenti':
        $db = getDB();
        if (!$db) {
            jsonResponse([]);
        }

        $stmt = $db->query(
            'SELECT codice_stazione AS codice, nome_stazione AS nome, COUNT(*) AS conteggio
             FROM ricerche_stazioni
             GROUP BY codice_stazione, nome_stazione
             ORDER BY conteggio DESC
             LIMIT 10'
        );

        jsonResponse($stmt->fetchAll());
        break;

    default:
        jsonError('Azione non valida. Usa: autocomplete, dettaglio, regione, salva_ricerca, recenti', 400);
}
