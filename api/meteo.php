<?php
/**
 * BinarioLive - API Meteo
 *
 * Fornisce i dati meteo per una regione, con cache locale di 30 minuti.
 * Usa l'endpoint datimeteo di ViaggiaTreno.
 *
 * Endpoint:
 *   GET ?regione=5    → Dati meteo per la regione 5
 *   GET ?regione=0    → Dati meteo per tutta Italia
 */

require_once __DIR__ . '/config.php';

$regione = $_GET['regione'] ?? '0';
$regione = intval($regione);

// Controlla la cache nel DB
$db = getDB();
if ($db) {
    $stmt = $db->prepare(
        'SELECT dati_json, aggiornato_il
         FROM cache_meteo
         WHERE id_regione = :regione
           AND aggiornato_il > DATE_SUB(NOW(), INTERVAL ' . CACHE_METEO_TTL . ' SECOND)'
    );
    $stmt->execute([':regione' => $regione]);
    $cached = $stmt->fetch();

    if ($cached) {
        // Cache valida, restituisci i dati salvati
        $data = json_decode($cached['dati_json'], true);
        if ($data) {
            $data['_cache'] = true;
            $data['_aggiornato'] = $cached['aggiornato_il'];
            jsonResponse($data);
        }
    }
}

// Cache scaduta o assente: chiama ViaggiaTreno
$response = viaggiaTrenoRequest('datimeteo/' . $regione);

if ($response === false) {
    jsonError('Impossibile ottenere i dati meteo', 503);
}

$data = json_decode($response, true);

if ($data === null) {
    // Risposta non JSON
    jsonResponse(['raw' => trim($response), 'regione' => $regione]);
}

// Salva in cache
if ($db) {
    try {
        $stmt = $db->prepare(
            'INSERT INTO cache_meteo (id_regione, dati_json)
             VALUES (:regione, :dati)
             ON DUPLICATE KEY UPDATE dati_json = VALUES(dati_json)'
        );
        $stmt->execute([
            ':regione' => $regione,
            ':dati'    => json_encode($data, JSON_UNESCAPED_UNICODE),
        ]);
    } catch (PDOException $e) {
        error_log('BinarioLive Meteo Cache Error: ' . $e->getMessage());
    }
}

$data['_cache']      = false;
$data['_regione']    = $regione;
jsonResponse($data);
