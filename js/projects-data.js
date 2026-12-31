/* MiniBuild_50 — Complete 60-Project Portfolio Catalog (Volumes 1-6)
 * Volumes 1 (01-10) and 6 (51-60) are implemented & runnable.
 * Volumes 2-5 (11-50) are honestly marked as Planned roadmap slots.
 */
(() => {
  'use strict';

  function plannedSvg(num, title, category, accent) {
    const safeTitle = String(title).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const safeCat = String(category).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#171412"/>
          <stop offset="100%" stop-color="#221D1A"/>
        </linearGradient>
        <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(245,239,230,0.06)" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="640" height="400" fill="url(#g)"/>
      <rect width="640" height="400" fill="url(#grid)"/>
      <rect x="28" y="28" width="584" height="344" rx="14" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-dasharray="6 6"/>
      <circle cx="540" cy="88" r="46" fill="${accent}" fill-opacity="0.12"/>
      <circle cx="540" cy="88" r="22" fill="none" stroke="${accent}" stroke-opacity="0.65" stroke-width="2"/>
      <text x="52" y="88" font-family="monospace" font-size="16" font-weight="700" fill="${accent}">SLOT ${num} · PLANNED ROADMAP</text>
      <text x="52" y="168" font-family="Georgia,serif" font-size="34" fill="#F5EFE6">${safeTitle}</text>
      <text x="52" y="208" font-family="sans-serif" font-size="17" fill="#B8ADA0">${safeCat}</text>
      <rect x="52" y="266" width="160" height="12" rx="6" fill="${accent}" fill-opacity="0.35"/>
      <rect x="52" y="292" width="260" height="10" rx="5" fill="rgba(245,239,230,0.14)"/>
      <rect x="52" y="314" width="200" height="10" rx="5" fill="rgba(245,239,230,0.10)"/>
      <text x="52" y="352" font-family="monospace" font-size="13" fill="#8C8175">ARCHITECTURE BLUEPRINT · NOT YET IMPLEMENTED</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const VOLUMES = [
    {
      id: 1,
      code: 'VOL 01',
      title: 'Hospitality & Café Full-Stack Suite',
      range: '01 – 10',
      status: 'completed',
      accent: '#D68B56',
      summary: 'Ten standalone Flask + SQLite + Alembic café applications paired with preserved static Volume One editions.'
    },
    {
      id: 2,
      code: 'VOL 02',
      title: 'SaaS, Productivity & Workspace Tools',
      range: '11 – 20',
      status: 'planned',
      accent: '#6EA8FE',
      summary: 'Planned collaborative workspace tools: Kanban sprints, wikis, time ledgers, CRM pipelines, and helpdesks.'
    },
    {
      id: 3,
      code: 'VOL 03',
      title: 'FinTech, Billing & Business Intelligence',
      range: '21 – 30',
      status: 'planned',
      accent: '#5ED3A2',
      summary: 'Planned invoicing studios, MRR consoles, zero-based budgets, tax estimators, and cashflow forecasters.'
    },
    {
      id: 4,
      code: 'VOL 04',
      title: 'Developer Tools, APIs & Automation',
      range: '31 – 40',
      status: 'planned',
      accent: '#C084FC',
      summary: 'Planned webhook inspectors, cron monitors, SQLite explorers, feature flag desks, and log analyzers.'
    },
    {
      id: 5,
      code: 'VOL 05',
      title: 'E-Commerce, Booking & Marketplace Platforms',
      range: '41 – 50',
      status: 'planned',
      accent: '#F59E0B',
      summary: 'Planned multi-vendor storefronts, digital downloads, auctions, rentals, B2B tiers, and drop queues.'
    },
    {
      id: 6,
      code: 'VOL 06',
      title: 'Gaming & Cute Animation Studio',
      range: '51 – 60',
      status: 'completed',
      accent: '#FF7EB6',
      summary: 'Ten playable pastel & pixel-art HTML5/CSS3/Vanilla JS games with animated sprites, Canvas loops, SFX & high scores.'
    }
  ];

  const VOL1 = [
    {
      num: '01', slug: '01-cafe-brand', port: 5101, volume: 1, status: 'completed',
      brand: 'Aurelia Coffee House', title: 'Brand & CMS Storefront', category: 'Brand',
      tagline: 'A room made for unhurried mornings.',
      summary: 'Editorial hospitality site backed by a real CMS: published journal chapters, seasonal menu highlights, curated gallery and a contact inquiry desk that persists to SQLite.',
      image: 'assets/images/hero-espresso.jpg',
      screenshot: 'assets/screenshots/premium/01-cafe-brand-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/01-cafe-brand-390.png',
      accent: '#C98B5B', surface: '#141210',
      identity: 'Parchment, espresso ink and copper; editorial serif hierarchy with hairline chapter rules.',
      features: ['CMS-managed journal chapters', 'Editable menu highlights & gallery', 'Validated inquiry desk with CSV export', 'Role-gated admin studio (admin / staff)', 'Local photography library allowlist', 'Session auth with CSRF & login rate limit'],
      highlights: ['3 role accounts', '4 content collections', 'SQLite + Alembic migrations'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/01-cafe-brand/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'CMS']
    },
    {
      num: '02', slug: '02-digital-menu', port: 5102, volume: 1, status: 'completed',
      brand: 'Verde Kitchen & Coffee', title: 'Digital Menu & Ordering', category: 'Commerce',
      tagline: 'Good things, made to order.',
      summary: 'Server-authoritative ordering: categorized catalog, required and optional modifier groups, persistent cart checkout, order tracking codes and an admin order pipeline.',
      image: 'assets/images/brunch-table.jpg',
      screenshot: 'assets/screenshots/premium/02-digital-menu-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/02-digital-menu-390.png',
      accent: '#6E8B5B', surface: '#1B2A20',
      identity: 'Deep forest green, sage and terracotta; botanical kitchen typography with hairline menu cards.',
      features: ['Category-filtered & searchable catalog', 'Modifier groups with required/max-select rules', 'Server-calculated subtotal & 8.5% tax', 'PII-redacted order code tracking', 'Admin order status pipeline & CSV export', 'Catalog & modifier CRUD'],
      highlights: ['Authoritative pricing', '4-stage order lifecycle', 'Transactional SQLite writes'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/02-digital-menu/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'Orders']
    },
    {
      num: '03', slug: '03-reservations', port: 5103, volume: 1, status: 'completed',
      brand: 'The Marble Room', title: 'Table Reservations', category: 'Bookings',
      tagline: 'Reserve your moment.',
      summary: 'Availability checking and conflict-safe booking with dining tables, customer records, email-verified lookup/cancellation and a daily admin reservation schedule.',
      image: 'assets/images/cafe-interior.jpg',
      screenshot: 'assets/screenshots/premium/03-reservations-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/03-reservations-390.png',
      accent: '#C9A76A', surface: '#152238',
      identity: 'Charcoal, bone marble and antique brass; fine-dining serif display with an editorial floor plan.',
      features: ['Live availability by date, time & party', 'Server-side overlap conflict prevention', 'Capacity-aware table assignment', 'Confirmation ticket with code', 'Email-verified lookup & cancellation', 'Admin schedule, tables, CRM & CSV export'],
      highlights: ['Conflict-safe SQL queries', '3 dining zones', 'Customer CRM'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/03-reservations/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'CRM']
    },
    {
      num: '04', slug: '04-loyalty', port: 5104, volume: 1, status: 'completed',
      brand: 'Kin & Kettle', title: 'Loyalty Program', category: 'Growth',
      tagline: 'Every cup counts for more.',
      summary: 'Account-based loyalty with an authoritative points ledger, 10-stamp card, tier progression, reward catalogue, atomic single-use vouchers and a staff earn/redeem desk.',
      image: 'assets/images/coffee-cup.jpg',
      screenshot: 'assets/screenshots/premium/04-loyalty-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/04-loyalty-390.png',
      accent: '#D98E55', surface: '#3A241C',
      identity: 'Oat, warm clay and deep indigo; tactile stamp-card motif and ledger tables.',
      features: ['Points & stamps ledger with balance snapshots', 'Automatic tier calculation', 'Reward redemption with atomic SQL deduction', 'Single-use voucher wallet', 'Member & staff CSV ledger exports', 'Admin reward management'],
      highlights: ['Never-negative balances', '4 membership tiers', 'Full redemption history'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/04-loyalty/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'Ledger']
    },
    {
      num: '05', slug: '05-pos', port: 5105, volume: 1, status: 'completed',
      brand: 'Counter OS', title: 'Point of Sale', category: 'Operations',
      tagline: 'A counter built for the morning rush.',
      summary: 'Keyboard-friendly till with persistent product catalogue, authoritative discounts and tax, printable PDF receipts, transaction history and daily closing reports.',
      image: 'assets/images/cafe-bar.jpg',
      screenshot: 'assets/screenshots/premium/05-pos-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/05-pos-390.png',
      accent: '#C6E04E', surface: '#171A17',
      identity: 'Charcoal, high-visibility lime and off-white; dense operator grid built for speed.',
      features: ['Product catalogue & / keyboard search', 'Server-validated discount promo chips', '8.5% tax & half-up integer-cent totals', 'Printable PDF receipt & closing views', 'Transaction ledger & void workflow', 'Daily closing report with safe CSV export'],
      highlights: ['Cash / card / mobile modes', 'Receipt persistence', 'Shift totals'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/05-pos/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'POS']
    },
    {
      num: '06', slug: '06-inventory', port: 5106, volume: 1, status: 'completed',
      brand: 'Mill & Stock', title: 'Inventory Management', category: 'Operations',
      tagline: 'Every gram, accounted for.',
      summary: 'Back-of-house stock control with ingredients, atomic stock movements, suppliers, purchase records, low-stock alerts, valuation & printable PDF/CSV export.',
      image: 'assets/images/coffee-beans.jpg',
      screenshot: 'assets/screenshots/premium/06-inventory-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/06-inventory-390.png',
      accent: '#E08A3C', surface: '#1C2B36',
      identity: 'Slate blue, warm amber and utility neutrals; precision tables and compact par-level meters.',
      features: ['Ingredient catalogue with par-level meters', 'Atomic stock-in / stock-out movement ledger', 'Supplier directory & purchase order receiving', 'Low-stock & out-of-stock alerts', 'Real-time stock valuation & print PDF', 'Formula-safe CSV export'],
      highlights: ['Transactional adjustments', 'Unit cost valuation', 'Purchase history'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/06-inventory/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'CSV']
    },
    {
      num: '07', slug: '07-subscription', port: 5107, volume: 1, status: 'completed',
      brand: 'Solstice Roast Club', title: 'Coffee Subscription', category: 'Commerce',
      tagline: 'Fresh coffee, on your schedule.',
      summary: 'Product catalogue, subscription plans, ownership-checked customer subscriptions, billing simulation, renewal management and CSV invoice export.',
      image: 'assets/images/coffee-roast.jpg',
      screenshot: 'assets/screenshots/premium/07-subscription-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/07-subscription-390.png',
      accent: '#C99A54', surface: '#2A1928',
      identity: 'Plum, roasted gold and cream; editorial product cards and plan cadence timeline.',
      features: ['Coffee catalogue & variants', 'Plan builder with frequency discounts', 'Subscription lifecycle (active/paused/cancelled)', 'Simulated invoice & billing cycles', 'Renewal processing & CSV invoice export', 'Customer order history'],
      highlights: ['Billing simulation', 'Renewal ledger', 'Grind & bag options'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/07-subscription/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'Billing']
    },
    {
      num: '08', slug: '08-events', port: 5108, volume: 1, status: 'completed',
      brand: 'Atelier Pour', title: 'Events & Workshops', category: 'Bookings',
      tagline: 'Slow down and learn the why.',
      summary: 'Workshop calendar with BEGIN IMMEDIATE capacity-controlled registration, participant lists, dietary notes, cancellations that release seats, and roster CSV export.',
      image: 'assets/images/workshop.jpg',
      screenshot: 'assets/screenshots/premium/08-events-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/08-events-390.png',
      accent: '#A9623F', surface: '#2B211B',
      identity: 'Clay, warm charcoal and parchment; editorial calendar with handcrafted seat counters.',
      features: ['Event catalogue with capacity meters', 'Multi-seat registration with overbooking guard', 'Participant records & dietary notes', 'Cancellation restores available seats', 'Attendance check-in tracking', 'Admin event CRUD & roster CSV export'],
      highlights: ['Seat-count integrity', 'Check-in ledger', 'Dietary notes'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/08-events/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'Events']
    },
    {
      num: '09', slug: '09-catering', port: 5109, volume: 1, status: 'completed',
      brand: 'Grand Table Catering', title: 'Catering Platform', category: 'Commerce',
      tagline: 'Bring the good table to you.',
      summary: 'Service packages, itemized quote calculations, customer management, persistent quote requests, printable PDF quote sheet, CSV export and 5-stage admin workflow.',
      image: 'assets/images/catering.jpg',
      screenshot: 'assets/screenshots/premium/09-catering-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/09-catering-390.png',
      accent: '#C4A157', surface: '#23291E',
      identity: 'Olive, antiqued gold and linen; formal quotation sheets and a stage-rail workflow.',
      features: ['Service packages & add-ons', 'Server-calculated itemized quotes', 'Printable PDF quotation sheets', 'PII-redacted quote request tracking', 'Staged admin workflow & CSV export', 'Stage notes & status history'],
      highlights: ['Per-guest calculation', '5-stage pipeline', 'Quote persistence'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'app/quoting.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/09-catering/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'Quotes']
    },
    {
      num: '10', slug: '10-analytics', port: 5110, volume: 1, status: 'completed',
      brand: 'Sable & Ember', title: 'Business Analytics', category: 'Operations',
      tagline: 'Clarity for every service.',
      summary: 'Database-driven analytics over seeded sales, orders and inventory indicators: date filters, keyboard-interactive custom SVG charts, print-to-PDF and CSV exports.',
      image: 'assets/images/coffee-flatlay.jpg',
      screenshot: 'assets/screenshots/premium/10-analytics-1440.png',
      mobileScreenshot: 'assets/screenshots/premium/10-analytics-390.png',
      accent: '#7ED8C5', surface: '#10151A',
      identity: 'Ink navy, sea-glass mint and neutral slate; analytical precision with hand-built SVG charts.',
      features: ['Database-driven revenue & order summaries', 'Date-range filtering (7D/30D/90D/custom)', 'Keyboard-accessible SVG trend & hourly charts', 'Inventory indicators & low-stock counts', 'Best-seller & daily ledgers', 'Print PDF report & formula-safe CSV export'],
      highlights: ['Zero chart libraries', 'Real SQLite aggregations', 'Deterministic 90-day seed'],
      statusLabel: 'Full-Stack Complete',
      files: ['app.py', 'app/routes.py', 'app/domain_models.py', 'templates/index.html', 'static/app.js', 'migrations/', 'tests/test_app.py'],
      docs: 'projects/10-analytics/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite', 'SVG Charts']
    }
  ];

  const PLANNED_DEFS = [
    // Volume 2: SaaS, Productivity & Workspace Tools (11-20)
    ['11', '11-sprint-board', 'FlowDeck', 'Sprint Kanban Board', 2, 'SaaS & Productivity', '#6EA8FE', 'Drag-and-drop sprint lanes, WIP limits and team velocity snapshots.', ['Drag-and-drop lanes', 'WIP capacity warnings', 'Milestone filtering', 'SQLite task audit log']],
    ['12', '12-knowledge-wiki', 'FolioBase', 'Team Knowledge Wiki', 2, 'SaaS & Productivity', '#6EA8FE', 'Versioned markdown documentation spaces with instant full-text search.', ['Revision history diffing', 'Nested workspace collections', 'Keyboard quick-switcher', 'Role-gated publishing']],
    ['13', '13-time-ledger', 'ChronoPulse', 'Billable Time Tracker', 2, 'SaaS & Productivity', '#6EA8FE', 'Live stopwatch timer, project rate cards and weekly timesheet approvals.', ['Live session stopwatch', 'Billable vs non-billable split', 'Client rate multipliers', 'CSV timesheet exports']],
    ['14', '14-client-crm', 'Harbor CRM', 'Client & Deal Pipeline', 2, 'SaaS & Productivity', '#6EA8FE', 'Account contact directory, deal stages and weighted revenue forecasting.', ['Multi-stage deal board', 'Activity timeline notes', 'Weighted pipeline totals', 'Follow-up reminders']],
    ['15', '15-support-desk', 'Relay Desk', 'Customer Helpdesk Triage', 2, 'SaaS & Productivity', '#6EA8FE', 'SLA-tracked support ticket queue with canned replies and internal notes.', ['SLA breach countdowns', 'Priority & tag routing', 'Internal staff notes', 'Resolution metrics']],
    ['16', '16-habit-pulse', 'Cadence Log', 'Habit & Goal Telemetry', 2, 'SaaS & Productivity', '#6EA8FE', 'Daily streak heatmaps, flexible check-in schedules and milestone badges.', ['365-day SVG heatmap', 'Streak freeze protection', 'Weekly completion ratios', 'Custom goal cadence']],
    ['17', '17-snippet-vault', 'GlyphVault', 'Code Snippet & Prompt Vault', 2, 'SaaS & Productivity', '#6EA8FE', 'Language-tagged snippet library with keyboard copy and variable slots.', ['Syntax-highlighted blocks', 'Tag & language filtering', 'One-click clipboard copy', 'JSON vault export']],
    ['18', '18-meeting-notes', 'BriefRoom', 'Structured Meeting Planner', 2, 'SaaS & Productivity', '#6EA8FE', 'Timed agenda blocks, decision logs and assignable action items.', ['Timeboxed agenda items', 'Action-item ownership', 'Decision history log', 'Shareable summary view']],
    ['19', '19-release-changelog', 'ShipLog', 'Product Changelog Hub', 2, 'SaaS & Productivity', '#6EA8FE', 'Public release feed with semantic tags and subscriber reaction counts.', ['Semantic version badges', 'Breaking-change callouts', 'Draft & publish workflow', 'RSS / JSON feed']],
    ['20', '20-okr-compass', 'NorthStar', 'Team OKR & Milestone Tracker', 2, 'SaaS & Productivity', '#6EA8FE', 'Company objectives linked to measurable key results and confidence checks.', ['Nested objective trees', 'Key result progress bars', 'Weekly confidence check-ins', 'Quarter roll-ups']],

    // Volume 3: FinTech, Billing & Business Intelligence (21-30)
    ['21', '21-invoice-studio', 'LedgerCraft', 'Freelance Invoice Studio', 3, 'FinTech & Analytics', '#5ED3A2', 'Tax-aware invoice builder with client directory, PDF print and aging status.', ['Line-item tax rules', 'Aging status badges', 'Printable PDF layout', 'Payment receipt tracking']],
    ['22', '22-expense-radar', 'ClearSpend', 'Multi-Account Expense Radar', 3, 'FinTech & Analytics', '#5ED3A2', 'Categorized spend ledger with monthly caps and vendor breakdowns.', ['Category budget caps', 'Recurring charge tags', 'Monthly trend SVG chart', 'Formula-safe CSV export']],
    ['23', '23-subscription-mrr', 'MetricMint', 'SaaS MRR & Churn Console', 3, 'FinTech & Analytics', '#5ED3A2', 'Cohort retention, net revenue retention and expansion/contraction tracking.', ['MRR movement waterfall', 'Cohort retention matrix', 'ARPU & LTV telemetry', 'Plan tier breakdown']],
    ['24', '24-budget-envelopes', 'VaultPocket', 'Zero-Based Budget Planner', 3, 'FinTech & Analytics', '#5ED3A2', 'Envelope allocation engine that keeps every dollar assigned with rollover rules.', ['Envelope balance rules', 'Goal rollover support', 'Paycheck allocation wizard', 'Zero-sum validation']],
    ['25', '25-tax-estimator', 'BracketWise', 'Quarterly Tax Estimator', 3, 'FinTech & Analytics', '#5ED3A2', 'Progressive bracket calculator for contractor income and deductible expenses.', ['Progressive tier math', 'Deductible expense log', 'Quarterly due calendar', 'Printable summary sheet']],
    ['26', '26-split-ledger', 'FairShare', 'Shared Group Expense Splitter', 3, 'FinTech & Analytics', '#5ED3A2', 'Equal, percentage or exact split calculator with minimum-transfer settlement.', ['Debt simplification graph', 'Multi-payer receipts', 'Exact/percentage splits', 'Settlement checklist']],
    ['27', '27-payroll-run', 'PayGrid', 'Small-Team Payroll Runbook', 3, 'FinTech & Analytics', '#5ED3A2', 'Gross-to-net pay run simulator with deductions, overtime and paystubs.', ['Integer-cent withholding', 'Overtime multipliers', 'Paystub preview sheet', 'Cycle audit log']],
    ['28', '28-portfolio-rebalancer', 'DriftGuard', 'Asset Allocation Tracker', 3, 'FinTech & Analytics', '#5ED3A2', 'Target weight comparison with drift alerts and exact rebalance trade suggestions.', ['Target vs actual SVG bars', 'Drift threshold alerts', 'Buy/sell delta calculator', 'CSV holdings import']],
    ['29', '29-procurement-approvals', 'SpendGate', 'Spend & PO Approval Flow', 3, 'FinTech & Analytics', '#5ED3A2', 'Multi-step purchase request routing with department budget checks.', ['Threshold approval rules', 'Department cap guard', 'Audit trail timestamps', 'Vendor directory']],
    ['30', '30-cashflow-forecast', 'RunwayView', '90-Day Cashflow Forecaster', 3, 'FinTech & Analytics', '#5ED3A2', 'Scenario modeling over recurring inflows, payroll outflows and runway dates.', ['Base/best/worst scenarios', 'Runway zero-date marker', 'Recurring rule engine', 'Daily balance SVG chart']],

    // Volume 4: Developer Tools, APIs & Automation (31-40)
    ['31', '31-webhook-inspector', 'HookTrace', 'Webhook Event Inspector', 4, 'DevTools & Automation', '#C084FC', 'Capture, inspect and replay signed HTTP webhook payloads locally.', ['Payload JSON tree view', 'HMAC signature verifier', 'One-click replay simulator', 'Header & status filters']],
    ['32', '32-cron-orchestrator', 'CronPulse', 'Scheduled Job Monitor', 4, 'DevTools & Automation', '#C084FC', 'Cron expression parser, next-run timeline and job execution health logs.', ['Cron syntax validator', 'Next 10 run timestamps', 'Execution duration chart', 'Failure alert rules']],
    ['33', '33-env-vault', 'EnvDiff', 'Environment Config Diff', 4, 'DevTools & Automation', '#C084FC', 'Compare development, staging and production `.env` keys safely without secrets.', ['Missing key detector', 'Redacted value masking', 'Schema type validation', 'Clean .env.example export']],
    ['34', '34-api-mock-studio', 'StubForge', 'REST Contract Mock Server', 4, 'DevTools & Automation', '#C084FC', 'Define JSON route contracts, status probabilities and latency simulations.', ['Route pattern matcher', 'Configurable latency & errors', 'Request history stream', 'OpenAPI-style export']],
    ['35', '35-sql-schema-explorer', 'SchemaLens', 'SQLite Schema Explorer', 4, 'DevTools & Automation', '#C084FC', 'Visual ER diagramming, index inspection and read-only query workbench.', ['Interactive table ER graph', 'Foreign key & index badges', 'Read-only query runner', 'DDL export']],
    ['36', '36-log-stream-parser', 'TraceSieve', 'Structured Log Analyzer', 4, 'DevTools & Automation', '#C084FC', 'Filter JSON/key-value log streams by level, request ID and latency outliers.', ['Level & latency facets', 'Request-ID correlation', 'Anomaly spike chart', 'Filtered log export']],
    ['37', '37-uptime-probes', 'BeaconCheck', 'Endpoint Uptime Monitor', 4, 'DevTools & Automation', '#C084FC', 'Heartbeat checks, latency percentiles (p50/p95) and incident timeline tracking.', ['Simulated probe runner', 'p50/p95 latency sparklines', 'Incident log timeline', 'SLA uptime percentage']],
    ['38', '38-feature-flags', 'ToggleHub', 'Progressive Rollout Flag Desk', 4, 'DevTools & Automation', '#C084FC', 'Percentage rollouts, environment overrides and deterministic user bucketing.', ['Percentage slider rules', 'User-attribute targeting', 'Kill-switch toggle', 'Audit log history']],
    ['39', '39-regex-workbench', 'PatternLab', 'Regex Test & Explain Bench', 4, 'DevTools & Automation', '#C084FC', 'Live capture-group highlighting, token breakdown and edge-case test suite.', ['Named capture highlights', 'Plain-English token guide', 'Multi-case assertions', 'Cheat-sheet reference']],
    ['40', '40-cli-docs-generator', 'FlagForge', 'Automated CLI Docs Builder', 4, 'DevTools & Automation', '#C084FC', 'Parse command definitions into interactive help trees and Markdown docs.', ['Subcommand tree preview', 'Flag & env var tables', 'Copyable usage examples', 'Markdown doc generator']],

    // Volume 5: E-Commerce, Booking & Marketplace Platforms (41-50)
    ['41', '41-artisan-marketplace', 'CraftBazaar', 'Multi-Vendor Artisan Store', 5, 'Commerce & Platforms', '#F59E0B', 'Vendor storefronts, unified cart split by maker and commission payouts.', ['Multi-vendor cart split', 'Maker profile pages', 'Commission ledger', 'Order fulfillment status']],
    ['42', '42-digital-downloads', 'PixelShelf', 'Instant Digital Asset Shop', 5, 'Commerce & Platforms', '#F59E0B', 'License-key issuance, download limits and versioned asset updates.', ['Signed license keys', 'Download quota guard', 'Bundle pricing engine', 'Release version notes']],
    ['43', '43-auction-house', 'LotLedger', 'Timed Collector Auction Desk', 5, 'Commerce & Platforms', '#F59E0B', 'Countdown bidding with proxy auto-bid ceilings and anti-snipe extensions.', ['Proxy bid ceiling logic', 'Minimum increment checks', 'Live bid history feed', 'Reserve-met indicators']],
    ['44', '44-rental-booking', 'LensBorrow', 'Gear & Studio Rental Engine', 5, 'Commerce & Platforms', '#F59E0B', 'Date-range conflict checking, security deposit math and return inspections.', ['Date-overlap SQL guard', 'Multi-day rate tiers', 'Deposit hold tracking', 'Condition check-in']],
    ['45', '45-wholesale-portal', 'TradeLot', 'B2B Wholesale Tier Catalog', 5, 'Commerce & Platforms', '#F59E0B', 'Minimum order quantities, volume break pricing and net-30 terms.', ['MOQ enforcement', 'Volume break matrix', 'Quick SKU order pad', 'Net-30 invoice export']],
    ['46', '46-gift-registry', 'KindList', 'Custom Gift & Wish Registry', 5, 'Commerce & Platforms', '#F59E0B', 'Shareable occasion lists with group contribution tracking and duplicate locks.', ['Claimed-item lock', 'Group funding progress', 'Privacy passcode option', 'Thank-you tracker']],
    ['47', '47-returns-rma', 'LoopBack', 'Automated Returns & RMA Portal', 5, 'Commerce & Platforms', '#F59E0B', 'Order lookup, eligibility window checks, exchange credit and inspection logs.', ['Eligibility window rules', 'Exchange vs refund math', 'RMA tracking codes', 'Warehouse grading']],
    ['48', '48-shipping-rates', 'ParcelMatrix', 'Carrier Rate & Label Estimator', 5, 'Commerce & Platforms', '#F59E0B', 'Dimensional weight math, zone rate tables and batch packing slips.', ['DIM weight calculator', 'Multi-carrier rate compare', 'Printable packing slip', 'Zone matrix rules']],
    ['49', '49-review-moderation', 'TrustMark', 'Verified Review & Q&A Hub', 5, 'Commerce & Platforms', '#F59E0B', 'Purchase-verified product ratings, photo galleries and moderation queues.', ['Verified buyer badges', 'Rating distribution bars', 'Abuse triage queue', 'Helpful-vote sorting']],
    ['50', '50-flash-drop-queue', 'DropLine', 'High-Concurrency Drop Queue', 5, 'Commerce & Platforms', '#F59E0B', 'Token-bucket waiting room, inventory reservation timers and fair checkout.', ['Queue token ticketing', '10-minute cart hold TTL', 'Stock countdown ticker', 'Bot-throttle guard']]
  ];

  const VOL_PLANNED = PLANNED_DEFS.map(([num, slug, brand, title, volume, category, accent, summary, plannedFeatures]) => ({
    num,
    slug,
    port: null,
    volume,
    status: 'planned',
    brand,
    title,
    category,
    tagline: `Volume ${volume} planned architecture blueprint.`,
    summary,
    image: plannedSvg(num, title, category, accent),
    screenshot: plannedSvg(num, title, category, accent),
    mobileScreenshot: plannedSvg(num, title, category, accent),
    accent,
    surface: '#191614',
    identity: 'Planned domain UI system to be built in pure HTML5, CSS3, Vanilla ES6+ JS, Python/Flask & SQLite.',
    features: plannedFeatures,
    highlights: [`Volume ${volume} slot`, 'Planned roadmap build', 'Zero fake functionality'],
    statusLabel: 'Planned · Roadmap',
    files: [],
    docs: 'docs/PROJECT_CATALOG.md',
    badges: ['Planned', 'HTML5', 'CSS3', 'Vanilla JS', 'Python', 'Flask', 'SQLite']
  }));

  const VOL6 = [
    {
      num: '51', slug: '51-pixel-pet-world', port: null, volume: 6, status: 'completed',
      brand: 'Pixel Pet World', title: 'Virtual Pet Simulator', category: 'Gaming & Cute Animation Studio',
      tagline: 'Hatch, feed, bathe & level up your pocket companion.',
      summary: 'Interactive pastel virtual pet console featuring 3 adoptable pixel companions, real-time need meters, mini star-catch play, bubble baths, XP evolution levels and persistent saves.',
      image: 'assets/screenshots/games/51-pixel-pet-world-1440.png',
      screenshot: 'assets/screenshots/games/51-pixel-pet-world-1440.png',
      mobileScreenshot: 'assets/screenshots/games/51-pixel-pet-world-390.png',
      accent: '#FF7EB6', surface: '#251B2E',
      identity: 'Cotton-candy pastel shell, animated pixel/SVG sprite states, floating heart particles & retro Web Audio SFX.',
      features: ['3 adoptable pixel pets (Mochi Cat, Boba Bunny, Sprout Dino)', 'Real-time hunger, happiness, energy & hygiene loop', 'Interactive Play mini-game & Bubble Bath scrub', 'Coin shop for snacks & toys + 5 evolution levels', 'Pause/resume, Web Audio SFX mute & localStorage save', 'Keyboard shortcuts (1-5, Space) & responsive touch UI'],
      highlights: ['3 pet species', 'Evolution Lv 1–5', 'localStorage persistence'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/51-pixel-pet-world/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Sprites', 'Web Audio', 'localStorage']
    },
    {
      num: '52', slug: '52-kawaii-match-puzzle', port: null, volume: 6, status: 'completed',
      brand: 'Kawaii Match Puzzle', title: 'Match-Three Puzzle Game', category: 'Gaming & Cute Animation Studio',
      tagline: 'Swap sweet pastel charms for cascading combos.',
      summary: 'Full 8×8 match-three puzzle game with cute SVG charms, drag/click/keyboard swapping, 4-match star bombs, 5-match rainbow clears, deadlock auto-shuffle and level targets.',
      image: 'assets/screenshots/games/52-kawaii-match-puzzle-1440.png',
      screenshot: 'assets/screenshots/games/52-kawaii-match-puzzle-1440.png',
      mobileScreenshot: 'assets/screenshots/games/52-kawaii-match-puzzle-390.png',
      accent: '#FF85A1', surface: '#281C26',
      identity: 'Strawberry-milk sky, bouncy squash-and-stretch tiles, floating combo popups and sparkle bursts.',
      features: ['8×8 grid with guaranteed valid-move & auto-shuffle', 'Click, swipe/pointer & keyboard arrow/Enter controls', 'Chain cascade combos with rising pitch SFX', '4-match Star Bombs & 5-match Rainbow clears', 'Level targets with move limits, win & game-over states', 'Persistent localStorage high scores & mute toggle'],
      highlights: ['Cascading combos', 'Special power tiles', 'Touch & keyboard'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/52-kawaii-match-puzzle/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Keyframes', 'Web Audio', 'localStorage']
    },
    {
      num: '53', slug: '53-little-adventure-run', port: null, volume: 6, status: 'completed',
      brand: 'Little Adventure Run', title: 'Endless Runner', category: 'Gaming & Cute Animation Studio',
      tagline: 'Dash through pastel meadows, clouds & starlight.',
      summary: '60fps Canvas 2D endless runner with multi-layer parallax biomes, double-jump and slide physics, cute slime/crow obstacles, shield & magnet power-ups and progressive speed levels.',
      image: 'assets/screenshots/games/53-little-adventure-run-1440.png',
      screenshot: 'assets/screenshots/games/53-little-adventure-run-1440.png',
      mobileScreenshot: 'assets/screenshots/games/53-little-adventure-run-390.png',
      accent: '#5EEAD4', surface: '#17252A',
      identity: 'Day-to-starlight parallax hills, animated chibi runner sprite, dust trails and confetti particles.',
      features: ['60fps requestAnimationFrame Canvas game loop', 'Double-jump (Space/Up/Tap) & duck/slide (Down/Swipe)', '4 progressive speed & sky biome stages', 'Collectible stars, Shield & Star Magnet power-ups', 'Pause/restart, hit particles, win milestone & game-over', 'Persistent high distance/score in localStorage'],
      highlights: ['Canvas 2D + RAF', '4 parallax biomes', 'Double-jump & slide'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/53-little-adventure-run/README.md',
      badges: ['HTML5', 'Canvas 2D', 'RAF', 'CSS3', 'Vanilla JS', 'Web Audio']
    },
    {
      num: '54', slug: '54-tiny-aquarium', port: null, volume: 6, status: 'completed',
      brand: 'Tiny Aquarium', title: 'Interactive Animated Aquarium', category: 'Gaming & Cute Animation Studio',
      tagline: 'Raise glowing aquatic buddies in a living glass tank.',
      summary: 'Interactive Canvas aquarium simulation with steering-physics fish, drop-to-feed food chasing, algae cleaning, bioluminescent tank modes, species shop and tank rating levels.',
      image: 'assets/screenshots/games/54-tiny-aquarium-1440.png',
      screenshot: 'assets/screenshots/games/54-tiny-aquarium-1440.png',
      mobileScreenshot: 'assets/screenshots/games/54-tiny-aquarium-390.png',
      accent: '#60D5FA', surface: '#0E2433',
      identity: 'Translucent ocean glass, animated water caustics, swaying kelp, rising bubbles and glowing jellyfish.',
      features: ['Autonomous Canvas steering AI & tail-wag sprites', 'Click/tap water or press F to drop fish food', 'Algae-sponge cleaning & tank cleanliness loop', 'Unlock 6 cute aquatic species & coral decor with Pearls', 'Daylight / Sunset / Bioluminescent tank themes', 'Tank Rating levels 1–5, win trophy & localStorage save'],
      highlights: ['Canvas steering AI', '6 aquatic species', 'Day/Night/Glow themes'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/54-tiny-aquarium/README.md',
      badges: ['HTML5', 'Canvas 2D', 'RAF', 'CSS3', 'Vanilla JS', 'localStorage']
    },
    {
      num: '55', slug: '55-kawaii-character-studio', port: null, volume: 6, status: 'completed',
      brand: 'Kawaii Character Studio', title: 'Character & Outfit Creator', category: 'Gaming & Cute Animation Studio',
      tagline: 'Style adorable chibi avatars & beat timed fashion themes.',
      summary: 'Layered animated SVG character studio with skin/hair/eye/outfit/accessory customization, timed Style Challenge mode with rank scoring, saved lookbook slots and PNG export.',
      image: 'assets/screenshots/games/55-kawaii-character-studio-1440.png',
      screenshot: 'assets/screenshots/games/55-kawaii-character-studio-1440.png',
      mobileScreenshot: 'assets/screenshots/games/55-kawaii-character-studio-390.png',
      accent: '#C49BFF', surface: '#231934',
      identity: 'Pastel lavender atelier, breathing/blinking SVG chibi rig, floating sparkles and confetti bursts.',
      features: ['6-layer SVG chibi builder with live idle blink & bounce', 'Timed 5-round Style Challenge game with score & ranks', 'Free Studio mode with Randomize & 6-slot wardrobe save', 'Export custom avatar to downloadable PNG via Canvas', 'Keyboard tab navigation, pause/restart & audio toggle', 'Persistent best challenge score in localStorage'],
      highlights: ['Layered SVG rig', 'Style Challenge mode', 'PNG avatar export'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/55-kawaii-character-studio/README.md',
      badges: ['HTML5', 'CSS3', 'SVG', 'Canvas Export', 'Vanilla JS', 'localStorage']
    },
    {
      num: '56', slug: '56-mini-farm-life', port: null, volume: 6, status: 'completed',
      brand: 'Mini Farm Life', title: 'Farming Simulation', category: 'Gaming & Cute Animation Studio',
      tagline: 'Plant, water, harvest & fulfill cozy village orders.',
      summary: '4×4 interactive cottagecore farm simulation with 5 multi-stage crops, watering & fertilizer tools, day/season timers, villager order contracts and Master Farmer progression.',
      image: 'assets/screenshots/games/56-mini-farm-life-1440.png',
      screenshot: 'assets/screenshots/games/56-mini-farm-life-1440.png',
      mobileScreenshot: 'assets/screenshots/games/56-mini-farm-life-390.png',
      accent: '#9AE66E', surface: '#1B2918',
      identity: 'Sunlit cottagecore meadow, bouncing watering drops, animated crop sprites and cozy wooden HUD.',
      features: ['16-plot farm grid with 4-stage animated crop growth', '5 crop varieties from Strawberries to Golden Melons', 'Villager harvest order deadlines & Farm Rank Lv 1–5', 'Barn Shop upgrades (Sprinklers, Rich Soil, Speed Dew)', 'Keyboard plot cursor + click/touch tools & pause state', 'Persistent high net-worth & farm state in localStorage'],
      highlights: ['4-stage crop growth', 'Villager orders', 'Barn upgrade shop'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/56-mini-farm-life/README.md',
      badges: ['HTML5', 'CSS3', 'Vanilla JS', 'Keyframes', 'Web Audio', 'localStorage']
    },
    {
      num: '57', slug: '57-memory-magic', port: null, volume: 6, status: 'completed',
      brand: 'Memory Magic', title: 'Memory Card Game', category: 'Gaming & Cute Animation Studio',
      tagline: 'Flip enchanted pastel cards & chain streak combos.',
      summary: '3D CSS flip memory puzzle across 4 escalating grid stages with 12 bespoke kawaii SVG illustrations, streak multipliers, countdown timers, Peek power-up and keyboard support.',
      image: 'assets/screenshots/games/57-memory-magic-1440.png',
      screenshot: 'assets/screenshots/games/57-memory-magic-1440.png',
      mobileScreenshot: 'assets/screenshots/games/57-memory-magic-390.png',
      accent: '#FBBF24', surface: '#1E1B3A',
      identity: 'Starlight stationery deck, smooth 3D rotateY card flips, holographic shimmer & wand sparkle particles.',
      features: ['4 escalating stages (6, 8, 10, and 12 pairs)', '12 original hand-crafted kawaii SVG card illustrations', 'Streak multiplier scoring, accuracy % & star ratings', 'Tactical Magic Peek power-up & countdown timer', 'Full keyboard arrow + Space/Enter + touch navigation', 'Persistent best score & fastest time in localStorage'],
      highlights: ['3D CSS card flips', '4 escalating stages', 'Magic Peek power-up'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/57-memory-magic/README.md',
      badges: ['HTML5', 'CSS3 3D', 'SVG', 'Vanilla JS', 'Web Audio', 'localStorage']
    },
    {
      num: '58', slug: '58-bubble-pop-galaxy', port: null, volume: 6, status: 'completed',
      brand: 'Bubble Pop Galaxy', title: 'Bubble Shooter Arcade Game', category: 'Gaming & Cute Animation Studio',
      tagline: 'Ricochet pastel planet bubbles across dreamy nebulas.',
      summary: 'Canvas 2D hex-grid bubble shooter with dotted wall-ricochet aiming, BFS cluster popping, gravity drop bonus cascades, ceiling descent levels and keyboard/touch controls.',
      image: 'assets/screenshots/games/58-bubble-pop-galaxy-1440.png',
      screenshot: 'assets/screenshots/games/58-bubble-pop-galaxy-1440.png',
      mobileScreenshot: 'assets/screenshots/games/58-bubble-pop-galaxy-390.png',
      accent: '#F472B6', surface: '#141730',
      identity: 'Twinkling pastel nebula sky, glossy planet-bubbles, wall-bounce laser guide and starburst pop rings.',
      features: ['True hexagonal-grid snap & BFS 3+ cluster pop physics', 'Floating cluster drop cascades for bonus points', 'Dotted ricochet aim preview & next-bubble swap', '3 progressive galaxy stages + danger-line game over', 'Smooth mouse/touch aim + keyboard Left/Right/Space', 'High score saved to localStorage + Web Audio SFX'],
      highlights: ['Hex-grid physics', 'Ricochet aim line', 'Floating cluster drops'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/58-bubble-pop-galaxy/README.md',
      badges: ['HTML5', 'Canvas 2D', 'RAF', 'CSS3', 'Vanilla JS', 'Web Audio']
    },
    {
      num: '59', slug: '59-dream-room-designer', port: null, volume: 6, status: 'completed',
      brand: 'Dream Room Designer', title: 'Interactive Room Decoration', category: 'Gaming & Cute Animation Studio',
      tagline: 'Arrange fairy lights, plants & cozy corners in pastel light.',
      summary: 'Interactive isometric/cutaway room decorator with drag-and-drop & keyboard furniture placement, day/fairy-light lighting modes, timed Cozy Client Challenges and PNG export.',
      image: 'assets/screenshots/games/59-dream-room-designer-1440.png',
      screenshot: 'assets/screenshots/games/59-dream-room-designer-1440.png',
      mobileScreenshot: 'assets/screenshots/games/59-dream-room-designer-390.png',
      accent: '#FDBA74', surface: '#261D24',
      identity: 'Warm sunlit pastel cutaway studio, twinkling string lights, drifting dust motes and cozy SVG furniture.',
      features: ['16+ custom SVG furniture, plants, rugs & sleeping cat', 'Pointer drag, touch drag, flip/layer & keyboard nudge', 'Cozy Challenge mode (client briefs, budget & timer)', 'Daylight / Sunset / Fairy-Night ambient lighting switch', 'Undo/reset, 3 room save slots in localStorage & PNG export', 'Web Audio cozy placement chimes with mute toggle'],
      highlights: ['Drag & nudge studio', 'Day/Night lighting', 'Client Cozy Challenges'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/59-dream-room-designer/README.md',
      badges: ['HTML5', 'CSS3', 'SVG', 'Pointer Drag', 'Vanilla JS', 'localStorage']
    },
    {
      num: '60', slug: '60-rhythm-star', port: null, volume: 6, status: 'completed',
      brand: 'Rhythm Star', title: 'Music Rhythm Game', category: 'Gaming & Cute Animation Studio',
      tagline: 'Tap falling star notes to original Web Audio synth tracks.',
      summary: 'Four-lane idol concert rhythm game synchronized to a live Web Audio API chiptune synthesizer with 3 difficulty songs, PERFECT/GREAT/GOOD judgement, Fever mode & rank grading.',
      image: 'assets/screenshots/games/60-rhythm-star-1440.png',
      screenshot: 'assets/screenshots/games/60-rhythm-star-1440.png',
      mobileScreenshot: 'assets/screenshots/games/60-rhythm-star-390.png',
      accent: '#38BDF8', surface: '#17132B',
      identity: 'Neon-pastel concert stage, pulsing equalizer pillars, animated star mascot cheering streaks & star bursts.',
      features: ['Real-time Web Audio synth & drum sequencer (3 songs)', 'AudioContext-synced 60fps Canvas/DOM note highway', 'Keyboard (D/F/J/K) + clickable/touch lane pads', 'PERFECT / GREAT / GOOD / MISS timing windows & Fever', 'Health meter game-over & S/A/B/C win results card', 'Per-song localStorage high scores & audio mute toggle'],
      highlights: ['3 original synth tracks', 'Web Audio clock sync', 'Keyboard + touch pads'],
      statusLabel: 'Playable · Live Game',
      files: ['index.html', 'style.css', 'script.js', 'README.md'],
      docs: 'projects/60-rhythm-star/README.md',
      badges: ['HTML5', 'Canvas 2D', 'Web Audio Synth', 'RAF', 'Vanilla JS', 'localStorage']
    }
  ];

  const ALL_PROJECTS = [...VOL1, ...VOL_PLANNED, ...VOL6];

  window.MINIBUILD = {
    repoUrl: 'https://github.com/Prasadboy-ux/mini-build-50',
    edition: 'Full-Stack & Interactive Gaming Portfolio',
    stack: ['HTML5', 'CSS3', 'Vanilla JS ES6+', 'Canvas 2D', 'SVG', 'Web Audio', 'Python 3', 'Flask', 'SQLite', 'SQLAlchemy'],
    demoAccounts: {
      admin: ['admin@minibuild.local', 'AdminPass123!'],
      staff: ['staff@minibuild.local', 'StaffPass123!'],
      customer: ['customer@minibuild.local', 'CustomerPass123!']
    },
    volumes: VOLUMES,
    projects: ALL_PROJECTS
  };
})();
