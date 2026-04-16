<?php
/**
 * BinarioLive - API Statistiche
 *
 * Restituisce le statistiche sui treni circolanti in tempo reale.
 *
 * Endpoint:
 *   GET ?timestamp=...  → Statistiche al timestamp indicato (ms)
 *   GET                 → Statistiche per il momento corrente
 */

require_once __DIR__ . '/config.php';

// Timestamp in millisecondi; se non fornito, usa adesso
$timestamp = $_GET['timestamp'] ?? (time() * 1000);

$response = viaggiaTrenoRequest('statistiche/' . urlencode($timestamp));

if ($response === false) {
    jsonError('Impossibile ottenere le statistiche', 503);
}

$data = json_decode($response, true);

if ($data === null) {
    // Se non è JSON valido, proviamo a trattarlo come testo
    jsonResponse(['raw' => trim($response)]);
}

// Salva snapshot nel DB per storico
$db = getDB();
if ($db) {
    try {
        $stmt = $db->prepare(
            'INSERT INTO statistiche_snapshot (timestamp_rif, dati_json)
             VALUES (:ts, :dati)'
        );
        $stmt->execute([
            ':ts'   => $timestamp,
            ':dati' => json_encode($data, JSON_UNESCAPED_UNICODE),
        ]);
    } catch (PDOException $e) {
        // Non blocchiamo la risposta per un errore di log
        error_log('BinarioLive Stats DB Error: ' . $e->getMessage());
    }
}

jsonResponse($data);
