-- The barbells of the plate calculator: the weight of the bar (deadweight) and the plates that can be loaded onto it,
-- each a JSON object {"color": "#RRGGBB", "weight": <kg>, "count": <how many there are, for both sides together>}.
-- The apps show which plates to put on each side of the bar for the weight of a set. Users create their own sets
-- (user_id, never public). The public sets have no user and are shown to everyone; the API can't create, change or
-- delete them. The limits match the API (app.schemas.plate_sets).
CREATE TABLE plate_sets (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES "user"(id) ON DELETE CASCADE,
    -- Set by the client on creation, so that a create that is sent again (e.g. after a lost response) returns the existing row
    client_uuid UUID,
    name VARCHAR(25) NOT NULL,
    deadweight NUMERIC(6, 3) NOT NULL CHECK (deadweight BETWEEN 0 AND 200),
    plates JSONB NOT NULL CHECK (jsonb_typeof(plates) = 'array'),
    public BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ,
    CONSTRAINT plate_sets_owner_check CHECK (public = (user_id IS NULL)),
    CONSTRAINT plate_sets_client_uuid_key UNIQUE (user_id, client_uuid)
);

-- The set the user loads the barbell with. No row for the default, the first public set, also once the selected set
-- is deleted. A table of its own instead of a column of "user": plate_sets references the user, and a foreign key
-- back would make a cycle, which pg_dump can't order (a data-only dump wouldn't restore).
CREATE TABLE user_plate_set (
    user_id INTEGER PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
    plate_set_id INTEGER NOT NULL REFERENCES plate_sets(id) ON DELETE CASCADE
);
CREATE INDEX user_plate_set_plate_set_id_idx ON user_plate_set (plate_set_id);

INSERT INTO plate_sets (name, deadweight, plates, public) VALUES
    ('Olympic Men''s Barbell', 20, '[
        {"color": "#E31B23", "weight": 25, "count": 2}, {"color": "#0066CC", "weight": 20, "count": 2},
        {"color": "#FFD700", "weight": 15, "count": 2}, {"color": "#009E49", "weight": 10, "count": 2},
        {"color": "#FFFFFF", "weight": 5, "count": 2}, {"color": "#E31B23", "weight": 2.5, "count": 2},
        {"color": "#0066CC", "weight": 2, "count": 2}, {"color": "#FFD700", "weight": 1.5, "count": 2},
        {"color": "#009E49", "weight": 1, "count": 2}, {"color": "#FFFFFF", "weight": 0.5, "count": 2}
    ]', true),
    ('Olympic Women''s Barbell', 15, '[
        {"color": "#E31B23", "weight": 25, "count": 2}, {"color": "#0066CC", "weight": 20, "count": 2},
        {"color": "#FFD700", "weight": 15, "count": 2}, {"color": "#009E49", "weight": 10, "count": 2},
        {"color": "#FFFFFF", "weight": 5, "count": 2}, {"color": "#E31B23", "weight": 2.5, "count": 2},
        {"color": "#0066CC", "weight": 2, "count": 2}, {"color": "#FFD700", "weight": 1.5, "count": 2},
        {"color": "#009E49", "weight": 1, "count": 2}, {"color": "#FFFFFF", "weight": 0.5, "count": 2}
    ]', true);
