-- Esquema de la BD del dashboard (MySQL / MariaDB en Hostinger).
-- No necesitas correrlo a mano: `npm run setup-db` lo aplica y además
-- ajusta la tabla `reservaciones` si ya existía.

CREATE TABLE IF NOT EXISTS usuarios (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    usuario         VARCHAR(60)  NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    activo          TINYINT(1)   NOT NULL DEFAULT 1,
    ultimo_acceso   DATETIME     NULL,
    creado          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bitácora de cada archivo subido
CREATE TABLE IF NOT EXISTS cargas (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    nombre_archivo  VARCHAR(255) NOT NULL,
    usuario         VARCHAR(60)  NULL,
    filas_archivo   INT NOT NULL DEFAULT 0,
    insertadas      INT NOT NULL DEFAULT 0,
    duplicadas      INT NOT NULL DEFAULT 0,
    sin_id          INT NOT NULL DEFAULT 0,
    fecha_min       DATETIME NULL,
    fecha_max       DATETIME NULL,
    creado          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Reservaciones de cada archivo subido. Cada carga guarda su propia copia
-- (historial): una reserva se identifica por (carga_id, id).
CREATE TABLE IF NOT EXISTS reservaciones (
    id                          VARCHAR(100)  NOT NULL,
    product_title               VARCHAR(500)  NULL,
    tour_normalizado            VARCHAR(120)  NULL,
    modalidad                   VARCHAR(60)   NULL,
    estado_producto             VARCHAR(60)   NULL,
    start_date                  DATETIME      NULL,
    status                      VARCHAR(50)   NULL,
    total_participants          INT           NOT NULL DEFAULT 0,
    total_price_with_discount   DECIMAL(12,2) NOT NULL DEFAULT 0,
    currency                    VARCHAR(10)   NULL,
    channel_title               VARCHAR(255)  NULL,
    affiliate_commission        DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount_amount             DECIMAL(12,2) NOT NULL DEFAULT 0,
    precio_original             DECIMAL(12,2) NULL,
    moneda_original             VARCHAR(10)   NULL,
    seller_title                VARCHAR(255)  NULL,
    creation_date               DATETIME      NULL,
    cancellation_date           DATETIME      NULL,
    carga_id                    INT           NOT NULL,
    PRIMARY KEY (carga_id, id),
    INDEX idx_start_date (start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
