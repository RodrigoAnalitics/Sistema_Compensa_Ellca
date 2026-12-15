/* =========================================================
   1. SISTEMA DE TEMAS PREMIUM (DARK EXECUTIVO & LIGHT CLEAN)
   ========================================================= */
:root,
[data-theme="dark"] {
  --bg-body: #070b14;
  --bg-surface: #0f172a;
  --bg-surface-2: #162033;
  --bg-surface-hover: #1e293b;
  --bg-glass: rgba(15, 23, 42, 0.85);
  --border: #1e293b;
  --border-strong: #334155;
  --text-main: #f8fafc;
  --text-secondary: #cbd5e1;
  --text-muted: #94a3b8;

  --primary: #3b82f6;
  --primary-hover: #2563eb;
  --primary-soft: rgba(59, 130, 246, 0.14);
  --primary-border: rgba(59, 130, 246, 0.32);

  --success: #10b981;
  --success-text: #34d399;
  --success-soft: rgba(16, 185, 129, 0.14);
  --success-border: rgba(16, 185, 129, 0.32);

  --danger: #ef4444;
  --danger-text: #f87171;
  --danger-soft: rgba(239, 68, 68, 0.14);
  --danger-border: rgba(239, 68, 68, 0.32);

  --warning: #f59e0b;
  --warning-text: #fbbf24;
  --warning-soft: rgba(245, 158, 11, 0.14);
  --warning-border: rgba(245, 158, 11, 0.32);

  --sky: #0ea5e9;
  --sky-text: #38bdf8;
  --sky-soft: rgba(14, 165, 233, 0.14);
  --sky-border: rgba(14, 165, 233, 0.32);

  --orange-text: #fdba74;
  --orange-soft: rgba(249, 115, 22, 0.15);
  --orange-border: rgba(249, 115, 22, 0.35);

  --purple-text: #c084fc;
  --purple-soft: rgba(168, 85, 247, 0.16);
  --purple-border: rgba(168, 85, 247, 0.36);

  --neutral-text: #cbd5e1;
  --neutral-soft: rgba(148, 163, 184, 0.12);
  --neutral-border: rgba(148, 163, 184, 0.25);

  --shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.25);
  --shadow-md: 0 10px 30px rgba(0, 0, 0, 0.35);
  --shadow-lg: 0 24px 60px rgba(0, 0, 0, 0.55);
  --login-bg: radial-gradient(circle at 50% 0%, #172554 0%, #070b14 68%);
  --logo-badge-bg: rgba(255, 255, 255, 0.04);
  --radius: 14px;
}

[data-theme="light"] {
  --bg-body: #f1f5f9;
  --bg-surface: #ffffff;
  --bg-surface-2: #f8fafc;
  --bg-surface-hover: #f1f5f9;
  --bg-glass: rgba(255, 255, 255, 0.9);
  --border: #e2e8f0;
  --border-strong: #cbd5e1;
  --text-main: #0f172a;
  --text-secondary: #334155;
  --text-muted: #64748b;

  --primary: #1d4ed8;
  --primary-hover: #1e40af;
  --primary-soft: #eff6ff;
  --primary-border: #bfdbfe;

  --success: #059669;
  --success-text: #047857;
  --success-soft: #ecfdf5;
  --success-border: #a7f3d0;

  --danger: #dc2626;
  --danger-text: #b91c1c;
  --danger-soft: #fef2f2;
  --danger-border: #fecaca;

  --warning: #d97706;
  --warning-text: #b45309;
  --warning-soft: #fffbeb;
  --warning-border: #fde68a;

  --sky: #0284c7;
  --sky-text: #0369a1;
  --sky-soft: #f0f9ff;
  --sky-border: #bae6fd;

  --orange-text: #c2410c;
  --orange-soft: #fff7ed;
  --orange-border: #fed7aa;

  --purple-text: #7e22ce;
  --purple-soft: #faf5ff;
  --purple-border: #e9d5ff;

  --neutral-text: #475569;
  --neutral-soft: #f1f5f9;
  --neutral-border: #cbd5e1;

  --shadow-sm: 0 2px 6px rgba(15, 23, 42, 0.04);
  --shadow-md: 0 10px 25px rgba(15, 23, 42, 0.06);
  --shadow-lg: 0 20px 45px rgba(15, 23, 42, 0.12);
  --login-bg: radial-gradient(circle at 50% 0%, #dbeafe 0%, #f1f5f9 68%);
  --logo-badge-bg: #f8fafc;
}

/* =========================================================
   2. RESET E ESTRUTURA BASE
   ========================================================= */
html, body {
  max-width: 100%;
  overflow-x: hidden;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
}

body {
  background-color: var(--bg-body);
  color: var(--text-main);
  min-height: 100vh;
  line-height: 1.5;
  transition: background-color 0.25s ease, color 0.25s ease;
}

.hidden { display: none !important; }

/* =========================================================
   3. BARRAS DE ROLAGEM MODERNAS (ADAPTADAS AOS 2 TEMAS)
   ========================================================= */
* {
  scrollbar-width: thin;
  scrollbar-color: var(--border-strong) transparent;
}

*::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}

