-- ============================================================================
-- SOUNDPASS CONCERT E-TICKET SYSTEM - SUPABASE (POSTGRESQL) SCHEMA
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$ BEGIN
    CREATE TYPE user_role_enum AS ENUM ('ADMIN', 'PROMOTER', 'BUYER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE concert_genre_enum AS ENUM (
        'K-Pop',
        'Rock & Metal',
        'Pop & R&B',
        'Indie & Alternative',
        'EDM & Festival',
        'Jazz & Classic'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE concert_status_enum AS ENUM (
        'ON_SALE',
        'PRESALE',
        'SOLD_OUT',
        'UPCOMING',
        'COMPLETED'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE category_tier_enum AS ENUM ('VVIP', 'VIP', 'FESTIVAL', 'TRIBUNE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE category_type_enum AS ENUM ('SEATED', 'STANDING');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE payment_method_enum AS ENUM (
        'QRIS',
        'BCA_VA',
        'MANDIRI_VA',
        'CREDIT_CARD',
        'GOPAY'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE order_status_enum AS ENUM ('PAID', 'PENDING', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE validation_method_enum AS ENUM ('QR_CAMERA', 'MANUAL_CODE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE checkin_status_enum AS ENUM ('VALID', 'ALREADY_CHECKED_IN', 'INVALID');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY DEFAULT ('usr-' || replace(gen_random_uuid()::text, '-', '')),
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    nik TEXT UNIQUE,
    role user_role_enum NOT NULL DEFAULT 'BUYER',
    phone TEXT,
    avatar TEXT,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_nik ON users(nik);

CREATE TABLE IF NOT EXISTS concerts (
    id TEXT PRIMARY KEY DEFAULT ('cct-' || replace(gen_random_uuid()::text, '-', '')),
    title TEXT NOT NULL,
    artist TEXT NOT NULL,
    tour_name TEXT NOT NULL,
    genre concert_genre_enum NOT NULL DEFAULT 'Pop & R&B',
    venue TEXT NOT NULL,
    city TEXT NOT NULL,
    date DATE NOT NULL,
    doors_open_time TEXT NOT NULL DEFAULT '16:00',
    show_time TEXT NOT NULL DEFAULT '19:30',
    poster_url TEXT NOT NULL,
    banner_url TEXT NOT NULL,
    seating_plan_url TEXT,
    status concert_status_enum NOT NULL DEFAULT 'ON_SALE',
    promoter TEXT NOT NULL,
    promoter_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    age_limit TEXT NOT NULL DEFAULT 'Semua Umur',
    description TEXT NOT NULL,
    terms TEXT NOT NULL,
    booked_seats TEXT[] NOT NULL DEFAULT '{}',
    total_quota INTEGER NOT NULL DEFAULT 0 CHECK (total_quota >= 0),
    total_sold INTEGER NOT NULL DEFAULT 0 CHECK (total_sold >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_concerts_date ON concerts(date);
CREATE INDEX IF NOT EXISTS idx_concerts_status ON concerts(status);
CREATE INDEX IF NOT EXISTS idx_concerts_genre ON concerts(genre);
CREATE INDEX IF NOT EXISTS idx_concerts_promoter ON concerts(promoter_id);
CREATE INDEX IF NOT EXISTS idx_concerts_search ON concerts USING gin (title gin_trgm_ops);

CREATE TABLE IF NOT EXISTS concert_categories (
    id TEXT PRIMARY KEY DEFAULT ('cat-' || replace(gen_random_uuid()::text, '-', '')),
    concert_id TEXT NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    tier category_tier_enum NOT NULL DEFAULT 'TRIBUNE',
    price BIGINT NOT NULL CHECK (price >= 0),
    color TEXT NOT NULL DEFAULT '#2563EB',
    type category_type_enum NOT NULL DEFAULT 'SEATED',
    quota INTEGER NOT NULL CHECK (quota >= 0),
    available_seats INTEGER NOT NULL CHECK (available_seats >= 0),
    gate TEXT NOT NULL,
    benefits TEXT[] NOT NULL DEFAULT '{}',
    row_prefix TEXT,
    seats_per_row INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_concert_categories_concert ON concert_categories(concert_id);
CREATE INDEX IF NOT EXISTS idx_concert_categories_tier ON concert_categories(tier);

CREATE TABLE IF NOT EXISTS ticket_orders (
    id TEXT PRIMARY KEY DEFAULT ('tkt-' || replace(gen_random_uuid()::text, '-', '')),
    order_number TEXT NOT NULL UNIQUE,
    concert_id TEXT NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
    concert_title TEXT NOT NULL,
    artist TEXT NOT NULL,
    tour_name TEXT NOT NULL,
    venue TEXT NOT NULL,
    city TEXT NOT NULL,
    concert_date DATE NOT NULL,
    doors_open_time TEXT NOT NULL,
    show_time TEXT NOT NULL,
    poster_url TEXT NOT NULL,
    cat_id TEXT NOT NULL REFERENCES concert_categories(id) ON DELETE RESTRICT,
    cat_name TEXT NOT NULL,
    cat_tier TEXT NOT NULL,
    cat_color TEXT NOT NULL,
    cat_type category_type_enum NOT NULL,
    seat_info TEXT NOT NULL,
    gate TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    buyer_name TEXT NOT NULL,
    buyer_email TEXT NOT NULL,
    buyer_phone TEXT NOT NULL,
    buyer_nik TEXT NOT NULL,
    ticket_price BIGINT NOT NULL CHECK (ticket_price >= 0),
    tax_amount BIGINT NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    admin_fee BIGINT NOT NULL DEFAULT 15000 CHECK (admin_fee >= 0),
    total_amount BIGINT NOT NULL CHECK (total_amount >= 0),
    payment_method payment_method_enum NOT NULL DEFAULT 'QRIS',
    payment_status order_status_enum NOT NULL DEFAULT 'PAID',
    paid_at TIMESTAMPTZ,
    ticket_code TEXT NOT NULL UNIQUE,
    qr_code_data_url TEXT NOT NULL,
    barcode_number TEXT NOT NULL,
    security_hash TEXT NOT NULL,
    is_checked_in BOOLEAN NOT NULL DEFAULT FALSE,
    checked_in_at TIMESTAMPTZ,
    checked_in_by TEXT,
    device_info TEXT,
    purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ticket_orders_user ON ticket_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_ticket_orders_concert ON ticket_orders(concert_id);
CREATE INDEX IF NOT EXISTS idx_ticket_orders_cat ON ticket_orders(cat_id);
CREATE INDEX IF NOT EXISTS idx_ticket_orders_code ON ticket_orders(ticket_code);
CREATE INDEX IF NOT EXISTS idx_ticket_orders_status ON ticket_orders(payment_status);

CREATE TABLE IF NOT EXISTS check_in_logs (
    id TEXT PRIMARY KEY DEFAULT ('chk-' || replace(gen_random_uuid()::text, '-', '')),
    order_id TEXT NOT NULL UNIQUE REFERENCES ticket_orders(id) ON DELETE CASCADE,
    ticket_code TEXT NOT NULL,
    concert_id TEXT NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
    concert_title TEXT NOT NULL,
    cat_name TEXT NOT NULL,
    buyer_name TEXT NOT NULL,
    seat_info TEXT NOT NULL,
    gate TEXT NOT NULL,
    checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    checked_in_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    checked_in_by_name TEXT NOT NULL,
    validation_method validation_method_enum NOT NULL DEFAULT 'QR_CAMERA',
    device_info TEXT,
    status checkin_status_enum NOT NULL DEFAULT 'VALID'
);

CREATE INDEX IF NOT EXISTS idx_checkin_logs_concert ON check_in_logs(concert_id);
CREATE INDEX IF NOT EXISTS idx_checkin_logs_time ON check_in_logs(checked_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkin_logs_ticket ON check_in_logs(ticket_code);

CREATE OR REPLACE FUNCTION fn_update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();

DROP TRIGGER IF EXISTS trg_concerts_updated_at ON concerts;
CREATE TRIGGER trg_concerts_updated_at
    BEFORE UPDATE ON concerts
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();

DROP TRIGGER IF EXISTS trg_categories_updated_at ON concert_categories;
CREATE TRIGGER trg_categories_updated_at
    BEFORE UPDATE ON concert_categories
    FOR EACH ROW EXECUTE FUNCTION fn_update_updated_at();

CREATE OR REPLACE FUNCTION fn_sync_quota_on_order()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT' AND NEW.payment_status = 'PAID') THEN
        UPDATE concert_categories
        SET
            available_seats = available_seats - 1,
            quota = GREATEST(0, quota - 1)
        WHERE id = NEW.cat_id AND available_seats > 0;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Kuota tiket untuk kategori ini sudah habis (Sold Out).';
        END IF;

        UPDATE concerts
        SET
            total_sold = total_sold + 1,
            total_quota = (
                SELECT COALESCE(SUM(quota), 0)
                FROM concert_categories
                WHERE concert_id = NEW.concert_id
            )
        WHERE id = NEW.concert_id;

    ELSIF (TG_OP = 'DELETE' AND OLD.payment_status = 'PAID') THEN
        UPDATE concert_categories
        SET
            available_seats = available_seats + 1,
            quota = quota + 1
        WHERE id = OLD.cat_id;

        UPDATE concerts
        SET
            total_sold = GREATEST(0, total_sold - 1),
            total_quota = (
                SELECT COALESCE(SUM(quota), 0)
                FROM concert_categories
                WHERE concert_id = OLD.concert_id
            )
        WHERE id = OLD.concert_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_quota_on_order ON ticket_orders;
CREATE TRIGGER trg_sync_quota_on_order
    AFTER INSERT OR DELETE ON ticket_orders
    FOR EACH ROW EXECUTE FUNCTION fn_sync_quota_on_order();

CREATE OR REPLACE VIEW v_concert_sales_summary AS
SELECT
    c.id AS concert_id,
    c.title,
    c.artist,
    c.date,
    c.status,
    c.total_sold,
    c.total_quota,
    COALESCE(SUM(o.total_amount) FILTER (WHERE o.payment_status = 'PAID'), 0) AS total_revenue,
    COUNT(o.id) FILTER (WHERE o.is_checked_in = TRUE) AS total_checked_in
FROM concerts c
LEFT JOIN ticket_orders o ON o.concert_id = c.id
GROUP BY c.id, c.title, c.artist, c.date, c.status, c.total_sold, c.total_quota;
