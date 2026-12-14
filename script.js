// ============================================================================
// 1. CONTROLE DE TEMAS (DARK EXECUTIVO & LIGHT CLEAN)
// ============================================================================

const ICONE_SOL = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>';
const ICONE_LUA = '<svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>';

// Aplica o tema ('dark' ou 'light') no <html>, salva no localStorage e atualiza os botões
function aplicarTema(tema) {
  const temaValido = tema === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', temaValido);
  localStorage.setItem('ellca_compensas_theme', temaValido);

  document.querySelectorAll('.theme-icon').forEach(el => {
    el.innerHTML = temaValido === 'dark' ? ICONE_SOL : ICONE_LUA;
  });
  document.querySelectorAll('.theme-label').forEach(el => {
    el.textContent = temaValido === 'dark' ? 'Tema Claro' : 'Tema Escuro';
  });
}

// Alterna entre tema escuro e tema claro
function alternarTema() {
  const atual = document.documentElement.getAttribute('data-theme') || 'dark';
  aplicarTema(atual === 'dark' ? 'light' : 'dark');
}

// Aplica o tema salvo assim que o script carrega
aplicarTema(localStorage.getItem('ellca_compensas_theme') || 'dark');


// ============================================================================
// 2. VARIÁVEIS DE ESTADO E COMUNICAÇÃO COM A API (GOOGLE APPS SCRIPT)
// ============================================================================

const API_URL = 'https://script.google.com/macros/s/AKfycby-XReidU-WQrhZXZJH1E8WfXWLuCNP7r4BXfQEq4KM5aGLL_0WxwHFoLgLVEm4y2R0yA/exec';

let USUARIO_ATUAL = null;             // Objeto do usuário logado ({ nome, email, funcao })
let LISTA_EFETIVO = [];              // Colaboradores disponíveis para busca no autocomplete
let LISTA_SOLICITACOES = [];         // Todos os registros (Compensas e Esquecimento de Ponto)
const ACOES_EM_ANDAMENTO = new Set(); // Guarda IDs em requisição para bloquear duplo clique
let REGISTRO_MODAL_ATUAL = null;     // Registro selecionado no modal de texto de e-mail
let RELATORIO_UNICO_ID = null;       // Quando definido, gera ficha individual de 1 registro

// Exibe uma mensagem rápida (toast) no canto da tela por 3,5 segundos
function mostrarToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add('hidden'), 3500);
}

// Padroniza strings (minúsculas e sem acentos) para buscas e comparações mais flexíveis
function normalizarTexto(txt) {
  return String(txt || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// Converte a função/cargo do usuário em perfil de permissão do sistema
function normalizarPerfil(funcao) {
  const f = normalizarTexto(funcao);
  if (f.includes('admin')) return 'ADMIN';
  if (f.includes('gerente') || f.includes('gerencia') || f.includes('coordenador') || f.includes('coordenacao')) {
    return 'APROVADOR';
  }
  return 'SOLICITANTE';
}

// Define se o perfil pode dar aval em compensas e gerenciar o envio de e-mail ao RH
function podeGerirAvalEEmail(perfil) {
  return perfil === 'APROVADOR' || perfil === 'ADMIN';
}

// Identifica se o usuário é Supervisor ou Fiscal (escopo restrito aos próprios lançamentos)
function ehRestritoSupervisorOuFiscal(funcao) {
  const f = normalizarTexto(funcao);
  return f.includes('supervisor') || f.includes('fiscal');
}

// Verifica se um registro foi criado pelo usuário atual (comparando e-mail ou nome)
function registroPertenceAoUsuario(s, usuario) {
  if (!usuario) return true;
  const emailUser = normalizarTexto(usuario.email).trim();
  const emailReg = normalizarTexto(s.solicitanteEmail).trim();
  if (emailUser && emailReg && emailUser === emailReg) return true;

  const nomeUser = normalizarTexto(usuario.nome).trim();
  const nomeReg = normalizarTexto(s.solicitanteNome).trim();
  return Boolean(nomeUser && nomeReg && nomeUser === nomeReg);
}

// Filtra a lista base conforme a regra de visibilidade do usuário logado
function obterRegistrosVisiveisAoUsuario() {
  if (!USUARIO_ATUAL) return LISTA_SOLICITACOES;
  if (ehRestritoSupervisorOuFiscal(USUARIO_ATUAL.funcao)) {
    return LISTA_SOLICITACOES.filter(s => registroPertenceAoUsuario(s, USUARIO_ATUAL));
  }
  return LISTA_SOLICITACOES;
}

// Envia requisições POST para o Google Apps Script e trata erros vindos do backend
async function chamarApi(action, payload = {}) {
  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, payload })
  });
  const json = await resp.json();
  if (json.error) throw new Error(json.error);
  return json;
}


// ============================================================================
// 3. LOGIN, SENHA, BIOMETRIA LOCAL E CONTROLE DE SESSÃO
// ============================================================================

// Alterna a visualização do formulário lateral entre 'COMPENSA' e 'PONTO'
function alternarModoFormulario(modo) {
  const tabCompensa = document.getElementById('tabCompensa');
  const tabPonto = document.getElementById('tabPonto');
  const formCompensa = document.getElementById('formSolicitacao');
  const formPonto = document.getElementById('formPonto');

  if (modo === 'PONTO') {
    tabPonto.classList.add('active');
    tabCompensa.classList.remove('active');
    formPonto.classList.remove('hidden');
    formCompensa.classList.add('hidden');
  } else {
    tabCompensa.classList.add('active');
    tabPonto.classList.remove('active');
    formCompensa.classList.remove('hidden');
    formPonto.classList.add('hidden');
  }
}

const SVG_OLHO_ABERTO = '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle>';
const SVG_OLHO_FECHADO = '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path><line x1="2" x2="22" y1="2" y2="22"></line>';

// Mostra ou esconde a senha no campo de login
function alternarVisibilidadeSenha() {
  const input = document.getElementById('loginMatricula');
  const icone = document.getElementById('iconeOlhoSenha');
  const btn = document.getElementById('btnVerSenha');
  const mostrando = input.type === 'text';

  input.type = mostrando ? 'password' : 'text';
  icone.innerHTML = mostrando ? SVG_OLHO_ABERTO : SVG_OLHO_FECHADO;
  btn.setAttribute('aria-label', mostrando ? 'Mostrar senha' : 'Ocultar senha');
}

const STORAGE_CREDENCIAIS = 'ellca_compensas_saved_auth';
const STORAGE_BIO_ID = 'ellca_compensas_bio_cred_id';

// Carrega e-mail e senha salvos no dispositivo (se o usuário marcou "Salvar")
function carregarCredenciaisSalvas() {
  try {
    const raw = localStorage.getItem(STORAGE_CREDENCIAIS);
    if (!raw) return;
    const dados = JSON.parse(raw);
    if (dados.email) document.getElementById('loginEmail').value = dados.email;
    if (dados.senha) document.getElementById('loginMatricula').value = atob(dados.senha);
    document.getElementById('chkSalvarSenha').checked = true;
  } catch (e) {
    localStorage.removeItem(STORAGE_CREDENCIAIS);
  }
}

// Salva ou limpa credenciais e configura biometria do aparelho via WebAuthn
async function salvarCredenciaisNoDispositivo(email, senha) {
  const salvar = document.getElementById('chkSalvarSenha').checked;
  if (!salvar) {
    localStorage.removeItem(STORAGE_CREDENCIAIS);
    localStorage.removeItem(STORAGE_BIO_ID);
    atualizarBotaoBiometria();
    return;
  }

  localStorage.setItem(STORAGE_CREDENCIAIS, JSON.stringify({
    email,
    senha: btoa(senha)
  }));

  if (window.PasswordCredential && navigator.credentials) {
    try {
      const cred = new PasswordCredential({
        id: email,
        password: senha,
        name: USUARIO_ATUAL ? USUARIO_ATUAL.nome : email
      });
      await navigator.credentials.store(cred);
    } catch (e) {}
  }

  await registrarBiometriaDispositivo(email);
  await atualizarBotaoBiometria();
}

// Checa se o navegador e o dispositivo suportam autenticação biométrica local
async function verificarSuporteBiometria() {
  if (!window.PublicKeyCredential || !PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch (e) {
    return false;
  }
}

// Registra uma credencial biométrica no dispositivo para atalho de login
async function registrarBiometriaDispositivo(email) {
  if (localStorage.getItem(STORAGE_BIO_ID)) return;
  if (!window.isSecureContext) return;
  const suporta = await verificarSuporteBiometria();
  if (!suporta) return;

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new TextEncoder().encode(email);

    const credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Portal Compensas Ellca' },
        user: {
          id: userId,
          name: email,
          displayName: USUARIO_ATUAL ? USUARIO_ATUAL.nome : email
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required'
        },
        timeout: 30000
      }
    });

    if (credential && credential.rawId) {
      const bytes = new Uint8Array(credential.rawId);
      let bin = '';
      bytes.forEach(b => bin += String.fromCharCode(b));
      localStorage.setItem(STORAGE_BIO_ID, btoa(bin));
    }
  } catch (e) {}
}

// Exibe ou oculta o botão "Entrar com Digital / Biometria"
async function atualizarBotaoBiometria() {
  const btnBio = document.getElementById('btnEntrarBiometria');
  const salvo = localStorage.getItem(STORAGE_CREDENCIAIS);
  const bioId = localStorage.getItem(STORAGE_BIO_ID);
  const suporta = await verificarSuporteBiometria();

  if (salvo && bioId && suporta && window.isSecureContext) {
    btnBio.classList.remove('hidden');
  } else {
    btnBio.classList.add('hidden');
  }
}

