-- ============================================================
-- MIGRATION 004 — Seed / Reference Data
-- Run FOURTH in Supabase SQL Editor
-- ============================================================


-- ============================================================
-- ONBOARDING STEPS
-- ============================================================
INSERT INTO onboarding_steps (step_number, step_name, step_description, is_required) VALUES
  (1, 'Identity Verification',     'OTP verification to confirm your phone or email',                       true),
  (2, 'KYC Documentation',         'Upload PAN, Aadhaar, bank proof and photo for regulatory verification', true),
  (3, 'Financial Risk Profiling',  'Answer questions to determine your investment risk tolerance',           true),
  (4, 'Investment Goals',          'Set your financial goals and calculate your SIP requirements',           true),
  (5, 'Fund Recommendations',      'Get personalised mutual fund recommendations for your goals',            true)
ON CONFLICT DO NOTHING;


-- ============================================================
-- RISK PROFILING QUESTIONS
-- ============================================================
INSERT INTO risk_questions (question_text, question_type, category, order_sequence) VALUES
  ('What is your age group?',                                                        'single_choice', 'capacity',   1),
  ('What is your annual income range?',                                              'single_choice', 'capacity',   2),
  ('What is your investment experience?',                                            'single_choice', 'experience', 3),
  ('What is your primary investment objective?',                                     'single_choice', 'attitude',   4),
  ('If your investment drops 20% in value, what would you do?',                     'single_choice', 'attitude',   5),
  ('What percentage of your monthly income can you invest?',                        'single_choice', 'capacity',   6),
  ('How long do you plan to stay invested?',                                         'single_choice', 'attitude',   7),
  ('Which type of investment do you feel most comfortable with?',                   'single_choice', 'knowledge',  8)
ON CONFLICT DO NOTHING;

-- Age group options (score: younger = higher risk capacity)
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Below 30 years',  3 FROM risk_questions WHERE question_text = 'What is your age group?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, '30 – 45 years',   2 FROM risk_questions WHERE question_text = 'What is your age group?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, '46 – 60 years',   1 FROM risk_questions WHERE question_text = 'What is your age group?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Above 60 years',  0 FROM risk_questions WHERE question_text = 'What is your age group?';

-- Annual income
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Below ₹5 lakhs',    0 FROM risk_questions WHERE question_text = 'What is your annual income range?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, '₹5 – ₹10 lakhs',   1 FROM risk_questions WHERE question_text = 'What is your annual income range?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, '₹10 – ₹25 lakhs',  2 FROM risk_questions WHERE question_text = 'What is your annual income range?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Above ₹25 lakhs',  3 FROM risk_questions WHERE question_text = 'What is your annual income range?';

-- Investment experience
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'No experience (first time investor)',  0 FROM risk_questions WHERE question_text = 'What is your investment experience?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Less than 1 year',                    1 FROM risk_questions WHERE question_text = 'What is your investment experience?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, '1 – 3 years',                         2 FROM risk_questions WHERE question_text = 'What is your investment experience?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'More than 3 years',                   3 FROM risk_questions WHERE question_text = 'What is your investment experience?';

-- Investment objective
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Preserve my capital at all costs',       0 FROM risk_questions WHERE question_text = 'What is your primary investment objective?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Generate steady regular income',          1 FROM risk_questions WHERE question_text = 'What is your primary investment objective?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Grow my wealth moderately over time',     2 FROM risk_questions WHERE question_text = 'What is your primary investment objective?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Maximise growth — I can handle volatility', 3 FROM risk_questions WHERE question_text = 'What is your primary investment objective?';

-- Reaction to 20% loss
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Sell everything immediately',               0 FROM risk_questions WHERE question_text = 'If your investment drops 20% in value, what would you do?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Sell a part of my investments',             1 FROM risk_questions WHERE question_text = 'If your investment drops 20% in value, what would you do?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Hold and wait for recovery',                2 FROM risk_questions WHERE question_text = 'If your investment drops 20% in value, what would you do?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Buy more — it is a buying opportunity',     3 FROM risk_questions WHERE question_text = 'If your investment drops 20% in value, what would you do?';

-- Monthly income investable
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Less than 10%',   0 FROM risk_questions WHERE question_text = 'What percentage of your monthly income can you invest?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, '10 – 20%',        1 FROM risk_questions WHERE question_text = 'What percentage of your monthly income can you invest?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, '20 – 30%',        2 FROM risk_questions WHERE question_text = 'What percentage of your monthly income can you invest?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'More than 30%',   3 FROM risk_questions WHERE question_text = 'What percentage of your monthly income can you invest?';