*::-webkit-scrollbar-track {
  background: transparent;
  border-radius: 999px;
}

*::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, var(--border-strong), var(--primary));
  border-radius: 999px;
  border: 2px solid transparent;
  background-clip: content-box;
  transition: background 0.2s ease;
}

*::-webkit-scrollbar-thumb:hover {
  background: linear-gradient(180deg, var(--primary), var(--sky));
  background-clip: content-box;
}

*::-webkit-scrollbar-corner {
  background: transparent;
}

.report-preview-viewport::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, var(--primary), var(--sky));
  background-clip: content-box;
}

/* =========================================================
   4. LOGO DA EMPRESA (ellca_logo.png + FALLBACK INTELIGENTE)
   ========================================================= */
.brand-logo-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  padding: 4px 10px;
  border-radius: 10px;
  background: var(--logo-badge-bg);
  border: 1px solid var(--border);
  flex-shrink: 0;
}

.brand-logo-img {
  height: 32px;
  width: auto;
  max-width: 130px;
  object-fit: contain;
  display: block;
}

.brand-fallback-icon {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background: linear-gradient(135deg, #1d4ed8, #0ea5e9);
  display: none;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 18px;
  color: #fff;
}

/* =========================================================
   5. BOTÃO DE ALTERNÂNCIA DE TEMA
   ========================================================= */
.theme-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: var(--bg-surface-2);
  color: var(--text-main);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 6px 13px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: var(--shadow-sm);
}

.theme-toggle-btn:hover {
  border-color: var(--primary);
  background: var(--bg-surface-hover);
}

.theme-toggle-btn svg {
  width: 15px;
  height: 15px;
  stroke: currentColor;
  fill: none;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* =========================================================
   6. TELA DE LOGIN
   ========================================================= */
.login-wrapper {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: var(--login-bg);
  position: relative;
}

.login-theme-corner {
  position: absolute;
  top: 20px;
  right: 24px;
}

.login-card {
  width: 100%;
  max-width: 430px;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 34px 32px;
  box-shadow: var(--shadow-lg);
  position: relative;
  overflow: hidden;
}

.login-card::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
  background: linear-gradient(90deg, #1d4ed8, #0ea5e9, #10b981);
}

.brand-header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 26px;
}

.brand-header h1 {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text-main);
}

.brand-header p {
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 500;
}

.form-group {
  margin-bottom: 16px;
  position: relative;
}

label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
  margin-bottom: 6px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

input, select, textarea {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  background: var(--bg-surface-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 13px;
  color: var(--text-main);
  font-size: 14px;
  outline: none;
  transition: all 0.2s ease;
}

input:focus, select:focus, textarea:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-soft);
  background: var(--bg-surface);
}

textarea {
  resize: vertical;
  min-height: 78px;
}

/* =========================================================
   7. BOTÕES E ELEMENTOS DE FORMULÁRIO DE LOGIN
   ========================================================= */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: none;
  border-radius: 10px;
  padding: 10px 16px;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
}

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-primary {
  background: linear-gradient(135deg, var(--primary), var(--primary-hover));
  color: #fff;
  box-shadow: 0 4px 14px var(--primary-soft);
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.06);
}

