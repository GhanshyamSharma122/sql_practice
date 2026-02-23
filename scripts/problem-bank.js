function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

const TABLE_DEFINITIONS = {
  pe_firms: [
    "id SERIAL (int)",
    "name TEXT",
    "hq_city TEXT",
    "aum_usd_bn NUMERIC(10,2)",
  ],
  funds: [
    "id SERIAL (int)",
    "firm_id INT",
    "name TEXT",
    "vintage_year INT",
    "fund_size_usd_mn NUMERIC(12,2)",
    "strategy TEXT",
  ],
  limited_partners: [
    "id SERIAL (int)",
    "name TEXT",
    "lp_type TEXT",
    "region TEXT",
  ],
  commitments: [
    "id SERIAL (int)",
    "lp_id INT",
    "fund_id INT",
    "commitment_usd_mn NUMERIC(12,2)",
  ],
  portfolio_companies: [
    "id SERIAL (int)",
    "name TEXT",
    "sector TEXT",
    "headquarters TEXT",
  ],
  deals: [
    "id SERIAL (int)",
    "fund_id INT",
    "company_id INT",
    "deal_date DATE",
    "entry_valuation_usd_mn NUMERIC(12,2)",
    "ownership_pct NUMERIC(5,2)",
    "deal_type TEXT",
  ],
  cashflows: [
    "id SERIAL (int)",
    "fund_id INT",
    "company_id INT",
    "flow_date DATE",
    "amount_usd_mn NUMERIC(12,2)",
    "flow_type TEXT",
  ],
  valuations: [
    "id SERIAL (int)",
    "fund_id INT",
    "company_id INT",
    "valuation_date DATE",
    "fair_value_usd_mn NUMERIC(12,2)",
  ],
  exits: [
    "id SERIAL (int)",
    "company_id INT",
    "exit_date DATE",
    "exit_type TEXT",
    "exit_valuation_usd_mn NUMERIC(12,2)",
  ],
};

const ENUM_DEFINITIONS = [
  "funds.strategy: Buyout, Growth, Infrastructure, Technology",
  "deals.deal_type: Buyout, Growth, Minority, Infrastructure",
  "cashflows.flow_type: Capital Call, Distribution",
  "exits.exit_type: Strategic Sale, Secondary Buyout, IPO",
  "limited_partners.lp_type: Pension, Sovereign, Endowment, Insurance, Family Office, Foundation",
  "limited_partners.region: North America, Europe, Asia, Latin America",
  "portfolio_companies.sector: Technology, Healthcare, Energy, Industrial, Consumer, Infrastructure, Aerospace",
];

const DEFINITION_LINES = [
  "Money columns with *_usd_mn are in USD millions.",
  "aum_usd_bn is in USD billions.",
  "ownership_pct is a percentage value from 0 to 100.",
  "Dates are calendar dates (PostgreSQL DATE).",
];

const FORMULA_RULES = [
  {
    test: /net cashflow|capital calls vs distributions|cashflow/i,
    formula:
      "net_cashflow_usd_mn = SUM(Distribution amounts) - SUM(Capital Call amounts).",
  },
  {
    test: /uplift/i,
    formula:
      "uplift_usd_mn = latest fair_value_usd_mn - entry_valuation_usd_mn.",
  },
  {
    test: /exit multiple/i,
    formula:
      "exit_multiple = exit_valuation_usd_mn / entry_valuation_usd_mn.",
  },
  {
    test: /average|avg/i,
    formula:
      "average metrics use AVG(column) over the filtered result set.",
  },
  {
    test: /share/i,
    formula:
      "share_of_total = segment_total / overall_total.",
  },
  {
    test: /percentiles?/i,
    formula:
      "percentiles use PERCENTILE_CONT(p) WITHIN GROUP (ORDER BY metric).",
  },
];

function getTableNames(schemaLines) {
  const names = [];
  const seen = new Set();
  schemaLines.forEach((line) => {
    const idx = line.indexOf("(");
    if (idx <= 0) return;
    const tableName = line.slice(0, idx).trim();
    if (tableName && !seen.has(tableName)) {
      names.push(tableName);
      seen.add(tableName);
    }
  });
  return names;
}

function buildExpandedPrompt(problem) {
  const { prompt, schema, title, topic } = problem;
  const tables = getTableNames(schema);

  const dataTypeLines = [];
  tables.forEach((tableName) => {
    const columns = TABLE_DEFINITIONS[tableName];
    if (columns) {
      dataTypeLines.push(`${tableName}: ${columns.join(", ")}`);
    }
  });

  const formulaLines = [];
  const signal = `${title} ${topic} ${prompt}`;
  FORMULA_RULES.forEach(({ test, formula }) => {
    if (test.test(signal)) {
      formulaLines.push(formula);
    }
  });

  const sections = [
    prompt,
    "",
    "Assumptions and Definitions:",
    ...DEFINITION_LINES.map((line) => `- ${line}`),
    "",
    "Data Types (relevant tables):",
    ...(dataTypeLines.length > 0
      ? dataTypeLines.map((line) => `- ${line}`)
      : ["- Use PostgreSQL defaults from the schema."]),
    "",
    "Enumerations:",
    ...ENUM_DEFINITIONS.map((line) => `- ${line}`),
  ];

  if (formulaLines.length > 0) {
    sections.push("", "Formula Hints:", ...formulaLines.map((line) => `- ${line}`));
  }

  return sections.join("\n");
}

function buildProblem({
  title,
  difficulty,
  topic,
  prompt,
  schema,
  solutionSql,
  orderMatters = false,
}) {
  const baseProblem = {
    title,
    difficulty,
    topic,
    prompt,
    schema,
    solutionSql,
    orderMatters,
  };

  return {
    ...baseProblem,
    prompt: buildExpandedPrompt(baseProblem),
  };
}