-- Investment horizon
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Less than 1 year',   0 FROM risk_questions WHERE question_text = 'How long do you plan to stay invested?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, '1 – 3 years',        1 FROM risk_questions WHERE question_text = 'How long do you plan to stay invested?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, '3 – 7 years',        2 FROM risk_questions WHERE question_text = 'How long do you plan to stay invested?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'More than 7 years',  3 FROM risk_questions WHERE question_text = 'How long do you plan to stay invested?';

-- Comfort level
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Bank fixed deposits',        0 FROM risk_questions WHERE question_text = 'Which type of investment do you feel most comfortable with?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Government / corporate bonds', 1 FROM risk_questions WHERE question_text = 'Which type of investment do you feel most comfortable with?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Mutual funds / ETFs',         2 FROM risk_questions WHERE question_text = 'Which type of investment do you feel most comfortable with?';
INSERT INTO risk_options (question_id, option_text, score)
SELECT id, 'Direct equities / stocks',    3 FROM risk_questions WHERE question_text = 'Which type of investment do you feel most comfortable with?';


-- ============================================================
-- MUTUAL FUNDS MASTER DATA
-- Source: AMFI India. expected_return is 5-yr CAGR approximation
-- for illustration. Replace with live NAV API in production.
-- star_rating: Value Research / CRISIL ratings (illustrative)
-- ============================================================
INSERT INTO mutual_funds
  (scheme_name, fund_house, category, sub_category, risk_level, expected_return, min_investment, min_sip_amount, exit_load_percent, expense_ratio, aum, star_rating)