// Valida a biometria do aparelho e envia o formulário de login
async function entrarComBiometria() {
  const erroBox = document.getElementById('loginErro');
  const btnBio = document.getElementById('btnEntrarBiometria');
  erroBox.classList.add('hidden');

  const rawCred = localStorage.getItem(STORAGE_CREDENCIAIS);
  const rawBioId = localStorage.getItem(STORAGE_BIO_ID);
  if (!rawCred || !rawBioId) {
    erroBox.textContent = 'Faça login marcando "Salvar e-mail e senha" primeiro.';
    erroBox.classList.remove('hidden');
    return;
  }

  btnBio.disabled = true;
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const bin = atob(rawBioId);
    const idBytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) idBytes[i] = bin.charCodeAt(i);

    await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ type: 'public-key', id: idBytes }],
        userVerification: 'required',
        timeout: 30000
      }
    });

    const dados = JSON.parse(rawCred);
    document.getElementById('loginEmail').value = dados.email;
    document.getElementById('loginMatricula').value = atob(dados.senha);
    document.getElementById('formLogin').requestSubmit();
  } catch (err) {
    erroBox.textContent = 'Validação biométrica cancelada ou não concluída.';
    erroBox.classList.remove('hidden');
  } finally {
    btnBio.disabled = false;
  }
}

carregarCredenciaisSalvas();
atualizarBotaoBiometria();

// Submete e-mail e senha para autenticação no backend
document.getElementById('formLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const erroBox = document.getElementById('loginErro');
  const btn = document.getElementById('btnEntrar');
  erroBox.classList.add('hidden');

  const email = document.getElementById('loginEmail').value.trim();
  const matricula = document.getElementById('loginMatricula').value.trim();

  btn.disabled = true;
  btn.textContent = 'Validando acesso...';

  try {
    const res = await chamarApi('autenticarUsuario', { email, matricula });
    USUARIO_ATUAL = res.usuario;
    LISTA_EFETIVO = res.efetivo || [];
    LISTA_SOLICITACOES = res.solicitacoes || [];

    localStorage.setItem('ellca_compensas_user', JSON.stringify(USUARIO_ATUAL));
    await salvarCredenciaisNoDispositivo(email, matricula);
    iniciarPainel();
  } catch (err) {
    erroBox.textContent = err.message || 'Falha ao autenticar.';
    erroBox.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Entrar no Sistema';
  }
});

// Exibe o painel principal e adapta o cabeçalho ao perfil do usuário
function iniciarPainel() {
  document.getElementById('telaLogin').classList.add('hidden');
  document.getElementById('telaPainel').classList.remove('hidden');

  document.getElementById('usuarioNomeTop').textContent = USUARIO_ATUAL.nome;
  document.getElementById('usuarioFuncaoTop').textContent = USUARIO_ATUAL.funcao;

  const perfil = normalizarPerfil(USUARIO_ATUAL.funcao);
  if (podeGerirAvalEEmail(perfil)) {
    document.getElementById('painelTitulo').textContent = 'Fila de Aval & Envio de E-mail';
  } else if (ehRestritoSupervisorOuFiscal(USUARIO_ATUAL.funcao)) {
    document.getElementById('painelTitulo').textContent = 'Minhas Solicitações (Supervisor / Fiscal)';
  } else {
    document.getElementById('painelTitulo').textContent = 'Acompanhamento de Registros';
  }

  renderizarTudo();
}

// Sai da conta atual e retorna para a tela de login
document.getElementById('btnSair').addEventListener('click', () => {
  localStorage.removeItem('ellca_compensas_user');
  USUARIO_ATUAL = null;
  document.getElementById('telaPainel').classList.add('hidden');
  document.getElementById('telaLogin').classList.remove('hidden');
});

// Atualiza efetivo e registros da planilha sob demanda
document.getElementById('btnAtualizar').addEventListener('click', async () => {
  const btn = document.getElementById('btnAtualizar');
  btn.disabled = true;
  btn.textContent = 'Atualizando...';
  try {
    const res = await chamarApi('atualizarDadosPainel');
    LISTA_EFETIVO = res.efetivo || LISTA_EFETIVO;
    LISTA_SOLICITACOES = res.solicitacoes || [];
    renderizarTudo();
    mostrarToast('Dados atualizados com sucesso!');
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Atualizar';
  }
});


// ============================================================================
// 4. AUTOCOMPLETE E CADASTRO DE COMPENSAS / ESQUECIMENTO DE PONTO
// ============================================================================

// Liga a busca por nome ou matrícula ao campo de colaborador selecionado
function configurarAutocomplete(inputId, matId, nomeId, listaId) {
  const inputBusca = document.getElementById(inputId);
  const listaEl = document.getElementById(listaId);

  inputBusca.addEventListener('input', () => {
    document.getElementById(matId).value = '';
    document.getElementById(nomeId).value = '';
    const termo = normalizarTexto(inputBusca.value.trim());

    if (!termo) {
      listaEl.classList.add('hidden');
      return;
    }

    const filtrados = LISTA_EFETIVO.filter(c =>
      normalizarTexto(c.nome).includes(termo) || String(c.matricula).includes(termo)
    ).slice(0, 20);

    if (filtrados.length === 0) {
      listaEl.innerHTML = '<div class="autocomplete-item" style="color:var(--text-muted);">Nenhum colaborador encontrado</div>';
    } else {
      listaEl.innerHTML = filtrados.map(c => `
        <div class="autocomplete-item" data-mat="${c.matricula}" data-nome="${c.nome}">
          <strong>${c.matricula}</strong> — ${c.nome}
          <span class="meta-sub">${c.funcao || ''}</span>
        </div>
      `).join('');
    }
    listaEl.classList.remove('hidden');
  });

  listaEl.addEventListener('click', (e) => {
    const item = e.target.closest('.autocomplete-item');
    if (!item || !item.dataset.mat) return;
    document.getElementById(matId).value = item.dataset.mat;
    document.getElementById(nomeId).value = item.dataset.nome;
    inputBusca.value = `${item.dataset.mat} - ${item.dataset.nome}`;
    listaEl.classList.add('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!inputBusca.contains(e.target) && !listaEl.contains(e.target)) {
      listaEl.classList.add('hidden');
    }
  });
}

configurarAutocomplete('buscaColab', 'colabMatricula', 'colabNome', 'listaAutocomplete');
configurarAutocomplete('buscaColabPonto', 'colabMatriculaPonto', 'colabNomePonto', 'listaAutocompletePonto');

// Calcula automaticamente o total de dias inclusivos entre Data Início e Data Fim
function atualizarQtdDias() {
  const ini = document.getElementById('dataInicio').value;
  const fim = document.getElementById('dataFim').value;
  if (ini && fim) {
    const d1 = new Date(ini + 'T00:00:00');
    const d2 = new Date(fim + 'T00:00:00');
    if (d2 >= d1) {
      const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
      document.getElementById('qtdDias').value = diff;
    }
  }
}

document.getElementById('dataInicio').addEventListener('change', () => {
  if (!document.getElementById('dataFim').value) {
    document.getElementById('dataFim').value = document.getElementById('dataInicio').value;
  }
  atualizarQtdDias();
});
document.getElementById('dataFim').addEventListener('change', atualizarQtdDias);

// Registra uma nova solicitação de Compensa
document.getElementById('formSolicitacao').addEventListener('submit', async (e) => {
  e.preventDefault();
  const mat = document.getElementById('colabMatricula').value;
  const nome = document.getElementById('colabNome').value;

  if (!mat || !nome) {
    alert('Selecione um colaborador válido na lista.');
    return;
  }

  const btn = document.getElementById('btnSalvarSolicitacao');
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  try {
    const payload = {
      solicitanteNome: USUARIO_ATUAL.nome,
      solicitanteEmail: USUARIO_ATUAL.email,
      solicitanteFuncao: USUARIO_ATUAL.funcao,
      colabMatricula: mat,
      colabNome: nome,
      dataInicio: document.getElementById('dataInicio').value,
      dataFim: document.getElementById('dataFim').value,
      qtdDias: document.getElementById('qtdDias').value,
      periodo: document.getElementById('periodo').value,
      observacao: document.getElementById('observacao').value.trim()
    };

    const res = await chamarApi('criarSolicitacao', payload);
    LISTA_SOLICITACOES = res.solicitacoes || [];
    document.getElementById('formSolicitacao').reset();
    document.getElementById('colabMatricula').value = '';
    document.getElementById('colabNome').value = '';
    renderizarTudo();
    mostrarToast(res.mensagem || 'Compensa registrada com sucesso!');
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Registrar Compensa';
  }
});

