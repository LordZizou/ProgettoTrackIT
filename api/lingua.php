<?php
/**
 * BinarioLive - API Lingua
 *
 * Restituisce le stringhe tradotte da ViaggiaTreno.
 *
 * Endpoint:
 *   GET ?lang=it  → Stringhe in italiano
 *   GET ?lang=en  → Stringhe in inglese
 */

require_once __DIR__ . '/config.php';

$lang = $_GET['lang'] ?? 'it';
// Accetta solo 'it' o 'en'
$lang = in_array($lang, ['it', 'en']) ? $lang : 'it';

$response = viaggiaTrenoRequest('language/' . $lang);

if ($response === false) {
    jsonError('Impossibile ottenere le traduzioni', 503);
}

// Il formato potrebbe essere JSON o TSV
$data = json_decode($response, true);

if ($data !== null) {
    jsonResponse($data);
}

// Se è formato TSV, convertiamolo in un oggetto chiave-valore
$righe      = explode("\n", trim($response));
$traduzioni = [];

foreach ($righe as $riga) {
    $riga = trim($riga);
    if (empty($riga)) continue;
    $parti = explode("\t", $riga, 2);
    if (count($parti) === 2) {
        $traduzioni[trim($parti[0])] = trim($parti[1]);
    }
}

jsonResponse($traduzioni);
