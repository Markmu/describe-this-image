CREATE TABLE deployment_target (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  target text NOT NULL CHECK (target IN ('production', 'preview'))
);
