CREATE TABLE inbody_changes (
  user_id TEXT NOT NULL,
  stamp TEXT NOT NULL,
  payload TEXT,
  PRIMARY KEY (user_id, stamp)
);