.btn-warning-solid {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #fff;
  box-shadow: 0 4px 14px var(--warning-soft);
}

.btn-warning-solid:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.06);
}

.btn-success {
  background: var(--success-soft);
  color: var(--success-text);
  border: 1px solid var(--success-border);
}

.btn-success:hover:not(:disabled) {
  filter: brightness(0.95);
}

.btn-danger {
  background: var(--danger-soft);
  color: var(--danger-text);
  border: 1px solid var(--danger-border);
}

.btn-danger:hover:not(:disabled) {
  filter: brightness(0.95);
}

.btn-sky {
  background: var(--sky-soft);
  color: var(--sky-text);
  border: 1px solid var(--sky-border);
}

.btn-sky:hover:not(:disabled) {
  filter: brightness(0.95);
}

.btn-ghost {
  background: var(--bg-surface-2);
  color: var(--text-main);
  border: 1px solid var(--border);
}

.btn-ghost:hover:not(:disabled) {
  border-color: var(--border-strong);
  background: var(--bg-surface-hover);
}

.btn-sm {
  padding: 6px 11px;
  font-size: 12px;
  border-radius: 8px;
}

.w-full { width: 100%; }

.alert-error {
  background: var(--danger-soft);
  border: 1px solid var(--danger-border);
  color: var(--danger-text);
  padding: 10px 13px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 16px;
}

.password-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.password-input-wrap input {
  padding-right: 42px;
}

.toggle-pwd-btn {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px;
  border-radius: 7px;
  transition: color 0.15s ease, background 0.15s ease;
}

.toggle-pwd-btn:hover {
  color: var(--text-main);
  background: var(--bg-surface-hover);
}

.toggle-pwd-btn svg {
  width: 18px;
  height: 18px;
  stroke: currentColor;
  fill: none;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.login-options-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 4px 0 18px;
}

.remember-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: none;
  letter-spacing: 0;
  margin-bottom: 0;
  cursor: pointer;
  user-select: none;
}

.remember-label input[type="checkbox"] {
  width: 16px;
  height: 16px;
  min-width: 16px;
  accent-color: var(--primary);
  cursor: pointer;
  margin: 0;
}

.btn-biometric {
  margin-top: 10px;
  background: var(--bg-surface-2);
  color: var(--text-main);
  border: 1px solid var(--border-strong);
}

.btn-biometric:hover:not(:disabled) {
  border-color: var(--primary);
  background: var(--primary-soft);
}

