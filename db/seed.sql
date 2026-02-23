CREATE TABLE IF NOT EXISTS pe_firms (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  hq_city TEXT NOT NULL,
  aum_usd_bn NUMERIC(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS funds (
  id SERIAL PRIMARY KEY,
  firm_id INT REFERENCES pe_firms(id),
  name TEXT UNIQUE NOT NULL,
  vintage_year INT NOT NULL,
  fund_size_usd_mn NUMERIC(12, 2) NOT NULL,
  strategy TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS limited_partners (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  lp_type TEXT NOT NULL,
  region TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS commitments (
  id SERIAL PRIMARY KEY,
  lp_id INT REFERENCES limited_partners(id),
  fund_id INT REFERENCES funds(id),
  commitment_usd_mn NUMERIC(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS portfolio_companies (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  sector TEXT NOT NULL,
  headquarters TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS deals (
  id SERIAL PRIMARY KEY,
  fund_id INT REFERENCES funds(id),
  company_id INT REFERENCES portfolio_companies(id),
  deal_date DATE NOT NULL,
  entry_valuation_usd_mn NUMERIC(12, 2) NOT NULL,
  ownership_pct NUMERIC(5, 2) NOT NULL,
  deal_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cashflows (
  id SERIAL PRIMARY KEY,
  fund_id INT REFERENCES funds(id),
  company_id INT REFERENCES portfolio_companies(id),
  flow_date DATE NOT NULL,
  amount_usd_mn NUMERIC(12, 2) NOT NULL,
  flow_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS valuations (
  id SERIAL PRIMARY KEY,
  fund_id INT REFERENCES funds(id),
  company_id INT REFERENCES portfolio_companies(id),
  valuation_date DATE NOT NULL,
  fair_value_usd_mn NUMERIC(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS exits (
  id SERIAL PRIMARY KEY,
  company_id INT REFERENCES portfolio_companies(id),
  exit_date DATE NOT NULL,
  exit_type TEXT NOT NULL,
  exit_valuation_usd_mn NUMERIC(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS practice_problems (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  topic TEXT NOT NULL,
  prompt TEXT NOT NULL,
  schema_lines TEXT[] NOT NULL,
  solution_sql TEXT NOT NULL,
  order_matters BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

INSERT INTO pe_firms (id, name, hq_city, aum_usd_bn) VALUES
  (1, 'NorthBridge Capital', 'New York', 82.5),
  (2, 'Summit Crest Partners', 'Chicago', 54.2),
  (3, 'Harborline Equity', 'San Francisco', 31.8)
ON CONFLICT (id) DO NOTHING;

INSERT INTO funds (id, firm_id, name, vintage_year, fund_size_usd_mn, strategy) VALUES
  (1, 1, 'NorthBridge Fund IV', 2018, 2400, 'Buyout'),
  (2, 1, 'NorthBridge Growth II', 2021, 1200, 'Growth'),
  (3, 2, 'Summit Crest Fund III', 2017, 1800, 'Buyout'),
  (4, 2, 'Summit Crest Infra I', 2020, 950, 'Infrastructure'),
  (5, 3, 'Harborline Tech I', 2019, 800, 'Technology')
ON CONFLICT (id) DO NOTHING;

INSERT INTO limited_partners (id, name, lp_type, region) VALUES
  (1, 'Great Lakes Pension', 'Pension', 'North America'),
  (2, 'Alpine Sovereign Fund', 'Sovereign', 'Europe'),
  (3, 'Meridian University Endowment', 'Endowment', 'North America'),
  (4, 'Cobalt Insurance Group', 'Insurance', 'North America'),
  (5, 'Orchid Family Office', 'Family Office', 'Asia'),
  (6, 'Laguna Foundation', 'Foundation', 'Europe')
ON CONFLICT (id) DO NOTHING;

INSERT INTO commitments (id, lp_id, fund_id, commitment_usd_mn) VALUES
  (1, 1, 1, 350),
  (2, 2, 1, 400),
  (3, 3, 1, 150),
  (4, 4, 2, 220),
  (5, 5, 2, 180),
  (6, 1, 3, 260),
  (7, 6, 3, 140),
  (8, 2, 4, 200),
  (9, 5, 5, 120)
ON CONFLICT (id) DO NOTHING;

INSERT INTO portfolio_companies (id, name, sector, headquarters) VALUES
  (1, 'Atlas Renewables', 'Energy', 'Houston'),
  (2, 'Beacon HealthTech', 'Healthcare', 'Boston'),
  (3, 'Cedar Logistics', 'Industrial', 'Dallas'),
  (4, 'Driftline Software', 'Technology', 'Seattle'),
  (5, 'Everwell Consumer', 'Consumer', 'Atlanta'),
  (6, 'ForgePoint Aerospace', 'Aerospace', 'Denver'),
  (7, 'Granite Data Centers', 'Infrastructure', 'Phoenix'),
  (8, 'Helix Analytics', 'Technology', 'Austin')
ON CONFLICT (id) DO NOTHING;

INSERT INTO deals (id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type) VALUES
  (1, 1, 1, '2019-06-15', 620, 62.5, 'Buyout'),
  (2, 1, 2, '2020-03-10', 450, 55.0, 'Buyout'),
  (3, 2, 4, '2021-11-05', 380, 40.0, 'Growth'),
  (4, 3, 3, '2018-09-22', 510, 58.0, 'Buyout'),
  (5, 4, 7, '2020-08-14', 710, 70.0, 'Infrastructure'),
  (6, 5, 8, '2019-04-02', 260, 35.0, 'Minority'),
  (7, 3, 5, '2019-12-18', 300, 50.0, 'Buyout'),
  (8, 2, 6, '2022-02-07', 540, 45.0, 'Growth')
ON CONFLICT (id) DO NOTHING;

INSERT INTO cashflows (id, fund_id, company_id, flow_date, amount_usd_mn, flow_type) VALUES
  (1, 1, 1, '2019-07-01', -120, 'Capital Call'),
  (2, 1, 1, '2021-06-30', 90, 'Distribution'),
  (3, 1, 2, '2020-03-20', -110, 'Capital Call'),
  (4, 2, 4, '2021-11-20', -85, 'Capital Call'),
  (5, 3, 3, '2018-10-01', -140, 'Capital Call'),
  (6, 3, 3, '2022-07-15', 120, 'Distribution'),
  (7, 4, 7, '2020-09-01', -200, 'Capital Call'),
  (8, 5, 8, '2019-04-20', -70, 'Capital Call'),
  (9, 2, 6, '2022-02-28', -95, 'Capital Call'),
  (10, 2, 6, '2024-01-15', 65, 'Distribution')
ON CONFLICT (id) DO NOTHING;

INSERT INTO valuations (id, fund_id, company_id, valuation_date, fair_value_usd_mn) VALUES
  (1, 1, 1, '2020-12-31', 700),
  (2, 1, 2, '2020-12-31', 520),
  (3, 2, 4, '2022-12-31', 460),
  (4, 3, 3, '2021-12-31', 590),
  (5, 4, 7, '2021-12-31', 780),
  (6, 5, 8, '2020-12-31', 310),
  (7, 2, 6, '2023-12-31', 610)
ON CONFLICT (id) DO NOTHING;

INSERT INTO exits (id, company_id, exit_date, exit_type, exit_valuation_usd_mn) VALUES
  (1, 2, '2023-09-30', 'Strategic Sale', 800),
  (2, 5, '2022-05-18', 'Secondary Buyout', 520),
  (3, 1, '2024-03-25', 'IPO', 950)
ON CONFLICT (id) DO NOTHING;

INSERT INTO practice_problems
  (id, slug, title, difficulty, topic, prompt, schema_lines, solution_sql, order_matters)
VALUES
  (
    1,
    'largest-fund-size',
    'Largest Fund by Size',
    'Easy',
    'Fund sizing',
    'Return the fund name and size (USD mn) for the single largest fund.',
    ARRAY[
      'funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)'
    ],
    'SELECT name, fund_size_usd_mn FROM funds ORDER BY fund_size_usd_mn DESC LIMIT 1;',
    TRUE
  ),
  (
    2,
    'lp-commitments-by-region',
    'LP Commitments by Region',
    'Easy',
    'Limited partners',
    'For each LP region, return the total commitment amount (USD mn).',
    ARRAY[
      'limited_partners(id, name, lp_type, region)',
      'commitments(id, lp_id, fund_id, commitment_usd_mn)'
    ],
    'SELECT lp.region, SUM(c.commitment_usd_mn) AS total_commitment_usd_mn
     FROM commitments c
     JOIN limited_partners lp ON lp.id = c.lp_id
     GROUP BY lp.region
     ORDER BY total_commitment_usd_mn DESC;',
    FALSE
  ),
  (
    3,
    'deal-entry-multiples',
    'Deals Above $500M Entry Valuation',
    'Easy',
    'Deals',
    'List portfolio company name, deal date, and entry valuation for deals above $500M.',
    ARRAY[
      'deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)',
      'portfolio_companies(id, name, sector, headquarters)'
    ],
    'SELECT pc.name, d.deal_date, d.entry_valuation_usd_mn
     FROM deals d
     JOIN portfolio_companies pc ON pc.id = d.company_id
     WHERE d.entry_valuation_usd_mn > 500
     ORDER BY d.entry_valuation_usd_mn DESC;',
    FALSE
  ),
  (
    4,
    'fund-cashflow-net',
    'Net Cashflow per Fund',
    'Medium',
    'Cashflows',
    'Return each fund name with its net cashflow (distributions minus capital calls).',
    ARRAY[
      'funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)',
      'cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)'
    ],
    'SELECT f.name, SUM(c.amount_usd_mn) AS net_cashflow_usd_mn
     FROM cashflows c
     JOIN funds f ON f.id = c.fund_id
     GROUP BY f.name
     ORDER BY net_cashflow_usd_mn DESC;',
    FALSE
  ),
  (
    5,
    'valuation-uplift',
    'Valuation Uplift Since Entry',
    'Medium',
    'Valuations',
    'For each portfolio company, compare the latest valuation to entry valuation and return the uplift (valuation - entry).',
    ARRAY[
      'deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)',
      'valuations(id, fund_id, company_id, valuation_date, fair_value_usd_mn)',
      'portfolio_companies(id, name, sector, headquarters)'
    ],
    'WITH latest_val AS (
       SELECT v.company_id, MAX(v.valuation_date) AS max_date
       FROM valuations v
       GROUP BY v.company_id
     )
     SELECT pc.name,
            v.fair_value_usd_mn - d.entry_valuation_usd_mn AS uplift_usd_mn
     FROM latest_val lv
     JOIN valuations v ON v.company_id = lv.company_id AND v.valuation_date = lv.max_date
     JOIN deals d ON d.company_id = v.company_id
     JOIN portfolio_companies pc ON pc.id = v.company_id
     ORDER BY uplift_usd_mn DESC;',
    FALSE
  ),
  (
    6,
    'firm-aum-vs-fund-size',
    'Firm AUM vs Fund Size',
    'Medium',
    'Firm analytics',
    'For each firm, return total fund size (USD mn) and AUM (USD bn).',
    ARRAY[
      'pe_firms(id, name, hq_city, aum_usd_bn)',
      'funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)'
    ],
    'SELECT f.name AS firm_name,
            SUM(fd.fund_size_usd_mn) AS total_fund_size_usd_mn,
            f.aum_usd_bn
     FROM pe_firms f
     JOIN funds fd ON fd.firm_id = f.id
     GROUP BY f.name, f.aum_usd_bn
     ORDER BY total_fund_size_usd_mn DESC;',
    FALSE
  ),
  (
    7,
    'exit-multiples',
    'Exit Multiple by Company',
    'Hard',
    'Exits',
    'For exited companies, calculate exit multiple = exit valuation / entry valuation.',
    ARRAY[
      'exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)',
      'deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)',
      'portfolio_companies(id, name, sector, headquarters)'
    ],
    'SELECT pc.name,
            e.exit_valuation_usd_mn / d.entry_valuation_usd_mn AS exit_multiple
     FROM exits e
     JOIN deals d ON d.company_id = e.company_id
     JOIN portfolio_companies pc ON pc.id = e.company_id
     ORDER BY exit_multiple DESC;',
    FALSE
  ),
  (
    8,
    'commitment-share',
    'LP Commitment Share by Fund',
    'Hard',
    'Limited partners',
    'For each fund and LP, show the commitment and the LP share of the fund total.',
    ARRAY[
      'funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)',
      'commitments(id, lp_id, fund_id, commitment_usd_mn)',
      'limited_partners(id, name, lp_type, region)'
    ],
    'WITH fund_totals AS (
       SELECT fund_id, SUM(commitment_usd_mn) AS total_commitment
       FROM commitments
       GROUP BY fund_id
     )
     SELECT f.name AS fund_name,
            lp.name AS lp_name,
            c.commitment_usd_mn,
            ROUND(c.commitment_usd_mn / ft.total_commitment, 4) AS lp_share
     FROM commitments c
     JOIN fund_totals ft ON ft.fund_id = c.fund_id
     JOIN funds f ON f.id = c.fund_id
     JOIN limited_partners lp ON lp.id = c.lp_id
     ORDER BY f.name, lp_share DESC;',
    FALSE
  )
ON CONFLICT (id) DO NOTHING;
