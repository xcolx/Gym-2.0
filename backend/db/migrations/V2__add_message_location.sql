-- The position a message shares ("Current Position" in the apps). A location message has no text of the sender and no
-- photo: the server sets its content to a fallback text with the coordinates, which the app versions before locations
-- show instead. Both are emptied when the sender deletes the message.
ALTER TABLE message
    ADD COLUMN latitude DOUBLE PRECISION,
    ADD COLUMN longitude DOUBLE PRECISION,
    ADD CONSTRAINT message_location_check CHECK (
        (latitude IS NULL AND longitude IS NULL)
        OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    );