.btn-biometric svg {
  width: 18px;
  height: 18px;
  stroke: var(--primary);
  fill: none;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* =========================================================
   8. TOPBAR EXECUTIVA
   ========================================================= */
.topbar {
  background: var(--bg-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
  padding: 12px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  position: sticky;
  top: 0;
  z-index: 25;
  box-shadow: var(--shadow-sm);
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.user-pill {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--bg-surface-2);
  border: 1px solid var(--border);
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 13px;
}

.role-tag {
  background: var(--primary-soft);
  color: var(--primary);
  border: 1px solid var(--primary-border);
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}

/* =========================================================
   9. CONTAINER, KPIS E PÍLULAS DE FILTRO RÁPIDO
   ========================================================= */
.container {
  max-width: 1380px;
  margin: 0 auto;
  padding: 26px 28px;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

.kpi-card {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px 20px;
  box-shadow: var(--shadow-sm);
  position: relative;
  overflow: hidden;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.kpi-card::after {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  background: var(--kpi-accent, var(--primary));
}

.kpi-card span {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.kpi-card strong {
  display: block;
  font-size: 28px;
  margin-top: 6px;
  font-weight: 800;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.quick-filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.quick-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  background: var(--bg-surface-2);
  color: var(--text-secondary);
  border: 1px solid var(--border);
  cursor: pointer;
  transition: all 0.16s ease;
}

.quick-pill:hover {
  border-color: var(--primary);
  color: var(--text-main);
}

.quick-pill.active {
  background: var(--primary-soft);
  color: var(--primary);
  border-color: var(--primary-border);
}

.quick-pill .pill-count {
  font-variant-numeric: tabular-nums;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  font-size: 10.5px;
  color: var(--text-muted);
}

.quick-pill.active .pill-count {
  color: var(--primary);
  border-color: var(--primary-border);
}

/* =========================================================
   10. MAIN GRID, CARDS E RESPONSIVIDADE
   ========================================================= */
.main-grid {
  display: grid;
  grid-template-columns: minmax(0, 395px) minmax(0, 1fr);
  gap: 24px;
  align-items: start;
  width: 100%;
}

@media (max-width: 1060px) {
  .main-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .container {
    padding: 18px 16px;
  }
  .topbar {
    padding: 12px 16px;
  }
}

@media (max-width: 560px) {
  .row-2 {
    grid-template-columns: minmax(0, 1fr);
  }
  .filters-bar input,
  .filters-bar select {
    max-width: 100%;
    flex: 1 1 100%;
  }
  .card {
    padding: 16px;
  }
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .kpi-card strong {
    font-size: 22px;
  }
  .topbar-right {
    width: 100%;
    justify-content: flex-start;
  }
  .user-pill {
    max-width: 100%;
    flex-wrap: wrap;
  }
  .colab-saldo-metrics {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
}

.card {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 22px;
  box-shadow: var(--shadow-sm);
  min-width: 0;
  max-width: 100%;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.card-header h2 {
  font-size: 16px;
  font-weight: 800;
  letter-spacing: -0.01em;
}

/* =========================================================
   11. ABAS DO FORMULÁRIO
   ========================================================= */
.mode-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: var(--bg-body);
  padding: 5px;
  border-radius: 11px;
  border: 1px solid var(--border);
  margin-bottom: 18px;
}

.mode-tab {
  border: none;
  background: transparent;
  color: var(--text-muted);
  padding: 9px 10px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
}

.mode-tab.active {
  background: var(--bg-surface);
  color: var(--text-main);
  box-shadow: var(--shadow-sm);
}

.mode-tab.active.tab-ponto {
  border-bottom: 2px solid var(--warning);
}

.mode-tab.active.tab-compensa {
  border-bottom: 2px solid var(--primary);
}

/* =========================================================
   12. AUTOCOMPLETE, SALDO DO COLABORADOR & ALERTA RETROATIVO
   ========================================================= */
.autocomplete-list {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: var(--bg-surface);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  max-height: 225px;
  overflow-y: auto;
  z-index: 35;
  margin-top: 5px;
  box-shadow: var(--shadow-md);
}

.autocomplete-item {
  padding: 10px 13px;
  font-size: 13px;
  cursor: pointer;
  border-bottom: 1px solid var(--border);
  transition: background 0.15s ease;
}

.autocomplete-item:last-child {
  border-bottom: none;
}

.autocomplete-item:hover {
  background: var(--primary-soft);
}

/* Card de saldo / histórico acumulado do colaborador selecionado */
.colab-saldo-card {
  background: var(--bg-surface-2);
  border: 1px solid var(--primary-border);
  border-left: 3px solid var(--primary);
  border-radius: 11px;
  padding: 11px 13px;
  margin-bottom: 16px;
  transition: all 0.2s ease;
}

.colab-saldo-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 9px;
}

.colab-saldo-header strong {
  font-size: 12px;
  font-weight: 800;
  color: var(--text-main);
  letter-spacing: -0.01em;
}

.colab-saldo-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 8px;
}

.saldo-metric-item {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 6px 8px;
  text-align: center;
}

.saldo-metric-item span {
  display: block;
  font-size: 9.5px;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.saldo-metric-item strong {
  display: block;
  font-size: 15px;
  font-weight: 800;
  color: var(--primary);
  margin-top: 2px;
  font-variant-numeric: tabular-nums;
}

.colab-saldo-foot {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.35;
}

/* Caixa de alerta e justificativa de solicitação retroativa */
.retro-alert-box {
  background: var(--warning-soft);
  border: 1px solid var(--warning-border);
  border-left: 3px solid var(--warning);
  border-radius: 11px;
  padding: 11px 13px;
  margin-bottom: 16px;
}

.retro-alert-box.retro-alert-info {
  background: var(--sky-soft);
  border-color: var(--sky-border);
  border-left-color: var(--sky);
  padding: 9px 12px;
}

.retro-alert-title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 800;
  color: var(--warning-text);
}

.retro-alert-info .retro-alert-title {
  color: var(--sky-text);
}

.retro-alert-desc {
  font-size: 11.5px;
  color: var(--text-secondary);
  margin: 5px 0 9px;
  line-height: 1.4;
}

.retro-alert-box input {
  background: var(--bg-surface);
  border-color: var(--warning-border);
  font-size: 13px;
  padding: 8px 11px;
}

.row-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
}

.row-2 > * {
  min-width: 0;
}

/* =========================================================
   13. FILTROS & TABELA DE ACOMPANHAMENTO
   ========================================================= */
.filters-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}

.filters-bar input[type="text"] {
  flex: 1 1 190px;
  min-width: 0;
  max-width: 250px;
}

.filters-bar input[type="month"] {
  flex: 0 1 155px;
  width: auto;
  min-width: 140px;
  padding: 9px 11px;
  font-size: 13px;
}

.filters-bar select {
  flex: 0 1 auto;
  width: auto;
  min-width: max-content;
  max-width: 100%;
  padding-right: 28px;
}

.table-wrap {
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  border: 1px solid var(--border);
  border-radius: 11px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

th {
  text-align: left;
  padding: 11px 13px;
  background: var(--bg-surface-2);
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}

td {
  padding: 13px;
  border-bottom: 1px solid var(--border);
  vertical-align: top;
}

tbody tr:last-child td {
  border-bottom: none;
}

tbody tr:hover td {
  background: var(--bg-surface-hover);
}

/* =========================================================
   14. BADGES SEMÂNTICOS (ADAPTÁVEIS AOS 2 TEMAS)
   ========================================================= */
.badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.badge-warning {
  background: var(--warning-soft);
  color: var(--warning-text);
  border: 1px solid var(--warning-border);
}

.badge-success {
  background: var(--success-soft);
  color: var(--success-text);
  border: 1px solid var(--success-border);
}

.badge-danger {
  background: var(--danger-soft);
  color: var(--danger-text);
  border: 1px solid var(--danger-border);
}

.badge-sky {
  background: var(--sky-soft);
  color: var(--sky-text);
  border: 1px solid var(--sky-border);
}

.badge-neutral {
  background: var(--neutral-soft);
  color: var(--neutral-text);
  border: 1px solid var(--neutral-border);
}

.badge-tipo-compensa {
  background: var(--primary-soft);
  color: var(--primary);
  border: 1px solid var(--primary-border);
}

.badge-tipo-ponto {
  background: var(--orange-soft);
  color: var(--orange-text);
  border: 1px solid var(--orange-border);
}

/* Selo de identificação para solicitações retroativas */
.badge-retroativo {
  background: var(--purple-soft);
  color: var(--purple-text);
  border: 1px solid var(--purple-border);
  font-size: 10px;
  padding: 2px 7px;
  margin-top: 4px;
}

.badges-col-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.actions-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 152px;
}

.meta-sub {
  display: block;
  font-size: 11.5px;
  color: var(--text-muted);
  margin-top: 3px;
}

/* =========================================================
   15. MODAL E-MAIL PRONTO
   ========================================================= */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 50;
}

.modal-box {
  width: 100%;
  max-width: 570px;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 24px;
  box-shadow: var(--shadow-lg);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}

.modal-header h3 {
  font-size: 16px;
  font-weight: 800;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

/* =========================================================
   16. TOAST
   ========================================================= */
.toast {
  position: fixed;
  bottom: 22px;
  right: 22px;
  background: var(--bg-surface);
  border: 1px solid var(--primary);
  color: var(--text-main);
  padding: 12px 18px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  box-shadow: var(--shadow-md);
  z-index: 60;
  max-width: calc(100vw - 32px);
}

/* =========================================================
   17. BOTÕES & MODAL EXECUTIVO DE RELATÓRIO PDF + COMPARTILHAMENTO
   ========================================================= */
.header-actions-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-report {
  background: linear-gradient(135deg, #1d4ed8, #0ea5e9);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 4px 14px var(--primary-soft);
}

.btn-report:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.07);
}

.btn-whatsapp {
  background: rgba(16, 185, 129, 0.14);
  color: var(--success-text);
  border: 1px solid var(--success-border);
}

.btn-whatsapp:hover:not(:disabled) {
  background: rgba(16, 185, 129, 0.22);
}

.modal-report-box {
  width: 100%;
  max-width: 940px;
  max-height: 92vh;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: var(--shadow-lg);
}

.modal-report-header {
  padding: 18px 22px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: var(--bg-surface);
  flex-shrink: 0;
}

.modal-report-title-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.modal-report-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--primary-soft);
  border: 1px solid var(--primary-border);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.modal-report-title-wrap h3 {
  font-size: 16px;
  font-weight: 800;
  letter-spacing: -0.01em;
}

