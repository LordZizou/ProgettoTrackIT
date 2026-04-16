<?php
/**
 * BinarioLive - API Treni
 *
 * Gestisce partenze, arrivi, dettaglio treno e ricerca per numero.
 *
 * Endpoint:
 *   GET ?action=partenze&stazione=S01700&timestamp=...    → Treni in partenza
 *   GET ?action=arrivi&stazione=S01700&timestamp=...      → Treni in arrivo
 *   GET ?action=dettaglio&origine=S01700&treno=123&data=... → Dettaglio percorso treno
 *   GET ?action=cerca&numero=666                           → Cerca treno per numero
 */

require_once __DIR__ . '/config.php';

$action = $_GET['action'] ?? '';

switch ($action) {

    // --------------------------------------------------
    // Partenze: treni in partenza dalla stazione
    // --------------------------------------------------
    case 'partenze':
        $stazione  = trim($_GET['stazione'] ?? '');
        // Timestamp in millisecondi; se non fornito, usa l'ora corrente
        $timestamp = $_GET['timestamp'] ?? (time() * 1000);

        if (empty($stazione)) {
            jsonError('Codice stazione mancante', 400);
        }

        $response = viaggiaTrenoRequest(
            'partenze/' . urlencode($stazione) . '/' . urlencode($timestamp)
        );

        if ($response === false) {
            jsonError('Impossibile ottenere le partenze', 503);
        }

        $data = json_decode($response, true);
        if (!is_array($data)) {
            jsonError('Risposta non valida da ViaggiaTreno', 502);
        }

        // Normalizza e arricchisci i dati per il frontend
        $treni = array_map(function ($t) {
            return [
                'numeroTreno'       => $t['numeroTreno'] ?? null,
                'categoria'         => $t['categoria'] ?? '',
                'categoriaDescrizione' => $t['categoriaDescrizione'] ?? '',
                'origine'           => $t['origine'] ?? '',
                'codOrigine'        => $t['codOrigine'] ?? '',
                'destinazione'      => $t['destinazione'] ?? '',
                'orarioPartenza'    => $t['orarioPartenza'] ?? null,
                'compOrarioPartenza'=> $t['compOrarioPartenza'] ?? '',
                'ritardo'           => $t['ritardo'] ?? 0,
                'circolante'        => $t['circolante'] ?? false,
                'binarioProgrammato'=> $t['binarioProgrammatoPartenzaDescrizione'] ?? '--',
                'binarioEffettivo'  => $t['binarioEffettivoPartenzaDescrizione'] ?? '--',
                'subTitle'          => $t['subTitle'] ?? '',
                'inStazione'        => $t['inStazione'] ?? false,
                'dataPartenzaTreno' => $t['dataPartenzaTreno'] ?? null,
            ];
        }, $data);

        jsonResponse($treni);
        break;

    // --------------------------------------------------
    // Arrivi: treni in arrivo alla stazione
    // --------------------------------------------------
    case 'arrivi':
        $stazione  = trim($_GET['stazione'] ?? '');
        $timestamp = $_GET['timestamp'] ?? (time() * 1000);

        if (empty($stazione)) {
            jsonError('Codice stazione mancante', 400);
        }

        $response = viaggiaTrenoRequest(
            'arrivi/' . urlencode($stazione) . '/' . urlencode($timestamp)
        );

        if ($response === false) {
            jsonError('Impossibile ottenere gli arrivi', 503);
        }

        $data = json_decode($response, true);
        if (!is_array($data)) {
            jsonError('Risposta non valida da ViaggiaTreno', 502);
        }

        $treni = array_map(function ($t) {
            return [
                'numeroTreno'       => $t['numeroTreno'] ?? null,
                'categoria'         => $t['categoria'] ?? '',
                'categoriaDescrizione' => $t['categoriaDescrizione'] ?? '',
                'origine'           => $t['origine'] ?? '',
                'codOrigine'        => $t['codOrigine'] ?? '',
                'destinazione'      => $t['destinazione'] ?? '',
                'orarioArrivo'      => $t['orarioArrivo'] ?? null,
                'compOrarioArrivo'  => $t['compOrarioArrivo'] ?? '',
                'ritardo'           => $t['ritardo'] ?? 0,
                'circolante'        => $t['circolante'] ?? false,
                'binarioProgrammato'=> $t['binarioProgrammatoArrivoDescrizione'] ?? '--',
                'binarioEffettivo'  => $t['binarioEffettivoArrivoDescrizione'] ?? '--',
                'subTitle'          => $t['subTitle'] ?? '',
                'inStazione'        => $t['inStazione'] ?? false,
                'dataPartenzaTreno' => $t['dataPartenzaTreno'] ?? null,
            ];
        }, $data);

        jsonResponse($treni);
        break;

    // --------------------------------------------------
    // Dettaglio treno: percorso completo con fermate
    // Usa andamentoTreno per avere tutti i dettagli
    // --------------------------------------------------
    case 'dettaglio':
        $origine = trim($_GET['origine'] ?? '');
        $treno   = trim($_GET['treno'] ?? '');
        $data    = trim($_GET['data'] ?? '');

        if (empty($treno)) {
            jsonError('Numero treno mancante', 400);
        }

        // Se manca l'origine, la cerchiamo automaticamente
        if (empty($origine)) {
            $cercaResp = viaggiaTrenoRequest('cercaNumeroTrenoTrenoAutocomplete/' . urlencode($treno));
            if ($cercaResp !== false && !empty(trim($cercaResp))) {
                // Formato: "666 - LA SPEZIA CENTRALE|666-S06000"
                $righe = explode("\n", trim($cercaResp));
                if (!empty($righe[0])) {
                    $parti = explode('|', $righe[0]);
                    if (count($parti) >= 2) {
                        $idParts = explode('-', $parti[1]);
                        $origine = end($idParts); // L'ultimo pezzo è il codice stazione
                    }
                }
            }

            if (empty($origine)) {
                jsonError('Impossibile trovare la stazione di origine per questo treno', 404);
            }
        }

        // Se manca la data, usa oggi (timestamp in ms)
        if (empty($data)) {
            $data = strtotime('today') * 1000;
        }

        $response = viaggiaTrenoRequest(
            'andamentoTreno/' . urlencode($origine) . '/' . urlencode($treno) . '/' . urlencode($data)
        );

        if ($response === false) {
            jsonError('Impossibile ottenere il dettaglio del treno', 503);
        }

        $dettaglio = json_decode($response, true);
        if (!$dettaglio) {
            jsonError('Risposta non valida da ViaggiaTreno', 502);
        }

        // Log ricerca nel DB
        $db = getDB();
        if ($db) {
            $stmt = $db->prepare(
                'INSERT INTO ricerche_treni (numero_treno, codice_origine, ip_utente)
                 VALUES (:treno, :origine, :ip)'
            );
            $stmt->execute([
                ':treno'   => $treno,
                ':origine' => $origine,
                ':ip'      => $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0',
            ]);
        }

        jsonResponse($dettaglio);
        break;

    // --------------------------------------------------
    // Cerca treno: trova stazione di origine da numero treno
    // --------------------------------------------------
    case 'cerca':
        $numero = trim($_GET['numero'] ?? '');
        if (empty($numero)) {
            jsonError('Numero treno mancante', 400);
        }

        $response = viaggiaTrenoRequest('cercaNumeroTrenoTrenoAutocomplete/' . urlencode($numero));
        if ($response === false) {
            jsonError('Impossibile cercare il treno', 503);
        }

        $righe     = explode("\n", trim($response));
        $risultati = [];

        foreach ($righe as $riga) {
            $riga = trim($riga);
            if (empty($riga)) continue;

            // Formato: "666 - LA SPEZIA CENTRALE|666-S06000"
            $parti = explode('|', $riga);
            if (count($parti) >= 2) {
                $descrizione = trim($parti[0]);
                $idParts     = explode('-', $parti[1]);
                $codOrigine  = end($idParts);
                $numTreno    = $idParts[0] ?? $numero;

                $risultati[] = [
                    'descrizione' => $descrizione,
                    'numeroTreno' => trim($numTreno),
                    'codOrigine'  => trim($codOrigine),
                ];
            }
        }

        jsonResponse($risultati);
        break;

    default:
        jsonError('Azione non valida. Usa: partenze, arrivi, dettaglio, cerca', 400);
}