// Registra um novo Esquecimento de Ponto
document.getElementById('formPonto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const mat = document.getElementById('colabMatriculaPonto').value;
  const nome = document.getElementById('colabNomePonto').value;

  if (!mat || !nome) {
    alert('Selecione um colaborador válido na lista.');
    return;
  }

  const btn = document.getElementById('btnSalvarPonto');
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  try {
    const payload = {
      solicitanteNome: USUARIO_ATUAL.nome,
      solicitanteEmail: USUARIO_ATUAL.email,
      solicitanteFuncao: USUARIO_ATUAL.funcao,
      colabMatricula: mat,
      colabNome: nome,
      dataOcorrencia: document.getElementById('dataOcorrencia').value,
      tipoMarcacao: document.getElementById('tipoMarcacao').value,
      horarioInformado: document.getElementById('horarioInformado').value,
      observacao: document.getElementById('observacaoPonto').value.trim()
    };

    const res = await chamarApi('criarEsquecimentoPonto', payload);
    LISTA_SOLICITACOES = res.solicitacoes || [];
    document.getElementById('formPonto').reset();
    document.getElementById('colabMatriculaPonto').value = '';
    document.getElementById('colabNomePonto').value = '';
    renderizarTudo();
    mostrarToast(res.mensagem || 'Esquecimento de ponto registrado!');
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Registrar Esquecimento de Ponto';
  }
});


// ============================================================================
// 5. KPIS, FILTROS, TABELA E FLUXO DE AVAL / E-MAIL
// ============================================================================

// Determina se o registro já pode ter seu e-mail encaminhado ao RH
function prontosParaEnvioEmail(s) {
  if (s.statusEmail === 'E-mail Enviado' || s.statusEmail === 'Encerrado') return false;
  if (s.tipoRegistro === 'PONTO') return true;
  return s.statusAval === 'Autorizado';
}

// Verifica se o registro está na fila de decisão do perfil atual
function exigeAcaoDoPerfil(s, perfil) {
  if (!podeGerirAvalEEmail(perfil)) return false;
  if (s.tipoRegistro === 'COMPENSA' && s.statusAval === 'Pendente') return true;
  if (prontosParaEnvioEmail(s)) return true;
  return false;
}