.modal-report-title-wrap p {
  font-size: 12px;
  color: var(--text-muted);
}

.report-config-bar {
  padding: 14px 22px;
  background: var(--bg-surface-2);
  border-bottom: 1px solid var(--border);
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  flex-shrink: 0;
}

.report-config-bar .form-group {
  flex: 1 1 auto;
  min-width: max-content;
  margin-bottom: 0;
}

.report-config-bar label {
  font-size: 10px;
  margin-bottom: 4px;
}

.report-config-bar input,
.report-config-bar select {
  padding: 8px 10px;
  font-size: 12.5px;
}

.report-preview-viewport {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  width: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 18px;
  background: var(--bg-body);
  -webkit-overflow-scrolling: touch;
}

/* Folha executiva em formato de documento sempre nítida e sem estourar */
.report-paper-sheet {
  box-sizing: border-box;
  width: 100%;
  max-width: 794px;
  min-width: 0;
  margin: 0 auto;
  background: #ffffff;
  color: #0f172a;
  border-radius: 10px;
  box-shadow: 0 12px 35px rgba(0, 0, 0, 0.28);
  padding: 28px 30px;
  border: none;
  overflow-wrap: break-word;
  word-wrap: break-word;
}

.report-doc-single {
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #f8fafc;
  padding: 20px 20px;
  margin-bottom: 26px;
  width: 100%;
}