function generateProblemBank() {
  const sectors = [
    "Technology",
    "Healthcare",
    "Energy",
    "Industrial",
    "Consumer",
    "Infrastructure",
    "Aerospace",
  ];
  const strategies = ["Buyout", "Growth", "Infrastructure", "Technology"];
  const regions = ["North America", "Europe", "Asia", "Latin America"];
  const dealTypes = ["Buyout", "Growth", "Minority", "Infrastructure"];
  const lpTypes = [
    "Pension",
    "Sovereign",
    "Endowment",
    "Insurance",
    "Family Office",
    "Foundation",
  ];
  const hqCities = [
    "New York",
    "Chicago",
    "San Francisco",
    "Boston",
    "Austin",
    "Denver",
  ];
  const firms = [
    "NorthBridge Capital",
    "Summit Crest Partners",
    "Harborline Equity",
  ];
  const funds = [
    "NorthBridge Fund IV",
    "NorthBridge Growth II",
    "Summit Crest Fund III",
    "Summit Crest Infra I",
    "Harborline Tech I",
  ];
  const vintages = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024];
  const exitTypes = ["Strategic Sale", "Secondary Buyout", "IPO"];
  const thresholds = [100, 200, 300, 400, 500, 700, 900];

  const problems = [];

  const baseProblems = [
    buildProblem({
      title: "Largest Fund by Size",
      difficulty: "Easy",
      topic: "Fund sizing",
      prompt:
        "Return the fund name and size (USD mn) for the single largest fund.",
      schema: ["funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)"],
      solutionSql:
        "SELECT name, fund_size_usd_mn FROM funds ORDER BY fund_size_usd_mn DESC LIMIT 1;",
      orderMatters: true,
    }),
    buildProblem({
      title: "LP Commitments by Region",
      difficulty: "Easy",
      topic: "Limited partners",
      prompt:
        "For each LP region, return the total commitment amount (USD mn).",
      schema: [
        "limited_partners(id, name, lp_type, region)",
        "commitments(id, lp_id, fund_id, commitment_usd_mn)",
      ],
      solutionSql:
        "SELECT lp.region, SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id GROUP BY lp.region ORDER BY total_commitment_usd_mn DESC;",
      orderMatters: true,
    }),
    buildProblem({
      title: "Net Cashflow per Fund",
      difficulty: "Medium",
      topic: "Cashflows",
      prompt:
        "Return each fund name with its net cashflow (distributions minus capital calls).",
      schema: [
        "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
        "cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)",
      ],
      solutionSql:
        "SELECT f.name, SUM(c.amount_usd_mn) AS net_cashflow_usd_mn FROM cashflows c JOIN funds f ON f.id = c.fund_id GROUP BY f.name ORDER BY net_cashflow_usd_mn DESC;",
      orderMatters: true,
    }),
    buildProblem({
      title: "Valuation Uplift Since Entry",
      difficulty: "Medium",
      topic: "Valuations",
      prompt:
        "For each portfolio company, compare the latest valuation to entry valuation and return the uplift (valuation - entry).",
      schema: [
        "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
        "valuations(id, fund_id, company_id, valuation_date, fair_value_usd_mn)",
        "portfolio_companies(id, name, sector, headquarters)",
      ],
      solutionSql:
        "WITH latest_val AS (SELECT v.company_id, MAX(v.valuation_date) AS max_date FROM valuations v GROUP BY v.company_id) SELECT pc.name, v.fair_value_usd_mn - d.entry_valuation_usd_mn AS uplift_usd_mn FROM latest_val lv JOIN valuations v ON v.company_id = lv.company_id AND v.valuation_date = lv.max_date JOIN deals d ON d.company_id = v.company_id JOIN portfolio_companies pc ON pc.id = v.company_id ORDER BY uplift_usd_mn DESC;",
      orderMatters: true,
    }),
    buildProblem({
      title: "Exit Multiple by Company",
      difficulty: "Hard",
      topic: "Exits",
      prompt:
        "For exited companies, calculate exit multiple = exit valuation / entry valuation.",
      schema: [
        "exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)",
        "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
        "portfolio_companies(id, name, sector, headquarters)",
      ],
      solutionSql:
        "SELECT pc.name, e.exit_valuation_usd_mn / d.entry_valuation_usd_mn AS exit_multiple FROM exits e JOIN deals d ON d.company_id = e.company_id JOIN portfolio_companies pc ON pc.id = e.company_id ORDER BY exit_multiple DESC;",
      orderMatters: true,
    }),
  ];

  problems.push(...baseProblems);

  sectors.forEach((sector) => {
    problems.push(
      buildProblem({
        title: `${sector} Portfolio Count`,
        difficulty: "Easy",
        topic: "Sector insights",
        prompt: `How many portfolio companies are in the ${sector} sector?`,
        schema: ["portfolio_companies(id, name, sector, headquarters)"],
        solutionSql: `SELECT COUNT(*) AS company_count FROM portfolio_companies WHERE sector = '${sector}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `${sector} Fund Exposure`,
        difficulty: "Easy",
        topic: "Sector insights",
        prompt: `Count distinct funds that have invested in ${sector} companies.`,
        schema: [
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          "portfolio_companies(id, name, sector, headquarters)",
        ],
        solutionSql: `SELECT COUNT(DISTINCT d.fund_id) AS fund_count FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `Average Entry Valuation in ${sector}`,
        difficulty: "Medium",
        topic: "Valuations",
        prompt: `Compute the average entry valuation (USD mn) for ${sector} deals.`,
        schema: [
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          "portfolio_companies(id, name, sector, headquarters)",
        ],
        solutionSql: `SELECT AVG(d.entry_valuation_usd_mn) AS avg_entry_valuation_usd_mn FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `${sector} Ownership Average`,
        difficulty: "Medium",
        topic: "Deals",
        prompt: `Compute average ownership percentage for ${sector} deals.`,
        schema: [
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          "portfolio_companies(id, name, sector, headquarters)",
        ],
        solutionSql: `SELECT AVG(d.ownership_pct) AS avg_ownership_pct FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `${sector} Entry Value Total`,
        difficulty: "Medium",
        topic: "Performance metrics",
        prompt: `Return total entry valuation (USD mn) for ${sector} deals.`,
        schema: [
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          "portfolio_companies(id, name, sector, headquarters)",
        ],
        solutionSql: `SELECT SUM(d.entry_valuation_usd_mn) AS total_entry_valuation_usd_mn FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `${sector} Exit Count`,
        difficulty: "Medium",
        topic: "Exits",
        prompt: `Count exits for portfolio companies in the ${sector} sector.`,
        schema: [
          "exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)",
          "portfolio_companies(id, name, sector, headquarters)",
        ],
        solutionSql: `SELECT COUNT(*) AS exit_count FROM exits e JOIN portfolio_companies pc ON pc.id = e.company_id WHERE pc.sector = '${sector}';`,
        orderMatters: false,
      })
    );
  });

  strategies.forEach((strategy) => {
    problems.push(
      buildProblem({
        title: `${strategy} Funds by Vintage`,
        difficulty: "Easy",
        topic: "Vintage analysis",
        prompt: `List each vintage year and the number of ${strategy} funds raised.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
        ],
        solutionSql: `SELECT vintage_year, COUNT(*) AS fund_count FROM funds WHERE strategy = '${strategy}' GROUP BY vintage_year ORDER BY vintage_year;`,
        orderMatters: true,
      }),
      buildProblem({
        title: `${strategy} Fund Average Size`,
        difficulty: "Medium",
        topic: "Fund sizing",
        prompt: `Return the average fund size (USD mn) for ${strategy} funds.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
        ],
        solutionSql: `SELECT AVG(fund_size_usd_mn) AS avg_fund_size_usd_mn FROM funds WHERE strategy = '${strategy}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `${strategy} Commitment Total`,
        difficulty: "Medium",
        topic: "Limited partners",
        prompt: `Return total commitments (USD mn) into ${strategy} funds.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          "commitments(id, lp_id, fund_id, commitment_usd_mn)",
        ],
        solutionSql: `SELECT SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN funds f ON f.id = c.fund_id WHERE f.strategy = '${strategy}';`,
        orderMatters: false,
      })
    );
  });

  regions.forEach((region) => {
    problems.push(
      buildProblem({
        title: `LPs in ${region}`,
        difficulty: "Easy",
        topic: "Limited partners",
        prompt: `Return LP names and types based in ${region}.`,
        schema: ["limited_partners(id, name, lp_type, region)"],
        solutionSql: `SELECT name, lp_type FROM limited_partners WHERE region = '${region}' ORDER BY name;`,
        orderMatters: true,
      }),
      buildProblem({
        title: `Largest Commitment by ${region} LPs`,
        difficulty: "Medium",
        topic: "Limited partners",
        prompt: `Find the largest single commitment (USD mn) made by an LP in ${region}.`,
        schema: [
          "limited_partners(id, name, lp_type, region)",
          "commitments(id, lp_id, fund_id, commitment_usd_mn)",
        ],
        solutionSql: `SELECT MAX(c.commitment_usd_mn) AS max_commitment_usd_mn FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id WHERE lp.region = '${region}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `Commitments by Strategy in ${region}`,
        difficulty: "Hard",
        topic: "Limited partners",
        prompt: `For LPs in ${region}, return total commitments by fund strategy.`,
        schema: [
          "limited_partners(id, name, lp_type, region)",
          "commitments(id, lp_id, fund_id, commitment_usd_mn)",
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
        ],
        solutionSql: `SELECT f.strategy, SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id JOIN funds f ON f.id = c.fund_id WHERE lp.region = '${region}' GROUP BY f.strategy ORDER BY total_commitment_usd_mn DESC;`,
        orderMatters: true,
      })
    );
  });

  dealTypes.forEach((dealType) => {
    problems.push(
      buildProblem({
        title: `${dealType} Deals Count`,
        difficulty: "Easy",
        topic: "Deals",
        prompt: `Count the number of ${dealType} deals executed.`,
        schema: ["deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)"],
        solutionSql: `SELECT COUNT(*) AS deal_count FROM deals WHERE deal_type = '${dealType}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `${dealType} Deal Averages`,
        difficulty: "Medium",
        topic: "Deals",
        prompt: `Return average entry valuation and ownership for ${dealType} deals.`,
        schema: ["deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)"],
        solutionSql: `SELECT AVG(entry_valuation_usd_mn) AS avg_entry_valuation_usd_mn, AVG(ownership_pct) AS avg_ownership_pct FROM deals WHERE deal_type = '${dealType}';`,
        orderMatters: false,
      })
    );
  });

  lpTypes.forEach((lpType) => {
    problems.push(
      buildProblem({
        title: `${lpType} Commitment Total`,
        difficulty: "Easy",
        topic: "Limited partners",
        prompt: `Return total commitment (USD mn) from ${lpType} LPs.`,
        schema: [
          "limited_partners(id, name, lp_type, region)",
          "commitments(id, lp_id, fund_id, commitment_usd_mn)",
        ],
        solutionSql: `SELECT SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id WHERE lp.lp_type = '${lpType}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `${lpType} Fund Diversity`,
        difficulty: "Medium",
        topic: "Limited partners",
        prompt: `Count distinct funds backed by ${lpType} LPs.`,
        schema: [
          "limited_partners(id, name, lp_type, region)",
          "commitments(id, lp_id, fund_id, commitment_usd_mn)",
        ],
        solutionSql: `SELECT COUNT(DISTINCT c.fund_id) AS fund_count FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id WHERE lp.lp_type = '${lpType}';`,
        orderMatters: false,
      })
    );
  });

  hqCities.forEach((city) => {
    problems.push(
      buildProblem({
        title: `AUM in ${city}`,
        difficulty: "Easy",
        topic: "Firm analytics",
        prompt: `Return total AUM (USD bn) for firms headquartered in ${city}.`,
        schema: ["pe_firms(id, name, hq_city, aum_usd_bn)"],
        solutionSql: `SELECT SUM(aum_usd_bn) AS total_aum_usd_bn FROM pe_firms WHERE hq_city = '${city}';`,
        orderMatters: false,
      })
    );
  });

  vintages.forEach((year) => {
    problems.push(
      buildProblem({
        title: `Funds Raised in ${year}`,
        difficulty: "Easy",
        topic: "Vintage analysis",
        prompt: `List funds raised in ${year} with their sizes.`,
        schema: ["funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)"],
        solutionSql: `SELECT name, fund_size_usd_mn FROM funds WHERE vintage_year = ${year} ORDER BY fund_size_usd_mn DESC;`,
        orderMatters: true,
      }),
      buildProblem({
        title: `Commitments for Vintage ${year} Funds`,
        difficulty: "Medium",
        topic: "Vintage analysis",
        prompt: `Return total commitments (USD mn) for funds with vintage year ${year}.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          "commitments(id, lp_id, fund_id, commitment_usd_mn)",
        ],
        solutionSql: `SELECT SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN funds f ON f.id = c.fund_id WHERE f.vintage_year = ${year};`,
        orderMatters: false,
      }),
      buildProblem({
        title: `Fund Size Share for ${year}`,
        difficulty: "Hard",
        topic: "Vintage analysis",
        prompt: `Compute total fund size for ${year} and its share of overall size.`,
        schema: ["funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)"],
        solutionSql: `WITH totals AS (SELECT SUM(fund_size_usd_mn) AS total_size FROM funds) SELECT ${year} AS vintage_year, SUM(f.fund_size_usd_mn) AS vintage_total, ROUND(SUM(f.fund_size_usd_mn) / t.total_size, 4) AS share_of_total FROM funds f CROSS JOIN totals t WHERE f.vintage_year = ${year} GROUP BY t.total_size;`,
        orderMatters: false,
      })
    );
  });

  firms.forEach((firm) => {
    problems.push(
      buildProblem({
        title: `${firm} Funds`,
        difficulty: "Easy",
        topic: "Firm analytics",
        prompt: `List funds managed by ${firm}.`,
        schema: [
          "pe_firms(id, name, hq_city, aum_usd_bn)",
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
        ],
        solutionSql: `SELECT f.name, f.vintage_year, f.fund_size_usd_mn FROM funds f JOIN pe_firms p ON p.id = f.firm_id WHERE p.name = '${firm}' ORDER BY f.vintage_year;`,
        orderMatters: true,
      }),
      buildProblem({
        title: `${firm} Total Fund Size`,
        difficulty: "Medium",
        topic: "Firm analytics",
        prompt: `Return total fund size (USD mn) for ${firm}.`,
        schema: [
          "pe_firms(id, name, hq_city, aum_usd_bn)",
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
        ],
        solutionSql: `SELECT SUM(f.fund_size_usd_mn) AS total_fund_size_usd_mn FROM funds f JOIN pe_firms p ON p.id = f.firm_id WHERE p.name = '${firm}';`,
        orderMatters: false,
      })
    );
  });

  funds.forEach((fund) => {
    problems.push(
      buildProblem({
        title: `${fund} Deal Count`,
        difficulty: "Easy",
        topic: "Deals",
        prompt: `Count deals executed by ${fund}.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
        ],
        solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.name = '${fund}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `${fund} Entry Value Total`,
        difficulty: "Medium",
        topic: "Performance metrics",
        prompt: `Return total entry valuation (USD mn) for ${fund}.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
        ],
        solutionSql: `SELECT SUM(d.entry_valuation_usd_mn) AS total_entry_valuation_usd_mn FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.name = '${fund}';`,
        orderMatters: false,
      }),
      buildProblem({
        title: `${fund} First Deal Date`,
        difficulty: "Medium",
        topic: "Deals",
        prompt: `Return the first deal date for ${fund}.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
        ],
        solutionSql: `SELECT MIN(d.deal_date) AS first_deal_date FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.name = '${fund}';`,
        orderMatters: false,
      })
    );
  });

  exitTypes.forEach((exitType) => {
    problems.push(
      buildProblem({
        title: `${exitType} Exit Average Size`,
        difficulty: "Medium",
        topic: "Exits",
        prompt: `Compute average exit valuation for ${exitType} exits.`,
        schema: ["exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)"],
        solutionSql: `SELECT AVG(exit_valuation_usd_mn) AS avg_exit_valuation_usd_mn FROM exits WHERE exit_type = '${exitType}';`,
        orderMatters: false,
      })
    );
  });

  thresholds.forEach((value) => {
    problems.push(
      buildProblem({
        title: `Deals Above ${value}M`,
        difficulty: "Easy",
        topic: "Deals",
        prompt: `Count deals with entry valuation above ${value}M.`,
        schema: ["deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)"],
        solutionSql: `SELECT COUNT(*) AS deal_count FROM deals WHERE entry_valuation_usd_mn > ${value};`,
        orderMatters: false,
      }),
      buildProblem({
        title: `Valuations Above ${value}M`,
        difficulty: "Easy",
        topic: "Valuations",
        prompt: `Count valuations above ${value}M.`,
        schema: ["valuations(id, fund_id, company_id, valuation_date, fair_value_usd_mn)"],
        solutionSql: `SELECT COUNT(*) AS valuation_count FROM valuations WHERE fair_value_usd_mn > ${value};`,
        orderMatters: false,
      }),
      buildProblem({
        title: `Cashflows Above ${value}M`,
        difficulty: "Easy",
        topic: "Cashflows",
        prompt: `Count cashflows above ${value}M (by absolute amount).`,
        schema: ["cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)"],
        solutionSql: `SELECT COUNT(*) AS cashflow_count FROM cashflows WHERE ABS(amount_usd_mn) > ${value};`,
        orderMatters: false,
      })
    );
  });

  funds.forEach((fund) => {
    sectors.forEach((sector) => {
      problems.push(
        buildProblem({
          title: `${fund} ${sector} Exposure`,
          difficulty: "Medium",
          topic: "Sector insights",
          prompt: `Count ${sector} deals executed by ${fund}.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN funds f ON f.id = d.fund_id JOIN portfolio_companies pc ON pc.id = d.company_id WHERE f.name = '${fund}' AND pc.sector = '${sector}';`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${fund} ${sector} Average Entry`,
          difficulty: "Hard",
          topic: "Performance metrics",
          prompt: `Return average entry valuation (USD mn) for ${fund}'s ${sector} deals.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT AVG(d.entry_valuation_usd_mn) AS avg_entry_valuation_usd_mn FROM deals d JOIN funds f ON f.id = d.fund_id JOIN portfolio_companies pc ON pc.id = d.company_id WHERE f.name = '${fund}' AND pc.sector = '${sector}';`,
          orderMatters: false,
        })
      );
    });
  });

  sectors.forEach((sector) => {
    dealTypes.forEach((dealType) => {
      problems.push(
        buildProblem({
          title: `${sector} ${dealType} Deal Count`,
          difficulty: "Medium",
          topic: "Deals",
          prompt: `Count ${dealType} deals in ${sector} sector.`,
          schema: [
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}' AND d.deal_type = '${dealType}';`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${sector} ${dealType} Average Entry`,
          difficulty: "Hard",
          topic: "Performance metrics",
          prompt: `Average entry valuation (USD mn) for ${dealType} deals in ${sector}.`,
          schema: [
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT AVG(d.entry_valuation_usd_mn) AS avg_entry_valuation_usd_mn FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}' AND d.deal_type = '${dealType}';`,
          orderMatters: false,
        })
      );
    });
  });

  regions.forEach((region) => {
    lpTypes.forEach((lpType) => {
      problems.push(
        buildProblem({
          title: `${region} ${lpType} Commitments`,
          difficulty: "Medium",
          topic: "Limited partners",
          prompt: `Total commitments (USD mn) from ${lpType} LPs in ${region}.`,
          schema: [
            "limited_partners(id, name, lp_type, region)",
            "commitments(id, lp_id, fund_id, commitment_usd_mn)",
          ],
          solutionSql: `SELECT SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id WHERE lp.region = '${region}' AND lp.lp_type = '${lpType}';`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${region} ${lpType} Fund Count`,
          difficulty: "Hard",
          topic: "Limited partners",
          prompt: `Count distinct funds backed by ${lpType} LPs in ${region}.`,
          schema: [
            "limited_partners(id, name, lp_type, region)",
            "commitments(id, lp_id, fund_id, commitment_usd_mn)",
          ],
          solutionSql: `SELECT COUNT(DISTINCT c.fund_id) AS fund_count FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id WHERE lp.region = '${region}' AND lp.lp_type = '${lpType}';`,
          orderMatters: false,
        })
      );
    });
  });

  regions.forEach((region) => {
    strategies.forEach((strategy) => {
      problems.push(
        buildProblem({
          title: `${region} ${strategy} Commitments`,
          difficulty: "Hard",
          topic: "Limited partners",
          prompt: `For LPs in ${region}, return total commitments into ${strategy} funds.`,
          schema: [
            "limited_partners(id, name, lp_type, region)",
            "commitments(id, lp_id, fund_id, commitment_usd_mn)",
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          ],
          solutionSql: `SELECT SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id JOIN funds f ON f.id = c.fund_id WHERE lp.region = '${region}' AND f.strategy = '${strategy}';`,
          orderMatters: false,
        })
      );
    });
  });

  strategies.forEach((strategy) => {
    sectors.forEach((sector) => {
      problems.push(
        buildProblem({
          title: `${strategy} ${sector} Deal Count`,
          difficulty: "Medium",
          topic: "Deals",
          prompt: `Count ${sector} deals made by ${strategy} funds.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN funds f ON f.id = d.fund_id JOIN portfolio_companies pc ON pc.id = d.company_id WHERE f.strategy = '${strategy}' AND pc.sector = '${sector}';`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${strategy} ${sector} Avg Entry`,
          difficulty: "Hard",
          topic: "Performance metrics",
          prompt: `Average entry valuation (USD mn) for ${strategy} funds in ${sector}.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT AVG(d.entry_valuation_usd_mn) AS avg_entry_valuation_usd_mn FROM deals d JOIN funds f ON f.id = d.fund_id JOIN portfolio_companies pc ON pc.id = d.company_id WHERE f.strategy = '${strategy}' AND pc.sector = '${sector}';`,
          orderMatters: false,
        })
      );
    });
  });

  vintages.forEach((year) => {
    strategies.forEach((strategy) => {
      problems.push(
        buildProblem({
          title: `${strategy} Funds in ${year}`,
          difficulty: "Medium",
          topic: "Vintage analysis",
          prompt: `Count ${strategy} funds raised in ${year}.`,
          schema: ["funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)"],
          solutionSql: `SELECT COUNT(*) AS fund_count FROM funds WHERE strategy = '${strategy}' AND vintage_year = ${year};`,
          orderMatters: false,
        })
      );
    });
  });

  vintages.forEach((year) => {
    sectors.forEach((sector) => {
      problems.push(
        buildProblem({
          title: `${sector} Deals in ${year}`,
          difficulty: "Medium",
          topic: "Time series",
          prompt: `Count ${sector} deals completed in ${year}.`,
          schema: [
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}' AND EXTRACT(YEAR FROM d.deal_date) = ${year};`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${sector} Entry Total in ${year}`,
          difficulty: "Hard",
          topic: "Time series",
          prompt: `Total entry valuation (USD mn) for ${sector} deals in ${year}.`,
          schema: [
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT SUM(d.entry_valuation_usd_mn) AS total_entry_valuation_usd_mn FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}' AND EXTRACT(YEAR FROM d.deal_date) = ${year};`,
          orderMatters: false,
        })
      );
    });
  });

  dealTypes.forEach((dealType) => {
    vintages.forEach((year) => {
      problems.push(
        buildProblem({
          title: `${dealType} Deals in ${year}`,
          difficulty: "Medium",
          topic: "Time series",
          prompt: `Count ${dealType} deals completed in ${year}.`,
          schema: ["deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)"],
          solutionSql: `SELECT COUNT(*) AS deal_count FROM deals WHERE deal_type = '${dealType}' AND EXTRACT(YEAR FROM deal_date) = ${year};`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${dealType} Entry Total in ${year}`,
          difficulty: "Hard",
          topic: "Time series",
          prompt: `Total entry valuation (USD mn) for ${dealType} deals in ${year}.`,
          schema: ["deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)"],
          solutionSql: `SELECT SUM(entry_valuation_usd_mn) AS total_entry_valuation_usd_mn FROM deals WHERE deal_type = '${dealType}' AND EXTRACT(YEAR FROM deal_date) = ${year};`,
          orderMatters: false,
        })
      );
    });
  });

  exitTypes.forEach((exitType) => {
    sectors.forEach((sector) => {
      problems.push(
        buildProblem({
          title: `${exitType} ${sector} Exits`,
          difficulty: "Medium",
          topic: "Exits",
          prompt: `Count ${exitType} exits in the ${sector} sector.`,
          schema: [
            "exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT COUNT(*) AS exit_count FROM exits e JOIN portfolio_companies pc ON pc.id = e.company_id WHERE e.exit_type = '${exitType}' AND pc.sector = '${sector}';`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${exitType} ${sector} Avg Exit`,
          difficulty: "Hard",
          topic: "Exits",
          prompt: `Average exit valuation for ${exitType} exits in ${sector}.`,
          schema: [
            "exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT AVG(e.exit_valuation_usd_mn) AS avg_exit_valuation_usd_mn FROM exits e JOIN portfolio_companies pc ON pc.id = e.company_id WHERE e.exit_type = '${exitType}' AND pc.sector = '${sector}';`,
          orderMatters: false,
        })
      );
    });
  });

  exitTypes.forEach((exitType) => {
    vintages.forEach((year) => {
      problems.push(
        buildProblem({
          title: `${exitType} Exits in ${year}`,
          difficulty: "Medium",
          topic: "Exits",
          prompt: `Count ${exitType} exits in ${year}.`,
          schema: ["exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)"],
          solutionSql: `SELECT COUNT(*) AS exit_count FROM exits WHERE exit_type = '${exitType}' AND EXTRACT(YEAR FROM exit_date) = ${year};`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${exitType} Avg Exit in ${year}`,
          difficulty: "Hard",
          topic: "Exits",
          prompt: `Average exit valuation for ${exitType} exits in ${year}.`,
          schema: ["exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)"],
          solutionSql: `SELECT AVG(exit_valuation_usd_mn) AS avg_exit_valuation_usd_mn FROM exits WHERE exit_type = '${exitType}' AND EXTRACT(YEAR FROM exit_date) = ${year};`,
          orderMatters: false,
        })
      );
    });
  });

  problems.push(
    buildProblem({
      title: "Top 3 Companies by Latest Valuation",
      difficulty: "Hard",
      topic: "Valuations",
      prompt:
        "Return the top 3 companies by latest valuation, including valuation date and amount.",
      schema: [
        "valuations(id, fund_id, company_id, valuation_date, fair_value_usd_mn)",
        "portfolio_companies(id, name, sector, headquarters)",
      ],
      solutionSql:
        "WITH latest AS (SELECT company_id, MAX(valuation_date) AS max_date FROM valuations GROUP BY company_id) SELECT pc.name, v.valuation_date, v.fair_value_usd_mn FROM latest l JOIN valuations v ON v.company_id = l.company_id AND v.valuation_date = l.max_date JOIN portfolio_companies pc ON pc.id = v.company_id ORDER BY v.fair_value_usd_mn DESC LIMIT 3;",
      orderMatters: true,
    }),
    buildProblem({
      title: "Exit Multiple Ranking by Sector",
      difficulty: "Hard",
      topic: "Exits",
      prompt:
        "Rank exited companies by exit multiple within each sector (1 = highest multiple).",
      schema: [
        "exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)",
        "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
        "portfolio_companies(id, name, sector, headquarters)",
      ],
      solutionSql:
        "SELECT pc.sector, pc.name, e.exit_valuation_usd_mn / d.entry_valuation_usd_mn AS exit_multiple, RANK() OVER (PARTITION BY pc.sector ORDER BY e.exit_valuation_usd_mn / d.entry_valuation_usd_mn DESC) AS sector_rank FROM exits e JOIN deals d ON d.company_id = e.company_id JOIN portfolio_companies pc ON pc.id = e.company_id ORDER BY pc.sector, sector_rank;",
      orderMatters: true,
    }),
    buildProblem({
      title: "Average Holding Period by Exit Type",
      difficulty: "Hard",
      topic: "Exits",
      prompt:
        "For each exit type, compute the average holding period in days (exit date - deal date).",
      schema: [
        "exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)",
        "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
      ],
      solutionSql:
        "SELECT e.exit_type, AVG(e.exit_date - d.deal_date) AS avg_holding_days FROM exits e JOIN deals d ON d.company_id = e.company_id GROUP BY e.exit_type ORDER BY avg_holding_days DESC;",
      orderMatters: true,
    }),
    buildProblem({
      title: "NTILE Entry Valuation Buckets",
      difficulty: "Hard",
      topic: "Percentile buckets",
      prompt:
        "Bucket deals into quartiles by entry valuation and return counts per bucket.",
      schema: [
        "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
      ],
      solutionSql:
        "WITH buckets AS (SELECT entry_valuation_usd_mn, NTILE(4) OVER (ORDER BY entry_valuation_usd_mn) AS quartile FROM deals) SELECT quartile, COUNT(*) AS deal_count FROM buckets GROUP BY quartile ORDER BY quartile;",
      orderMatters: true,
    })
  );

  // Advanced time series by quarter and month
  vintages.forEach((year) => {
    problems.push(
      buildProblem({
        title: `Distributions in ${year}`,
        difficulty: "Medium",
        topic: "Time series",
        prompt: `Total distributions in ${year}.`,
        schema: ["cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)"],
        solutionSql: `SELECT SUM(amount_usd_mn) AS total_distributions FROM cashflows WHERE flow_type = 'Distribution' AND EXTRACT(YEAR FROM flow_date) = ${year};`,
        orderMatters: false,
      }),
      buildProblem({
        title: `Capital Calls in ${year}`,
        difficulty: "Medium",
        topic: "Time series",
        prompt: `Total capital calls in ${year} (absolute USD mn).`,
        schema: ["cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)"],
        solutionSql: `SELECT SUM(-amount_usd_mn) AS total_calls FROM cashflows WHERE flow_type = 'Capital Call' AND EXTRACT(YEAR FROM flow_date) = ${year};`,
        orderMatters: false,
      })
    );
  });

  funds.forEach((fund) => {
    problems.push(
      buildProblem({
        title: `${fund} Quarterly Net Cashflow`,
        difficulty: "Hard",
        topic: "Time series",
        prompt: `Return quarterly net cashflow for ${fund}.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          "cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)",
        ],
        solutionSql: `SELECT DATE_TRUNC('quarter', c.flow_date) AS quarter, SUM(c.amount_usd_mn) AS net_cashflow_usd_mn FROM cashflows c JOIN funds f ON f.id = c.fund_id WHERE f.name = '${fund}' GROUP BY DATE_TRUNC('quarter', c.flow_date) ORDER BY quarter;`,
        orderMatters: true,
      }),
      buildProblem({
        title: `${fund} Running Net Cashflow`,
        difficulty: "Hard",
        topic: "Window functions",
        prompt: `Compute running net cashflow for ${fund} ordered by flow date.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          "cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)",
        ],
        solutionSql: `SELECT c.flow_date, SUM(c.amount_usd_mn) OVER (ORDER BY c.flow_date) AS running_net_cashflow FROM cashflows c JOIN funds f ON f.id = c.fund_id WHERE f.name = '${fund}' ORDER BY c.flow_date;`,
        orderMatters: true,
      })
    );
  });

  // Window functions by sector
  sectors.forEach((sector) => {
    problems.push(
      buildProblem({
        title: `${sector} Deal Ranking`,
        difficulty: "Hard",
        topic: "Window functions",
        prompt: `Rank ${sector} deals by entry valuation (1 = largest).`,
        schema: [
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          "portfolio_companies(id, name, sector, headquarters)",
        ],
        solutionSql: `SELECT pc.name, d.entry_valuation_usd_mn, RANK() OVER (ORDER BY d.entry_valuation_usd_mn DESC) AS valuation_rank FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}' ORDER BY valuation_rank;`,
        orderMatters: true,
      }),
      buildProblem({
        title: `${sector} Entry Percentiles`,
        difficulty: "Hard",
        topic: "Percentile buckets",
        prompt: `Return 25th, 50th, 75th percentiles of entry valuation for ${sector} deals.`,
        schema: [
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          "portfolio_companies(id, name, sector, headquarters)",
        ],
        solutionSql: `SELECT PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY d.entry_valuation_usd_mn) AS p25, PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY d.entry_valuation_usd_mn) AS p50, PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY d.entry_valuation_usd_mn) AS p75 FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}';`,
        orderMatters: false,
      })
    );
  });

  // Cohorts by entry year and strategy
  vintages.forEach((year) => {
    strategies.forEach((strategy) => {
      problems.push(
        buildProblem({
          title: `${strategy} Deals in ${year}`,
          difficulty: "Medium",
          topic: "Cohorts",
          prompt: `Count deals by ${strategy} funds in ${year}.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          ],
          solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.strategy = '${strategy}' AND EXTRACT(YEAR FROM d.deal_date) = ${year};`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${strategy} Avg Entry in ${year}`,
          difficulty: "Hard",
          topic: "Cohorts",
          prompt: `Average entry valuation (USD mn) for ${strategy} deals in ${year}.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          ],
          solutionSql: `SELECT AVG(d.entry_valuation_usd_mn) AS avg_entry_valuation_usd_mn FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.strategy = '${strategy}' AND EXTRACT(YEAR FROM d.deal_date) = ${year};`,
          orderMatters: false,
        })
      );
    });
  });

  // Subquery and HAVING patterns
  sectors.forEach((sector) => {
    problems.push(
      buildProblem({
        title: `${sector} Above Sector Average`,
        difficulty: "Hard",
        topic: "Subqueries",
        prompt: `List ${sector} deals with entry valuation above the sector average.`,
        schema: [
          "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          "portfolio_companies(id, name, sector, headquarters)",
        ],
        solutionSql: `SELECT pc.name, d.entry_valuation_usd_mn FROM deals d JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}' AND d.entry_valuation_usd_mn > (SELECT AVG(d2.entry_valuation_usd_mn) FROM deals d2 JOIN portfolio_companies pc2 ON pc2.id = d2.company_id WHERE pc2.sector = '${sector}') ORDER BY d.entry_valuation_usd_mn DESC;`,
        orderMatters: true,
      })
    );
  });

  // Conditional aggregation by strategy
  strategies.forEach((strategy) => {
    problems.push(
      buildProblem({
        title: `${strategy} Capital Calls vs Distributions`,
        difficulty: "Medium",
        topic: "Cashflows",
        prompt: `For ${strategy} funds, return total capital calls and distributions.`,
        schema: [
          "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          "cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)",
        ],
        solutionSql: `SELECT SUM(CASE WHEN c.flow_type = 'Capital Call' THEN -c.amount_usd_mn ELSE 0 END) AS total_calls, SUM(CASE WHEN c.flow_type = 'Distribution' THEN c.amount_usd_mn ELSE 0 END) AS total_distributions FROM cashflows c JOIN funds f ON f.id = c.fund_id WHERE f.strategy = '${strategy}';`,
        orderMatters: false,
      })
    );
  });

  // Advanced coverage: ranking by firm and strategy
  firms.forEach((firm) => {
    strategies.forEach((strategy) => {
      problems.push(
        buildProblem({
          title: `${firm} ${strategy} Fund Ranking`,
          difficulty: "Hard",
          topic: "Window functions",
          prompt: `Rank ${strategy} funds managed by ${firm} by size.`,
          schema: [
            "pe_firms(id, name, hq_city, aum_usd_bn)",
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          ],
          solutionSql: `SELECT f.name, f.fund_size_usd_mn, RANK() OVER (ORDER BY f.fund_size_usd_mn DESC) AS fund_rank FROM funds f JOIN pe_firms p ON p.id = f.firm_id WHERE p.name = '${firm}' AND f.strategy = '${strategy}' ORDER BY fund_rank;`,
          orderMatters: true,
        })
      );
    });
  });

  // Extra coverage for 1000+ problems
  regions.forEach((region) => {
    strategies.forEach((strategy) => {
      vintages.forEach((year) => {
        problems.push(
          buildProblem({
            title: `${region} ${strategy} Commitments in ${year}`,
            difficulty: "Hard",
            topic: "Limited partners",
            prompt: `Total commitments (USD mn) from LPs in ${region} into ${strategy} funds with vintage ${year}.`,
            schema: [
              "limited_partners(id, name, lp_type, region)",
              "commitments(id, lp_id, fund_id, commitment_usd_mn)",
              "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            ],
            solutionSql: `SELECT SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id JOIN funds f ON f.id = c.fund_id WHERE lp.region = '${region}' AND f.strategy = '${strategy}' AND f.vintage_year = ${year};`,
            orderMatters: false,
          })
        );
      });
    });
  });

  lpTypes.forEach((lpType) => {
    strategies.forEach((strategy) => {
      problems.push(
        buildProblem({
          title: `${lpType} ${strategy} Commitment Total`,
          difficulty: "Medium",
          topic: "Limited partners",
          prompt: `Total commitments (USD mn) from ${lpType} LPs into ${strategy} funds.`,
          schema: [
            "limited_partners(id, name, lp_type, region)",
            "commitments(id, lp_id, fund_id, commitment_usd_mn)",
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
          ],
          solutionSql: `SELECT SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id JOIN funds f ON f.id = c.fund_id WHERE lp.lp_type = '${lpType}' AND f.strategy = '${strategy}';`,
          orderMatters: false,
        })
      );
    });
  });

  funds.forEach((fund) => {
    dealTypes.forEach((dealType) => {
      problems.push(
        buildProblem({
          title: `${fund} ${dealType} Deal Count`,
          difficulty: "Medium",
          topic: "Deals",
          prompt: `Count ${dealType} deals executed by ${fund}.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          ],
          solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.name = '${fund}' AND d.deal_type = '${dealType}';`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${fund} ${dealType} Avg Entry`,
          difficulty: "Hard",
          topic: "Performance metrics",
          prompt: `Average entry valuation (USD mn) for ${dealType} deals executed by ${fund}.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          ],
          solutionSql: `SELECT AVG(d.entry_valuation_usd_mn) AS avg_entry_valuation_usd_mn FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.name = '${fund}' AND d.deal_type = '${dealType}';`,
          orderMatters: false,
        })
      );
    });
  });

  strategies.forEach((strategy) => {
    vintages.forEach((year) => {
      problems.push(
        buildProblem({
          title: `${strategy} Fund Size Total ${year}`,
          difficulty: "Medium",
          topic: "Fund sizing",
          prompt: `Total fund size (USD mn) for ${strategy} funds with vintage ${year}.`,
          schema: ["funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)"],
          solutionSql: `SELECT SUM(fund_size_usd_mn) AS total_fund_size_usd_mn FROM funds WHERE strategy = '${strategy}' AND vintage_year = ${year};`,
          orderMatters: false,
        })
      );
    });
  });

  // Massive expansion for 2000+ problems
  regions.forEach((region) => {
    sectors.forEach((sector) => {
      vintages.forEach((year) => {
        problems.push(
          buildProblem({
            title: `${region} ${sector} Deals in ${year}`,
            difficulty: "Hard",
            topic: "Cohorts",
            prompt: `Count ${sector} deals in ${region} LP-backed funds during ${year}.`,
            schema: [
              "limited_partners(id, name, lp_type, region)",
              "commitments(id, lp_id, fund_id, commitment_usd_mn)",
              "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
              "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
              "portfolio_companies(id, name, sector, headquarters)",
            ],
            solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN funds f ON f.id = d.fund_id JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}' AND EXTRACT(YEAR FROM d.deal_date) = ${year} AND f.id IN (SELECT DISTINCT c.fund_id FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id WHERE lp.region = '${region}');`,
            orderMatters: false,
          }),
          buildProblem({
            title: `${region} ${sector} Avg Entry ${year}`,
            difficulty: "Hard",
            topic: "Cohorts",
            prompt: `Average entry valuation (USD mn) for ${sector} deals in ${year} with LPs from ${region}.`,
            schema: [
              "limited_partners(id, name, lp_type, region)",
              "commitments(id, lp_id, fund_id, commitment_usd_mn)",
              "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
              "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
              "portfolio_companies(id, name, sector, headquarters)",
            ],
            solutionSql: `SELECT AVG(d.entry_valuation_usd_mn) AS avg_entry_valuation_usd_mn FROM deals d JOIN funds f ON f.id = d.fund_id JOIN portfolio_companies pc ON pc.id = d.company_id WHERE pc.sector = '${sector}' AND EXTRACT(YEAR FROM d.deal_date) = ${year} AND f.id IN (SELECT DISTINCT c.fund_id FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id WHERE lp.region = '${region}');`,
            orderMatters: false,
          })
        );
      });
    });
  });

  lpTypes.forEach((lpType) => {
    regions.forEach((region) => {
      vintages.forEach((year) => {
        problems.push(
          buildProblem({
            title: `${lpType} ${region} Commitments in ${year}`,
            difficulty: "Medium",
            topic: "Limited partners",
            prompt: `Total commitments (USD mn) from ${lpType} LPs in ${region} into ${year} vintage funds.`,
            schema: [
              "limited_partners(id, name, lp_type, region)",
              "commitments(id, lp_id, fund_id, commitment_usd_mn)",
              "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            ],
            solutionSql: `SELECT SUM(c.commitment_usd_mn) AS total_commitment_usd_mn FROM commitments c JOIN limited_partners lp ON lp.id = c.lp_id JOIN funds f ON f.id = c.fund_id WHERE lp.lp_type = '${lpType}' AND lp.region = '${region}' AND f.vintage_year = ${year};`,
            orderMatters: false,
          })
        );
      });
    });
  });

  strategies.forEach((strategy) => {
    dealTypes.forEach((dealType) => {
      vintages.forEach((year) => {
        problems.push(
          buildProblem({
            title: `${strategy} ${dealType} Deals ${year}`,
            difficulty: "Medium",
            topic: "Deals",
            prompt: `Count ${dealType} deals in ${year} for ${strategy} funds.`,
            schema: [
              "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
              "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            ],
            solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.strategy = '${strategy}' AND d.deal_type = '${dealType}' AND EXTRACT(YEAR FROM d.deal_date) = ${year};`,
            orderMatters: false,
          }),
          buildProblem({
            title: `${strategy} ${dealType} Avg Entry ${year}`,
            difficulty: "Hard",
            topic: "Performance metrics",
            prompt: `Average entry valuation (USD mn) for ${dealType} deals by ${strategy} funds in ${year}.`,
            schema: [
              "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
              "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
            ],
            solutionSql: `SELECT AVG(d.entry_valuation_usd_mn) AS avg_entry_valuation_usd_mn FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.strategy = '${strategy}' AND d.deal_type = '${dealType}' AND EXTRACT(YEAR FROM d.deal_date) = ${year};`,
            orderMatters: false,
          })
        );
      });
    });
  });

  sectors.forEach((sector) => {
    exitTypes.forEach((exitType) => {
      vintages.forEach((year) => {
        problems.push(
          buildProblem({
            title: `${sector} ${exitType} Exits ${year}`,
            difficulty: "Medium",
            topic: "Exits",
            prompt: `Count ${exitType} exits in ${sector} during ${year}.`,
            schema: [
              "exits(id, company_id, exit_date, exit_type, exit_valuation_usd_mn)",
              "portfolio_companies(id, name, sector, headquarters)",
            ],
            solutionSql: `SELECT COUNT(*) AS exit_count FROM exits e JOIN portfolio_companies pc ON pc.id = e.company_id WHERE e.exit_type = '${exitType}' AND pc.sector = '${sector}' AND EXTRACT(YEAR FROM e.exit_date) = ${year};`,
            orderMatters: false,
          })
        );
      });
    });
  });

  sectors.forEach((sector) => {
    vintages.forEach((year) => {
      problems.push(
        buildProblem({
          title: `${sector} Valuation Avg ${year}`,
          difficulty: "Hard",
          topic: "Valuations",
          prompt: `Average fair value (USD mn) for ${sector} valuations in ${year}.`,
          schema: [
            "valuations(id, fund_id, company_id, valuation_date, fair_value_usd_mn)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT AVG(v.fair_value_usd_mn) AS avg_fair_value_usd_mn FROM valuations v JOIN portfolio_companies pc ON pc.id = v.company_id WHERE pc.sector = '${sector}' AND EXTRACT(YEAR FROM v.valuation_date) = ${year};`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${sector} Net Cashflow ${year}`,
          difficulty: "Hard",
          topic: "Cashflows",
          prompt: `Net cashflow (USD mn) for ${sector} portfolio companies in ${year}.`,
          schema: [
            "cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)",
            "portfolio_companies(id, name, sector, headquarters)",
          ],
          solutionSql: `SELECT SUM(c.amount_usd_mn) AS net_cashflow_usd_mn FROM cashflows c JOIN portfolio_companies pc ON pc.id = c.company_id WHERE pc.sector = '${sector}' AND EXTRACT(YEAR FROM c.flow_date) = ${year};`,
          orderMatters: false,
        })
      );
    });
  });

  funds.forEach((fund) => {
    vintages.forEach((year) => {
      problems.push(
        buildProblem({
          title: `${fund} Deals in ${year}`,
          difficulty: "Medium",
          topic: "Time series",
          prompt: `Count deals executed by ${fund} in ${year}.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "deals(id, fund_id, company_id, deal_date, entry_valuation_usd_mn, ownership_pct, deal_type)",
          ],
          solutionSql: `SELECT COUNT(*) AS deal_count FROM deals d JOIN funds f ON f.id = d.fund_id WHERE f.name = '${fund}' AND EXTRACT(YEAR FROM d.deal_date) = ${year};`,
          orderMatters: false,
        }),
        buildProblem({
          title: `${fund} Net Cashflow ${year}`,
          difficulty: "Hard",
          topic: "Time series",
          prompt: `Net cashflow (USD mn) for ${fund} in ${year}.`,
          schema: [
            "funds(id, firm_id, name, vintage_year, fund_size_usd_mn, strategy)",
            "cashflows(id, fund_id, company_id, flow_date, amount_usd_mn, flow_type)",
          ],
          solutionSql: `SELECT SUM(c.amount_usd_mn) AS net_cashflow_usd_mn FROM cashflows c JOIN funds f ON f.id = c.fund_id WHERE f.name = '${fund}' AND EXTRACT(YEAR FROM c.flow_date) = ${year};`,
          orderMatters: false,
        })
      );
    });
  });

  // __INSERT__

  const uniqueProblems = [];
  const usedSlugs = new Set();
  let idCounter = 1;

  problems.forEach((problem) => {
    const baseSlug = slugify(problem.title);
    let finalSlug = baseSlug;
    let suffix = 2;
    while (usedSlugs.has(finalSlug)) {
      finalSlug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
    usedSlugs.add(finalSlug);
    uniqueProblems.push({
      id: idCounter,
      slug: finalSlug,
      ...problem,
    });
    idCounter += 1;
  });

  return uniqueProblems;
}

module.exports = { generateProblemBank };
