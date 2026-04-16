-- ============================================================
-- BinarioLive - Schema Database MariaDB
-- Webapp di monitoraggio treni in tempo reale
-- ============================================================

CREATE DATABASE IF NOT EXISTS binario_live
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE binario_live;

-- ----------------------------------------------------------
-- Tabella: stazioni
-- Cache locale delle stazioni cercate, per velocizzare
-- l'autocompletamento e ridurre le chiamate a Trenitalia
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS stazioni (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    codice          VARCHAR(10)  NOT NULL UNIQUE COMMENT 'Codice stazione Trenitalia (es. S01700)',
    nome            VARCHAR(100) NOT NULL COMMENT 'Nome completo della stazione',
    regione         INT          DEFAULT NULL COMMENT 'ID regione Trenitalia',
    latitudine      DECIMAL(9,6) DEFAULT NULL,
    longitudine     DECIMAL(9,6) DEFAULT NULL,
    aggiornato_il   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_nome (nome)
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Tabella: ricerche_stazioni
-- Storico delle ricerche effettuate dagli utenti,
-- utile per analytics e suggerimenti "stazioni popolari"
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS ricerche_stazioni (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    codice_stazione VARCHAR(10)  NOT NULL,
    nome_stazione   VARCHAR(100) NOT NULL,
    ip_utente       VARCHAR(45)  DEFAULT NULL COMMENT 'IPv4 o IPv6',
    cercato_il      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_codice (codice_stazione),
    INDEX idx_data (cercato_il)
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Tabella: ricerche_treni
-- Log delle ricerche per numero treno
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS ricerche_treni (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    numero_treno    VARCHAR(20)  NOT NULL,
    codice_origine  VARCHAR(10)  DEFAULT NULL,
    ip_utente       VARCHAR(45)  DEFAULT NULL,
    cercato_il      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_treno (numero_treno)
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Tabella: cache_meteo
-- Cache dei dati meteo per regione, con TTL di 30 minuti
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS cache_meteo (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    id_regione      INT NOT NULL,
    dati_json       TEXT NOT NULL COMMENT 'Risposta JSON grezza del meteo',
    aggiornato_il   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_regione (id_regione)
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Tabella: statistiche_snapshot
-- Snapshot periodici delle statistiche treni circolanti
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS statistiche_snapshot (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    timestamp_rif   BIGINT NOT NULL COMMENT 'Timestamp di riferimento (ms)',
    dati_json       TEXT   NOT NULL,
    registrato_il   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_timestamp (timestamp_rif)
) ENGINE=InnoDB;