.report-doc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 18px;
  margin-top: 16px;
}

.report-doc-field {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px 14px;
  min-width: 0;
}

.report-doc-field small {
  display: block;
  font-size: 9.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
  margin-bottom: 3px;
}

.report-doc-field div {
  font-size: 12px;
  font-weight: 600;
  color: #0f172a;
  word-break: break-word;
}

.report-doc-full {
  grid-column: 1 / -1;
}

.rp-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 20px;
  border-bottom: 2px solid #0f172a;
  margin-bottom: 24px;
  width: 100%;
}

.rp-brand {
  display: flex;
  align-items: center;
  gap: 14px;
}

.rp-logo-box {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  background: #0f172a;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
  flex-shrink: 0;
}

.rp-logo-box img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.rp-brand-text h4 {
  font-size: 18px;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.02em;
}

.rp-brand-text span {
  font-size: 12px;
  color: #475569;
  font-weight: 600;
}

.rp-doc-meta {
  text-align: right;
  font-size: 11px;
  color: #475569;
  line-height: 1.5;
}

.rp-doc-badge {
  display: inline-block;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  font-weight: 800;
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 4px;
}

.rp-filter-summary {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-left: 4px solid #1d4ed8;
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 11.5px;
  color: #334155;
  margin-bottom: 18px;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
}

.rp-kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 20px;
}

.rp-kpi-item {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  padding: 11px 12px;
  border-top: 3px solid #1d4ed8;
}

.rp-kpi-item span {
  display: block;
  font-size: 9.5px;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.rp-kpi-item strong {
  display: block;
  font-size: 20px;
  font-weight: 800;
  color: #0f172a;
  margin-top: 3px;
}

.rp-table-wrap {
  width: 100%;
  overflow-x: auto;
  margin-bottom: 20px;
}

.rp-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 10px;
}

.rp-table th {
  background: #0f172a;
  color: #ffffff;
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  padding: 7px 6px;
  text-align: left;
  border: 1px solid #0f172a;
  white-space: normal;
  word-break: break-word;
}