// Escapa caracteres especiais para inserir texto com segurança dentro de HTML
function escapeHtml(txt) {
  return String(txt || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Atualiza cards de KPI, contadores dos atalhos e a tabela principal
function renderizarTudo() {
  const baseRegistros = obterRegistrosVisiveisAoUsuario();
  const total = baseRegistros.length;
  const pendenteAval = baseRegistros.filter(s => s.tipoRegistro === 'COMPENSA' && s.statusAval === 'Pendente').length;
  const aguardandoEmail = baseRegistros.filter(s => prontosParaEnvioEmail(s)).length;
  const concluidos = baseRegistros.filter(s => s.statusEmail === 'E-mail Enviado').length;

  const perfil = USUARIO_ATUAL ? normalizarPerfil(USUARIO_ATUAL.funcao) : 'SOLICITANTE';
  const minhaFilaCount = baseRegistros.filter(s => exigeAcaoDoPerfil(s, perfil)).length;

  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiPendenteAval').textContent = pendenteAval;
  document.getElementById('kpiAguardandoEmail').textContent = aguardandoEmail;
  document.getElementById('kpiConcluidos').textContent = concluidos;

  const cTodos = document.getElementById('pillCountTodos');
  const cFila = document.getElementById('pillCountFila');
  const cAval = document.getElementById('pillCountAval');
  const cEmail = document.getElementById('pillCountEmail');
  if (cTodos) cTodos.textContent = total;
  if (cFila) cFila.textContent = minhaFilaCount;
  if (cAval) cAval.textContent = pendenteAval;
  if (cEmail) cEmail.textContent = aguardandoEmail;

  sincronizarPillsFiltro();
  renderizarTabela();
}

function sincronizarPillsFiltro() {
  const atual = document.getElementById('filtroStatus').value;
  document.querySelectorAll('#quickFilterPills .quick-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.status === atual);
  });
}

function aplicarFiltroRapido(status) {
  document.getElementById('filtroStatus').value = status;
  sincronizarPillsFiltro();
  renderizarTabela();
}

function limparFiltrosTabela() {
  document.getElementById('filtroBusca').value = '';
  document.getElementById('filtroTipo').value = 'TODOS';
  document.getElementById('filtroStatus').value = 'TODOS';
  sincronizarPillsFiltro();
  renderizarTabela();
}

// Renderiza as linhas filtradas da tabela de acompanhamento
function renderizarTabela() {
  const tbody = document.getElementById('tabelaCorpo');
  const perfil = normalizarPerfil(USUARIO_ATUAL.funcao);
  const termo = normalizarTexto(document.getElementById('filtroBusca').value.trim());
  const filtroTipo = document.getElementById('filtroTipo').value;
  const filtroStatus = document.getElementById('filtroStatus').value;
  const baseRegistros = obterRegistrosVisiveisAoUsuario();

  const filtrados = baseRegistros.filter(s => {
    if (filtroTipo !== 'TODOS' && s.tipoRegistro !== filtroTipo) return false;

    if (termo) {
      const alvo = normalizarTexto(`${s.id} ${s.colabMatricula} ${s.colabNome} ${s.solicitanteNome} ${s.observacao} ${s.tipoMarcacao}`);
      if (!alvo.includes(termo)) return false;
    }

    if (filtroStatus === 'MINHA_FILA') return exigeAcaoDoPerfil(s, perfil);
    if (filtroStatus === 'PENDENTE_AVAL') return s.tipoRegistro === 'COMPENSA' && s.statusAval === 'Pendente';
    if (filtroStatus === 'AGUARDANDO_EMAIL') return prontosParaEnvioEmail(s);
    if (filtroStatus === 'CONCLUIDO') return s.statusEmail === 'E-mail Enviado';
    if (filtroStatus === 'RECUSADO') return s.statusAval === 'Não Autorizado';
    return true;
  });

  if (filtrados.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; color:var(--text-muted); padding:28px 16px;">
          <div style="font-weight:700; color:var(--text-secondary); margin-bottom:6px;">Nenhum registro encontrado para os filtros atuais</div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="limparFiltrosTabela()">Limpar filtros</button>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = filtrados.map(s => {
    const ehPonto = s.tipoRegistro === 'PONTO';

    const badgeTipo = ehPonto
      ? '<span class="badge badge-tipo-ponto">Esquec. Ponto</span>'
      : '<span class="badge badge-tipo-compensa">Compensa</span>';

    const detalheData = ehPonto
      ? `<strong>${escapeHtml(s.dataInicio)}</strong><span class="meta-sub">${escapeHtml(s.tipoMarcacao)}${s.horarioInformado ? ' • ' + escapeHtml(s.horarioInformado) : ''}</span>`
      : `<strong>${s.dataInicio === s.dataFim ? escapeHtml(s.dataInicio) : escapeHtml(s.dataInicio) + ' a ' + escapeHtml(s.dataFim)}</strong><span class="meta-sub">${s.qtdDias} dia(s) • ${escapeHtml(s.periodo)}</span>`;

    let badgeAval = '<span class="badge badge-warning">Pendente</span>';
    if (ehPonto || s.statusAval === 'Dispensado') {
      badgeAval = '<span class="badge badge-neutral">Dispensado</span>';
    } else if (s.statusAval === 'Autorizado') {
      badgeAval = '<span class="badge badge-success">Autorizado</span>';
    } else if (s.statusAval === 'Não Autorizado') {
      badgeAval = '<span class="badge badge-danger">Não Autorizado</span>';
    }

    let badgeEmail = '<span class="badge badge-neutral">Aguardando Aval</span>';
    if (s.statusEmail === 'E-mail Enviado') {
      badgeEmail = '<span class="badge badge-sky">E-mail Enviado</span>';
    } else if (s.statusEmail === 'Encerrado' || s.statusAval === 'Não Autorizado') {
      badgeEmail = '<span class="badge badge-neutral">Encerrado</span>';
    } else if (prontosParaEnvioEmail(s)) {
      badgeEmail = '<span class="badge badge-warning">Pronto p/ E-mail</span>';
    }

    const emAndamento = ACOES_EM_ANDAMENTO.has(s.id);
    const disabledAttr = emAndamento ? 'disabled' : '';
    const idSafe = escapeHtml(s.id);
    let botoes = '';

    if (podeGerirAvalEEmail(perfil) && !ehPonto && s.statusAval === 'Pendente') {
      botoes += `
        <button type="button" class="btn btn-success btn-sm" ${disabledAttr} onclick="decidirAval('${idSafe}', 'Autorizado')">${emAndamento ? 'Salvando...' : 'Autorizar'}</button>
        <button type="button" class="btn btn-danger btn-sm" ${disabledAttr} onclick="decidirAval('${idSafe}', 'Não Autorizado')">Recusar</button>
      `;
    }

    if (podeGerirAvalEEmail(perfil) && prontosParaEnvioEmail(s)) {
      botoes += `
        <button type="button" class="btn btn-ghost btn-sm" ${disabledAttr} onclick="abrirModalEmail('${idSafe}')">Gerar Texto E-mail</button>
        <button type="button" class="btn btn-sky btn-sm" ${disabledAttr} onclick="confirmarEmailEnviado('${idSafe}')">${emAndamento ? 'Enviando...' : 'Marcar E-mail Enviado'}</button>
      `;
    }

    botoes += `
      <button type="button" class="btn btn-report btn-sm" ${disabledAttr} onclick="abrirRelatorioLinha('${idSafe}')">Relatório (Doc)</button>
    `;

    return `
      <tr>
        <td>
          ${badgeTipo}
          <strong style="display:block; margin-top:4px;">${idSafe}</strong>
          <span class="meta-sub">${escapeHtml(s.dataRegistro)}</span>
        </td>
        <td>
          <strong>${escapeHtml(s.colabNome)}</strong>
          <span class="meta-sub">Mat: ${escapeHtml(s.colabMatricula)}</span>
        </td>
        <td>${detalheData}</td>
        <td>
          <strong>${escapeHtml(s.solicitanteNome)}</strong>
          <span class="meta-sub">${escapeHtml(s.observacao)}</span>
        </td>
        <td>
          ${badgeAval}
          ${s.avaliadoPor ? `<span class="meta-sub">${escapeHtml(s.avaliadoPor)}<br>${escapeHtml(s.dataAval)}</span>` : ''}
          ${s.obsAval ? `<span class="meta-sub">Obs: ${escapeHtml(s.obsAval)}</span>` : ''}
        </td>
        <td>
          ${badgeEmail}
          ${s.enviadoPor ? `<span class="meta-sub">${escapeHtml(s.enviadoPor)}<br>${escapeHtml(s.dataEmail)}</span>` : ''}
        </td>
        <td><div class="actions-stack">${botoes}</div></td>
      </tr>
    `;
  }).join('');
}

document.getElementById('filtroBusca').addEventListener('input', renderizarTabela);
document.getElementById('filtroTipo').addEventListener('change', renderizarTabela);
document.getElementById('filtroStatus').addEventListener('change', () => {
  sincronizarPillsFiltro();
  renderizarTabela();
});

// Abre o modal com assunto e corpo prontos para copiar e enviar ao RH
function abrirModalEmail(id) {
  if (!podeGerirAvalEEmail(normalizarPerfil(USUARIO_ATUAL && USUARIO_ATUAL.funcao))) {
    alert('Apenas Gerência, Coordenação ou Administrador podem gerenciar o envio de e-mail.');
    return;
  }

  const reg = LISTA_SOLICITACOES.find(item => item.id === id);
  if (!reg) return;
  REGISTRO_MODAL_ATUAL = reg;

  let assunto = '';
  let corpo = '';

  if (reg.tipoRegistro === 'PONTO') {
    assunto = `[Ponto] Esquecimento de Marcação - ${reg.colabNome} (Mat. ${reg.colabMatricula}) - ${reg.dataInicio}`;
    corpo =
`Olá, equipe de RH / Ponto,

Informamos o esquecimento de marcação de ponto conforme dados abaixo para regularização no sistema:

• Protocolo: ${reg.id}
• Colaborador: ${reg.colabNome}
• Matrícula: ${reg.colabMatricula}
• Data da Ocorrência: ${reg.dataInicio}
• Marcação Esquecida: ${reg.tipoMarcacao}${reg.horarioInformado ? '\n• Horário Informado: ' + reg.horarioInformado : ''}
• Motivo / Justificativa: ${reg.observacao}
• Informado por: ${reg.solicitanteNome} (${reg.solicitanteFuncao})

Atenciosamente,
${USUARIO_ATUAL.nome} (${USUARIO_ATUAL.funcao})`;
  } else {
    const periodoData = reg.dataInicio === reg.dataFim ? reg.dataInicio : `${reg.dataInicio} a ${reg.dataFim}`;
    assunto = `[Compensa] Folga Compensatória Autorizada - ${reg.colabNome} (Mat. ${reg.colabMatricula})`;
    corpo =
`Olá, equipe de RH / Ponto,

Encaminhamos solicitação de folga compensatória devidamente autorizada:

• Protocolo: ${reg.id}
• Colaborador: ${reg.colabNome}
• Matrícula: ${reg.colabMatricula}
• Data(s): ${periodoData} (${reg.qtdDias} dia(s) - ${reg.periodo})
• Justificativa: ${reg.observacao}
• Solicitante: ${reg.solicitanteNome} (${reg.solicitanteFuncao})
• Autorizado por: ${reg.avaliadoPor}

Atenciosamente,
${USUARIO_ATUAL.nome} (${USUARIO_ATUAL.funcao})`;
  }

  document.getElementById('modalEmailTitulo').textContent = `Texto Pronto para E-mail (${reg.id})`;
  document.getElementById('modalEmailAssunto').value = assunto;
  document.getElementById('modalEmailCorpo').value = corpo;
  document.getElementById('modalEmail').classList.remove('hidden');
}

function fecharModalEmail() {
  document.getElementById('modalEmail').classList.add('hidden');
  REGISTRO_MODAL_ATUAL = null;
}

async function copiarTextoEmail() {
  const assunto = document.getElementById('modalEmailAssunto').value;
  const corpo = document.getElementById('modalEmailCorpo').value;
  const textoCompleto = `Assunto: ${assunto}\n\n${corpo}`;
  try {
    await navigator.clipboard.writeText(textoCompleto);
    mostrarToast('Assunto e corpo do e-mail copiados!');
  } catch (err) {
    alert('Não foi possível copiar automaticamente. Selecione e copie o texto manualmente.');
  }
}

document.getElementById('btnConfirmarEnvioModal').addEventListener('click', async () => {
  if (!REGISTRO_MODAL_ATUAL) return;
  const id = REGISTRO_MODAL_ATUAL.id;
  await copiarTextoEmail();
  fecharModalEmail();
  await confirmarEmailEnviado(id, true);
});

// Autoriza ou recusa uma compensa na planilha
async function decidirAval(id, decisao) {
  if (!podeGerirAvalEEmail(normalizarPerfil(USUARIO_ATUAL && USUARIO_ATUAL.funcao))) {
    alert('Apenas Gerência, Coordenação ou Administrador podem autorizar ou recusar solicitações.');
    return;
  }
  if (ACOES_EM_ANDAMENTO.has(id)) return;
  const obsAval = prompt(`Observação do aval (${decisao}) — opcional:`, '') ?? null;
  if (obsAval === null) return;

  ACOES_EM_ANDAMENTO.add(id);
  renderizarTabela();

  try {
    const res = await chamarApi('registrarAval', {
      id,
      decisao,
      obsAval: obsAval.trim(),
      avaliadorNome: USUARIO_ATUAL.nome,
      avaliadorFuncao: USUARIO_ATUAL.funcao
    });
    LISTA_SOLICITACOES = res.solicitacoes || [];
    renderizarTudo();
    mostrarToast(res.mensagem || 'Aval registrado!');
  } catch (err) {
    alert(err.message);
  } finally {
    ACOES_EM_ANDAMENTO.delete(id);
    renderizarTabela();
  }
}

// Atualiza o status do e-mail para 'E-mail Enviado' na planilha
async function confirmarEmailEnviado(id, pularConfirmacao = false) {
  if (!podeGerirAvalEEmail(normalizarPerfil(USUARIO_ATUAL && USUARIO_ATUAL.funcao))) {
    alert('Apenas Gerência, Coordenação ou Administrador podem marcar o e-mail como enviado.');
    return;
  }
  if (ACOES_EM_ANDAMENTO.has(id)) return;
  if (!pularConfirmacao && !confirm(`Confirmar que o e-mail do registro ${id} já foi enviado?`)) return;

  ACOES_EM_ANDAMENTO.add(id);
  renderizarTabela();

  try {
    const res = await chamarApi('marcarEmailEnviado', {
      id,
      adminNome: USUARIO_ATUAL.nome,
      adminFuncao: USUARIO_ATUAL.funcao
    });
    LISTA_SOLICITACOES = res.solicitacoes || [];
    renderizarTudo();
    mostrarToast(res.mensagem || 'E-mail marcado como enviado!');
  } catch (err) {
    alert(err.message);
  } finally {
    ACOES_EM_ANDAMENTO.delete(id);
    renderizarTabela();
  }
}


// ============================================================================
// 6. RELATÓRIO PDF (DESENHO DIRETO NO jsPDF), COMPARTILHAMENTO E IMPRESSÃO
// ============================================================================

// Converte strings de data (DD/MM/YYYY ou YYYY-MM-DD) em Date para comparação de intervalo
function parseDataBrOuIso(str) {
  if (!str) return null;
  const s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return new Date(s.slice(0, 10) + 'T00:00:00');
  }
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) {
    return new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00`);
  }
  return null;
}

// Popula o filtro de solicitantes no modal de relatório com nomes únicos
function popularFiltroSolicitantesRelatorio() {
  const sel = document.getElementById('relSolicitante');
  if (!sel) return;
  const valorAnterior = sel.value;
  const baseRegistros = obterRegistrosVisiveisAoUsuario();
  const nomes = Array.from(new Set(
    baseRegistros.map(s => (s.solicitanteNome || '').trim()).filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  sel.innerHTML = '<option value="TODOS">Todos os Solicitantes</option>' +
    nomes.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

  if (valorAnterior && Array.from(sel.options).some(o => o.value === valorAnterior)) {
    sel.value = valorAnterior;
  } else if (USUARIO_ATUAL && nomes.includes(USUARIO_ATUAL.nome)) {
    sel.value = 'TODOS';
  }
}

// Ajusta opções padrão conforme o modelo selecionado no relatório
function aoMudarModeloRelatorio() {
  const modelo = document.getElementById('relModelo').value;
  const selStatus = document.getElementById('relStatus');
  const selTipo = document.getElementById('relTipo');
  const selSolic = document.getElementById('relSolicitante');

  if (modelo === 'SOLICITACAO') {
    selTipo.value = 'COMPENSA';
    if (USUARIO_ATUAL && Array.from(selSolic.options).some(o => o.value === USUARIO_ATUAL.nome)) {
      selSolic.value = USUARIO_ATUAL.nome;
    }
  } else if (modelo === 'ENVIO_EMAIL') {
    selStatus.value = 'AGUARDANDO_EMAIL';
  }
  atualizarPreviewRelatorio();
}

// Retorna os registros filtrados para o relatório (ou apenas 1 registro quando RELATORIO_UNICO_ID está ativo)
function obterRegistrosRelatorio() {
  const baseRegistros = obterRegistrosVisiveisAoUsuario();

  if (RELATORIO_UNICO_ID) {
    return baseRegistros.filter(s => s.id === RELATORIO_UNICO_ID);
  }

  const modelo = document.getElementById('relModelo') ? document.getElementById('relModelo').value : 'STATUS';
  const solicitanteFiltro = document.getElementById('relSolicitante') ? document.getElementById('relSolicitante').value : 'TODOS';
  const tipo = document.getElementById('relTipo').value;
  const status = document.getElementById('relStatus').value;
  const deVal = document.getElementById('relDataDe').value;
  const ateVal = document.getElementById('relDataAte').value;
  const termo = normalizarTexto(document.getElementById('filtroBusca').value.trim());

  const dtDe = deVal ? new Date(deVal + 'T00:00:00') : null;
  const dtAte = ateVal ? new Date(ateVal + 'T23:59:59') : null;

  return baseRegistros.filter(s => {
    if (modelo === 'ENVIO_EMAIL' && status === 'TODOS' && !prontosParaEnvioEmail(s)) return false;
    if (solicitanteFiltro !== 'TODOS' && (s.solicitanteNome || '').trim() !== solicitanteFiltro) return false;
    if (tipo !== 'TODOS' && s.tipoRegistro !== tipo) return false;

    if (status === 'PENDENTE_AVAL' && !(s.tipoRegistro === 'COMPENSA' && s.statusAval === 'Pendente')) return false;
    if (status === 'AGUARDANDO_EMAIL' && !prontosParaEnvioEmail(s)) return false;
    if (status === 'CONCLUIDO' && s.statusEmail !== 'E-mail Enviado') return false;
    if (status === 'RECUSADO' && s.statusAval !== 'Não Autorizado') return false;

    if (termo) {
      const alvo = normalizarTexto(`${s.id} ${s.colabMatricula} ${s.colabNome} ${s.solicitanteNome} ${s.observacao} ${s.tipoMarcacao}`);
      if (!alvo.includes(termo)) return false;
    }

    if (dtDe || dtAte) {
      const dtRef = parseDataBrOuIso(s.dataInicio) || parseDataBrOuIso(s.dataRegistro);
      if (dtRef) {
        if (dtDe && dtRef < dtDe) return false;
        if (dtAte && dtRef > dtAte) return false;
      }
    }

    return true;
  });
}

// Abre o modal de relatório geral
function abrirModalRelatorio() {
  RELATORIO_UNICO_ID = null;
  document.querySelector('.report-config-bar').classList.remove('hidden');
  popularFiltroSolicitantesRelatorio();
  document.getElementById('relTipo').value = document.getElementById('filtroTipo').value || 'TODOS';
  const stAtual = document.getElementById('filtroStatus').value;
  document.getElementById('relStatus').value = (stAtual === 'MINHA_FILA') ? 'TODOS' : (stAtual || 'TODOS');

  atualizarPreviewRelatorio();
  document.getElementById('modalRelatorio').classList.remove('hidden');
}

// Abre o modal de relatório focado em uma única linha da tabela
function abrirRelatorioLinha(id) {
  const reg = LISTA_SOLICITACOES.find(s => s.id === id);
  if (!reg) return;
  RELATORIO_UNICO_ID = reg.id;
  document.querySelector('.report-config-bar').classList.add('hidden');
  atualizarPreviewRelatorio();
  document.getElementById('modalRelatorio').classList.remove('hidden');
}

function fecharModalRelatorio() {
  RELATORIO_UNICO_ID = null;
  document.querySelector('.report-config-bar').classList.remove('hidden');
  document.getElementById('modalRelatorio').classList.add('hidden');
}

// Monta o HTML da pré-visualização na tela dentro do modal
function atualizarPreviewRelatorio() {
  const lista = obterRegistrosRelatorio();
  const modelo = document.getElementById('relModelo') ? document.getElementById('relModelo').value : 'STATUS';
  const solicitanteLabel = document.getElementById('relSolicitante') ? document.getElementById('relSolicitante').selectedOptions[0].textContent : 'Todos';
  const agora = new Date();
  const dataEmissao = agora.toLocaleDateString('pt-BR') + ' às ' + agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const totReg = lista.length;
  const totComp = lista.filter(s => s.tipoRegistro === 'COMPENSA').length;
  const totPonto = lista.filter(s => s.tipoRegistro === 'PONTO').length;
  const totDias = lista
    .filter(s => s.tipoRegistro === 'COMPENSA' && s.statusAval !== 'Não Autorizado')
    .reduce((acc, s) => acc + (parseFloat(String(s.qtdDias).replace(',', '.')) || 0), 0);

  const tituloModelo = modelo === 'SOLICITACAO'
    ? 'Comprovante de Solicitação de Compensa / Registro'
    : (modelo === 'ENVIO_EMAIL'
      ? 'Relatório para Envio de E-mail ao RH / Ponto'
      : 'Relatório de Status — Compensas & Ponto');

  const badgeModelo = modelo === 'SOLICITACAO'
    ? 'Comprovante do Solicitante'
    : (modelo === 'ENVIO_EMAIL' ? 'Fila de Envio de E-mail' : 'Status Operacional');

  const tipoLabel = document.getElementById('relTipo').selectedOptions[0].textContent;
  const statusLabel = document.getElementById('relStatus').selectedOptions[0].textContent;
  const deVal = document.getElementById('relDataDe').value;
  const ateVal = document.getElementById('relDataAte').value;
  const periodoTexto = (deVal || ateVal)
    ? `${deVal ? deVal.split('-').reverse().join('/') : 'Início'} até ${ateVal ? ateVal.split('-').reverse().join('/') : 'Hoje'}`
    : 'Todo o período registrado';

  document.getElementById('relContadorResumo').textContent = `${totReg} registro(s) incluído(s) no relatório`;

  const linhasHtml = lista.length === 0
    ? `<tr><td colspan="6" style="text-align:center; padding:22px; color:#64748b;">Nenhum registro encontrado para os critérios selecionados.</td></tr>`
    : lista.map(s => {
        const ehPonto = s.tipoRegistro === 'PONTO';
        const tipoPill = ehPonto
          ? '<span class="rp-pill rp-pill-amber">Esquec. Ponto</span>'
          : '<span class="rp-pill rp-pill-blue">Compensa</span>';

        const detalhe = ehPonto
          ? `<strong>${escapeHtml(s.dataInicio)}</strong><br><span style="color:#475569;">${escapeHtml(s.tipoMarcacao)}${s.horarioInformado ? ' • ' + escapeHtml(s.horarioInformado) : ''}</span>`
          : `<strong>${s.dataInicio === s.dataFim ? escapeHtml(s.dataInicio) : escapeHtml(s.dataInicio) + ' a ' + escapeHtml(s.dataFim)}</strong><br><span style="color:#475569;">${escapeHtml(s.qtdDias)} dia(s) • ${escapeHtml(s.periodo)}</span>`;

        let avalPill = '<span class="rp-pill rp-pill-amber">Pendente</span>';
        if (ehPonto || s.statusAval === 'Dispensado') avalPill = '<span class="rp-pill rp-pill-slate">Dispensado</span>';
        else if (s.statusAval === 'Autorizado') avalPill = '<span class="rp-pill rp-pill-green">Autorizado</span>';
        else if (s.statusAval === 'Não Autorizado') avalPill = '<span class="rp-pill rp-pill-red">Não Autorizado</span>';

        let emailPill = '<span class="rp-pill rp-pill-slate">Pendente</span>';
        if (s.statusEmail === 'E-mail Enviado') emailPill = '<span class="rp-pill rp-pill-green">Enviado</span>';
        else if (s.statusEmail === 'Encerrado' || s.statusAval === 'Não Autorizado') emailPill = '<span class="rp-pill rp-pill-slate">Encerrado</span>';

        return `
          <tr>
            <td>${tipoPill}<br><strong style="font-size:10px;">${escapeHtml(s.id)}</strong></td>
            <td><strong>${escapeHtml(s.colabNome)}</strong><br><span style="color:#475569;">Mat: ${escapeHtml(s.colabMatricula)}</span></td>
            <td>${detalhe}</td>
            <td>${escapeHtml(s.observacao)}<br><span style="color:#64748b;">Solic.: ${escapeHtml(s.solicitanteNome)}</span></td>
            <td>${avalPill}${s.avaliadoPor ? `<br><span style="color:#64748b; font-size:9px;">${escapeHtml(s.avaliadoPor)}</span>` : ''}</td>
            <td>${emailPill}${s.enviadoPor ? `<br><span style="color:#64748b; font-size:9px;">${escapeHtml(s.enviadoPor)}</span>` : ''}</td>
          </tr>
        `;
      }).join('');

  const isDocUnico = Boolean(RELATORIO_UNICO_ID && lista.length === 1);
  const regUnico = isDocUnico ? lista[0] : null;

  let corpoDocumentoHtml = '';
  if (regUnico) {
    const ehPonto = regUnico.tipoRegistro === 'PONTO';
    const dataRef = ehPonto
      ? `${escapeHtml(regUnico.dataInicio)}${regUnico.horarioInformado ? ' às ' + escapeHtml(regUnico.horarioInformado) : ''}`
      : (regUnico.dataInicio === regUnico.dataFim ? escapeHtml(regUnico.dataInicio) : `${escapeHtml(regUnico.dataInicio)} até ${escapeHtml(regUnico.dataFim)}`);

    const detalheExtra = ehPonto
      ? `${escapeHtml(regUnico.tipoMarcacao || '-')}`
      : `${escapeHtml(regUnico.qtdDias || '-')} dia(s) • ${escapeHtml(regUnico.periodo || '-')}`;

    corpoDocumentoHtml = `
      <div class="report-doc-single">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <strong style="font-size:13px; color:#0f172a;">Documento Individual de Registro — Protocolo ${escapeHtml(regUnico.id)}</strong>
          <span class="rp-pill ${ehPonto ? 'rp-pill-amber' : 'rp-pill-blue'}">${ehPonto ? 'Esquecimento de Ponto' : 'Compensa / Folga'}</span>
        </div>
        <div class="report-doc-grid">
          <div class="report-doc-field">
            <small>Colaborador</small>
            <div>${escapeHtml(regUnico.colabNome)} (Mat. ${escapeHtml(regUnico.colabMatricula)})</div>
          </div>
          <div class="report-doc-field">
            <small>Data de Registro</small>
            <div>${escapeHtml(regUnico.dataRegistro || '-')}</div>
          </div>
          <div class="report-doc-field">
            <small>${ehPonto ? 'Data / Horário da Ocorrência' : 'Período da Compensa'}</small>
            <div>${dataRef}</div>
          </div>
          <div class="report-doc-field">
            <small>${ehPonto ? 'Marcação Esquecida' : 'Quantidade e Período'}</small>
            <div>${detalheExtra}</div>
          </div>
          <div class="report-doc-field">
            <small>Solicitante</small>
            <div>${escapeHtml(regUnico.solicitanteNome || '-')} ${regUnico.solicitanteFuncao ? '(' + escapeHtml(regUnico.solicitanteFuncao) + ')' : ''}</div>
          </div>
          <div class="report-doc-field">
            <small>Situação Atual (Aval / E-mail RH)</small>
            <div>${escapeHtml(ehPonto ? 'Dispensado' : (regUnico.statusAval || 'Pendente'))} • ${escapeHtml(regUnico.statusEmail || 'Pendente')}</div>
          </div>
          <div class="report-doc-field report-doc-full">
            <small>Justificativa / Observação</small>
            <div>${escapeHtml(regUnico.observacao || 'Sem observação registrada.')}</div>
          </div>
          ${regUnico.avaliadoPor ? `
          <div class="report-doc-field">
            <small>Avaliado por</small>
            <div>${escapeHtml(regUnico.avaliadoPor)} ${regUnico.dataAval ? '• ' + escapeHtml(regUnico.dataAval) : ''}</div>
          </div>` : ''}
          ${regUnico.enviadoPor ? `
          <div class="report-doc-field">
            <small>E-mail Registrado por</small>
            <div>${escapeHtml(regUnico.enviadoPor)} ${regUnico.dataEmail ? '• ' + escapeHtml(regUnico.dataEmail) : ''}</div>
          </div>` : ''}
        </div>
      </div>
    `;
  } else {
    corpoDocumentoHtml = `
      <div class="rp-filter-summary">
        <div><strong>Solicitante:</strong> ${escapeHtml(solicitanteLabel)} • <strong>Escopo:</strong> ${escapeHtml(tipoLabel)} • ${escapeHtml(statusLabel)}</div>
        <div><strong>Período:</strong> ${escapeHtml(periodoTexto)}</div>
      </div>

      <div class="rp-kpis">
        <div class="rp-kpi-item" style="border-top-color:#1d4ed8;">
          <span>Total Listado</span>
          <strong>${totReg}</strong>
        </div>
        <div class="rp-kpi-item" style="border-top-color:#0ea5e9;">
          <span>Compensas</span>
          <strong>${totComp}</strong>
        </div>
        <div class="rp-kpi-item" style="border-top-color:#f59e0b;">
          <span>Esquec. Ponto</span>
          <strong>${totPonto}</strong>
        </div>
        <div class="rp-kpi-item" style="border-top-color:#10b981;">
          <span>Dias Compensa</span>
          <strong>${totDias}</strong>
        </div>
      </div>

      <div class="rp-table-wrap">
        <table class="rp-table">
          <thead>
            <tr>
              <th style="width:13%;">Tipo / ID</th>
              <th style="width:20%;">Colaborador</th>
              <th style="width:19%;">Data / Detalhes</th>
              <th style="width:24%;">Justificativa / Solicitante</th>
              <th style="width:12%;">Aval</th>
              <th style="width:12%;">E-mail RH</th>
            </tr>
          </thead>
          <tbody>
            ${linhasHtml}
          </tbody>
        </table>
      </div>
    `;
  }

  document.getElementById('reportPaperArea').innerHTML = `
    <div class="rp-banner">
      <div class="rp-brand">
        <div class="rp-logo-box">
          <img src="ellca_logo.png" alt="Ellca" onerror="this.style.display='none'; this.parentElement.innerHTML='<span style=&quot;color:#fff;font-weight:800;font-size:20px;&quot;>E</span>';" />
        </div>
        <div class="rp-brand-text">
          <h4>${isDocUnico ? 'Documento Individual — ' + escapeHtml(regUnico.id) : escapeHtml(tituloModelo)}</h4>
          <span>Ellca • Controle de Frequência e Folgas Compensatórias</span>
        </div>
      </div>
      <div class="rp-doc-meta">
        <div class="rp-doc-badge">${isDocUnico ? 'Documento da Linha' : escapeHtml(badgeModelo)}</div><br>
        <strong>Emissão:</strong> ${escapeHtml(dataEmissao)}<br>
        <strong>Emitido por:</strong> ${escapeHtml(USUARIO_ATUAL ? USUARIO_ATUAL.nome : '-')}
      </div>
    </div>

    ${corpoDocumentoHtml}

    <div class="rp-footer">
      <div>
        <strong>Portal de Compensas & Ponto • Ellca</strong><br>
        Documento gerado eletronicamente para comprovação, conferência e envio ao RH.
      </div>
      <div class="rp-signature">
        <div class="rp-signature-line">${escapeHtml(USUARIO_ATUAL ? USUARIO_ATUAL.nome : 'Responsável')}</div>
        <span>${escapeHtml(USUARIO_ATUAL ? USUARIO_ATUAL.funcao : '')}</span>
      </div>
    </div>
  `;
}

function gerarNomeArquivoPdf() {
  const hoje = new Date().toISOString().slice(0, 10);
  if (RELATORIO_UNICO_ID) {
    return `Documento_${RELATORIO_UNICO_ID}_Ellca_${hoje}.pdf`;
  }
  return `Relatorio_Compensas_Ponto_Ellca_${hoje}.pdf`;
}

// Garante que a biblioteca jsPDF esteja disponível (carrega via CDN se ainda não existir)
function garantirJsPdfCarregado() {
  if (window.jspdf && typeof window.jspdf.jsPDF === 'function') {
    return Promise.resolve(window.jspdf.jsPDF);
  }
  if (typeof window.jsPDF === 'function') {
    return Promise.resolve(window.jsPDF);
  }

  return new Promise((resolve) => {
    const existente = document.querySelector('script[data-jspdf-auto="1"]');
    if (existente) {
      existente.addEventListener('load', () => {
        resolve((window.jspdf && window.jspdf.jsPDF) || window.jsPDF || null);
      }, { once: true });
      existente.addEventListener('error', () => resolve(null), { once: true });
      return;
    }

    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    s.async = true;
    s.dataset.jspdfAuto = '1';
    s.onload = () => resolve((window.jspdf && window.jspdf.jsPDF) || window.jsPDF || null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
}

// Carrega o logotipo em um <canvas> para embutir no PDF como PNG base64
async function carregarLogoParaPdf(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width || 120;
        canvas.height = img.naturalHeight || img.height || 120;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          format: 'PNG',
          ratio: canvas.width / (canvas.height || 1)
        });
      } catch (e) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Constrói e retorna a instância pronta do documento jsPDF (A4 com rodapé e assinatura fixos)
async function construirDocumentoJsPdf() {
  const JsPdfCtor = await garantirJsPdfCarregado();
  if (!JsPdfCtor) {
    throw new Error('Biblioteca jsPDF não pôde ser carregada. Verifique sua conexão com a internet.');
  }

  atualizarPreviewRelatorio();
  const lista = obterRegistrosRelatorio();

  const doc = new JsPdfCtor({
    unit: 'mm',
    format: 'a4',
    orientation: 'portrait'
  });

  const pageWidth = doc.internal.pageSize.getWidth();   // 210 mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297 mm
  const marginX = 14;
  const marginTop = 14;
  const marginBottom = 14;
  const contentWidth = pageWidth - marginX * 2;
  const footerHeight = 26; // Área reservada para rodapé + assinatura em todas as páginas
  const maxContentY = pageHeight - marginBottom - footerHeight;

  const agora = new Date();
  const dataEmissao = `${agora.toLocaleDateString('pt-BR')} às ${agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  const emitidoPor = (USUARIO_ATUAL && USUARIO_ATUAL.nome) ? USUARIO_ATUAL.nome : 'Responsável';
  const funcaoEmitente = (USUARIO_ATUAL && USUARIO_ATUAL.funcao) ? USUARIO_ATUAL.funcao : '';

  const logoInfo = await carregarLogoParaPdf('ellca_logo.png');

  // Desenha rodapé + bloco de assinatura no rodapé da página atual
  function desenharRodapeEAssinatura(numeroPagina, totalPaginas) {
    const baseY = pageHeight - marginBottom - 16;

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(marginX, baseY - 4, pageWidth - marginX, baseY - 4);

    // Lado esquerdo: identificação institucional e numeração
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Portal de Compensas & Ponto • Ellca', marginX, baseY + 1);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Documento gerado eletronicamente para comprovação, conferência e envio ao RH.', marginX, baseY + 5.5);
    doc.text(`Página ${numeroPagina} de ${totalPaginas}`, marginX, baseY + 10);

    // Lado direito: linha e dados da assinatura
    const sigWidth = 68;
    const sigX = pageWidth - marginX - sigWidth;
    const sigLineY = baseY + 5.5;

    doc.setDrawColor(51, 65, 85);
    doc.setLineWidth(0.35);
    doc.line(sigX, sigLineY, sigX + sigWidth, sigLineY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    const nomeAssinatura = doc.splitTextToSize(emitidoPor, sigWidth)[0] || emitidoPor;
    doc.text(nomeAssinatura, sigX + sigWidth / 2, sigLineY + 4, { align: 'center' });

    if (funcaoEmitente) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      const cargoAssinatura = doc.splitTextToSize(funcaoEmitente, sigWidth)[0] || funcaoEmitente;
      doc.text(cargoAssinatura, sigX + sigWidth / 2, sigLineY + 8, { align: 'center' });
    }
  }

  // Desenha o cabeçalho institucional no topo da página
  function desenharCabecalho(tituloDoc, subBadge) {
    const bannerH = 22;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, marginTop, contentWidth, bannerH, 2, 2, 'FD');

    let textStartX = marginX + 4;
    if (logoInfo && logoInfo.dataUrl) {
      const boxSize = 14;
      const drawW = logoInfo.ratio >= 1 ? boxSize : boxSize * logoInfo.ratio;
      const drawH = logoInfo.ratio >= 1 ? boxSize / logoInfo.ratio : boxSize;
      doc.addImage(
        logoInfo.dataUrl,
        logoInfo.format,
        marginX + 4 + (boxSize - drawW) / 2,
        marginTop + 4 + (boxSize - drawH) / 2,
        drawW,
        drawH
      );
      textStartX = marginX + 21;
    } else {
      doc.setFillColor(29, 78, 216);
      doc.roundedRect(marginX + 4, marginTop + 4, 14, 14, 2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(255, 255, 255);
      doc.text('E', marginX + 11, marginTop + 13.5, { align: 'center' });
      textStartX = marginX + 21;
    }

    const metaColW = 58;
    const metaX = pageWidth - marginX - metaColW - 3;
    const titleMaxW = metaX - textStartX - 3;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    const tituloLinhas = doc.splitTextToSize(tituloDoc, titleMaxW).slice(0, 2);
    doc.text(tituloLinhas, textStartX, marginTop + 8.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Ellca • Controle de Frequência e Folgas Compensatórias', textStartX, marginTop + 17.5);

    doc.setFillColor(219, 234, 254);
    doc.roundedRect(metaX + metaColW - 38, marginTop + 3, 38, 5, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(30, 64, 175);
    doc.text(subBadge.toUpperCase(), metaX + metaColW - 19, marginTop + 6.4, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(51, 65, 85);
    doc.text(`Emissão: ${dataEmissao}`, pageWidth - marginX - 3, marginTop + 12.5, { align: 'right' });
    const emitidoLinhas = doc.splitTextToSize(`Por: ${emitidoPor}`, metaColW);
    doc.text(emitidoLinhas[0] || `Por: ${emitidoPor}`, pageWidth - marginX - 3, marginTop + 17, { align: 'right' });

    return marginTop + bannerH + 6;
  }

  const isDocUnico = Boolean(RELATORIO_UNICO_ID && lista.length === 1);

  if (isDocUnico) {
    // ------------------------------------------------------------------------
    // MODO A: FICHA / DOCUMENTO INDIVIDUAL DE UM PROTOCOLO
    // ------------------------------------------------------------------------
    const reg = lista[0];
    const ehPonto = reg.tipoRegistro === 'PONTO';
    let y = desenharCabecalho(
      `Documento Individual — ${reg.id}`,
      ehPonto ? 'Esquecimento de Ponto' : 'Compensa / Folga'
    );

    const dataRef = ehPonto
      ? `${reg.dataInicio || '-'}${reg.horarioInformado ? ' às ' + reg.horarioInformado : ''}`
      : (reg.dataInicio === reg.dataFim ? (reg.dataInicio || '-') : `${reg.dataInicio || '-'} até ${reg.dataFim || '-'}`);

    const detalheExtra = ehPonto
      ? `${reg.tipoMarcacao || '-'}`
      : `${reg.qtdDias || '-'} dia(s) • ${reg.periodo || '-'}`;

    const avalTexto = ehPonto ? 'Dispensado' : (reg.statusAval || 'Pendente');
    const emailTexto = reg.statusEmail || 'Pendente';

    const campos = [
      { label: 'COLABORADOR', valor: `${reg.colabNome || '-'} (Mat. ${reg.colabMatricula || '-'})`, full: false },
      { label: 'DATA DE REGISTRO', valor: reg.dataRegistro || '-', full: false },
      { label: ehPonto ? 'DATA / HORÁRIO DA OCORRÊNCIA' : 'PERÍODO DA COMPENSA', valor: dataRef, full: false },
      { label: ehPonto ? 'MARCAÇÃO ESQUECIDA' : 'QUANTIDADE E PERÍODO', valor: detalheExtra, full: false },
      { label: 'SOLICITANTE', valor: `${reg.solicitanteNome || '-'}${reg.solicitanteFuncao ? ' (' + reg.solicitanteFuncao + ')' : ''}`, full: false },
      { label: 'SITUAÇÃO ATUAL (AVAL / E-MAIL RH)', valor: `${avalTexto} • ${emailTexto}`, full: false },
      { label: 'JUSTIFICATIVA / OBSERVAÇÃO', valor: reg.observacao || 'Sem observação registrada.', full: true }
    ];

    if (reg.avaliadoPor) {
      campos.push({
        label: 'AVALIADO POR',
        valor: `${reg.avaliadoPor}${reg.dataAval ? ' • ' + reg.dataAval : ''}${reg.obsAval ? ' | Obs: ' + reg.obsAval : ''}`,
        full: false
      });
    }
    if (reg.enviadoPor) {
      campos.push({
        label: 'E-MAIL REGISTRADO POR',
        valor: `${reg.enviadoPor}${reg.dataEmail ? ' • ' + reg.dataEmail : ''}`,
        full: false
      });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Documento Individual de Registro — Protocolo ${reg.id}`, marginX, y);
    y += 5;

    const gapX = 4;
    const gapY = 4;
    const colW = (contentWidth - gapX) / 2;

    let i = 0;
    while (i < campos.length) {
      const atual = campos[i];
      const proximo = (!atual.full && i + 1 < campos.length && !campos[i + 1].full) ? campos[i + 1] : null;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      const linhasAtual = doc.splitTextToSize(String(atual.valor), (atual.full ? contentWidth : colW) - 6);
      const hAtual = Math.max(13, 6.5 + linhasAtual.length * 4.2);

      let linhasProx = [];
      let hProx = 0;
      if (proximo) {
        linhasProx = doc.splitTextToSize(String(proximo.valor), colW - 6);
        hProx = Math.max(13, 6.5 + linhasProx.length * 4.2);
      }

      const rowH = Math.max(hAtual, hProx);

      if (y + rowH > maxContentY) {
        doc.addPage();
        y = desenharCabecalho(`Documento Individual — ${reg.id} (cont.)`, 'Continuação');
      }

      const boxW1 = atual.full ? contentWidth : colW;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.roundedRect(marginX, y, boxW1, rowH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(atual.label, marginX + 3, y + 4.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(linhasAtual, marginX + 3, y + 8.5);

      if (proximo) {
        const boxX2 = marginX + colW + gapX;
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(boxX2, y, colW, rowH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(100, 116, 139);
        doc.text(proximo.label, boxX2 + 3, y + 4.2);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(linhasProx, boxX2 + 3, y + 8.5);
        i += 2;
      } else {
        i += 1;
      }

      y += rowH + gapY;
    }
  } else {
    // ------------------------------------------------------------------------
    // MODO B: RELATÓRIO CONSOLIDADO COM KPIS E TABELA PAGINADA
    // ------------------------------------------------------------------------
    const modelo = document.getElementById('relModelo') ? document.getElementById('relModelo').value : 'STATUS';
    const tituloModelo = modelo === 'SOLICITACAO'
      ? 'Comprovante de Solicitação de Compensa / Registro'
      : (modelo === 'ENVIO_EMAIL'
        ? 'Relatório para Envio de E-mail ao RH / Ponto'
        : 'Relatório de Status — Compensas & Ponto');
    const badgeModelo = modelo === 'SOLICITACAO'
      ? 'Comprovante do Solicitante'
      : (modelo === 'ENVIO_EMAIL' ? 'Fila de Envio de E-mail' : 'Status Operacional');

    let y = desenharCabecalho(tituloModelo, badgeModelo);

    const totReg = lista.length;
    const totComp = lista.filter(s => s.tipoRegistro === 'COMPENSA').length;
    const totPonto = lista.filter(s => s.tipoRegistro === 'PONTO').length;
    const totDias = lista
      .filter(s => s.tipoRegistro === 'COMPENSA' && s.statusAval !== 'Não Autorizado')
      .reduce((acc, s) => acc + (parseFloat(String(s.qtdDias).replace(',', '.')) || 0), 0);

    const kpiGap = 3;
    const kpiW = (contentWidth - kpiGap * 3) / 4;
    const kpis = [
      { label: 'TOTAL LISTADO', val: String(totReg) },
      { label: 'COMPENSAS', val: String(totComp) },
      { label: 'ESQUEC. PONTO', val: String(totPonto) },
      { label: 'DIAS COMPENSA', val: String(totDias) }
    ];

    kpis.forEach((k, idx) => {
      const kx = marginX + idx * (kpiW + kpiGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(kx, y, kpiW, 12, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(k.label, kx + 2.5, y + 4);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(k.val, kx + 2.5, y + 9.5);
    });
    y += 16;

    const colunas = [
      { titulo: 'Tipo / ID', w: 25 },
      { titulo: 'Colaborador', w: 38 },
      { titulo: 'Data / Detalhes', w: 34 },
      { titulo: 'Justificativa / Solicitante', w: 43 },
      { titulo: 'Aval', w: 21 },
      { titulo: 'E-mail RH', w: contentWidth - (25 + 38 + 34 + 43 + 21) }
    ];

    function desenharCabecalhoTabela(posY) {
      doc.setFillColor(30, 58, 138);
      doc.rect(marginX, posY, contentWidth, 6.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(255, 255, 255);

      let cx = marginX + 1.5;
      colunas.forEach(col => {
        doc.text(col.titulo, cx, posY + 4.3);
        cx += col.w;
      });
      return posY + 6.5;
    }

    y = desenharCabecalhoTabela(y);

    if (lista.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Nenhum registro encontrado para os critérios selecionados.', marginX + contentWidth / 2, y + 8, { align: 'center' });
    } else {
      lista.forEach((s, idx) => {
        const ehPonto = s.tipoRegistro === 'PONTO';
        const c0 = `${ehPonto ? 'Ponto' : 'Compensa'}\n${s.id || ''}`;
        const c1 = `${s.colabNome || ''}\nMat: ${s.colabMatricula || ''}`;
        const c2 = ehPonto
          ? `${s.dataInicio || ''}\n${s.tipoMarcacao || ''}${s.horarioInformado ? ' • ' + s.horarioInformado : ''}`
          : `${s.dataInicio === s.dataFim ? (s.dataInicio || '') : `${s.dataInicio || ''} a ${s.dataFim || ''}`}\n${s.qtdDias || ''}d • ${s.periodo || ''}`;
        const c3 = `${s.observacao || ''}\nSolic.: ${s.solicitanteNome || ''}`;
        const c4 = ehPonto ? 'Dispensado' : (s.statusAval || 'Pendente');
        const c5 = s.statusEmail || 'Pendente';

        const textos = [c0, c1, c2, c3, c4, c5];
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);

        const linhasPorColuna = textos.map((t, ci) =>
          doc.splitTextToSize(String(t), colunas[ci].w - 3)
        );
        const maxLinhas = Math.max(...linhasPorColuna.map(arr => arr.length), 1);
        const rowH = Math.max(8.5, maxLinhas * 3.3 + 2.5);

        if (y + rowH > maxContentY) {
          doc.addPage();
          y = desenharCabecalho(`${tituloModelo} (cont.)`, badgeModelo);
          y = desenharCabecalhoTabela(y);
        }

        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(marginX, y, contentWidth, rowH, 'F');
        }
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        doc.line(marginX, y + rowH, marginX + contentWidth, y + rowH);

        let cx = marginX + 1.5;
        linhasPorColuna.forEach((linhas, ci) => {
          doc.setFont('helvetica', ci === 0 || ci === 1 ? 'bold' : 'normal');
          doc.setFontSize(7.2);
          doc.setTextColor(15, 23, 42);
          doc.text(linhas, cx, y + 3.5);
          cx += colunas[ci].w;
        });

        y += rowH;
      });
    }
  }

  // Insere o rodapé e o campo de assinatura em todas as páginas geradas
  const totalPaginas = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPaginas; p++) {
    doc.setPage(p);
    desenharRodapeEAssinatura(p, totalPaginas);
  }

  return doc;
}

// Mantém compatibilidade com o botão de compartilhar arquivo PDF
async function gerarBlobPdfRelatorio() {
  const doc = await construirDocumentoJsPdf();
  return doc ? doc.output('blob') : null;
}

function imprimirOuSalvarPdfNativo() {
  mostrarToast('Abrindo janela de impressão / Salvar como PDF...');
  setTimeout(() => window.print(), 120);
}

// Faz o download direto do arquivo .pdf sem abrir a janela de impressão
async function baixarRelatorioPdf() {
  const btn = document.getElementById('btnBaixarPdf');
  const htmlOrig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Gerando PDF...</span>';

  try {
    const doc = await construirDocumentoJsPdf();
    const nomeArquivo = gerarNomeArquivoPdf();
    doc.save(nomeArquivo);
    mostrarToast('PDF baixado com sucesso!');
  } catch (err) {
    console.error('Erro ao gerar PDF direto:', err);
    alert(err.message || 'Não foi possível gerar o PDF direto.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = htmlOrig;
  }
}

// Formata um resumo em texto para WhatsApp ou área de transferência
function montarTextoResumoRelatorio() {
  const lista = obterRegistrosRelatorio();
  const hoje = new Date().toLocaleDateString('pt-BR');
  const totComp = lista.filter(s => s.tipoRegistro === 'COMPENSA').length;
  const totPonto = lista.filter(s => s.tipoRegistro === 'PONTO').length;

  const linhas = lista.slice(0, 25).map(s => {
    const tipo = s.tipoRegistro === 'PONTO' ? 'Ponto' : 'Compensa';
    const data = s.dataInicio === s.dataFim ? s.dataInicio : `${s.dataInicio} a ${s.dataFim}`;
    const status = s.tipoRegistro === 'PONTO' ? s.statusEmail : `${s.statusAval} / ${s.statusEmail}`;
    return `• [${tipo}] ${s.colabNome} (${s.colabMatricula}) — ${data} | ${status}`;
  }).join('\n');

  const extra = lista.length > 25 ? `\n... e mais ${lista.length - 25} registro(s).` : '';

  return `*RELATÓRIO COMPENSAS & PONTO — ELLCA*\n` +
         `Emissão: ${hoje} | Por: ${USUARIO_ATUAL ? USUARIO_ATUAL.nome : '-'}\n` +
         `Total: ${lista.length} (${totComp} Compensas | ${totPonto} Esquec. Ponto)\n\n` +
         `${linhas || 'Nenhum registro no filtro.'}${extra}`;
}

async function copiarResumoRelatorio() {
  try {
    await navigator.clipboard.writeText(montarTextoResumoRelatorio());
    mostrarToast('Resumo executivo copiado para a área de transferência!');
  } catch (err) {
    alert('Não foi possível copiar automaticamente.');
  }
}

function compartilharViaWhatsApp() {
  const texto = encodeURIComponent(montarTextoResumoRelatorio());
  window.open(`https://wa.me/?text=${texto}`, '_blank', 'noopener');
}

// Compartilha o arquivo PDF via menu nativo do sistema (quando suportado) ou faz download
async function compartilharPdfNativo() {
  const btn = document.getElementById('btnCompartilharPdf');
  const htmlOrig = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span>Preparando PDF...</span>';
  }

  try {
    const blob = await gerarBlobPdfRelatorio();
    if (!blob || blob.size < 200) {
      if (navigator.share) {
        await navigator.share({
          title: 'Relatório Compensas & Ponto — Ellca',
          text: montarTextoResumoRelatorio()
        });
      } else {
        imprimirOuSalvarPdfNativo();
      }
      return;
    }

    const nomeArquivo = gerarNomeArquivoPdf();
    const arquivo = new File([blob], nomeArquivo, { type: 'application/pdf' });

    if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      await navigator.share({
        title: 'Relatório Compensas & Ponto — Ellca',
        text: 'Segue em anexo o relatório executivo de Compensas e Esquecimento de Ponto (Ellca).',
        files: [arquivo]
      });
      mostrarToast('Relatório PDF compartilhado!');
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nomeArquivo;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      mostrarToast('PDF gerado e baixado! Anexe no WhatsApp ou E-mail.');
    }
  } catch (err) {
    if (err && err.name !== 'AbortError') {
      await baixarRelatorioPdf();
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = htmlOrig;
    }
  }
}

async function compartilharRelatorioRapido() {
  abrirModalRelatorio();
  await new Promise(r => setTimeout(r, 180));
  await compartilharPdfNativo();
}


// ============================================================================
// 7. RESTAURAÇÃO DE SESSÃO AO RECARREGAR A PÁGINA
// ============================================================================

(async function restaurarSessao() {
  const salvo = localStorage.getItem('ellca_compensas_user');
  if (!salvo) return;
  try {
    USUARIO_ATUAL = JSON.parse(salvo);
    iniciarPainel();
    const res = await chamarApi('atualizarDadosPainel');
    LISTA_EFETIVO = res.efetivo || [];
    LISTA_SOLICITACOES = res.solicitacoes || [];
    renderizarTudo();
  } catch (err) {
    localStorage.removeItem('ellca_compensas_user');
  }
})();
