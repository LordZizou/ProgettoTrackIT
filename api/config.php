<?php
/**
 * BinarioLive - Configurazione globale
 *
 * Contiene le costanti di configurazione per il database,
 * le URL base delle API esterne e le utility condivise.
 */

// === Configurazione Database MariaDB ===
define('DB_HOST', 'localhost');
define('DB_NAME', 'binario_live');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_CHARSET', 'utf8mb4');

// === URL base API Trenitalia (ViaggiaTreno) ===
define('VT_BASE_URL', 'http://www.viaggiatreno.it/infomobilita/resteasy/viaggiatreno');

// === Timeout per le richieste cURL (secondi) ===
define('CURL_TIMEOUT', 10);

// === TTL cache meteo in secondi (30 minuti) ===
define('CACHE_METEO_TTL', 1800);

// === Headers CORS per le chiamate AJAX ===
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Gestione preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

/**
 * Connessione al database tramite PDO.
 * Usa il pattern singleton per evitare connessioni multiple.
 *
 * @return PDO|null Oggetto PDO o null se la connessione fallisce
 */
function getDB(): ?PDO {
    static $pdo = null;
    if ($pdo === null) {
        try {
            $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=' . DB_CHARSET;
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (PDOException $e) {
            // In ambiente di sviluppo, logga l'errore
            error_log('BinarioLive DB Error: ' . $e->getMessage());
            return null;
        }
    }
    return $pdo;
}

/**
 * Esegue una richiesta GET verso le API di ViaggiaTreno.
 * Gestisce timeout e errori di connessione.
 *
 * @param string $endpoint Percorso relativo dell'endpoint (es. "partenze/S01700/...")
 * @return string|false Corpo della risposta o false in caso di errore
 */
function viaggiaTrenoRequest(string $endpoint): string|false {
    $url = VT_BASE_URL . '/' . $endpoint;

    $ch = curl_init();
    curl_setopt_array($ch, [
        CURLOPT_URL            => $url,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => CURL_TIMEOUT,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_USERAGENT      => 'BinarioLive/1.0',
        CURLOPT_HTTPHEADER     => ['Accept: application/json'],
    ]);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error    = curl_error($ch);
    curl_close($ch);

    if ($error || $httpCode >= 400) {
        error_log("BinarioLive API Error [{$httpCode}]: {$error} - URL: {$url}");
        return false;
    }

    return $response;
}

/**
 * Invia una risposta JSON al client e termina lo script.
 *
 * @param mixed $data   Dati da codificare in JSON
 * @param int   $status Codice HTTP di risposta
 */
function jsonResponse(mixed $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

/**
 * Invia una risposta di errore JSON.
 *
 * @param string $message Messaggio di errore
 * @param int    $status  Codice HTTP
 */
function jsonError(string $message, int $status = 500): void {
    jsonResponse(['errore' => true, 'messaggio' => $message], $status);
}