.rp-table td {
  padding: 7px 6px;
  border: 1px solid #e2e8f0;
  color: #1e293b;
  vertical-align: top;
  line-height: 1.35;
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.rp-table tbody tr:nth-child(even) td {
  background: #f8fafc;
}

.rp-pill {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 9px;
  font-weight: 700;
}

.rp-pill-blue { background: #dbeafe; color: #1e40af; }
.rp-pill-amber { background: #fef3c7; color: #92400e; }
.rp-pill-green { background: #dcfce7; color: #166534; }
.rp-pill-red { background: #fee2e2; color: #991b1b; }
.rp-pill-purple { background: #f3e8ff; color: #6b21a8; }
.rp-pill-slate { background: #f1f5f9; color: #475569; }

.rp-footer {
  margin-top: 38px;
  padding-top: 18px;
  border-top: 1px solid #cbd5e1;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
  font-size: 10px;
  color: #64748b;
  width: 100%;
}

.rp-footer > div:first-child {
  flex: 1 1 auto;
  min-width: 0;
}

.rp-signature {
  text-align: center;
  flex: 0 0 auto;
  min-width: 190px;
  max-width: 240px;
  margin-top: 26px;
}

.rp-signature-line {
  border-top: 1px solid #475569;
  padding-top: 7px;
  margin-top: 22px;
  font-weight: 700;
  color: #0f172a;
  font-size: 10.5px;
}

.modal-report-footer {
  padding: 14px 22px;
  border-top: 1px solid var(--border);
  background: var(--bg-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  flex-shrink: 0;
}

.report-share-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 780px) {
  .report-config-bar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .rp-kpis {
    grid-template-columns: repeat(2, 1fr);
  }
  .rp-banner {
    flex-direction: column;
    align-items: flex-start;
  }
  .rp-doc-meta {
    text-align: left;
  }
}

@media (max-width: 560px) {
  .modal-backdrop {
    padding: 8px;
  }
  .modal-report-box {
    max-height: 95vh;
    border-radius: 14px;
    width: 100%;
  }
  .modal-report-header,
  .report-config-bar,
  .modal-report-footer {
    padding: 12px 14px;
  }
  .report-config-bar .form-group {
    min-width: 0;
    flex: 1 1 100%;
  }
  .report-preview-viewport {
    padding: 10px;
  }
  .report-paper-sheet {
    padding: 16px 14px;
    border-radius: 10px;
  }
  .report-doc-grid {
    grid-template-columns: 1fr;
  }
  .rp-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .report-share-actions {
    width: 100%;
  }
  .report-share-actions .btn {
    flex: 1 1 auto;
    justify-content: center;
  }
}

/* =========================================================
   18. IMPRESSÃO NATIVA A4 (IDÊNTICA À PRÉ-VISUALIZAÇÃO)
   ========================================================= */
@media print {
  @page {
    size: A4 portrait;
    margin: 10mm;
  }

  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  body {
    background: #ffffff !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  #telaLogin,
  #telaPainel,
  #modalEmail,
  #toast,
  .topbar,
  .modal-report-header,
  .report-config-bar,
  .modal-report-footer {
    display: none !important;
  }

  #modalRelatorio,
  #modalRelatorio.modal-backdrop {
    position: static !important;
    display: block !important;
    background: #ffffff !important;
    padding: 0 !important;
    margin: 0 !important;
    width: 100% !important;
    height: auto !important;
    overflow: visible !important;
  }

  .modal-report-box {
    position: static !important;
    box-shadow: none !important;
    border: none !important;
    width: 100% !important;
    max-width: 100% !important;
    max-height: none !important;
    padding: 0 !important;
    margin: 0 !important;
    background: #ffffff !important;
    overflow: visible !important;
  }

  .report-preview-viewport {
    padding: 0 !important;
    margin: 0 !important;
    background: #ffffff !important;
    overflow: visible !important;
  }

  #reportPaperArea,
  .report-paper-sheet {
    box-shadow: none !important;
    border: none !important;
    width: 100% !important;
    max-width: 100% !important;
    min-height: auto !important;
    padding: 0 !important;
    margin: 0 !important;
  }

  .rp-table tr,
  .report-doc-field,
  .rp-kpis,
  .rp-footer {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .rp-table thead {
    display: table-header-group;
  }
}
