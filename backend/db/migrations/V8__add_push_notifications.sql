-- A device or browser that receives the push notifications of a user: the APNs device token of the iOS app or the
-- Web Push subscription of a browser. It belongs to the session that registered it, so logging out (or a password reset,
-- which ends all sessions) stops the notifications to that device. The apps register again on every start, which moves
-- a token to the current session and user and updates last_seen_at; the nightly prune removes the ones not seen for a
-- long time, and the sender removes those that APNs or the push service report as gone.
CREATE TABLE push_subscription (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    session_id INTEGER NOT NULL REFERENCES session(id) ON DELETE CASCADE,
    platform VARCHAR(5) NOT NULL,
    -- APNs: the device token (hex) and whether it is from a development build, whose tokens only the sandbox accepts
    apns_token VARCHAR(200) UNIQUE,
    apns_sandbox BOOLEAN,
    -- Web Push: the endpoint URL of the push service and the keys the payload is encrypted with (base64url)
    web_endpoint TEXT UNIQUE,
    web_p256dh VARCHAR(100),
    web_auth VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT push_subscription_platform_check CHECK (
        (platform = 'apns' AND apns_token IS NOT NULL AND apns_sandbox IS NOT NULL
            AND web_endpoint IS NULL AND web_p256dh IS NULL AND web_auth IS NULL)
        OR (platform = 'web' AND web_endpoint IS NOT NULL AND web_p256dh IS NOT NULL AND web_auth IS NOT NULL
            AND apns_token IS NULL AND apns_sandbox IS NULL)
    )
);

-- The notifications of a user go to all of their subscriptions
CREATE INDEX push_subscription_user_id_idx ON push_subscription (user_id);
CREATE INDEX push_subscription_session_id_idx ON push_subscription (session_id);

-- The notifications waiting to be sent, one row per subscription. Written in the transaction of the change that causes
-- them (a message, a friend request), so they are only sent once it is committed, and sent by the push worker, which
-- deletes a row once it is delivered or given up. A failed attempt is retried at next_attempt_at.
CREATE TABLE push_outbox (
    id BIGSERIAL PRIMARY KEY,
    subscription_id INTEGER NOT NULL REFERENCES push_subscription(id) ON DELETE CASCADE,
    -- What to show, the same for both platforms: the sender turns it into the APNs or Web Push payload
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    attempts SMALLINT NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The worker takes the due rows in this order
CREATE INDEX push_outbox_next_attempt_at_idx ON push_outbox (next_attempt_at, id);
CREATE INDEX push_outbox_subscription_id_idx ON push_outbox (subscription_id);

-- A member who muted a chat gets no notifications of its messages
ALTER TABLE chat_user ADD COLUMN muted BOOLEAN NOT NULL DEFAULT false;

-- When a user's friend request last notified the receiver. Sending, cancelling and sending again creates a new request
-- every time, so this limits the notifications to one per hour for each sender and receiver. The nightly prune removes
-- the rows older than that.
CREATE TABLE push_friend_request_notice (
    sender_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    receiver_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    notified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (sender_id, receiver_id)
);
CREATE INDEX push_friend_request_notice_receiver_id_idx ON push_friend_request_notice (receiver_id);
