-- Optional: the FastAPI app creates the database and tables automatically on first start.
-- Use this file if you prefer to create the schema manually:  mysql -u root -p < schema.sql

CREATE DATABASE IF NOT EXISTS sentiment_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sentiment_db;

CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) NOT NULL UNIQUE,
        email VARCHAR(120) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(10) NOT NULL DEFAULT 'user',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL,
        last_login DATETIME NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        name VARCHAR(120) NOT NULL,
        category VARCHAR(80) NULL,
        description TEXT NULL,
        created_at DATETIME NOT NULL,
        UNIQUE KEY uq_product_user_name (user_id, name),
        CONSTRAINT fk_products_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reviews (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        product_id INT NULL,
        text TEXT NOT NULL,
        sentiment VARCHAR(10) NOT NULL,
        confidence DOUBLE NOT NULL,
        p_negative DOUBLE NOT NULL,
        p_neutral DOUBLE NOT NULL,
        p_positive DOUBLE NOT NULL,
        source VARCHAR(10) NOT NULL DEFAULT 'single',
        created_at DATETIME NOT NULL,
        KEY idx_reviews_user_created (user_id, created_at),
        KEY idx_reviews_product (product_id),
        KEY idx_reviews_sentiment (sentiment),
        CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_reviews_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