VALUES
  -- EQUITY — Large Cap
  ('HDFC Top 100 Fund – Direct Growth',              'HDFC AMC',             'equity',       'Large Cap',         'high',       12.5,  100, 500, 1.0, 0.68,  26800, 5),
  ('ICICI Pru Bluechip Fund – Direct Growth',        'ICICI Prudential AMC', 'equity',       'Large Cap',         'high',       12.0,  100, 100, 1.0, 0.84,  42600, 5),
  ('Axis Bluechip Fund – Direct Growth',             'Axis AMC',             'equity',       'Large Cap',         'high',       13.0,  100, 500, 1.0, 0.52,  35200, 4),
  ('Mirae Asset Large Cap Fund – Direct Growth',     'Mirae Asset AMC',      'equity',       'Large Cap',         'high',       12.8,  100, 100, 1.0, 0.55,  38100, 5),
  ('Kotak Bluechip Fund – Direct Growth',            'Kotak AMC',            'equity',       'Large Cap',         'high',       11.9,  100, 100, 1.0, 0.63,  6900,  4),

  -- EQUITY — Flexi Cap / Multi Cap
  ('Parag Parikh Flexi Cap Fund – Direct Growth',    'PPFAS AMC',            'equity',       'Flexi Cap',         'high',       18.5,  1000,1000,2.0, 0.63,  52800, 5),
  ('HDFC Flexi Cap Fund – Direct Growth',            'HDFC AMC',             'equity',       'Flexi Cap',         'high',       14.2,  100, 500, 1.0, 0.80,  41200, 5),
  ('UTI Flexi Cap Fund – Direct Growth',             'UTI AMC',              'equity',       'Flexi Cap',         'high',       13.8,  500, 500, 1.0, 0.90,  24100, 4),

  -- EQUITY — Mid Cap
  ('Nippon India Growth Fund – Direct Growth',       'Nippon India AMC',     'equity',       'Mid Cap',           'very_high',  15.8,  100, 100, 1.0, 0.80,  23400, 4),
  ('Kotak Emerging Equity Fund – Direct Growth',     'Kotak AMC',            'equity',       'Mid Cap',           'very_high',  14.5,  100, 100, 1.0, 0.43,  42900, 5),
  ('SBI Magnum Mid Cap Fund – Direct Growth',        'SBI Funds Management', 'equity',       'Mid Cap',           'very_high',  15.2,  500, 500, 1.0, 0.87,  15800, 4),

  -- EQUITY — Small Cap
  ('Nippon India Small Cap Fund – Direct Growth',    'Nippon India AMC',     'equity',       'Small Cap',         'very_high',  18.2,  100, 100, 1.0, 0.68,  44600, 5),
  ('SBI Small Cap Fund – Direct Growth',             'SBI Funds Management', 'equity',       'Small Cap',         'very_high',  20.1,  500, 500, 1.0, 0.70,  21500, 5),

  -- ELSS (Tax Saving)
  ('Mirae Asset Tax Saver Fund – Direct Growth',     'Mirae Asset AMC',      'elss',         'ELSS',              'high',       16.3,  500, 500, 0.0, 0.48,  20800, 5),
  ('Axis Long Term Equity Fund – Direct Growth',     'Axis AMC',             'elss',         'ELSS',              'high',       13.5,  500, 500, 0.0, 0.55,  33200, 4),
  ('Canara Robeco Equity Tax Saver – Direct Growth', 'Canara Robeco AMC',    'elss',         'ELSS',              'high',       17.1,  500, 500, 0.0, 0.55,  5800,  5),
  ('HDFC TaxSaver Fund – Direct Growth',             'HDFC AMC',             'elss',         'ELSS',              'high',       13.8,  500, 500, 0.0, 0.85,  10200, 4),

  -- HYBRID
  ('ICICI Pru Balanced Advantage Fund – Direct',     'ICICI Prudential AMC', 'hybrid',       'Balanced Advantage','moderate',   11.5,  100, 100, 1.0, 0.84,  53400, 5),
  ('HDFC Balanced Advantage Fund – Direct Growth',   'HDFC AMC',             'hybrid',       'Balanced Advantage','moderate',   13.7,  100, 100, 1.0, 0.72,  74800, 5),
  ('Kotak Equity Hybrid Fund – Direct Growth',       'Kotak AMC',            'hybrid',       'Aggressive Hybrid', 'moderate',   12.6,  100, 100, 1.0, 0.51,  3600,  4),
  ('SBI Equity Hybrid Fund – Direct Growth',         'SBI Funds Management', 'hybrid',       'Aggressive Hybrid', 'moderate',   13.1,  1000,1000,1.0, 0.80,  64100, 5),

  -- DEBT — Short Duration
  ('HDFC Short Term Debt Fund – Direct Growth',      'HDFC AMC',             'debt',         'Short Duration',    'low',        7.2,   100, 100, 0.0, 0.17,  14200, 4),
  ('ICICI Pru Short Term Fund – Direct Growth',      'ICICI Prudential AMC', 'debt',         'Short Duration',    'low',        7.0,   100, 100, 0.0, 0.30,  18900, 4),
  ('Axis Short Term Fund – Direct Growth',           'Axis AMC',             'debt',         'Short Duration',    'low',        7.3,   500, 500, 0.0, 0.30,  7400,  4),

  -- DEBT — Liquid
  ('Nippon India Liquid Fund – Direct Growth',       'Nippon India AMC',     'liquid',       'Liquid',            'very_low',   6.8,   100, 100, 0.0, 0.17,  30500, 4),
  ('HDFC Liquid Fund – Direct Growth',               'HDFC AMC',             'liquid',       'Liquid',            'very_low',   6.7,   100, 100, 0.0, 0.14,  62100, 4),

  -- INDEX
  ('UTI Nifty 50 Index Fund – Direct Growth',        'UTI AMC',              'index',        'Large Cap Index',   'high',       12.2,  500, 500, 0.0, 0.18,  12800, 5),
  ('Navi Nifty 50 Index Fund – Direct Growth',       'Navi AMC',             'index',        'Large Cap Index',   'high',       12.1,  10,  10,  0.0, 0.06,  800,   4),
  ('Motilal Oswal Nifty Midcap 150 Index – Direct',  'Motilal Oswal AMC',    'index',        'Mid Cap Index',     'very_high',  16.4,  500, 500, 0.0, 0.30,  2400,  4),

  -- INTERNATIONAL
  ('Motilal Oswal Nasdaq 100 Fund – Direct Growth',  'Motilal Oswal AMC',    'international','US Equity',         'very_high',  17.8,  500, 500, 1.0, 0.56,  4200,  4),
  ('Mirae Asset NYSE FANG+ Fund – Direct Growth',    'Mirae Asset AMC',      'international','US Tech',           'very_high',  19.5,  100, 100, 1.0, 0.48,  1600,  4)

ON CONFLICT DO NOTHING;
